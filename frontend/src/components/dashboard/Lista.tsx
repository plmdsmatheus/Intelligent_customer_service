import { Calendar, Hash, TriangleAlert, User } from "lucide-react"
import { Fragment } from "react"
import { Link } from "react-router"
import { formatarData } from "@/lib/datas"
import { corDoDepartamento } from "@/lib/departamentos"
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

// Quantas das três estações a solicitação já percorreu
const PERCORRIDAS: Record<Status, number> = { aberta: 1, em_andamento: 2, resolvida: 3 }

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
      {itens.map((item) => (
          <li
            key={item.id}
            data-departamento={item.departamento.slug}
            className={cn(
              // relative: o link do assunto se estende por cima do card inteiro
              "relative flex flex-col rounded-md border-2 sm:flex-row sm:items-center",
              aberta === item.id
                ? "border-primary bg-primary-claro/40"
                : "border-trilho hover:border-primary",
            )}
          >
            <div
              className={cn(
                "grid min-w-0 flex-1 content-center gap-x-5 gap-y-1.5 px-3 py-3",
                aberta
                  ? "gap-x-4 gap-y-1 md:grid-cols-[5.5rem_minmax(0,1fr)]"
                  : "md:grid-cols-[5.5rem_minmax(0,1fr)_11rem_7.5rem] md:items-center",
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
                <p className="flex flex-wrap items-center gap-x-4 text-sm text-muted-foreground">
                  <span className="flex min-w-0 items-center gap-1.5 break-words">
                    <User aria-hidden="true" className="size-4 shrink-0" />
                    {item.nome}
                  </span>
                  <span className="inline-block whitespace-nowrap tabular-nums">
                    <Hash aria-hidden="true" className="mr-1 inline size-4 align-[-3px]" />
                    {item.protocolo}
                  </span>
                </p>
                {(item.origem === "contingencia" || item.revisar) && (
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
                <p className="flex items-center gap-1.5 text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                  <Calendar aria-hidden="true" className="size-4 shrink-0" />
                  <time dateTime={item.criado_em}>{formatarData(item.criado_em)}</time>
                </p>
              </div>
            </div>
            <Trilho status={item.status} />
          </li>
      ))}
    </ul>
  )
}

/** Como a linha do chat, deitada: mostra em que estação a solicitação está. */
function Trilho({ status }: { status: Status }) {
  const resolvida = status === "resolvida"
  // O que já foi resolvido fica em cinza
  const tinta = resolvida ? "border-borda-campo bg-borda-campo" : "border-foreground bg-foreground"
  return (
    <div
      data-status={status}
      className="flex shrink-0 flex-col items-end gap-1 self-end px-3 pb-3 sm:w-36 sm:items-center sm:self-center sm:py-3"
    >
      <span aria-hidden="true" className="flex items-center">
        {[1, 2, 3].map((estacao) => {
          const percorrida = estacao <= PERCORRIDAS[status]
          return (
            <Fragment key={estacao}>
              {estacao > 1 && (
                <span
                  data-trecho
                  className={cn(
                    "h-1 w-5",
                    percorrida ? (resolvida ? "bg-borda-campo" : "bg-foreground") : "bg-trilho",
                  )}
                />
              )}
              <span
                data-estacao
                data-percorrida={percorrida ? "" : undefined}
                className={cn(
                  "size-3.5 rounded-full border-[3px]",
                  percorrida ? tinta : "border-borda-campo bg-background",
                )}
              />
            </Fragment>
          )
        })}
      </span>
      <p
        className={cn(
          "text-sm leading-tight font-extrabold whitespace-nowrap",
          resolvida && "text-muted-foreground",
        )}
      >
        {STATUS[status]}
      </p>
    </div>
  )
}
