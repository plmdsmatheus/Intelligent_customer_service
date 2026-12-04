from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from atendimento.api import views

urlpatterns = [
    path("auth/token/", views.LoginView.as_view(), name="token"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="token-refresh"),
    path("auth/me/", views.EuView.as_view(), name="eu"),
    path("solicitacoes/", views.SolicitacoesView.as_view(), name="solicitacoes"),
    path("solicitacoes/resumo/", views.ResumoView.as_view(), name="resumo"),
    path("solicitacoes/<int:pk>/", views.SolicitacaoView.as_view(), name="solicitacao"),
    path("avaliacao/", views.AvaliacaoView.as_view(), name="avaliacao"),
    path("departamentos/", views.DepartamentosView.as_view(), name="departamentos"),
]
