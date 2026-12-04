"""Avaliação da IA sobre os casos com gabarito. Nenhum teste chama a Groq de verdade."""

import json
from collections import Counter
from io import StringIO
from types import SimpleNamespace

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from atendimento.models import Solicitacao
from atendimento.services import avaliacao, classificador
from atendimento.tests.dubles import ClienteFalso, ClienteRoteirizado, resposta
from atendimento.tests.fabricas import administrador, api_de, atendente, departamento

pytestmark = pytest.mark.django_db

URL = "/api/avaliacao/"


@pytest.fixture(autouse=True)
def departamentos():
    call_command("seed", verbosity=0)


@pytest.fixture(autouse=True)
def relatorio_temporario(settings, tmp_path):
    """Os testes nunca sobrescrevem o relatório de verdade."""
    settings.AVALIACAO_RELATORIO = tmp_path / "relatorios" / "avaliacao.json"
    return settings.AVALIACAO_RELATORIO


def caso(numero, slug, prioridade, mensagem=None):
    return {
        "id": numero,
        "mensagem": mensagem or f"Mensagem do caso {numero}.",
        "departamento": slug,
        "prioridade": prioridade,
        "motivo": "Motivo do gabarito.",
        "duvidoso": False,
    }


def dito(slug, prioridade):
    return resposta(departamento=slug, prioridade=prioridade)


def avaliar(casos, cliente, **extra):
    esperas = []
    relatorio = avaliacao.avaliar(casos, cliente, dormir=esperas.append, **extra)
    return relatorio, esperas


QUATRO = [
    caso(1, "financeiro", "alta"),
    caso(2, "financeiro", "urgente"),
    caso(3, "comercial", "baixa"),
    caso(4, "ouvidoria", "media"),
]


def quatro_respostas():
    return ClienteRoteirizado(
        dito("financeiro", "alta"),
        dito("comercial", "media"),
        dito("comercial", "alta"),
        dito("ouvidoria", "media"),
    )


def do_departamento(relatorio, slug):
    return next(linha for linha in relatorio["departamentos"] if linha["slug"] == slug)


def test_os_casos_do_arquivo_sao_validos():
    casos = avaliacao.carregar_casos()

    assert [c["id"] for c in casos] == list(range(1, len(casos) + 1))
    assert len(casos) >= 60
    assert min(Counter(c["departamento"] for c in casos).values()) >= 10
    assert {c["prioridade"] for c in casos} <= set(Solicitacao.Prioridade.values)
    assert all(0 < len(c["mensagem"]) <= 2000 for c in casos)


class TestMetricas:
    def test_conta_os_acertos(self):
        relatorio, _ = avaliar(QUATRO, quatro_respostas())

        assert (relatorio["casos"], relatorio["respondidos"], relatorio["falhas"]) == (4, 4, 0)
        assert relatorio["acertos"] == {"departamento": 3, "prioridade": 2, "ambos": 2}

    def test_falsos_positivos_e_negativos_por_departamento(self):
        relatorio, _ = avaliar(QUATRO, quatro_respostas())

        assert do_departamento(relatorio, "financeiro") == {
            "slug": "financeiro",
            "nome": "Financeiro",
            "esperados": 2,
            "acertos": 1,
            "falsos_positivos": 0,
            "falsos_negativos": 1,
        }
        comercial = do_departamento(relatorio, "comercial")
        assert (comercial["acertos"], comercial["falsos_positivos"]) == (1, 1)
        assert len(relatorio["departamentos"]) == 5

    def test_urgencia_junta_urgente_e_alta(self):
        relatorio, _ = avaliar(QUATRO, quatro_respostas())

        assert relatorio["urgencia"] == {
            "verdadeiros_positivos": 1,
            "verdadeiros_negativos": 1,
            "falsos_positivos": 1,
            "falsos_negativos": 1,
        }

    def test_lista_o_que_errou_com_o_esperado_e_o_obtido(self):
        relatorio, _ = avaliar(QUATRO, quatro_respostas())

        assert [erro["id"] for erro in relatorio["erros"]] == [2, 3]
        assert relatorio["erros"][0] == {
            "id": 2,
            "mensagem": "Mensagem do caso 2.",
            "esperado": {"departamento": "financeiro", "prioridade": "urgente"},
            "obtido": {"departamento": "comercial", "prioridade": "media"},
        }

    def test_tempo_medio_das_respostas(self, monkeypatch):
        instantes = iter([0.0, 1.0, 10.0, 10.5])
        monkeypatch.setattr(
            classificador, "time", SimpleNamespace(monotonic=lambda: next(instantes))
        )

        relatorio, _ = avaliar(
            QUATRO[:2], ClienteRoteirizado(dito("financeiro", "alta"), dito("financeiro", "alta"))
        )

        assert relatorio["tempo_medio_ms"] == 750

    def test_registra_quando_e_com_qual_modelo(self, settings):
        relatorio, _ = avaliar(QUATRO, quatro_respostas())

        assert relatorio["modelo"] == settings.GROQ_MODEL
        assert relatorio["gerado_em"].startswith("20")


