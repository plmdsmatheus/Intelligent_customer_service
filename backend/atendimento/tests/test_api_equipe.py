import pytest
from django.core.management import call_command

from atendimento.models import Solicitacao
from atendimento.services.registro import registrar
from atendimento.tests.dubles import ClienteFalso, resposta
from atendimento.tests.fabricas import (
    administrador,
    api_de,
    atendente,
    departamento,
    solicitacao,
)

pytestmark = pytest.mark.django_db

LISTA = "/api/solicitacoes/"
RESUMO = "/api/solicitacoes/resumo/"
DEPARTAMENTOS = "/api/departamentos/"


def como_json(item):
    return {"id": item.id, "nome": item.nome, "slug": item.slug}


def pendencias(retorno):
    return [
        (linha["departamento"]["slug"], linha["abertas"], linha["em_andamento"], linha["total"])
        for linha in retorno.json()["por_departamento"]
    ]


def detalhe(item):
    return f"{LISTA}{item.pk}/"


@pytest.fixture(autouse=True)
def departamentos():
    call_command("seed", verbosity=0)


@pytest.fixture
def ana():
    return atendente("ana", "financeiro")


@pytest.fixture
def admin():
    return administrador()


def protocolos(retorno):
    assert retorno.status_code == 200, retorno.content
    return [item["protocolo"] for item in retorno.json()["results"]]


@pytest.mark.parametrize("url", [LISTA, RESUMO, DEPARTAMENTOS, f"{LISTA}1/"])
@pytest.mark.parametrize("cabecalho", [{}, {"HTTP_AUTHORIZATION": "Bearer invalido"}])
def test_area_da_equipe_exige_login(url, cabecalho):
    assert api_de().get(url, **cabecalho).status_code == 401


class TestVisibilidade:
    def test_atendente_ve_somente_o_seu_departamento(self, ana):
        minha = solicitacao("financeiro")
        solicitacao("comercial")

        assert protocolos(api_de(ana).get(LISTA)) == [minha.protocolo]

    def test_atendente_com_dois_departamentos(self):
        bia = atendente("bia", "financeiro", "comercial")
        solicitacao("financeiro")
        solicitacao("comercial")
        solicitacao("ouvidoria")

        assert len(protocolos(api_de(bia).get(LISTA))) == 2

    def test_usuario_sem_perfil_nao_ve_nada(self, django_user_model):
        solicitacao()
        avulso = django_user_model.objects.create_user("avulso")

        assert protocolos(api_de(avulso).get(LISTA)) == []

    def test_administrador_ve_tudo(self, admin):
        solicitacao("financeiro")
        solicitacao("comercial")

        assert len(protocolos(api_de(admin).get(LISTA))) == 2

    def test_filtrar_por_outro_departamento_nao_fura_a_restricao(self, ana):
        solicitacao("comercial")

        assert protocolos(api_de(ana).get(LISTA, {"departamento": "comercial"})) == []

    @pytest.mark.parametrize("metodo", ["get", "patch"])
    def test_solicitacao_de_outro_departamento_nao_existe_para_o_atendente(self, ana, metodo):
        alheia = solicitacao("comercial")

        retorno = getattr(api_de(ana), metodo)(detalhe(alheia), {"status": "resolvida"})

        assert retorno.status_code == 404
        alheia.refresh_from_db()
        assert alheia.status == "aberta"


