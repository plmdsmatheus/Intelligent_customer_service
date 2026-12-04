import re

from rest_framework import serializers

from atendimento.models import Departamento, Solicitacao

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
    # Identificador estável, usado pelo chat para escolher a cor do departamento
    departamento_slug = serializers.CharField(source="departamento.slug")
    resposta = serializers.CharField(source="dados.resposta")


class DepartamentoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Departamento
        fields = ["id", "nome", "slug"]


class SolicitacaoResumidaSerializer(serializers.ModelSerializer):
    departamento = DepartamentoSerializer()

    class Meta:
        model = Solicitacao
        fields = [
            "id",
            "protocolo",
            "nome",
            "departamento",
            "assunto",
            "prioridade",
            "status",
            "origem",
            "revisar",
            "criado_em",
            "atualizado_em",
        ]


class SolicitacaoDetalhadaSerializer(SolicitacaoResumidaSerializer):
    class Meta(SolicitacaoResumidaSerializer.Meta):
        fields = [*SolicitacaoResumidaSerializer.Meta.fields, "email", "telefone", "mensagem", "dados"]

    # Esconder só na tela não protege: quem não é admin nem recebe estes campos
    TECNICOS = frozenset({"modelo", "tempo_ms", "resposta_ia", "erro"})

    def to_representation(self, instance):
        saida = super().to_representation(instance)
        pedido = self.context.get("request")
        classificacao = saida["dados"].get("classificacao")
        if classificacao and not (pedido and pedido.user.is_superuser):
            sugestao = {k: v for k, v in classificacao.items() if k not in self.TECNICOS}
            # Cópia: o dicionário original é o do objeto, que pode ser salvo depois
            saida["dados"] = {**saida["dados"], "classificacao": sugestao}
        return saida


class FiltrosSerializer(serializers.Serializer):
    departamento = serializers.SlugRelatedField(
        slug_field="slug", queryset=Departamento.objects.all(), required=False
    )
    prioridade = serializers.ChoiceField(choices=Solicitacao.Prioridade.choices, required=False)
    status = serializers.ChoiceField(choices=Solicitacao.Status.choices, required=False)


class AlteracaoSerializer(serializers.Serializer):
    """Os únicos campos que a equipe pode mudar; o restante é ignorado."""

    departamento = serializers.SlugRelatedField(
        slug_field="slug", queryset=Departamento.objects.filter(ativo=True), required=False
    )
    prioridade = serializers.ChoiceField(choices=Solicitacao.Prioridade.choices, required=False)
    status = serializers.ChoiceField(choices=Solicitacao.Status.choices, required=False)
    revisar = serializers.BooleanField(required=False, help_text="false confirma a classificação")

    def validate_revisar(self, valor):
        if valor:
            raise serializers.ValidationError("Só o sistema pede revisão.")
        return valor


class UsuarioSerializer(serializers.Serializer):
    usuario = serializers.CharField()
    nome = serializers.CharField(allow_blank=True)
    admin = serializers.BooleanField()
    departamentos = DepartamentoSerializer(many=True)


class ResumoDepartamentoSerializer(serializers.Serializer):
    departamento = DepartamentoSerializer()
    total = serializers.IntegerField()
    abertas = serializers.IntegerField()
    em_andamento = serializers.IntegerField()


class ResumoSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    contingencia = serializers.IntegerField()
    por_status = serializers.DictField(child=serializers.IntegerField())
    por_prioridade = serializers.DictField(child=serializers.IntegerField())
    urgentes_pendentes = serializers.IntegerField()
    por_departamento = ResumoDepartamentoSerializer(many=True)
