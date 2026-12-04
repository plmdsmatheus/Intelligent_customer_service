"""Regras da área da equipe: quem enxerga o quê e como uma solicitação é alterada."""

from django.db import transaction
from django.utils import timezone

from atendimento.models import Departamento, Solicitacao


def departamentos_do(usuario):
    if usuario.is_superuser:
        return Departamento.objects.all()
    return Departamento.objects.filter(atendentes__usuario=usuario)


def solicitacoes_visiveis(usuario):
    if usuario.is_superuser:
        return Solicitacao.objects.all()
    # Subconsulta (e não join) para o select_for_update travar só a solicitação
    return Solicitacao.objects.filter(departamento__in=departamentos_do(usuario))


@transaction.atomic
def alterar(solicitacao_id, usuario, mudancas):
    """Aplica status, departamento, prioridade e a confirmação, registrando o histórico no JSON.

    Levanta Solicitacao.DoesNotExist se o usuário não enxerga a solicitação.
    """
    solicitacao = solicitacoes_visiveis(usuario).select_for_update().get(pk=solicitacao_id)
    # Corrigir a classificação já é tê-la revisado
    corrigiu = any(
        campo in mudancas and getattr(solicitacao, campo) != mudancas[campo]
        for campo in ("departamento", "prioridade")
    )
    if corrigiu:
        mudancas = {**mudancas, "revisar": False}
    alteracoes = {}

    for campo, novo in mudancas.items():
        atual = getattr(solicitacao, campo)
        if atual == novo:
            continue
        alteracoes[campo] = {"de": _para_json(atual), "para": _para_json(novo)}
        setattr(solicitacao, campo, novo)

    if not alteracoes:
        return solicitacao

    # Corrigir a classificação a torna manual; andamento (status) não
    if corrigiu:
        solicitacao.origem = Solicitacao.Origem.MANUAL

    solicitacao.dados.setdefault("historico", []).append(
        {
            "usuario": usuario.get_username(),
            "quando": timezone.localtime().isoformat(timespec="seconds"),
            "alteracoes": alteracoes,
        }
    )
    solicitacao.save()
    return solicitacao


def _para_json(valor):
    return valor.slug if isinstance(valor, Departamento) else str(valor)
