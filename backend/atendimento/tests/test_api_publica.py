import pytest
from django.core.management import call_command
from rest_framework.test import APIClient
from rest_framework.throttling import SimpleRateThrottle

from atendimento.models import Solicitacao
from atendimento.tests.dubles import ClienteFalso, resposta

pytestmark = pytest.mark.django_db

URL = "/api/solicitacoes/"
ENTRADA = {
    "nome": "Maria Silva",
    "email": "maria@example.com",
    "telefone": "(83) 99999-0000",
    "mensagem": "Fui cobrado duas vezes na assinatura este mês.",
}


@pytest.fixture(autouse=True)
def departamentos():
    call_command("seed", verbosity=0)


@pytest.fixture
def ia(settings, monkeypatch):
    settings.GROQ_API_KEY = "chave-ficticia"
    cliente = ClienteFalso(resposta())
    monkeypatch.setattr("atendimento.services.classificador.criar_cliente", lambda: cliente)
    return cliente


@pytest.fixture
def api():
    return APIClient()


def enviar(api, extra=None, **cabecalhos):
    return api.post(URL, {**ENTRADA, **(extra or {})}, format="json", **cabecalhos)


class TestRegistro:
    def test_cliente_registra_sem_login_e_recebe_a_resposta(self, api, ia):
        retorno = enviar(api)

        solicitacao = Solicitacao.objects.get()
        assert retorno.status_code == 201
        assert retorno.json() == {
            "protocolo": solicitacao.protocolo,
            "departamento": "Financeiro",
            "departamento_slug": "financeiro",
            "resposta": solicitacao.dados["resposta"],
        }

    def test_ia_indisponivel_ainda_registra(self, api):
        retorno = enviar(api)

        assert retorno.status_code == 201
        assert retorno.json()["departamento"] == "Atendimento Geral"
        assert Solicitacao.objects.get().origem == Solicitacao.Origem.CONTINGENCIA

    def test_token_vencido_nao_impede_o_envio(self, api, ia):
        retorno = enviar(api, HTTP_AUTHORIZATION="Bearer token-invalido")

        assert retorno.status_code == 201

    def test_cliente_nao_define_campos_internos(self, api, ia):
        enviar(api, {"departamento": "comercial", "prioridade": "baixa", "status": "resolvida"})

        solicitacao = Solicitacao.objects.get()
        assert solicitacao.departamento.slug == "financeiro"
        assert solicitacao.prioridade == "alta"
        assert solicitacao.status == "aberta"


class TestValidacao:
    @pytest.mark.parametrize(
        ("extra", "campo"),
        [
            ({"nome": "   "}, "nome"),
            ({"nome": "a" * 121}, "nome"),
            ({"mensagem": ""}, "mensagem"),
            ({"mensagem": "a" * 2001}, "mensagem"),
            ({"email": "maria@"}, "email"),
            ({"telefone": "123"}, "telefone"),
            ({"telefone": "ligue para mim 83999990000"}, "telefone"),
            ({"telefone": "9" * 14}, "telefone"),
            ({"email": "", "telefone": ""}, "non_field_errors"),
        ],
    )
    def test_entrada_invalida(self, api, ia, extra, campo):
        retorno = enviar(api, extra)

        assert retorno.status_code == 400
        assert campo in retorno.json()
        assert not Solicitacao.objects.exists()
        assert ia.chamadas == []

    @pytest.mark.parametrize("omitido", ["email", "telefone"])
    def test_basta_um_contato(self, api, ia, omitido):
        dados = {chave: valor for chave, valor in ENTRADA.items() if chave != omitido}

        assert api.post(URL, dados, format="json").status_code == 201

    @pytest.mark.parametrize(
        ("digitado", "salvo"),
        [("(83) 99999-0000", "83999990000"), ("+55 83 3222-0000", "558332220000")],
    )
    def test_telefone_e_salvo_so_com_digitos(self, api, ia, digitado, salvo):
        enviar(api, {"telefone": digitado})

        assert Solicitacao.objects.get().telefone == salvo


@pytest.fixture
def relogio(monkeypatch):
    agora = [1_000_000.0]
    monkeypatch.setattr(SimpleRateThrottle, "timer", lambda *_: agora[0])
    return agora


class TestRateLimit:
    def test_limites_configurados(self, settings):
        limites = settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]

        assert (limites["chat_minuto"], limites["chat_hora"]) == ("5/min", "30/hour")

    def test_sexto_envio_no_mesmo_minuto_e_bloqueado(self, api, ia, relogio):
        for _ in range(5):
            assert enviar(api).status_code == 201

        bloqueado = enviar(api)

        assert bloqueado.status_code == 429
        assert int(bloqueado.headers["Retry-After"]) == 60
        assert Solicitacao.objects.count() == 5
        assert len(ia.chamadas) == 5

    def test_libera_depois_de_um_minuto(self, api, ia, relogio):
        for _ in range(5):
            enviar(api)
        relogio[0] += 61

        assert enviar(api).status_code == 201

    def test_limite_por_hora(self, api, ia, relogio):
        for _ in range(30):
            assert enviar(api).status_code == 201
            relogio[0] += 61

        assert enviar(api).status_code == 429

    def test_tentativas_invalidas_tambem_contam(self, api, relogio):
        for _ in range(5):
            enviar(api, {"mensagem": ""})

        assert enviar(api).status_code == 429

    def test_cada_ip_tem_o_proprio_limite(self, api, ia, relogio):
        for _ in range(5):
            enviar(api, REMOTE_ADDR="10.0.0.1")

        assert enviar(api, REMOTE_ADDR="10.0.0.2").status_code == 201

    def test_sem_proxy_o_cabecalho_forjado_e_ignorado(self, api, ia, relogio, settings):
        settings.REST_FRAMEWORK = {**settings.REST_FRAMEWORK, "NUM_PROXIES": 0}
        for numero in range(5):
            enviar(api, HTTP_X_FORWARDED_FOR=f"1.1.1.{numero}")

        assert enviar(api, HTTP_X_FORWARDED_FOR="2.2.2.2").status_code == 429

    def test_atras_do_proxy_usa_o_ip_real_do_cliente(self, api, ia, relogio, settings):
        settings.REST_FRAMEWORK = {**settings.REST_FRAMEWORK, "NUM_PROXIES": 1}
        for numero in range(5):
            # O proxy acrescenta o IP real no fim; o começo é o que o cliente quiser forjar
            enviar(api, HTTP_X_FORWARDED_FOR=f"1.1.1.{numero}, 200.0.0.1")

        mesmo_cliente = enviar(api, HTTP_X_FORWARDED_FOR="9.9.9.9, 200.0.0.1")
        outro_cliente = enviar(api, HTTP_X_FORWARDED_FOR="200.0.0.2")

        assert mesmo_cliente.status_code == 429
        assert outro_cliente.status_code == 201
