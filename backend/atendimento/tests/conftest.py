import os

import pytest
import redis
from django.core.cache import caches

# Banco 15 do Redis: os testes nunca apagam os contadores do ambiente de desenvolvimento
REDIS_TESTE = os.environ.get("REDIS_URL", "redis://localhost:6380/0").rsplit("/", 1)[0] + "/15"


@pytest.fixture(autouse=True)
def sem_chave_real(settings):
    """Nenhum teste pode chamar a Groq de verdade (nem gastar a cota)."""
    settings.GROQ_API_KEY = ""


@pytest.fixture(autouse=True)
def cache_limpo(settings):
    """Os contadores do rate limit ficam no cache e não podem vazar entre testes."""
    settings.CACHES = {
        nome: {**config, "LOCATION": REDIS_TESTE} if "Redis" in config["BACKEND"] else config
        for nome, config in settings.CACHES.items()
    }
    redis.from_url(REDIS_TESTE).flushdb()
    for nome in settings.CACHES:
        caches[nome].clear()