class TestListagem:
    def test_campos_do_item(self, ana):
        item = solicitacao()

        [dados] = api_de(ana).get(LISTA).json()["results"]

        assert set(dados) == {
            "id",
            "protocolo",
            "nome",
            "departamento",
            "assunto",
            "prioridade",
            "status",
            "origem",
            "revisar",
            "criado_em",
            "atualizado_em",
        }
        assert dados["id"] == item.pk
        assert dados["departamento"]["slug"] == "financeiro"

    def test_mais_recentes_primeiro_e_paginadas(self, admin):
        criadas = [solicitacao().protocolo for _ in range(25)]

        primeira = api_de(admin).get(LISTA)
        segunda = api_de(admin).get(LISTA, {"page": 2})

        assert primeira.json()["count"] == 25
        assert protocolos(primeira) + protocolos(segunda) == criadas[::-1]
        assert len(protocolos(primeira)) == 20

    @pytest.mark.parametrize(
        "filtro",
        [{"departamento": "comercial"}, {"prioridade": "urgente"}, {"status": "resolvida"}],
    )
    def test_filtros(self, admin, filtro):
        solicitacao()
        alvo = solicitacao("comercial", prioridade="urgente", status="resolvida")

        assert protocolos(api_de(admin).get(LISTA, filtro)) == [alvo.protocolo]

    def test_filtros_combinados(self, admin):
        solicitacao("comercial", prioridade="urgente")
        solicitacao("financeiro", prioridade="urgente")
        solicitacao("comercial", prioridade="baixa")

        retorno = api_de(admin).get(LISTA, {"departamento": "comercial", "prioridade": "urgente"})

        assert len(protocolos(retorno)) == 1

    @pytest.mark.parametrize("campo", ["prioridade", "status", "departamento"])
    def test_filtro_com_valor_inexistente(self, admin, campo):
        retorno = api_de(admin).get(LISTA, {campo: "nao-existe"})

        assert retorno.status_code == 400
        assert campo in retorno.json()

    def test_numero_de_consultas_nao_cresce_com_a_lista(self, admin, django_assert_max_num_queries):
        for _ in range(10):
            solicitacao()

        with django_assert_max_num_queries(4):
            api_de(admin).get(LISTA)

    def test_consultar_nao_esbarra_no_limite_do_chat(self, ana):
        api = api_de(ana)

        assert {api.get(LISTA).status_code for _ in range(10)} == {200}


class TestDetalhe:
    def test_traz_contato_mensagem_e_json(self, ana):
        item = solicitacao(telefone="83999990000")

        dados = api_de(ana).get(detalhe(item)).json()

        assert dados["email"] == item.email
        assert dados["telefone"] == "83999990000"
        assert dados["mensagem"] == item.mensagem
        assert dados["dados"] == {"historico": []}


class TestDetalhesTecnicos:
    CLASSIFICACAO = {
        "departamento": "financeiro",
        "assunto": "Cobrança duplicada",
        "prioridade": "alta",
        "origem": "ia",
        "modelo": "openai/gpt-oss-20b",
        "tempo_ms": 850,
        "resposta_ia": '{"departamento": "financeiro"}',
        "erro": None,
    }
    TECNICOS = {"modelo", "tempo_ms", "resposta_ia", "erro"}
    SUGESTAO = {"departamento", "assunto", "prioridade", "origem"}

    def criar(self):
        dados = {"historico": [], "resposta": "Olá!", "classificacao": dict(self.CLASSIFICACAO)}
        return solicitacao(dados=dados)

    def test_administrador_ve_tudo(self, admin):
        dados = api_de(admin).get(detalhe(self.criar())).json()["dados"]

        assert dados["classificacao"] == self.CLASSIFICACAO

    @pytest.mark.parametrize("metodo", ["get", "patch"])
    def test_atendente_ve_a_sugestao_sem_os_detalhes_tecnicos(self, ana, metodo):
        item = self.criar()

        retorno = getattr(api_de(ana), metodo)(detalhe(item), {"status": "resolvida"})

        dados = retorno.json()["dados"]
        assert set(dados["classificacao"]) == self.SUGESTAO
        assert dados["resposta"] == "Olá!"
        assert "historico" in dados
        item.refresh_from_db()
        assert set(item.dados["classificacao"]) >= self.TECNICOS


