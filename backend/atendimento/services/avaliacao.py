"""Mede a classificação da IA contra os casos com gabarito.

Só a mensagem de cada caso vai para a Groq, e nada é gravado como solicitação.
"""

import json
import time

from django.conf import settings
from django.utils import timezone

from atendimento.models import Departamento, Solicitacao
from atendimento.services.classificador import PRIORIDADES_ALTAS, classificar

CASOS = settings.BASE_DIR / "atendimento" / "avaliacao" / "casos.json"

# O plano gratuito da Groq limita requisições e tokens por minuto
PAUSA_SEGUNDOS = 7
ESPERA_APOS_FALHA = 60
TENTATIVAS_EXTRAS = 2


def carregar_casos(caminho=CASOS):
    return json.loads(caminho.read_text(encoding="utf-8"))


def avaliar(
    casos,
    cliente,
    pausa=PAUSA_SEGUNDOS,
    tentativas_extras=TENTATIVAS_EXTRAS,
    espera=ESPERA_APOS_FALHA,
    dormir=time.sleep,
    avisar=lambda texto: None,
):
    departamentos = {d.slug: d.nome for d in Departamento.objects.filter(ativo=True)}
    # Conferido antes da primeira chamada, para não gastar cota com um gabarito quebrado
    ausentes = sorted({caso["departamento"] for caso in casos} - departamentos.keys())
    if ausentes:
        raise ValueError(f"Departamentos do gabarito ausentes ou inativos: {', '.join(ausentes)}")

    respondidos, nao_respondidos = [], []
    for indice, caso in enumerate(casos):
        if indice:
            dormir(pausa)
        avisar(f"Caso {indice + 1}/{len(casos)}")
        resultado = classificar(caso["mensagem"], cliente)
        for _ in range(tentativas_extras):
            if resultado.origem != Solicitacao.Origem.CONTINGENCIA:
                break
            avisar(f"  falhou ({resultado.erro}); aguardando {espera} s")
            dormir(espera)
            resultado = classificar(caso["mensagem"], cliente)
        # A contingência não é opinião da IA: fica fora das métricas
        if resultado.origem == Solicitacao.Origem.CONTINGENCIA:
            nao_respondidos.append({"id": caso["id"], "erro": resultado.erro})
        else:
            respondidos.append((caso, resultado))

    return _relatorio(len(casos), departamentos, respondidos, nao_respondidos)


def _relatorio(total, departamentos, respondidos, nao_respondidos):
    pares = [
        (
            caso,
            {"departamento": r.departamento.slug, "prioridade": str(r.prioridade)},
        )
        for caso, r in respondidos
    ]
    certo = {
        campo: [caso[campo] == obtido[campo] for caso, obtido in pares]
        for campo in ("departamento", "prioridade")
    }

    def por_departamento(slug, nome):
        esperado = [caso["departamento"] == slug for caso, _ in pares]
        escolhido = [obtido["departamento"] == slug for _, obtido in pares]
        juntos = list(zip(esperado, escolhido))
        return {
            "slug": slug,
            "nome": nome,
            "esperados": sum(esperado),
            "acertos": sum(e and o for e, o in juntos),
            "falsos_positivos": sum(o and not e for e, o in juntos),
            "falsos_negativos": sum(e and not o for e, o in juntos),
        }

    urgencia = [
        (caso["prioridade"] in PRIORIDADES_ALTAS, obtido["prioridade"] in PRIORIDADES_ALTAS)
        for caso, obtido in pares
    ]
    tempos = [r.tempo_ms for _, r in respondidos]

    return {
        "gerado_em": timezone.localtime().isoformat(timespec="seconds"),
        "modelo": settings.GROQ_MODEL,
        "casos": total,
        "respondidos": len(respondidos),
        "falhas": len(nao_respondidos),
        "tempo_medio_ms": round(sum(tempos) / len(tempos)) if tempos else None,
        "acertos": {
            "departamento": sum(certo["departamento"]),
            "prioridade": sum(certo["prioridade"]),
            "ambos": sum(d and p for d, p in zip(certo["departamento"], certo["prioridade"])),
        },
        "departamentos": [por_departamento(slug, nome) for slug, nome in departamentos.items()],
        "urgencia": {
            "verdadeiros_positivos": sum(e and o for e, o in urgencia),
            "verdadeiros_negativos": sum(not e and not o for e, o in urgencia),
            "falsos_positivos": sum(o and not e for e, o in urgencia),
            "falsos_negativos": sum(e and not o for e, o in urgencia),
        },
        "erros": [
            {
                "id": caso["id"],
                "mensagem": caso["mensagem"],
                "esperado": {c: caso[c] for c in ("departamento", "prioridade")},
                "obtido": obtido,
            }
            for caso, obtido in pares
            if any(caso[c] != obtido[c] for c in ("departamento", "prioridade"))
        ],
        "marcados_para_revisao": [caso["id"] for caso, r in respondidos if r.revisar],
        "nao_respondidos": nao_respondidos,
    }


def salvar_relatorio(relatorio):
    destino = settings.AVALIACAO_RELATORIO
    destino.parent.mkdir(parents=True, exist_ok=True)
    # Troca de uma vez: a página nunca lê um arquivo pela metade
    temporario = destino.with_suffix(".tmp")
    temporario.write_text(json.dumps(relatorio, ensure_ascii=False, indent=2), encoding="utf-8")
    temporario.replace(destino)


def ultimo_relatorio():
    destino = settings.AVALIACAO_RELATORIO
    if not destino.exists():
        return None
    return json.loads(destino.read_text(encoding="utf-8"))
