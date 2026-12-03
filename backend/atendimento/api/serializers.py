import re

from rest_framework import serializers

from atendimento.models import Solicitacao

CARACTERES_TELEFONE = re.compile(r"[\d\s()+-]*")


def _tamanho(campo):
    return Solicitacao._meta.get_field(campo).max_length


class NovaSolicitacaoSerializer(serializers.Serializer):
    nome = serializers.CharField(max_length=_tamanho("nome"))
    email = serializers.EmailField(
        max_length=_tamanho("email"), required=False, allow_blank=True, default=""
    )
    telefone = serializers.CharField(max_length=30, required=False, allow_blank=True, default="")
    mensagem = serializers.CharField(max_length=_tamanho("mensagem"))

    def validate_telefone(self, valor):
        """Apenas números do Brasil: DDD obrigatório e código do país opcional."""
        if not valor:
            return ""
        digitos = re.sub(r"\D", "", valor)
        if not CARACTERES_TELEFONE.fullmatch(valor) or not 10 <= len(digitos) <= 13:
            raise serializers.ValidationError("Informe um telefone válido, com DDD.")
        return digitos

    def validate(self, dados):
        if not dados["email"] and not dados["telefone"]:
            raise serializers.ValidationError("Informe um e-mail ou um telefone.")
        return dados


class SolicitacaoRegistradaSerializer(serializers.Serializer):
    """Só o que o cliente pode ver; classificação e erros ficam internos."""

    protocolo = serializers.CharField()
    departamento = serializers.CharField(source="departamento.nome")
    resposta = serializers.CharField(source="dados.resposta")
