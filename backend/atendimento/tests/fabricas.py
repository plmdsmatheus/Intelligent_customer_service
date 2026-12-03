from itertools import count

from django.contrib.auth.models import User
from rest_framework.test import APIClient

from atendimento.models import Departamento, PerfilAtendente, Solicitacao

SENHA = "senha-de-teste-123"
_sequencia = count(1)


def departamento(slug):
    return Departamento.objects.get(slug=slug)


def atendente(usuario, *slugs):
    novo = User.objects.create_user(usuario, password=SENHA)
    perfil = PerfilAtendente.objects.create(usuario=novo)
    perfil.departamentos.set(Departamento.objects.filter(slug__in=slugs))
    return novo


def administrador():
    return User.objects.create_superuser("admin", password=SENHA)


def solicitacao(slug="financeiro", **extra):
    numero = next(_sequencia)
    campos = {
        "protocolo": f"ATD-20261203-{numero:06d}",
        "nome": f"Cliente {numero}",
        "email": f"cliente{numero}@example.com",
        "mensagem": "Fui cobrado duas vezes.",
        "assunto": "Cobrança duplicada",
        "departamento": departamento(slug),
        "dados": {"historico": []},
    }
    campos.update(extra)
    return Solicitacao.objects.create(**campos)


def api_de(usuario=None):
    api = APIClient()
    if usuario:
        api.force_authenticate(usuario)
    return api
