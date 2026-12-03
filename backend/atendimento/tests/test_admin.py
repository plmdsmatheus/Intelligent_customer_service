import pytest
from django.core.management import call_command

from atendimento.models import Departamento, Solicitacao
from atendimento.tests.fabricas import atendente, departamento, solicitacao

pytestmark = pytest.mark.django_db

BASE = "/admin/atendimento"


@pytest.fixture(autouse=True)
def departamentos():
    call_command("seed", verbosity=0)


def editar_departamento(cliente, item, **extra):
    dados = {"nome": item.nome, "slug": item.slug, "descricao": item.descricao, "ativo": "on"}
    dados.update(extra)
    dados = {chave: valor for chave, valor in dados.items() if valor is not None}
    return cliente.post(f"{BASE}/departamento/{item.pk}/change/", dados)


def editar_solicitacao(cliente, item, **extra):
    dados = {
        "departamento": item.departamento_id,
        "prioridade": item.prioridade,
        "status": item.status,
    }
    dados.update(extra)
    return cliente.post(f"{BASE}/solicitacao/{item.pk}/change/", dados)


@pytest.mark.parametrize("modelo", ["departamento", "solicitacao", "perfilatendente"])
def test_listagens_disponiveis(admin_client, modelo):
    assert admin_client.get(f"{BASE}/{modelo}/").status_code == 200


def test_atendente_nao_acessa_o_admin(client):
    client.force_login(atendente("ana", "financeiro"))

    assert client.get(f"{BASE}/solicitacao/").status_code == 302


def test_perfil_e_editado_junto_com_o_usuario(admin_client):
    usuario = atendente("ana", "financeiro")

    pagina = admin_client.get(f"/admin/auth/user/{usuario.pk}/change/")

    assert b"perfil_atendente-TOTAL_FORMS" in pagina.content


class TestDepartamentos:
    def test_cadastrar_novo(self, admin_client):
        retorno = admin_client.post(
            f"{BASE}/departamento/add/",
            {"nome": "Retenção", "slug": "retencao", "descricao": "Retenção", "ativo": "on"},
        )

        assert retorno.status_code == 302
        assert Departamento.objects.get(slug="retencao").padrao is False

    def test_marcacao_de_padrao_nao_e_alteravel(self, admin_client):
        geral = departamento("atendimento-geral")
        financeiro = departamento("financeiro")

        editar_departamento(admin_client, geral)
        editar_departamento(admin_client, financeiro, padrao="on")

        assert list(Departamento.objects.filter(padrao=True)) == [geral]

    def test_desativar_o_padrao_mostra_erro_no_formulario(self, admin_client):
        geral = departamento("atendimento-geral")

        retorno = editar_departamento(admin_client, geral, ativo=None)

        assert retorno.status_code == 200
        assert retorno.context["adminform"].form.errors
        geral.refresh_from_db()
        assert geral.ativo is True

    def test_padrao_nao_oferece_exclusao(self, admin_client):
        geral = departamento("atendimento-geral")

        assert admin_client.get(f"{BASE}/departamento/{geral.pk}/delete/").status_code == 403

    def test_exclusao_em_lote_nao_quebra_nem_apaga_o_padrao(self, admin_client):
        geral = departamento("atendimento-geral")

        retorno = admin_client.post(
            f"{BASE}/departamento/",
            {"action": "delete_selected", "_selected_action": [geral.pk], "post": "yes"},
        )

        assert retorno.status_code in (200, 302)
        assert Departamento.objects.filter(pk=geral.pk).exists()


class TestSolicitacoes:
    def test_filtros_e_busca(self, admin_client):
        alvo = solicitacao("comercial", prioridade="urgente")
        outra = solicitacao("financeiro")
        url = f"{BASE}/solicitacao/"

        for parametros in [
            {"departamento__id__exact": alvo.departamento_id},
            {"prioridade__exact": "urgente"},
            {"q": alvo.protocolo},
        ]:
            pagina = admin_client.get(url, parametros)
            assert pagina.status_code == 200
            assert alvo.protocolo.encode() in pagina.content
            assert outra.protocolo.encode() not in pagina.content

    def test_nao_se_cria_solicitacao_pelo_admin(self, admin_client):
        assert admin_client.get(f"{BASE}/solicitacao/add/").status_code == 403

    def test_alteracao_entra_no_historico(self, admin_client):
        item = solicitacao()
        comercial = departamento("comercial")

        retorno = editar_solicitacao(admin_client, item, departamento=comercial.pk)

        item.refresh_from_db()
        assert retorno.status_code == 302
        assert (item.departamento, item.origem) == (comercial, Solicitacao.Origem.MANUAL)
        [registro] = item.dados["historico"]
        assert registro["usuario"] == "admin"
        assert registro["alteracoes"]["departamento"] == {"de": "financeiro", "para": "comercial"}

    def test_dados_do_cliente_sao_somente_leitura(self, admin_client):
        item = solicitacao()

        editar_solicitacao(admin_client, item, mensagem="adulterada", protocolo="X")

        item.refresh_from_db()
        assert item.mensagem == "Fui cobrado duas vezes."
        assert item.protocolo.startswith("ATD-")

    def test_nao_transfere_para_departamento_inativo(self, admin_client):
        item = solicitacao()
        comercial = departamento("comercial")
        Departamento.objects.filter(pk=comercial.pk).update(ativo=False)

        retorno = editar_solicitacao(admin_client, item, departamento=comercial.pk)

        item.refresh_from_db()
        assert retorno.status_code == 200
        assert item.departamento.slug == "financeiro"

    def test_continua_editavel_se_o_departamento_atual_for_desativado(self, admin_client):
        item = solicitacao()
        Departamento.objects.filter(pk=item.departamento_id).update(ativo=False)

        retorno = editar_solicitacao(admin_client, item, status="resolvida")

        item.refresh_from_db()
        assert (retorno.status_code, item.status) == (302, "resolvida")
