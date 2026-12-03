from django.urls import path

from atendimento.api.views import SolicitacoesView

urlpatterns = [
    path("solicitacoes/", SolicitacoesView.as_view(), name="solicitacoes"),
]
