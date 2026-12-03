from django.core.management.base import BaseCommand
from django.db import transaction

from atendimento.models import Departamento

PADRAO = "atendimento-geral"

DEPARTAMENTOS = [
    (
        "suporte-tecnico",
        "Suporte Técnico",
        "Erros, falhas, instabilidade ou serviço fora do ar, problemas de login e senha "
        "e dúvidas sobre como usar o sistema.",
    ),
    (
        "financeiro",
        "Financeiro",
        "Cobrança da assinatura, falha no pagamento, cartão, boleto, fatura, nota fiscal, "
        "reembolso e estorno.",
    ),
    (
        "comercial",
        "Comercial",
        "Planos e preços, nova assinatura, upgrade, downgrade, cancelamento da assinatura "
        "e informações antes da contratação.",
    ),
    (
        "ouvidoria",
        "Ouvidoria",
        "Denúncias, reclamações sobre o atendimento recebido ou sobre a conduta de "
        "colaboradores, casos não resolvidos por outros canais, elogios e sugestões.",
    ),
    (
        PADRAO,
        "Atendimento Geral",
        "Assuntos que não se encaixam nos demais departamentos ou mensagens pouco claras.",
    ),
]


class Command(BaseCommand):
    help = "Cria os departamentos iniciais sem sobrescrever o que já existe."

    @transaction.atomic
    def handle(self, *args, **options):
        criados = 0
        for slug, nome, descricao in DEPARTAMENTOS:
            # Só marca como padrão se a equipe ainda não tiver definido outro
            padrao = slug == PADRAO and not Departamento.objects.filter(padrao=True).exists()
            _, criado = Departamento.objects.get_or_create(
                slug=slug,
                defaults={"nome": nome, "descricao": descricao, "padrao": padrao},
            )
            criados += criado
        self.stdout.write(self.style.SUCCESS(f"{criados} departamento(s) criado(s)."))
