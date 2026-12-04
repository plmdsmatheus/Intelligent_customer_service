from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from atendimento.services import avaliacao, classificador


class Command(BaseCommand):
    help = "Classifica os casos com gabarito usando a Groq (gasta cota) e mede os acertos."

    def add_arguments(self, parser):
        parser.add_argument(
            "--limite",
            type=int,
            help="Só experimenta os primeiros casos, sem substituir o relatório salvo.",
        )
        parser.add_argument("--pausa", type=float, default=avaliacao.PAUSA_SEGUNDOS)
        parser.add_argument("--espera", type=float, default=avaliacao.ESPERA_APOS_FALHA)

    def handle(self, *args, **options):
        if not settings.GROQ_API_KEY:
            raise CommandError("Defina GROQ_API_KEY no .env para avaliar a IA.")
        limite = options["limite"]
        if limite is not None and limite < 1:
            raise CommandError("--limite precisa ser pelo menos 1.")

        casos = avaliacao.carregar_casos()[:limite]
        try:
            relatorio = avaliacao.avaliar(
                casos,
                classificador.criar_cliente(),
                pausa=options["pausa"],
                espera=options["espera"],
                avisar=self.stdout.write,
            )
        except ValueError as erro:
            raise CommandError(str(erro)) from None

        self._resumir(relatorio)
        if limite:
            self.stdout.write("Execução parcial: o relatório salvo não foi alterado.")
        else:
            avaliacao.salvar_relatorio(relatorio)
            self.stdout.write(
                self.style.SUCCESS(f"Relatório salvo em {settings.AVALIACAO_RELATORIO}")
            )

    def _resumir(self, r):
        respondidos = r["respondidos"]

        def taxa(acertos):
            percentual = f" ({acertos / respondidos:.0%})" if respondidos else ""
            return f"{acertos}/{respondidos}{percentual}"

        tempo = r["tempo_medio_ms"]
        urgencia = r["urgencia"]
        linhas = [
            "",
            f"{r['casos']} casos | {respondidos} respondidos | {r['falhas']} falhas",
            f"Tempo médio: {f'{tempo} ms' if tempo is not None else '—'}",
            f"Departamento: {taxa(r['acertos']['departamento'])}",
            f"Prioridade: {taxa(r['acertos']['prioridade'])}",
            f"Os dois: {taxa(r['acertos']['ambos'])}",
            f"Urgência: {urgencia['falsos_positivos']} falsos positivos, "
            f"{urgencia['falsos_negativos']} falsos negativos",
            "",
            *(
                f"{d['nome']}: {d['acertos']}/{d['esperados']} acertos, "
                f"{d['falsos_positivos']} FP, {d['falsos_negativos']} FN"
                for d in r["departamentos"]
            ),
        ]
        for erro in r["erros"]:
            esperado, obtido = erro["esperado"], erro["obtido"]
            linhas.append(
                f"Errou o caso {erro['id']}: esperado {esperado['departamento']}/"
                f"{esperado['prioridade']}, veio {obtido['departamento']}/{obtido['prioridade']}"
            )
        self.stdout.write("\n".join(linhas))
