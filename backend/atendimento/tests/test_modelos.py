import pytest
from django.contrib.auth.models import User
from django.db import IntegrityError, connection
from django.db.models import ProtectedError

from atendimento.models import Departamento, PerfilAtendente, Solicitacao

pytestmark = pytest.mark.django_db


@pytest.fixture
def geral():
    return Departamento.objects.create(nome="Atendimento Geral", slug="geral", padrao=True)


@pytest.fixture
def financeiro():
    return Departamento.objects.create(nome="Financeiro", slug="financeiro")


def criar_solicitacao(departamento, **extra):
    campos = {
        "protocolo": "ATD-20261203-ABC123",
        "nome": "Maria",
        "email": "maria@example.com",
        "mensagem": "Meu sistema não está funcionando, preciso de ajuda.",
        "assunto": "Erro no Sistema.",
        "departamento": departamento,
    }
    campos.update(extra)
    return Solicitacao.objects.create(**campos)


class TestDepartamento:
    def test_nasce_ativo_e_nao_padrao(self, financeiro):
        assert financeiro.ativo is True
        assert financeiro.padrao is False
        assert str(financeiro) == "Financeiro"

    def test_slug_e_unico(self, financeiro):
        with pytest.raises(IntegrityError):
            Departamento.objects.create(nome="Outro", slug="financeiro")

    def test_so_existe_um_departamento_padrao(self, geral):
        with pytest.raises(IntegrityError):
            Departamento.objects.create(nome="Outro", slug="outro", padrao=True)

    def test_departamento_padrao_nao_pode_ficar_inativo(self, geral):
        geral.ativo = False
        with pytest.raises(IntegrityError):
            geral.save()

    def test_departamento_padrao_nao_pode_ser_excluido(self, geral):
        with pytest.raises(ProtectedError):
            geral.delete()

    def test_departamento_padrao_nao_pode_ser_excluido_em_lote(self, geral):
        with pytest.raises(ProtectedError):
            Departamento.objects.all().delete()

    def test_departamento_com_solicitacao_nao_pode_ser_excluido(self, financeiro):
        criar_solicitacao(financeiro)
        with pytest.raises(ProtectedError):
            financeiro.delete()


class TestSolicitacao:
    def test_valores_iniciais(self, financeiro):
        solicitacao = criar_solicitacao(financeiro)

        assert solicitacao.status == Solicitacao.Status.ABERTA
        assert solicitacao.prioridade == Solicitacao.Prioridade.MEDIA
        assert solicitacao.origem == Solicitacao.Origem.IA
        assert solicitacao.dados == {}
        assert solicitacao.criado_em is not None
        assert str(solicitacao) == "ATD-20261203-ABC123"

    def test_prioridades_disponiveis(self):
        assert Solicitacao.Prioridade.values == ["baixa", "media", "alta", "urgente"]

    def test_status_disponiveis(self):
        assert Solicitacao.Status.values == ["aberta", "em_andamento", "resolvida"]

    def test_origens_da_classificacao(self):
        assert Solicitacao.Origem.values == ["ia", "contingencia", "manual"]

    def test_protocolo_e_unico(self, financeiro):
        criar_solicitacao(financeiro)
        with pytest.raises(IntegrityError):
            criar_solicitacao(financeiro)

    def test_aceita_somente_telefone(self, financeiro):
        solicitacao = criar_solicitacao(financeiro, email="", telefone="83999990000")
        assert solicitacao.pk is not None

    def test_exige_email_ou_telefone(self, financeiro):
        with pytest.raises(IntegrityError):
            criar_solicitacao(financeiro, email="", telefone="")

    def test_dados_sao_gravados_como_jsonb(self, financeiro):
        solicitacao = criar_solicitacao(financeiro, dados={"classificacao": {"modelo": "x"}})

        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT pg_typeof(dados)::text, dados->'classificacao'->>'modelo' "
                "FROM atendimento_solicitacao WHERE id = %s",
                [solicitacao.pk],
            )
            assert cursor.fetchone() == ("jsonb", "x")


class TestPerfilAtendente:
    def test_atendente_pode_ter_varios_departamentos(self, geral, financeiro):
        usuario = User.objects.create_user("ana")
        perfil = PerfilAtendente.objects.create(usuario=usuario)
        perfil.departamentos.add(geral, financeiro)

        assert usuario.perfil_atendente.departamentos.count() == 2