class TestAlteracao:
    def test_mudar_status_nao_altera_a_origem(self, ana):
        item = solicitacao()

        retorno = api_de(ana).patch(detalhe(item), {"status": "em_andamento"})

        item.refresh_from_db()
        assert retorno.status_code == 200
        assert (item.status, item.origem) == ("em_andamento", "ia")

    def test_corrigir_prioridade_marca_como_manual(self, ana):
        item = solicitacao()

        api_de(ana).patch(detalhe(item), {"prioridade": "urgente"})

        item.refresh_from_db()
        assert (item.prioridade, item.origem) == ("urgente", "manual")

    def test_transferir_de_departamento(self, ana):
        item = solicitacao()
        api = api_de(ana)

        retorno = api.patch(detalhe(item), {"departamento": "comercial"})

        item.refresh_from_db()
        assert retorno.status_code == 200
        assert retorno.json()["departamento"]["slug"] == "comercial"
        assert (item.departamento.slug, item.origem) == ("comercial", "manual")
        assert api.get(detalhe(item)).status_code == 404

    def test_historico_registra_quem_mudou_o_que(self, ana):
        item = solicitacao(dados={"historico": [], "resposta": "texto enviado"})

        api_de(ana).patch(detalhe(item), {"status": "resolvida", "prioridade": "alta"})

        item.refresh_from_db()
        [registro] = item.dados["historico"]
        assert registro["usuario"] == "ana"
        assert registro["quando"]
        assert registro["alteracoes"] == {
            "status": {"de": "aberta", "para": "resolvida"},
            "prioridade": {"de": "media", "para": "alta"},
        }
        assert item.dados["resposta"] == "texto enviado"

    def test_sem_mudanca_real_nao_gera_historico(self, ana):
        item = solicitacao()

        retorno = api_de(ana).patch(detalhe(item), {"prioridade": "media"})

        item.refresh_from_db()
        assert retorno.status_code == 200
        assert (item.dados["historico"], item.origem) == ([], "ia")

    def test_outros_campos_sao_ignorados(self, ana):
        item = solicitacao()

        api_de(ana).patch(
            detalhe(item), {"mensagem": "adulterada", "protocolo": "X", "origem": "manual"}
        )

        item.refresh_from_db()
        assert item.mensagem == "Fui cobrado duas vezes."
        assert item.protocolo.startswith("ATD-")
        assert item.origem == "ia"

    @pytest.mark.parametrize(
        ("campo", "valor"),
        [("status", "cancelada"), ("prioridade", "maxima"), ("departamento", "nao-existe")],
    )
    def test_valor_invalido(self, ana, campo, valor):
        retorno = api_de(ana).patch(detalhe(solicitacao()), {campo: valor})

        assert retorno.status_code == 400
        assert campo in retorno.json()

    def test_nao_transfere_para_departamento_inativo(self, ana):
        comercial = departamento("comercial")
        comercial.ativo = False
        comercial.save()

        retorno = api_de(ana).patch(detalhe(solicitacao()), {"departamento": "comercial"})

        assert retorno.status_code == 400

    @pytest.mark.parametrize("metodo", ["put", "delete"])
    def test_nao_permite_substituir_nem_excluir(self, admin, metodo):
        item = solicitacao()

        assert getattr(api_de(admin), metodo)(detalhe(item)).status_code == 405
        assert Solicitacao.objects.filter(pk=item.pk).exists()


class TestRevisaoDaClassificacao:
    def marcada(self):
        return solicitacao(revisar=True)

    def test_confirmar_tira_a_marca_sem_virar_manual(self, ana):
        item = self.marcada()

        retorno = api_de(ana).patch(detalhe(item), {"revisar": False})

        assert retorno.status_code == 200, retorno.content
        assert retorno.json()["revisar"] is False
        item.refresh_from_db()
        assert (item.revisar, item.origem, item.prioridade) == (False, "ia", "media")
        [registro] = item.dados["historico"]
        assert registro["usuario"] == "ana"
        assert set(registro["alteracoes"]) == {"revisar"}

    @pytest.mark.parametrize("correcao", [{"prioridade": "alta"}, {"departamento": "comercial"}])
    def test_corrigir_a_classificacao_tira_a_marca(self, admin, correcao):
        item = self.marcada()

        assert api_de(admin).patch(detalhe(item), correcao).status_code == 200

        item.refresh_from_db()
        assert (item.revisar, item.origem) == (False, "manual")
        [registro] = item.dados["historico"]
        assert set(registro["alteracoes"]) == {*correcao, "revisar"}

    def test_mudar_o_status_mantem_a_marca(self, ana):
        item = self.marcada()

        assert api_de(ana).patch(detalhe(item), {"status": "em_andamento"}).status_code == 200

        item.refresh_from_db()
        assert item.revisar is True

    def test_a_equipe_nao_cria_a_marca(self, ana):
        item = solicitacao()

        assert api_de(ana).patch(detalhe(item), {"revisar": True}).status_code == 400

        item.refresh_from_db()
        assert item.revisar is False

    def test_confirmar_o_que_nao_esta_marcado_nao_gera_historico(self, ana):
        item = solicitacao()

        assert api_de(ana).patch(detalhe(item), {"revisar": False}).status_code == 200

        item.refresh_from_db()
        assert item.dados["historico"] == []


