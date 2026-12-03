import json
from types import SimpleNamespace

import groq
import httpx
import pytest
from django.core.management import call_command

from atendimento.models import Departamento, Solicitacao
from atendimento.services.classificador import classificar, criar_cliente

pytestmark = pytest.mark.django_db

MENSAGEM = "Fui cobrado duas vezes na assinatura este mês."


@pytest.fixture(autouse=True)
def departamentos():
    call_command("seed", verbosity=0)


class ClienteFalso:
    """Imita a parte do SDK da Groq que o serviço usa: chat.completions.create()."""

    def __init__(self, conteudo=None, erro=None, sem_escolhas=False):
        self.conteudo = conteudo
        self.erro = erro
        self.sem_escolhas = sem_escolhas
        self.chamadas = []
        self.chat = SimpleNamespace(completions=SimpleNamespace(create=self._create))

    def _create(self, **kwargs):
        self.chamadas.append(kwargs)
        if self.erro:
            raise self.erro
        escolha = SimpleNamespace(message=SimpleNamespace(content=self.conteudo))
        return SimpleNamespace(choices=[] if self.sem_escolhas else [escolha])


def resposta(**extra):
    dados = {"departamento": "financeiro", "assunto": "Cobrança duplicada", "prioridade": "alta"}
    dados.update(extra)
    return json.dumps(dados)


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
        assert set(esquema["required"]) == {"departamento", "assunto", "prioridade"}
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
