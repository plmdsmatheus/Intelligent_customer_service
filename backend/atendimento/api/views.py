from django.db.models import Case, Count, F, Q, When
from django.http import Http404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.generics import GenericAPIView, ListAPIView
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny, BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from atendimento.api.serializers import (
    AlteracaoSerializer,
    DepartamentoSerializer,
    FiltrosSerializer,
    NovaSolicitacaoSerializer,
    ResumoSerializer,
    SolicitacaoDetalhadaSerializer,
    SolicitacaoRegistradaSerializer,
    SolicitacaoResumidaSerializer,
    UsuarioSerializer,
)
from atendimento.api.throttles import ChatPorHora, ChatPorMinuto, LoginPorMinuto
from atendimento.models import Departamento, Solicitacao
from atendimento.services import avaliacao, equipe
from atendimento.services.registro import registrar

FILTROS = [OpenApiParameter(nome, str) for nome in ("departamento", "prioridade", "status")]


def solicitacoes_filtradas(request):
    """Primeiro a visibilidade do usuário, depois os filtros: um filtro nunca amplia o acesso."""
    parametros = {chave: valor for chave, valor in request.query_params.items() if valor}
    filtros = FiltrosSerializer(data=parametros)
    filtros.is_valid(raise_exception=True)
    return equipe.solicitacoes_visiveis(request.user).filter(**filtros.validated_data)


class Paginacao(PageNumberPagination):
    page_size = 20


def por_urgencia():
    """O que falta resolver primeiro; dentro de cada grupo, prioridade e data."""
    Prioridade = Solicitacao.Prioridade
    # Prioridade é texto no banco, então o peso de cada uma precisa ser declarado
    sequencia = (Prioridade.URGENTE, Prioridade.ALTA, Prioridade.MEDIA, Prioridade.BAIXA)
    resolvida = Case(When(status=Solicitacao.Status.RESOLVIDA, then=1), default=0)
    peso = Case(*(When(prioridade=valor, then=posicao) for posicao, valor in enumerate(sequencia)))
    return resolvida, peso, "-criado_em", "-id"


class SolicitacoesView(ListAPIView):
    """POST é a rota pública do chat; GET é a lista da equipe."""

    serializer_class = SolicitacaoResumidaSerializer
    pagination_class = Paginacao

    def _publica(self):
        # Ao gerar o esquema OpenAPI, o drf-spectacular chama isto antes de haver request
        return getattr(self.request, "method", None) == "POST"

    def get_authenticators(self):
        # No envio pelo chat, um token vencido no navegador não pode bloquear o cliente
        return [] if self._publica() else super().get_authenticators()

    def get_permissions(self):
        return [AllowAny() if self._publica() else IsAuthenticated()]

    def get_throttles(self):
        return [ChatPorMinuto(), ChatPorHora()] if self._publica() else []

    def get_queryset(self):
        return (
            solicitacoes_filtradas(self.request)
            .select_related("departamento")
            .order_by(*por_urgencia())
        )

    @extend_schema(parameters=FILTROS, summary="Lista as solicitações visíveis ao atendente")
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        request=NovaSolicitacaoSerializer,
        responses={201: SolicitacaoRegistradaSerializer},
        summary="Registra a solicitação de um cliente",
    )
    def post(self, request):
        entrada = NovaSolicitacaoSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        solicitacao = registrar(**entrada.validated_data)
        return Response(
            SolicitacaoRegistradaSerializer(solicitacao).data, status=status.HTTP_201_CREATED
        )


