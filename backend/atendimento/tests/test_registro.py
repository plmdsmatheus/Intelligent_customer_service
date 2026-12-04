import re
from datetime import UTC, datetime

import groq
import httpx
import pytest
from django.core.management import call_command
from django.db import connection

from atendimento.models import Solicitacao
from atendimento.services import registro
from atendimento.services.registro import registrar
from atendimento.tests.dubles import ClienteFalso, resposta

pytestmark = pytest.mark.django_db

ENTRADA = {
    "nome": "Maria Silva",
    "email": "maria@example.com",
    "telefone": "83999990000",
    "mensagem": "Fui cobrado duas vezes na assinatura este mês.",
}


@pytest.fixture(autouse=True)
def departamentos():
    call_command("seed", verbosity=0)


def registrar_exemplo(cliente=None, **extra):
    return registrar(**{**ENTRADA, **extra}, cliente=cliente or ClienteFalso(resposta()))


class TestGravacao:
    def test_grava_a_solicitacao_classificada(self):
        solicitacao = registrar_exemplo()

        salva = Solicitacao.objects.get(pk=solicitacao.pk)
        assert salva.nome == "Maria Silva"
        assert salva.email == "maria@example.com"
        assert salva.telefone == "83999990000"
        assert salva.mensagem == ENTRADA["mensagem"]
        assert salva.departamento.slug == "financeiro"
        assert salva.assunto == "Cobrança duplicada"
        assert salva.prioridade == Solicitacao.Prioridade.ALTA
        assert salva.status == Solicitacao.Status.ABERTA
        assert salva.origem == Solicitacao.Origem.IA

    def test_remove_espacos_das_pontas(self):
        solicitacao = registrar_exemplo(nome="  Maria  ", email=" maria@example.com ")

        assert (solicitacao.nome, solicitacao.email) == ("Maria", "maria@example.com")

    @pytest.mark.parametrize("campo", ["email", "telefone"])
    def test_basta_um_contato(self, campo):
        assert registrar_exemplo(**{campo: ""}).pk is not None

    @pytest.mark.parametrize(
        "invalido",
        [{"email": "", "telefone": "  "}, {"nome": "  "}, {"mensagem": " \n "}],
        ids=["sem-contato", "sem-nome", "sem-mensagem"],
    )
    def test_entrada_incompleta_nao_gasta_a_cota_da_ia(self, invalido):
        cliente = ClienteFalso(resposta())

        with pytest.raises(ValueError):
            registrar_exemplo(cliente, **invalido)

        assert cliente.chamadas == []
        assert not Solicitacao.objects.exists()


class TestProtocolo:
    def test_formato(self):
        assert re.fullmatch(r"ATD-\d{8}-[A-Z0-9]{6}", registrar_exemplo().protocolo)

    def test_usa_a_data_local(self, monkeypatch):
        # 01h UTC do dia 4 ainda é dia 3 em Fortaleza
        agora = datetime(2026, 12, 4, 1, 0, tzinfo=UTC)
        monkeypatch.setattr("django.utils.timezone.now", lambda: agora)

        assert registrar_exemplo().protocolo.startswith("ATD-20261203-")

    def test_gera_outro_quando_ja_existe(self, monkeypatch):
        sufixos = iter(["AAAAAA", "AAAAAA", "BBBBBB"])
        monkeypatch.setattr(registro, "gerar_sufixo", lambda: next(sufixos))

        primeira = registrar_exemplo()
        segunda = registrar_exemplo()

        assert primeira.protocolo.endswith("AAAAAA")
        assert segunda.protocolo.endswith("BBBBBB")


class TestRespostaAoCliente:
    def test_informa_protocolo_e_departamento(self):
        solicitacao = registrar_exemplo()

        assert solicitacao.dados["resposta"] == (
            f"Olá, Maria Silva! Sua solicitação foi registrada sob o protocolo "
            f"{solicitacao.protocolo}. O departamento Financeiro entrará em contato "
            f"para resolver sua solicitação."
        )


