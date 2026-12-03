import pytest
from django.core.cache import cache


@pytest.fixture(autouse=True)
def sem_chave_real(settings):
    """Nenhum teste pode chamar a Groq de verdade (nem gastar a cota)."""
    settings.GROQ_API_KEY = ""


@pytest.fixture(autouse=True)
def cache_limpo():
    """Os contadores do rate limit ficam no cache e não podem vazar entre testes."""
    cache.clear()