class SolicitacaoView(GenericAPIView):
    serializer_class = SolicitacaoDetalhadaSerializer

    def get_queryset(self):
        return equipe.solicitacoes_visiveis(self.request.user).select_related("departamento")

    @extend_schema(summary="Detalha uma solicitação")
    def get(self, request, pk):
        return Response(self.get_serializer(self.get_object()).data)

    @extend_schema(
        request=AlteracaoSerializer, summary="Altera status, departamento ou prioridade, ou confirma a classificação"
    )
    def patch(self, request, pk):
        entrada = AlteracaoSerializer(data=request.data, partial=True)
        # Antes de validar: quem não enxerga a solicitação recebe 404, não erros de campo
        self.get_object()
        entrada.is_valid(raise_exception=True)
        try:
            solicitacao = equipe.alterar(pk, request.user, entrada.validated_data)
        except Solicitacao.DoesNotExist:
            raise Http404 from None
        return Response(self.get_serializer(solicitacao).data)


def por_departamento(consulta):
    """Quem tem mais pendências vem primeiro; o resolvido só entra no total."""
    linhas = (
        consulta.order_by()
        .values("departamento_id", "departamento__nome", "departamento__slug")
        .annotate(
            total=Count("id"),
            abertas=Count("id", filter=Q(status=Solicitacao.Status.ABERTA)),
            em_andamento=Count("id", filter=Q(status=Solicitacao.Status.EM_ANDAMENTO)),
        )
        .order_by((F("abertas") + F("em_andamento")).desc(), "departamento__nome")
    )
    return [
        {
            "departamento": {
                "id": linha["departamento_id"],
                "nome": linha["departamento__nome"],
                "slug": linha["departamento__slug"],
            },
            "total": linha["total"],
            "abertas": linha["abertas"],
            "em_andamento": linha["em_andamento"],
        }
        for linha in linhas
    ]


class ResumoView(APIView):
    @extend_schema(parameters=FILTROS, responses=ResumoSerializer, summary="Contadores")
    def get(self, request):
        consulta = solicitacoes_filtradas(request)

        def contar(campo, opcoes):
            # order_by() vazio: a ordenação padrão do modelo quebraria o agrupamento
            linhas = consulta.order_by().values(campo).annotate(n=Count("id"))
            contagem = {linha[campo]: linha["n"] for linha in linhas}
            return {opcao: contagem.get(opcao, 0) for opcao in opcoes}

        por_status = contar("status", Solicitacao.Status.values)
        return Response(
            {
                "total": sum(por_status.values()),
                "contingencia": consulta.filter(origem=Solicitacao.Origem.CONTINGENCIA).count(),
                "por_status": por_status,
                "por_prioridade": contar("prioridade", Solicitacao.Prioridade.values),
                "urgentes_pendentes": consulta.filter(prioridade=Solicitacao.Prioridade.URGENTE)
                .exclude(status=Solicitacao.Status.RESOLVIDA)
                .count(),
                "por_departamento": por_departamento(consulta),
            }
        )


class SoAdministrador(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_superuser


class AvaliacaoView(APIView):
    permission_classes = [IsAuthenticated, SoAdministrador]

    @extend_schema(responses=OpenApiTypes.OBJECT, summary="Última avaliação da IA")
    def get(self, request):
        relatorio = avaliacao.ultimo_relatorio()
        if relatorio is None:
            return Response({"detail": "Nenhuma avaliação ainda."}, status.HTTP_404_NOT_FOUND)
        return Response(relatorio)


class DepartamentosView(ListAPIView):
    """Todos os ativos, pois a equipe pode transferir para qualquer um deles."""

    serializer_class = DepartamentoSerializer
    queryset = Departamento.objects.filter(ativo=True)
    pagination_class = None


class EuView(APIView):
    @extend_schema(responses=UsuarioSerializer, summary="Usuário autenticado")
    def get(self, request):
        usuario = request.user
        return Response(
            UsuarioSerializer(
                {
                    "usuario": usuario.get_username(),
                    "nome": usuario.get_full_name(),
                    "admin": usuario.is_superuser,
                    "departamentos": equipe.departamentos_do(usuario),
                }
            ).data
        )


class LoginView(TokenObtainPairView):
    throttle_classes = [LoginPorMinuto]
