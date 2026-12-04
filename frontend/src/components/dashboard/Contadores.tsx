import {
  ChevronDown,
  ChevronsUp,
  ChevronUp,
  CircleCheck,
  CircleDot,
  Clock3,
  Equal,
  Layers,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react"
import { PRIORIDADES, STATUS, type Prioridade, type Resumo, type Status } from "@/lib/solicitacoes"

const SIMBOLOS: Record<string, LucideIcon> = {
  Total: Layers,
  Abertas: CircleDot,
  "Em andamento": Clock3,
  Resolvidas: CircleCheck,
  Urgente: ChevronsUp,
  Alta: ChevronUp,
  Média: Equal,
  Baixa: ChevronDown,
  "Triagem manual": TriangleAlert,
}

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
          {grupo.map(([rotulo, valor]) => {
            const Simbolo = SIMBOLOS[rotulo]
            return (
              <div key={rotulo} className="flex flex-col items-center">
                <Simbolo aria-hidden="true" className="mb-1 size-5" strokeWidth={2.25} />
                <dt className="text-sm text-muted-foreground">{rotulo}</dt>
                <dd className="text-xl leading-tight font-extrabold tabular-nums">{valor}</dd>
              </div>
            )
          })}
        </dl>
      ))}
    </section>
  )
}
