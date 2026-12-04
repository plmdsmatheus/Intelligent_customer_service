import json

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.models import User
from django.db.models import Q
from django.utils.html import format_html

from atendimento.models import Departamento, PerfilAtendente, Solicitacao
from atendimento.services import equipe


@admin.register(Departamento)
class DepartamentoAdmin(admin.ModelAdmin):
    list_display = ["nome", "slug", "ativo", "padrao"]
    list_filter = ["ativo"]
    search_fields = ["nome", "slug"]
    prepopulated_fields = {"slug": ["nome"]}
    # Trocar o padrão em dois passos deixaria o sistema sem destino para a contingência
    readonly_fields = ["padrao"]

    def has_delete_permission(self, request, obj=None):
        if obj and obj.padrao:
            return False
        return super().has_delete_permission(request, obj)

    def get_actions(self, request):
        # Sem exclusão em lote: um departamento por vez, com as proteções acima
        acoes = super().get_actions(request)
        acoes.pop("delete_selected", None)
        return acoes


@admin.register(Solicitacao)
class SolicitacaoAdmin(admin.ModelAdmin):
    list_display = [
        "protocolo",
        "nome",
        "departamento",
        "assunto",
        "prioridade",
        "status",
        "origem",
        "revisar",
        "criado_em",
    ]
    list_filter = ["departamento", "prioridade", "status", "origem", "revisar"]
    list_select_related = ["departamento"]
    search_fields = ["protocolo", "nome", "email", "telefone"]
    date_hierarchy = "criado_em"

    EDITAVEIS = ["departamento", "prioridade", "status"]
    SOMENTE_LEITURA = [
        "protocolo",
        "nome",
        "email",
        "telefone",
        "mensagem",
        "assunto",
        "origem",
        "revisar",
        "criado_em",
        "atualizado_em",
        "dados_formatados",
    ]
    fields = EDITAVEIS + SOMENTE_LEITURA
    readonly_fields = SOMENTE_LEITURA

    @admin.display(description="dados (JSON)")
    def dados_formatados(self, obj):
        return format_html("<pre>{}</pre>", json.dumps(obj.dados, indent=2, ensure_ascii=False))

    def get_queryset(self, request):
        visiveis = equipe.solicitacoes_visiveis(request.user)
        return super().get_queryset(request).filter(pk__in=visiveis)

    def has_add_permission(self, request):
        return False

    def get_form(self, request, obj=None, change=False, **kwargs):
        form = super().get_form(request, obj, change=change, **kwargs)
        if obj and "departamento" in form.base_fields:
            # Só transfere para ativos, mas o atual continua válido mesmo se desativado
            form.base_fields["departamento"].queryset = Departamento.objects.filter(
                Q(ativo=True) | Q(pk=obj.departamento_id)
            )
        return form

    def save_model(self, request, obj, form, change):
        # Mesma regra da API: só o que mudou, com histórico no JSON
        mudancas = {
            campo: form.cleaned_data[campo] for campo in form.changed_data if campo in self.EDITAVEIS
        }
        equipe.alterar(obj.pk, request.user, mudancas)


class PerfilAtendenteInline(admin.StackedInline):
    model = PerfilAtendente
    filter_horizontal = ["departamentos"]
    can_delete = False


class UsuarioAdmin(UserAdmin):
    inlines = [PerfilAtendenteInline]


admin.site.unregister(User)
admin.site.register(User, UsuarioAdmin)


@admin.register(PerfilAtendente)
class PerfilAtendenteAdmin(admin.ModelAdmin):
    list_display = ["usuario", "lista_de_departamentos"]
    search_fields = ["usuario__username"]
    filter_horizontal = ["departamentos"]

    def get_queryset(self, request):
        return (
            super().get_queryset(request).select_related("usuario").prefetch_related("departamentos")
        )

    @admin.display(description="departamentos")
    def lista_de_departamentos(self, obj):
        return ", ".join(d.nome for d in obj.departamentos.all())

