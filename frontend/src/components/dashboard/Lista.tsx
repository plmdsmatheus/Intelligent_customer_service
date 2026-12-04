import { TriangleAlert } from "lucide-react"
import { Link } from "react-router"
import { formatarData } from "@/lib/datas"
import { corDoDepartamento } from "@/lib/departamentos"
import { SEPARADOR } from "@/lib/texto"
import { PRIORIDADES, STATUS, type Prioridade, type Solicitacao } from "@/lib/solicitacoes"
import { cn } from "@/lib/utils"

// A palavra sempre aparece; o peso visual só ajuda a achar o que é urgente
const DESTAQUE: Record<Prioridade, string> = {
  urgente: "bg-destructive text-white font-extrabold",
  alta: "border-2 border-destructive text-destructive font-extrabold",
  media: "border-2 border-trilho font-bold",
  baixa: "border-2 border-trilho text-muted-foreground",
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
    <ul aria-label="Solicitações" className="divide-y-2 divide-trilho border-y-2 border-trilho">
      {itens.map((item) => (
        <li
          key={item.id}
          data-departamento={item.departamento.slug}
          className={cn(
            // relative: o link do assunto se estende por cima da linha inteira
            "relative grid gap-x-6 gap-y-1.5 px-3 py-3",
            aberta
              ? "gap-x-4 gap-y-1 md:grid-cols-[5.5rem_minmax(0,1fr)]"
              : "md:grid-cols-[7.5rem_minmax(0,1fr)_14rem_9rem] md:items-center",
            aberta === item.id ? "bg-primary-claro" : "hover:bg-primary-claro/40",
          )}
        >
          <p>
            <span
              className={cn(
                "inline-block rounded px-2 py-0.5 text-sm",
                // O que já foi resolvido não disputa atenção com o que está pendente
                item.status === "resolvida" ? DESTAQUE.baixa : DESTAQUE[item.prioridade],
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
                <TriangleAlert aria-hidden="true" className="size-4" strokeWidth={2.5} />
                Revisar classificação
              </p>
            )}
          </div>
          {/* Com o painel aberto, departamento e situação dividem uma linha sob o assunto */}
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
            <p className={cn("text-sm", aberta && "flex gap-2")}>
              <span className="block font-bold">{STATUS[item.status]}</span>
              <time dateTime={item.criado_em} className="text-muted-foreground tabular-nums">
                {formatarData(item.criado_em)}
              </time>
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}
