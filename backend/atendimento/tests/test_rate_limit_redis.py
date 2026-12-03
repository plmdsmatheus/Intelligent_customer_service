import logging

import pytest
import redis
from django.core.management import call_command
from rest_framework.test import APIClient

from atendimento.models import Solicitacao
from atendimento.tests.conftest import REDIS_TESTE

pytestmark = pytest.mark.django_db

URL = "/api/solicitacoes/"
ENTRADA = {"nome": "Maria", "email": "maria@example.com", "mensagem": "Não consigo entrar."}
REDIS_INACESSIVEL = "redis://127.0.0.1:1/0"
BACKEND_REDIS = "django.core.cache.backends.redis.RedisCache"


@pytest.fixture(autouse=True)
def departamentos():
    call_command("seed", verbosity=0)


def enviar():
    return APIClient().post(URL, ENTRADA, format="json")


def apontar_redis_para(settings, endereco):
    atual = settings.CACHES["default"]
    settings.CACHES = {
        **settings.CACHES,
        "default": {**atual, "BACKEND": BACKEND_REDIS, "LOCATION": endereco},
    }


class TestContadoresNoRedis:
    def test_cache_padrao_e_o_redis_com_timeout_curto(self, settings):
        config = settings.CACHES["default"]

        assert config["BACKEND"] == BACKEND_REDIS
        # Um Redis travado não pode segurar o cliente no chat
        assert 0 < config["OPTIONS"]["socket_connect_timeout"] <= 1
        assert 0 < config["OPTIONS"]["socket_timeout"] <= 1

    def test_contadores_ficam_fora_do_processo_e_expiram(self):
        enviar()

        servidor = redis.from_url(REDIS_TESTE)
        for escopo, validade in [("chat_minuto", 60), ("chat_hora", 3600)]:
            [chave] = servidor.keys(f"*{escopo}*")
            assert 0 < servidor.ttl(chave) <= validade


class TestRedisForaDoAr:
    def test_mensagem_continua_sendo_registrada(self, settings):
        apontar_redis_para(settings, REDIS_INACESSIVEL)

        assert enviar().status_code == 201
        assert Solicitacao.objects.count() == 1

    def test_limite_continua_valendo_em_memoria(self, settings):
        apontar_redis_para(settings, REDIS_INACESSIVEL)
        for _ in range(5):
            assert enviar().status_code == 201

        bloqueado = enviar()

        assert bloqueado.status_code == 429
        assert "Retry-After" in bloqueado.headers
        assert Solicitacao.objects.count() == 5

    def test_queda_e_registrada_no_log(self, settings, caplog):
        apontar_redis_para(settings, REDIS_INACESSIVEL)

        with caplog.at_level(logging.WARNING, logger="atendimento"):
            enviar()

        assert "Redis indisponível" in caplog.text

    def test_volta_a_usar_o_redis_quando_ele_retorna(self, settings):
        apontar_redis_para(settings, REDIS_INACESSIVEL)
        enviar()
        apontar_redis_para(settings, REDIS_TESTE)

        enviar()

        assert redis.from_url(REDIS_TESTE).keys("*chat_minuto*")