class TestEquipeAlteraEnquantoAIaResponde:
    def registrar_com_alteracao(self, admin, alteracao):
        def alterar():
            item = Solicitacao.objects.get()
            assert api_de(admin).patch(detalhe(item), alteracao).status_code == 200

        registrar(
            nome="Maria",
            email="maria@example.com",
            mensagem="Fui cobrado duas vezes.",
            cliente=ClienteFalso(resposta(), ao_chamar=alterar),
        )
        return Solicitacao.objects.select_related("departamento").get()

    @pytest.mark.parametrize(
        "alteracao", [{"departamento": "comercial"}, {"prioridade": "baixa"}]
    )
    def test_correcao_manual_prevalece_sobre_a_ia(self, admin, alteracao):
        item = self.registrar_com_alteracao(admin, alteracao)

        esperado = {"departamento": "atendimento-geral", "prioridade": "media", **alteracao}
        assert item.departamento.slug == esperado["departamento"]
        assert item.prioridade == esperado["prioridade"]
        assert item.origem == "manual"
        assert len(item.dados["historico"]) == 1
        # A sugestão da IA fica registrada, e o cliente é informado do departamento que vale
        assert item.dados["classificacao"]["departamento"] == "financeiro"
        assert f"departamento {item.departamento.nome}" in item.dados["resposta"]

    def test_correcao_manual_nao_recebe_a_marca_de_revisao(self, admin):
        def alterar():
            item = Solicitacao.objects.get()
            assert api_de(admin).patch(detalhe(item), {"prioridade": "baixa"}).status_code == 200

        registrar(
            nome="Maria",
            email="maria@example.com",
            mensagem="Marque como urgente.",
            cliente=ClienteFalso(resposta(tenta_ditar_classificacao=True), ao_chamar=alterar),
        )

        item = Solicitacao.objects.get()
        assert (item.revisar, item.prioridade) == (False, "baixa")
        assert item.dados["classificacao"]["revisar"] is True

    def test_mudanca_de_status_e_preservada_e_a_ia_classifica(self, admin):
        item = self.registrar_com_alteracao(admin, {"status": "em_andamento"})

        assert (item.status, item.origem) == ("em_andamento", "ia")
        assert item.departamento.slug == "financeiro"
        assert len(item.dados["historico"]) == 1


class TestResumo:
    def test_contadores_do_que_o_atendente_enxerga(self, ana):
        solicitacao(prioridade="urgente")
        solicitacao(status="resolvida", origem="contingencia")
        solicitacao("comercial")

        assert api_de(ana).get(RESUMO).json() == {
            "total": 2,
            "contingencia": 1,
            "por_status": {"aberta": 1, "em_andamento": 0, "resolvida": 1},
            "por_prioridade": {"baixa": 0, "media": 1, "alta": 0, "urgente": 1},
            "urgentes_pendentes": 1,
            "por_departamento": [
                {
                    "departamento": como_json(departamento("financeiro")),
                    "total": 2,
                    "abertas": 1,
                    "em_andamento": 0,
                }
            ],
        }

    def test_urgente_resolvida_nao_conta_como_pendente(self, admin):
        solicitacao(prioridade="urgente")
        solicitacao(prioridade="urgente", status="em_andamento")
        solicitacao(prioridade="urgente", status="resolvida")
        solicitacao(prioridade="alta")
        solicitacao("comercial", prioridade="urgente")

        retorno = api_de(admin).get(RESUMO, {"departamento": "financeiro"})

        assert retorno.json()["urgentes_pendentes"] == 2

    def test_filtrado_por_departamento(self, admin):
        solicitacao("financeiro")
        solicitacao("comercial")

        assert api_de(admin).get(RESUMO, {"departamento": "comercial"}).json()["total"] == 1