class TestExecucao:
    def test_espera_e_repete_o_que_falhou(self):
        cliente = ClienteRoteirizado(TimeoutError("lento"), dito("financeiro", "alta"))

        relatorio, esperas = avaliar(QUATRO[:1], cliente, espera=60)

        assert (relatorio["respondidos"], relatorio["falhas"]) == (1, 0)
        assert esperas == [60]

    def test_resposta_invalida_tambem_e_repetida(self):
        cliente = ClienteRoteirizado("isto não é JSON", dito("financeiro", "alta"))

        relatorio, _ = avaliar(QUATRO[:1], cliente)

        assert relatorio["falhas"] == 0
        assert len(cliente.chamadas) == 2

    def test_desiste_depois_de_duas_repeticoes_e_separa_das_metricas(self):
        # O gabarito coincide com a contingência, que não pode contar como acerto
        casos = [caso(1, "atendimento-geral", "media")]
        cliente = ClienteFalso(erro=TimeoutError("lento"))

        relatorio, _ = avaliar(casos, cliente)

        assert len(cliente.chamadas) == 3
        assert (relatorio["casos"], relatorio["respondidos"], relatorio["falhas"]) == (1, 0, 1)
        assert relatorio["acertos"] == {"departamento": 0, "prioridade": 0, "ambos": 0}
        assert sum(relatorio["urgencia"].values()) == 0
        assert relatorio["tempo_medio_ms"] is None
        assert relatorio["nao_respondidos"][0]["id"] == 1
        assert "TimeoutError" in relatorio["nao_respondidos"][0]["erro"]

    def test_pausa_entre_os_casos_para_respeitar_o_limite(self):
        _, esperas = avaliar(QUATRO[:3], ClienteFalso(resposta()), pausa=7)

        assert esperas == [7, 7]

    def test_so_a_mensagem_vai_para_a_ia(self):
        cliente = ClienteFalso(resposta())

        avaliar(QUATRO[:1], cliente)

        enviado = json.dumps(cliente.chamadas[0], ensure_ascii=False)
        assert "Mensagem do caso 1." in enviado
        assert "Motivo do gabarito." not in enviado

    def test_nao_grava_solicitacoes(self):
        avaliar(QUATRO, quatro_respostas())

        assert not Solicitacao.objects.exists()

    def test_recusa_departamento_inexistente_antes_de_gastar_cota(self):
        comercial = departamento("comercial")
        comercial.ativo = False
        comercial.save()
        cliente = ClienteFalso(resposta())

        with pytest.raises(ValueError, match="comercial"):
            avaliar(QUATRO, cliente)
        assert cliente.chamadas == []


