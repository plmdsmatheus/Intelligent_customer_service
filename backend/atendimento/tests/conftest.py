import pytest


@pytest.fixture(autouse=True)
def sem_chave_real(settings):
    """Nenhum teste pode chamar a Groq de verdade (nem gastar a cota)."""
    settings.GROQ_API_KEY = ""
