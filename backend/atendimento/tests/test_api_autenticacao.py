import pytest
from django.core.management import call_command
from rest_framework.test import APIClient

from atendimento.tests.fabricas import SENHA, administrador, api_de, atendente

pytestmark = pytest.mark.django_db

LOGIN = "/api/auth/token/"
RENOVAR = "/api/auth/refresh/"
EU = "/api/auth/me/"


@pytest.fixture(autouse=True)
def departamentos():
    call_command("seed", verbosity=0)


@pytest.fixture
def ana():
    return atendente("ana", "financeiro")


def entrar(usuario="ana", senha=SENHA, **cabecalhos):
    return APIClient().post(LOGIN, {"username": usuario, "password": senha}, **cabecalhos)


class TestLogin:
    def test_token_da_acesso_a_area_da_equipe(self, ana):
        tokens = entrar().json()
        api = APIClient()
        api.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")

        assert api.get(EU).status_code == 200

    def test_token_pode_ser_renovado(self, ana):
        refresh = entrar().json()["refresh"]

        retorno = APIClient().post(RENOVAR, {"refresh": refresh})

        assert retorno.status_code == 200
        assert retorno.json()["access"]

    def test_senha_errada(self, ana):
        assert entrar(senha="errada").status_code == 401

    def test_usuario_desativado_nao_entra(self, ana):
        ana.is_active = False
        ana.save()

        assert entrar().status_code == 401


class TestLimiteDeTentativas:
    def test_limite_configurado(self, settings):
        assert settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["login_minuto"] == "5/min"

    def test_sexta_tentativa_e_bloqueada_mesmo_com_a_senha_certa(self, ana):
        for _ in range(5):
            assert entrar(senha="errada").status_code == 401

        assert entrar().status_code == 429

    def test_cada_ip_tem_o_proprio_limite(self, ana):
        for _ in range(5):
            entrar(senha="errada", REMOTE_ADDR="10.0.0.1")

        assert entrar(REMOTE_ADDR="10.0.0.2").status_code == 200

    def test_continua_limitando_com_o_redis_fora(self, ana, settings):
        settings.CACHES = {
            **settings.CACHES,
            "default": {**settings.CACHES["default"], "LOCATION": "redis://127.0.0.1:1/0"},
        }
        for _ in range(5):
            entrar(senha="errada")

        assert entrar().status_code == 429


class TestQuemSouEu:
    def test_atendente(self, ana):
        dados = api_de(ana).get(EU).json()

        assert dados["usuario"] == "ana"
        assert dados["admin"] is False
        assert [d["slug"] for d in dados["departamentos"]] == ["financeiro"]

    def test_administrador_recebe_todos_os_departamentos(self):
        dados = api_de(administrador()).get(EU).json()

        assert dados["admin"] is True
        assert len(dados["departamentos"]) == 5

    def test_exige_login(self):
        assert api_de().get(EU).status_code == 401