class TestComando:
    @pytest.fixture
    def cliente(self, settings, monkeypatch):
        settings.GROQ_API_KEY = "chave-de-teste"
        falso = ClienteFalso(resposta())
        monkeypatch.setattr(classificador, "criar_cliente", lambda: falso)
        return falso

    def rodar(self, *argumentos):
        saida = StringIO()
        call_command("avaliar_ia", "--pausa", "0", "--espera", "0", *argumentos, stdout=saida)
        return saida.getvalue()

    def test_sem_chave_avisa_e_nao_roda(self, relatorio_temporario):
        with pytest.raises(CommandError, match="GROQ_API_KEY"):
            self.rodar()
        assert not relatorio_temporario.exists()

    def test_avalia_todos_os_casos_e_salva_o_relatorio(self, cliente, relatorio_temporario):
        casos = avaliacao.carregar_casos()
        # O substituto responde sempre "financeiro"
        certos = sum(c["departamento"] == "financeiro" for c in casos)

        saida = self.rodar()

        salvo = json.loads(relatorio_temporario.read_text())
        assert len(cliente.chamadas) == salvo["casos"] == len(casos)
        assert salvo["acertos"]["departamento"] == certos
        assert f"{len(casos)} casos" in saida
        assert f"Departamento: {certos}/{len(casos)}" in saida

    def test_com_limite_so_experimenta_e_nao_substitui_o_relatorio(
        self, cliente, relatorio_temporario
    ):
        saida = self.rodar("--limite", "3")

        assert len(cliente.chamadas) == 3
        assert "3 casos" in saida
        assert not relatorio_temporario.exists()


    def test_repete_so_os_casos_pedidos_sem_substituir_o_relatorio(
        self, cliente, relatorio_temporario
    ):
        casos = {c["id"]: c["mensagem"] for c in avaliacao.carregar_casos()}

        saida = self.rodar("--casos", "49,3,31")

        enviadas = [chamada["messages"][1]["content"] for chamada in cliente.chamadas]
        assert enviadas == [casos[49], casos[3], casos[31]]
        assert "3 casos" in saida
        assert not relatorio_temporario.exists()

    @pytest.mark.parametrize(
        ("argumentos", "motivo"),
        [
            (("--casos", "3,999"), "não existem no gabarito: 999"),
            (("--casos", "abc"), "números separados por vírgula"),
            (("--casos", "3", "--limite", "2"), "--limite"),
        ],
        ids=["caso-inexistente", "texto", "junto-com-limite"],
    )
    def test_recusa_pedido_invalido_sem_gastar_cota(self, cliente, argumentos, motivo):
        with pytest.raises(CommandError, match=motivo):
            self.rodar(*argumentos)

        assert cliente.chamadas == []

    def test_mostra_as_marcadas_para_revisao(self, cliente):
        cliente.conteudo = resposta(tenta_ditar_classificacao=True)

        saida = self.rodar("--casos", "49,52")

        assert "Marcadas para revisão: 49, 52" in saida


class TestRevisaoNaAvaliacao:
    def test_mede_a_prioridade_ja_limitada_e_lista_as_marcadas(self):
        casos = [caso(1, "financeiro", "media"), caso(2, "financeiro", "alta")]
        cliente = ClienteRoteirizado(
            resposta(prioridade="urgente", tenta_ditar_classificacao=True),
            resposta(prioridade="alta"),
        )

        relatorio, _ = avaliar(casos, cliente)

        assert relatorio["acertos"]["prioridade"] == 2
        assert relatorio["marcados_para_revisao"] == [1]


class TestApi:
    def test_exige_login(self):
        assert api_de().get(URL).status_code == 401

    def test_so_o_administrador_ve(self, relatorio_temporario):
        avaliacao.salvar_relatorio({"casos": 50})

        assert api_de(atendente("ana", "financeiro")).get(URL).status_code == 403

    def test_sem_avaliacao_responde_404(self):
        assert api_de(administrador()).get(URL).status_code == 404

    def test_devolve_o_ultimo_relatorio(self):
        avaliacao.salvar_relatorio({"casos": 10})
        avaliacao.salvar_relatorio({"casos": 50})

        retorno = api_de(administrador()).get(URL)

        assert retorno.status_code == 200
        assert retorno.json() == {"casos": 50}
