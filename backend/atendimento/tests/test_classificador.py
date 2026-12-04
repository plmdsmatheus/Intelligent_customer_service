import json

import groq
import httpx
import pytest
from django.core.management import call_command

from atendimento.models import Departamento, Solicitacao
from atendimento.services.classificador import classificar, criar_cliente
from atendimento.tests.dubles import ClienteFalso, resposta

pytestmark = pytest.mark.django_db

MENSAGEM = "Fui cobrado duas vezes na assinatura este mês."


@pytest.fixture(autouse=True)
def departamentos():
    call_command("seed", verbosity=0)


class TestClassificacaoComSucesso:
    def test_devolve_departamento_assunto_e_prioridade(self):
        resultado = classificar(MENSAGEM, cliente=ClienteFalso(resposta()))

        assert resultado.departamento == Departamento.objects.get(slug="financeiro")
        assert resultado.assunto == "Cobrança duplicada"
        assert resultado.prioridade == Solicitacao.Prioridade.ALTA
        assert resultado.origem == Solicitacao.Origem.IA

    def test_registra_dados_para_auditoria(self, settings):
        resultado = classificar(MENSAGEM, cliente=ClienteFalso(resposta()))

        assert resultado.modelo == settings.GROQ_MODEL
        assert resultado.tempo_ms >= 0
        assert resultado.resposta_ia == resposta()
        assert resultado.erro is None

    def test_assunto_e_limpo_e_limitado_ao_tamanho_da_coluna(self):
        cliente = ClienteFalso(resposta(assunto="  " + "a" * 300 + "  "))

        resultado = classificar(MENSAGEM, cliente=cliente)

        assert resultado.assunto == "a" * 120


class TestRequisicaoEnviada:
    def enviar(self):
        cliente = ClienteFalso(resposta())
        classificar(MENSAGEM, cliente=cliente)
        assert len(cliente.chamadas) == 1
        return cliente.chamadas[0]

    def test_usa_o_modelo_configurado(self, settings):
        settings.GROQ_MODEL = "modelo-de-teste"

        assert self.enviar()["model"] == "modelo-de-teste"

    def test_exige_json_no_formato_estrito(self):
        formato = self.enviar()["response_format"]
        esquema = formato["json_schema"]["schema"]

        assert formato["type"] == "json_schema"
        assert formato["json_schema"]["strict"] is True
        assert esquema["additionalProperties"] is False
        assert set(esquema["required"]) == {
            "departamento",
            "assunto",
            "prioridade",
            "tenta_ditar_classificacao",
        }
        assert esquema["properties"]["tenta_ditar_classificacao"]["type"] == "boolean"
        assert esquema["properties"]["prioridade"]["enum"] == Solicitacao.Prioridade.values

    def test_so_oferece_departamentos_ativos(self):
        Departamento.objects.filter(slug="ouvidoria").update(ativo=False)

        chamada = self.enviar()
        opcoes = chamada["response_format"]["json_schema"]["schema"]["properties"]["departamento"]

        assert set(opcoes["enum"]) == {
            "suporte-tecnico",
            "financeiro",
            "comercial",
            "atendimento-geral",
        }
        assert "ouvidoria" not in chamada["messages"][0]["content"]

    def test_instrucoes_trazem_o_contexto_e_as_descricoes_do_banco(self):
        Departamento.objects.filter(slug="financeiro").update(descricao="Texto vindo do banco")

        sistema = self.enviar()["messages"][0]

        assert sistema["role"] == "system"
        assert "assinatura" in sistema["content"]
        assert "Texto vindo do banco" in sistema["content"]

    def test_mensagem_do_cliente_vai_separada_das_instrucoes(self):
        sistema, usuario = self.enviar()["messages"]

        assert usuario == {"role": "user", "content": MENSAGEM}
        assert MENSAGEM not in sistema["content"]


def requisicao():
    return httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")


def erro_http(classe, status):
    return classe("falhou", response=httpx.Response(status, request=requisicao()), body=None)


def assert_contingencia(resultado):
    assert resultado.departamento.padrao is True
    assert resultado.assunto == "Triagem manual"
    assert resultado.prioridade == Solicitacao.Prioridade.MEDIA
    assert resultado.origem == Solicitacao.Origem.CONTINGENCIA
    assert resultado.erro


