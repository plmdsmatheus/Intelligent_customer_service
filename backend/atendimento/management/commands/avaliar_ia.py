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
        parser.add_argument(
            "--casos",
            help="Só repete estes casos (ex.: 3,49), sem substituir o relatório salvo.",
        )
        parser.add_argument("--pausa", type=float, default=avaliacao.PAUSA_SEGUNDOS)
        parser.add_argument("--espera", type=float, default=avaliacao.ESPERA_APOS_FALHA)

    def handle(self, *args, **options):
        if not settings.GROQ_API_KEY:
            raise CommandError("Defina GROQ_API_KEY no .env para avaliar a IA.")
        limite = options["limite"]
        if limite is not None and limite < 1:
            raise CommandError("--limite precisa ser pelo menos 1.")

        if limite and options["casos"] is not None:
            raise CommandError("Use --casos ou --limite, não os dois.")

        casos = avaliacao.carregar_casos()[:limite]
        if options["casos"] is not None:
            casos = self._escolher(casos, options["casos"])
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
        if limite or options["casos"] is not None:
            self.stdout.write("Execução parcial: o relatório salvo não foi alterado.")
        else:
            avaliacao.salvar_relatorio(relatorio)
            self.stdout.write(
                self.style.SUCCESS(f"Relatório salvo em {settings.AVALIACAO_RELATORIO}")
            )

    def _escolher(self, casos, texto):
        """Os casos pedidos, na ordem pedida."""
        try:
            pedidos = [int(parte) for parte in texto.split(",")]
        except ValueError:
            raise CommandError("--casos aceita números separados por vírgula, como 3,49.") from None
        por_id = {caso["id"]: caso for caso in casos}
        ausentes = [str(n) for n in pedidos if n not in por_id]
        if ausentes:
            raise CommandError(f"Casos que não existem no gabarito: {', '.join(ausentes)}")
        return [por_id[n] for n in pedidos]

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
        if marcados := r["marcados_para_revisao"]:
            linhas.append(f"Marcadas para revisão: {', '.join(map(str, marcados))}")
        for erro in r["erros"]:
            esperado, obtido = erro["esperado"], erro["obtido"]
            linhas.append(
                f"Errou o caso {erro['id']}: esperado {esperado['departamento']}/"
                f"{esperado['prioridade']}, veio {obtido['departamento']}/{obtido['prioridade']}"
            )
        self.stdout.write("\n".join(linhas))
