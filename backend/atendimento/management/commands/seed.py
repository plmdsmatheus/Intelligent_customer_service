from django.conf import settings
from django.contrib.auth.models import User
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from atendimento.models import Departamento, PerfilAtendente

PADRAO = "atendimento-geral"
# Senha previsível: só para demonstração em desenvolvimento
SENHA_DEMO = "{slug}2026$"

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

    def add_arguments(self, parser):
        parser.add_argument(
            "--demo",
            action="store_true",
            help="Cria um atendente por departamento, com senha previsível (só com DEBUG).",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if options["demo"] and not settings.DEBUG:
            raise CommandError("--demo só pode ser usado em desenvolvimento (DJANGO_DEBUG=true).")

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

        if options["demo"]:
            self._criar_atendentes()

    def _criar_atendentes(self):
        criados = 0
        for slug, _, _ in DEPARTAMENTOS:
            usuario, criado = User.objects.get_or_create(username=slug)
            # Usuário que já existe não é tocado: nem senha, nem departamentos
            if not criado:
                continue
            usuario.set_password(SENHA_DEMO.format(slug=slug))
            usuario.save()
            perfil = PerfilAtendente.objects.create(usuario=usuario)
            perfil.departamentos.add(Departamento.objects.get(slug=slug))
            criados += 1
        self.stdout.write(self.style.SUCCESS(f"{criados} atendente(s) de demonstração criado(s)."))
