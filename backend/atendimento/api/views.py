from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from atendimento.api.serializers import (
    NovaSolicitacaoSerializer,
    SolicitacaoRegistradaSerializer,
)
from atendimento.api.throttles import ChatPorHora, ChatPorMinuto
from atendimento.services.registro import registrar


class SolicitacoesView(APIView):
    # Rota pública do chat: sem autenticação, um token vencido no navegador não bloqueia o envio
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ChatPorMinuto, ChatPorHora]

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
