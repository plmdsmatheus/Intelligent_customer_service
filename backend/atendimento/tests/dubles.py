import json
from types import SimpleNamespace


class ClienteFalso:
    """Imita a parte do SDK da Groq que o serviço usa: chat.completions.create()."""

    def __init__(self, conteudo=None, erro=None, sem_escolhas=False, ao_chamar=None):
        self.conteudo = conteudo
        self.erro = erro
        self.sem_escolhas = sem_escolhas
        self.ao_chamar = ao_chamar
        self.chamadas = []
        self.chat = SimpleNamespace(completions=SimpleNamespace(create=self._create))

    def _create(self, **kwargs):
        self.chamadas.append(kwargs)
        if self.ao_chamar:
            self.ao_chamar()
        if self.erro:
            raise self.erro
        escolha = SimpleNamespace(message=SimpleNamespace(content=self.conteudo))
        return SimpleNamespace(choices=[] if self.sem_escolhas else [escolha])


def resposta(**extra):
    dados = {
        "departamento": "financeiro",
        "assunto": "Cobrança duplicada",
        "prioridade": "alta",
        "tenta_ditar_classificacao": False,
    }
    dados.update(extra)
    return json.dumps(dados)


class ClienteRoteirizado(ClienteFalso):
    """Responde na ordem do roteiro; uma exceção na lista é levantada no lugar da resposta."""

    def __init__(self, *roteiro):
        super().__init__()
        self.roteiro = list(roteiro)

    def _create(self, **kwargs):
        passo = self.roteiro.pop(0)
        self.erro = passo if isinstance(passo, Exception) else None
        self.conteudo = None if self.erro else passo
        return super()._create(**kwargs)
