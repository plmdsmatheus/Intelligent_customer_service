"""Registra a solicitação de um cliente e monta a resposta padrão.

A mensagem é gravada em contingência *antes* da chamada à IA: se o processo morrer
durante a espera, ela continua no banco para triagem manual.
"""

import secrets
import string

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone

from atendimento.models import Departamento, Solicitacao
from atendimento.services.classificador import ASSUNTO_CONTINGENCIA, classificar

CARACTERES_PROTOCOLO = string.ascii_uppercase + string.digits
TENTATIVAS_PROTOCOLO = 5

RESPOSTA_PADRAO = (
    "Olá, {nome}! Sua solicitação foi registrada sob o protocolo {protocolo}. "
    "O departamento {departamento} entrará em contato para resolver sua solicitação."
)


def gerar_sufixo():
    return "".join(secrets.choice(CARACTERES_PROTOCOLO) for _ in range(6))


def registrar(nome, mensagem, email="", telefone="", cliente=None):
    entrada = {
        "nome": nome.strip(),
        "email": email.strip(),
        "telefone": telefone.strip(),
        "mensagem": mensagem.strip(),
    }
    if not entrada["nome"] or not entrada["mensagem"]:
        raise ValueError("Nome e mensagem são obrigatórios.")
    if not entrada["email"] and not entrada["telefone"]:
        raise ValueError("Informe um e-mail ou um telefone.")

    solicitacao = _gravar_em_contingencia(entrada)

    # Fora de transação: a linha já está confirmada enquanto esperamos a IA
    resultado = classificar(entrada["mensagem"], cliente=cliente)
    return _concluir(solicitacao.pk, resultado)


@transaction.atomic
def _concluir(solicitacao_id, resultado):
    """Aplica o resultado da IA sobre a versão atual da linha, que a equipe pode ter alterado."""
    solicitacao = Solicitacao.objects.select_for_update().get(pk=solicitacao_id)
    sugestao = {
        "departamento": resultado.departamento,
        "assunto": resultado.assunto,
        "prioridade": resultado.prioridade,
        "origem": resultado.origem,
        "revisar": resultado.revisar,
    }
    # Correção feita pela equipe durante a chamada prevalece; a sugestão fica só no JSON
    if solicitacao.origem != Solicitacao.Origem.MANUAL:
        _aplicar(solicitacao, **sugestao)
    _anotar_classificacao(
        solicitacao,
        **sugestao,
        modelo=resultado.modelo,
        tempo_ms=resultado.tempo_ms,
        resposta_ia=resultado.resposta_ia,
        erro=resultado.erro,
    )
    _montar_resposta(solicitacao)
    # status fica de fora: a IA nunca o altera
    solicitacao.save(
        update_fields=[
            "departamento",
            "assunto",
            "prioridade",
            "origem",
            "revisar",
            "dados",
            "atualizado_em",
        ]
    )
    return solicitacao


def _gravar_em_contingencia(entrada):
    padrao = Departamento.objects.get(padrao=True)

    for tentativa in range(1, TENTATIVAS_PROTOCOLO + 1):
        data = timezone.localdate().strftime("%Y%m%d")
        solicitacao = Solicitacao(
            protocolo=f"ATD-{data}-{gerar_sufixo()}",
            dados={"entrada": entrada, "historico": []},
            **entrada,
        )
        contingencia = {
            "departamento": padrao,
            "assunto": ASSUNTO_CONTINGENCIA,
            "prioridade": Solicitacao.Prioridade.MEDIA,
            "origem": Solicitacao.Origem.CONTINGENCIA,
            "revisar": False,
        }
        _aplicar(solicitacao, **contingencia)
        _anotar_classificacao(
            solicitacao,
            **contingencia,
            modelo=settings.GROQ_MODEL,
            tempo_ms=None,
            resposta_ia=None,
            erro="Classificação não concluída",
        )
        _montar_resposta(solicitacao)
        try:
            # Savepoint: uma colisão de protocolo não invalida uma transação externa
            with transaction.atomic():
                solicitacao.save(force_insert=True)
            return solicitacao
        except IntegrityError:
            colidiu = Solicitacao.objects.filter(protocolo=solicitacao.protocolo).exists()
            if not colidiu or tentativa == TENTATIVAS_PROTOCOLO:
                raise


def _aplicar(solicitacao, *, departamento, assunto, prioridade, origem, revisar):
    solicitacao.departamento = departamento
    solicitacao.assunto = assunto
    solicitacao.prioridade = prioridade
    solicitacao.origem = origem
    solicitacao.revisar = revisar


def _anotar_classificacao(solicitacao, *, departamento, prioridade, origem, **detalhes):
    solicitacao.dados["classificacao"] = {
        "departamento": departamento.slug,
        "prioridade": str(prioridade),
        "origem": str(origem),
        **detalhes,
    }


def _montar_resposta(solicitacao):
    """Sempre cita o departamento que de fato ficou com a solicitação."""
    solicitacao.dados["resposta"] = RESPOSTA_PADRAO.format(
        nome=solicitacao.nome,
        protocolo=solicitacao.protocolo,
        departamento=solicitacao.departamento.nome,
    )
