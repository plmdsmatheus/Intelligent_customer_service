import pytest
from django.contrib.auth.models import User
from django.core.management import CommandError, call_command
from rest_framework.test import APIClient

from atendimento.models import Departamento

pytestmark = pytest.mark.django_db

SLUGS = ["suporte-tecnico", "financeiro", "comercial", "ouvidoria", "atendimento-geral"]


@pytest.fixture
def desenvolvimento(settings):
    settings.DEBUG = True


def semear_demo():
    call_command("seed", "--demo", verbosity=0)


def test_seed_comum_nao_cria_usuarios(desenvolvimento):
    call_command("seed", verbosity=0)

    assert not User.objects.exists()


@pytest.mark.parametrize("slug", SLUGS)
def test_cria_um_atendente_por_departamento(desenvolvimento, slug):
    semear_demo()

    usuario = User.objects.get(username=slug)
    assert usuario.check_password(f"{slug}2026$")
    assert [d.slug for d in usuario.perfil_atendente.departamentos.all()] == [slug]
    assert (usuario.is_staff, usuario.is_superuser) == (False, False)


def test_nao_cria_administrador(desenvolvimento):
    semear_demo()

    assert User.objects.count() == len(SLUGS)
    assert not User.objects.filter(is_superuser=True).exists()


def test_atendente_de_demonstracao_consegue_entrar(desenvolvimento):
    semear_demo()

    retorno = APIClient().post(
        "/api/auth/token/", {"username": "financeiro", "password": "financeiro2026$"}
    )

    assert retorno.status_code == 200


def test_recusa_fora_do_desenvolvimento(settings):
    settings.DEBUG = False

    with pytest.raises(CommandError):
        semear_demo()

    assert not User.objects.exists()
    assert not Departamento.objects.exists()


def test_repetir_nao_sobrescreve_usuario_existente(desenvolvimento):
    semear_demo()
    usuario = User.objects.get(username="financeiro")
    usuario.set_password("outra-senha-escolhida")
    usuario.save()
    usuario.perfil_atendente.departamentos.add(Departamento.objects.get(slug="comercial"))

    semear_demo()

    usuario.refresh_from_db()
    assert usuario.check_password("outra-senha-escolhida")
    assert usuario.perfil_atendente.departamentos.count() == 2
    assert User.objects.count() == len(SLUGS)
