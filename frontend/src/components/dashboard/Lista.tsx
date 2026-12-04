import { CircleCheck, CircleDot, Clock3, TriangleAlert } from "lucide-react"
import { Link } from "react-router"
import { formatarData } from "@/lib/datas"
import { corDoDepartamento } from "@/lib/departamentos"
import { SEPARADOR } from "@/lib/texto"
import { PRIORIDADES, STATUS, type Prioridade, type Solicitacao, type Status } from "@/lib/solicitacoes"
import { cn } from "@/lib/utils"

// Cores de sinal, do vermelho ao verde; a palavra sempre aparece junto
const SINAL: Record<Prioridade, string> = {
  urgente: "bg-sinal-urgente text-white",
  alta: "bg-sinal-alta text-foreground",
  media: "bg-sinal-media text-foreground",
  baixa: "bg-sinal-baixa text-white",
}
// O que já foi resolvido não disputa atenção com o que está pendente
const SINAL_APAGADO = "border-2 border-trilho text-muted-foreground"

// O status pesa em tinta, sem gastar as cores do sinal nem as dos departamentos
const FAIXA: Record<Status, [typeof CircleDot, string]> = {
  aberta: [CircleDot, "bg-foreground text-background"],
  em_andamento: [Clock3, "bg-primary-claro text-foreground"],
  resolvida: [CircleCheck, "bg-resolvida text-muted-foreground"],
}

type Props = {
  itens: Solicitacao[]
  /** Solicitação com o painel aberto: a lista fica mais estreita. */
  aberta: number | null
  enderecoDe: (id: number) => string
}

export const idDoItem = (id: number) => `solicitacao-${id}`

export function Lista({ itens, aberta, enderecoDe }: Props) {
  return (
    <ul aria-label="Solicitações" className="space-y-2.5">
      {itens.map((item) => {
        const [Simbolo, tinta] = FAIXA[item.status]
        return (
          <li
            key={item.id}
            data-departamento={item.departamento.slug}
            className={cn(
              // relative: o link do assunto se estende por cima do card inteiro
              "relative flex overflow-hidden rounded-md border-2",
              aberta === item.id
                ? "border-primary bg-primary-claro/40"
                : "border-trilho hover:border-primary",
            )}
          >
            <div
              className={cn(
                "grid min-w-0 flex-1 content-center gap-x-5 gap-y-1.5 px-2.5 py-3 sm:px-3",
                aberta
                  ? "gap-x-4 gap-y-1 md:grid-cols-[5.5rem_minmax(0,1fr)]"
                  : "md:grid-cols-[5.5rem_minmax(0,1fr)_12rem_6rem] md:items-center",
              )}
            >
              <p>
                <span
                  className={cn(
                    "inline-block rounded px-2 py-0.5 text-sm font-extrabold",
                    item.status === "resolvida" ? SINAL_APAGADO : SINAL[item.prioridade],
                  )}
                >
                  {PRIORIDADES[item.prioridade]}
                </span>
              </p>
              <div className="min-w-0">
                <p className="font-extrabold break-words">
                  <Link
                    id={idDoItem(item.id)}
                    to={enderecoDe(item.id)}
                    aria-current={aberta === item.id ? "true" : undefined}
                    className="rounded underline-offset-4 after:absolute after:inset-0 hover:text-primary hover:underline focus-visible:outline-3 focus-visible:outline-primary"
                  >
                    {item.assunto}
                  </Link>
                </p>
                <p className="text-sm break-words text-muted-foreground">
                  {item.nome}
                  {SEPARADOR}
                  <span className="whitespace-nowrap tabular-nums">{item.protocolo}</span>
                </p>
                {item.origem === "contingencia" && (
                  <p className="mt-1 inline-flex items-center gap-1.5 rounded border-2 border-dashed border-foreground px-2 py-0.5 text-sm font-bold">
                    <TriangleAlert aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.5} />
                    Revisar classificação
                  </p>
                )}
              </div>
              {/* Com o painel aberto, departamento e data dividem uma linha sob o assunto */}
              <div
                className={
                  aberta ? "flex flex-wrap items-center gap-x-4 text-sm md:col-start-2" : "contents"
                }
              >
                <p className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-3 shrink-0 rounded-full"
                    style={{ backgroundColor: corDoDepartamento(item.departamento.slug) }}
                  />
                  {item.departamento.nome}
                </p>
                <p className="text-sm text-muted-foreground tabular-nums">
                  <time dateTime={item.criado_em}>{formatarData(item.criado_em)}</time>
                </p>
              </div>
            </div>
            <p
              data-status={item.status}
              className={cn(
                "flex w-[4.75rem] shrink-0 flex-col items-center justify-center gap-1 px-0.5",
                "text-center text-[0.8125rem] leading-tight font-extrabold sm:w-32 sm:text-sm",
                tinta,
              )}
            >
              <Simbolo aria-hidden="true" className="size-6" strokeWidth={2.5} />
              {STATUS[item.status]}
            </p>
          </li>
        )
      })}
    </ul>
  )
}