class TestDadosEmJson:
    def test_guarda_a_entrada_e_a_classificacao(self, settings):
        dados = Solicitacao.objects.get(pk=registrar_exemplo().pk).dados

        assert set(dados) == {"entrada", "classificacao", "resposta", "historico"}
        assert dados["entrada"] == ENTRADA
        assert dados["historico"] == []
        tempo = dados["classificacao"].pop("tempo_ms")
        assert tempo >= 0
        assert dados["classificacao"] == {
            "departamento": "financeiro",
            "assunto": "Cobrança duplicada",
            "prioridade": "alta",
            "origem": "ia",
            "revisar": False,
            "modelo": settings.GROQ_MODEL,
            "resposta_ia": resposta(),
            "erro": None,
        }

    def test_dados_de_contato_nao_sao_enviados_para_a_ia(self):
        cliente = ClienteFalso(resposta())

        registrar_exemplo(cliente)

        enviado = str(cliente.chamadas[0])
        for dado in (ENTRADA["nome"], ENTRADA["email"], ENTRADA["telefone"]):
            assert dado not in enviado


def test_falha_da_ia_nao_perde_a_solicitacao():
    erro = groq.APIConnectionError(request=httpx.Request("POST", "https://api.groq.com"))

    solicitacao = registrar_exemplo(ClienteFalso(erro=erro))

    assert solicitacao.departamento.slug == "atendimento-geral"
    assert solicitacao.origem == Solicitacao.Origem.CONTINGENCIA
    assert "APIConnectionError" in solicitacao.dados["classificacao"]["erro"]
    assert "departamento Atendimento Geral" in solicitacao.dados["resposta"]


class Interrupcao(BaseException):
    """Simula o processo sendo encerrado: não é capturada pela contingência."""


# transaction=True: sem a transação que envolve cada teste, dá para provar que houve commit
@pytest.mark.django_db(transaction=True)
class TestGravaAntesDeChamarAIa:
    def test_solicitacao_ja_esta_confirmada_no_banco_durante_a_chamada(self):
        durante = {}

        def espiar():
            salva = Solicitacao.objects.select_related("departamento").get()
            durante.update(
                em_transacao=connection.in_atomic_block,
                departamento=salva.departamento.slug,
                assunto=salva.assunto,
                prioridade=salva.prioridade,
                origem=salva.origem,
                entrada=salva.dados["entrada"],
            )

        registrar_exemplo(ClienteFalso(resposta(), ao_chamar=espiar))

        assert durante == {
            "em_transacao": False,
            "departamento": "atendimento-geral",
            "assunto": "Triagem manual",
            "prioridade": "media",
            "origem": "contingencia",
            "entrada": ENTRADA,
        }

    def test_mensagem_sobrevive_se_o_processo_morrer_durante_a_chamada(self):
        with pytest.raises(Interrupcao):
            registrar_exemplo(ClienteFalso(erro=Interrupcao()))

        salva = Solicitacao.objects.get()
        assert salva.mensagem == ENTRADA["mensagem"]
        assert salva.origem == Solicitacao.Origem.CONTINGENCIA
        assert salva.protocolo in salva.dados["resposta"]
        assert "departamento Atendimento Geral" in salva.dados["resposta"]

    def test_a_classificacao_atualiza_o_mesmo_registro(self):
        solicitacao = registrar_exemplo()

        salva = Solicitacao.objects.get()
        assert salva.pk == solicitacao.pk
        assert salva.protocolo == solicitacao.protocolo
        assert salva.departamento.slug == "financeiro"
        assert salva.origem == Solicitacao.Origem.IA
        assert "departamento Financeiro" in salva.dados["resposta"]


class TestRevisao:
    def test_tentativa_de_ditar_a_classificacao_fica_marcada(self):
        cliente = ClienteFalso(resposta(prioridade="urgente", tenta_ditar_classificacao=True))

        item = Solicitacao.objects.get(pk=registrar_exemplo(cliente).pk)

        assert (item.revisar, item.prioridade) == (True, "media")
        assert item.dados["classificacao"]["revisar"] is True

    def test_classificacao_comum_nao_e_marcada(self):
        item = Solicitacao.objects.get(pk=registrar_exemplo().pk)

        assert item.revisar is False
        assert item.dados["classificacao"]["revisar"] is False

    def test_contingencia_nao_e_marcada(self):
        item = registrar_exemplo(ClienteFalso(erro=TimeoutError("lento")))

        assert Solicitacao.objects.get(pk=item.pk).revisar is False
