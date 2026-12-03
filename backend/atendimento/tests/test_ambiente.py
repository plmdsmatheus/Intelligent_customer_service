import pytest
from django.db import connection


@pytest.mark.django_db
def test_testes_rodam_contra_postgresql():
    assert connection.vendor == "postgresql"


def test_documentacao_da_api_e_publica(client):
    assert client.get("/api/docs/").status_code == 200


def test_esquema_openapi_e_gerado(client):
    retorno = client.get("/api/schema/")

    assert retorno.status_code == 200
    assert b"/api/solicitacoes/{id}/" in retorno.content