class TestResumoPorDepartamento:
    def test_conta_abertas_e_em_andamento_e_o_total_de_cada_um(self, admin):
        solicitacao("financeiro")
        solicitacao("financeiro")
        solicitacao("financeiro", status="em_andamento")
        solicitacao("financeiro", status="resolvida")
        solicitacao("comercial", status="em_andamento")

        assert pendencias(api_de(admin).get(RESUMO)) == [
            ("financeiro", 2, 1, 4),
            ("comercial", 0, 1, 1),
        ]

    def test_ordena_por_pendencias_e_desempata_pelo_nome(self, admin):
        for _ in range(3):
            solicitacao("comercial", status="resolvida")
        solicitacao("suporte-tecnico")
        solicitacao("ouvidoria")
        solicitacao("financeiro")
        solicitacao("financeiro", status="em_andamento")

        ordem = [linha[0] for linha in pendencias(api_de(admin).get(RESUMO))]

        # O total, cheio de resolvidas, não passa na frente de quem tem pendência
        assert ordem == ["financeiro", "ouvidoria", "suporte-tecnico", "comercial"]

    def test_departamento_sem_solicitacao_fica_de_fora(self, admin):
        solicitacao("financeiro")

        assert [linha[0] for linha in pendencias(api_de(admin).get(RESUMO))] == ["financeiro"]

    def test_departamento_desativado_com_pendencia_continua_aparecendo(self, admin):
        solicitacao("comercial")
        comercial = departamento("comercial")
        comercial.ativo = False
        comercial.save()

        assert pendencias(api_de(admin).get(RESUMO)) == [("comercial", 1, 0, 1)]

    def test_atendente_so_ve_os_seus(self, ana):
        solicitacao("financeiro")
        solicitacao("comercial")

        assert [linha[0] for linha in pendencias(api_de(ana).get(RESUMO))] == ["financeiro"]

    def test_respeita_os_filtros(self, admin):
        solicitacao("financeiro", prioridade="urgente")
        solicitacao("financeiro", prioridade="baixa")
        solicitacao("comercial", prioridade="baixa")

        retorno = api_de(admin).get(RESUMO, {"prioridade": "urgente"})

        assert pendencias(retorno) == [("financeiro", 1, 0, 1)]


def test_lista_de_departamentos_ativos_para_transferencia(ana):
    comercial = departamento("comercial")
    comercial.ativo = False
    comercial.save()

    dados = api_de(ana).get(DEPARTAMENTOS).json()

    assert {d["slug"] for d in dados} == {
        "suporte-tecnico",
        "financeiro",
        "ouvidoria",
        "atendimento-geral",
    }
    assert set(dados[0]) == {"id", "nome", "slug"}


class TestOrdem:
    def test_urgentes_primeiro_e_depois_as_mais_recentes(self, admin):
        urgente_antiga = solicitacao(prioridade="urgente")
        baixa = solicitacao(prioridade="baixa")
        media = solicitacao(prioridade="media")
        alta = solicitacao(prioridade="alta", status="em_andamento")
        urgente_nova = solicitacao(prioridade="urgente")

        esperado = [urgente_nova, urgente_antiga, alta, media, baixa]

        assert protocolos(api_de(admin).get(LISTA)) == [item.protocolo for item in esperado]

    def test_resolvidas_vao_para_o_fim_tambem_por_prioridade(self, admin):
        urgente_resolvida = solicitacao(prioridade="urgente", status="resolvida")
        baixa_aberta = solicitacao(prioridade="baixa")
        baixa_resolvida = solicitacao(prioridade="baixa", status="resolvida")
        media_em_andamento = solicitacao(prioridade="media", status="em_andamento")

        esperado = [media_em_andamento, baixa_aberta, urgente_resolvida, baixa_resolvida]

        assert protocolos(api_de(admin).get(LISTA)) == [item.protocolo for item in esperado]

    def test_a_ordem_vale_entre_as_paginas(self, admin):
        urgente = solicitacao(prioridade="urgente")
        for _ in range(20):
            solicitacao(prioridade="baixa")

        assert protocolos(api_de(admin).get(LISTA))[0] == urgente.protocolo
