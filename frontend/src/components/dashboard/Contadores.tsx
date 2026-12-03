import { PRIORIDADES, STATUS, type Prioridade, type Resumo, type Status } from "@/lib/solicitacoes"

const PLURAL: Record<Status, string> = {
  aberta: "Abertas",
  em_andamento: STATUS.em_andamento,
  resolvida: "Resolvidas",
}

export function Contadores({ resumo }: { resumo: Resumo }) {
  const grupos: [string, number][][] = [
    [["Total", resumo.total]],
    (Object.keys(STATUS) as Status[]).map((s) => [PLURAL[s], resumo.por_status[s] ?? 0]),
    (Object.keys(PRIORIDADES) as Prioridade[]).map((p) => [
      PRIORIDADES[p],
      resumo.por_prioridade[p] ?? 0,
    ]),
    [["Triagem manual", resumo.contingencia]],
  ]

  return (
    <section aria-label="Contadores" className="flex flex-wrap justify-center gap-x-8 gap-y-4 text-center">
      {grupos.map((grupo) => (
        <dl key={grupo[0][0]} className="flex flex-wrap gap-x-5 gap-y-1">
          {grupo.map(([rotulo, valor]) => (
            <div key={rotulo} className="flex flex-col">
              <dt className="text-sm text-muted-foreground">{rotulo}</dt>
              <dd className="text-xl leading-tight font-extrabold tabular-nums">{valor}</dd>
            </div>
          ))}
        </dl>
      ))}
    </section>
  )
}