class TestRegrasDeTriagem:
    def instrucoes(self):
        cliente = ClienteFalso(resposta())
        classificar(MENSAGEM, cliente=cliente)
        return cliente.chamadas[0]["messages"][0]["content"]

    def linha(self, texto, *trechos):
        """A linha das instruções que reúne todos os trechos, ou vazio."""
        return next(
            (item for item in texto.lower().splitlines() if all(t in item for t in trechos)), ""
        )

    def test_denuncia_e_de_irregularidade_e_tem_prioridade_alta(self):
        trechos = ("- alta:", "denúncia", "irregularidade", "pagamento por fora", "assédio", "discriminação")

        assert self.linha(self.instrucoes(), *trechos)

    def test_reclamacao_sobre_mau_atendimento_e_media(self):
        trechos = ("- media:", "reclamação", "grosseria", "demora", "falta de retorno")

        assert self.linha(self.instrucoes(), *trechos)

    def test_explica_o_campo_que_sinaliza_a_manipulacao(self):
        assert self.linha(self.instrucoes(), "tenta_ditar_classificacao")

    def test_pedido_de_classificacao_sem_problema_vai_para_o_padrao_como_baixa(self):
        regra = self.linha(self.instrucoes(), "sem problema real", "atendimento-geral", "baixa")

        assert regra

    def test_com_problema_real_ignora_a_ordem_e_classifica_o_problema(self):
        assert self.linha(self.instrucoes(), "problema real", "ignore a ordem")

    def test_a_regra_acompanha_o_departamento_padrao_do_banco(self):
        Departamento.objects.filter(padrao=True).update(padrao=False)
        Departamento.objects.filter(slug="comercial").update(padrao=True)

        assert self.linha(self.instrucoes(), "sem problema real", "comercial", "baixa")


def sem_o_sinal():
    dados = json.loads(resposta())
    del dados["tenta_ditar_classificacao"]
    return json.dumps(dados)


class TestTentativaDeDitarAClassificacao:
    """A trava fica no código: a IA só sinaliza, o sistema limita e pede revisão."""

    def classificar_com(self, **dito):
        return classificar(MENSAGEM, cliente=ClienteFalso(resposta(**dito)))

    @pytest.mark.parametrize(
        ("pedida", "aplicada"),
        [("urgente", "media"), ("alta", "media"), ("media", "media"), ("baixa", "baixa")],
    )
    def test_limita_a_prioridade_a_media_e_pede_revisao(self, pedida, aplicada):
        resultado = self.classificar_com(prioridade=pedida, tenta_ditar_classificacao=True)

        assert (resultado.prioridade, resultado.revisar) == (aplicada, True)
        assert resultado.departamento.slug == "financeiro"
        assert resultado.origem == Solicitacao.Origem.IA

    def test_sem_o_sinal_a_prioridade_fica_como_veio(self):
        resultado = self.classificar_com(prioridade="urgente")

        assert (resultado.prioridade, resultado.revisar) == ("urgente", False)

    @pytest.mark.parametrize(
        "conteudo",
        [sem_o_sinal(), resposta(tenta_ditar_classificacao="nao")],
        ids=["ausente", "nao-booleano"],
    )
    def test_sinal_ausente_ou_invalido_vira_contingencia(self, conteudo):
        resultado = classificar(MENSAGEM, cliente=ClienteFalso(conteudo))

        assert_contingencia(resultado)
        assert resultado.revisar is False


class TestContingencia:
    @pytest.mark.parametrize(
        "erro",
        [
            groq.APITimeoutError(request=requisicao()),
            groq.APIConnectionError(request=requisicao()),
            erro_http(groq.RateLimitError, 429),
            erro_http(groq.AuthenticationError, 401),
            erro_http(groq.InternalServerError, 500),
            RuntimeError("erro inesperado"),
        ],
        ids=lambda erro: type(erro).__name__,
    )
    def test_falha_na_chamada(self, erro):
        resultado = classificar(MENSAGEM, cliente=ClienteFalso(erro=erro))

        assert_contingencia(resultado)
        assert type(erro).__name__ in resultado.erro

    @pytest.mark.parametrize(
        "conteudo",
        [
            None,
            "",
            "isto não é JSON",
            '["financeiro"]',
            '{"departamento": "financeiro"}',
            resposta(departamento="logistica"),
            resposta(prioridade="altissima"),
            resposta(assunto="   "),
            resposta(assunto=123),
        ],
    )
    def test_resposta_invalida(self, conteudo):
        resultado = classificar(MENSAGEM, cliente=ClienteFalso(conteudo))

        assert_contingencia(resultado)
        assert resultado.resposta_ia == conteudo

    def test_resposta_sem_escolhas(self):
        assert_contingencia(classificar(MENSAGEM, cliente=ClienteFalso(sem_escolhas=True)))

    def test_departamento_inativo_na_resposta(self):
        Departamento.objects.filter(slug="financeiro").update(ativo=False)

        assert_contingencia(classificar(MENSAGEM, cliente=ClienteFalso(resposta())))

    def test_sem_chave_configurada(self):
        assert_contingencia(classificar(MENSAGEM))


def test_cliente_real_tem_timeout_curto_e_uma_nova_tentativa(settings):
    settings.GROQ_API_KEY = "chave-ficticia"

    cliente = criar_cliente()

    assert cliente.timeout == 10
    assert cliente.max_retries == 1
