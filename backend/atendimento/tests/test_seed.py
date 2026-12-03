import pytest
from django.core.management import call_command

from atendimento.models import Departamento

pytestmark = pytest.mark.django_db

# Slugs podem ser alterados para se encaixar na estrutura do cliente.
SLUGS = {"suporte-tecnico", "financeiro", "comercial", "logistica", "atendimento-geral", "ouvidoria"}


def test_seed_cria_os_departamentos():
    call_command("seed")

    assert set(Departamento.objects.values_list("slug", flat=True)) == SLUGS
    assert Departamento.objects.get(padrao=True).slug == "atendimento-geral"


def test_todo_departamento_tem_descricao_para_orientar_a_ia():
    call_command("seed")

    assert not Departamento.objects.filter(descricao="").exists()


def test_seed_pode_ser_executado_mais_de_uma_vez():
    call_command("seed")
    call_command("seed")

    assert Departamento.objects.count() == len(SLUGS)


def test_seed_nao_sobrescreve_alteracoes_feitas_pela_equipe():
    call_command("seed")
    Departamento.objects.filter(slug="financeiro").update(descricao="Texto da equipe", ativo=False)

    call_command("seed")

    financeiro = Departamento.objects.get(slug="financeiro")
    assert (financeiro.descricao, financeiro.ativo) == ("Texto da equipe", False)
