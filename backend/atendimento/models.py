from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q
from django.db.models.signals import pre_delete
from django.dispatch import receiver


class Departamento(models.Model):
    nome = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=80, unique=True)
    descricao = models.TextField(
        "descrição",
        blank=True,
        help_text="Assuntos tratados pelo departamento. A IA usa este texto para classificar.",
    )
    ativo = models.BooleanField(default=True)
    padrao = models.BooleanField(
        "padrão",
        default=False,
        help_text="Recebe as solicitações quando a IA não consegue classificar.",
    )

    class Meta:
        ordering = ["nome"]
        constraints = [
            models.UniqueConstraint(
                fields=["padrao"],
                condition=Q(padrao=True),
                name="um_unico_departamento_padrao",
            ),
            models.CheckConstraint(
                condition=Q(padrao=False) | Q(ativo=True),
                name="departamento_padrao_sempre_ativo",
            ),
        ]

    def __str__(self):
        return self.nome

    def clean(self):
        # A constraint já garante no banco; aqui o formulário do Admin mostra o erro
        if self.padrao and not self.ativo:
            raise ValidationError({"ativo": "O departamento padrão não pode ser desativado."})


# Signal em vez de sobrescrever delete(): também cobre exclusões em lote (queryset e Admin).
@receiver(pre_delete, sender=Departamento)
def impedir_exclusao_do_departamento_padrao(sender, instance, **kwargs):
    if instance.padrao:
        raise models.ProtectedError("O departamento padrão não pode ser excluído.", {instance})


class Solicitacao(models.Model):
    class Prioridade(models.TextChoices):
        BAIXA = "baixa", "Baixa"
        MEDIA = "media", "Média"
        ALTA = "alta", "Alta"
        URGENTE = "urgente", "Urgente"

    class Status(models.TextChoices):
        ABERTA = "aberta", "Aberta"
        EM_ANDAMENTO = "em_andamento", "Em andamento"
        RESOLVIDA = "resolvida", "Resolvida"

    class Origem(models.TextChoices):
        IA = "ia", "IA"
        CONTINGENCIA = "contingencia", "Contingência"
        MANUAL = "manual", "Manual"

    protocolo = models.CharField(max_length=20, unique=True)
    nome = models.CharField(max_length=120)
    email = models.EmailField("e-mail", blank=True)
    telefone = models.CharField(max_length=20, blank=True)
    mensagem = models.TextField(max_length=2000)

    departamento = models.ForeignKey(
        Departamento, on_delete=models.PROTECT, related_name="solicitacoes"
    )
    assunto = models.CharField(max_length=120)
    prioridade = models.CharField(
        max_length=10, choices=Prioridade, default=Prioridade.MEDIA, db_index=True
    )
    status = models.CharField(max_length=15, choices=Status, default=Status.ABERTA, db_index=True)
    origem = models.CharField(
        "origem da classificação", max_length=15, choices=Origem, default=Origem.IA
    )
    revisar = models.BooleanField("revisar classificação", default=False)
    dados = models.JSONField(default=dict, blank=True)

    criado_em = models.DateTimeField(auto_now_add=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-criado_em"]
        verbose_name = "solicitação"
        verbose_name_plural = "solicitações"
        constraints = [
            models.CheckConstraint(
                condition=Q(email__gt="") | Q(telefone__gt=""),
                name="solicitacao_exige_email_ou_telefone",
            ),
        ]

    def __str__(self):
        return self.protocolo


class PerfilAtendente(models.Model):
    usuario = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        verbose_name="usuário",
        on_delete=models.CASCADE,
        related_name="perfil_atendente",
    )
    departamentos = models.ManyToManyField(Departamento, blank=True, related_name="atendentes")

    class Meta:
        verbose_name = "perfil de atendente"
        verbose_name_plural = "perfis de atendente"

    def __str__(self):
        return str(self.usuario)
