import { TriangleAlert } from "lucide-react"
import { Link } from "react-router"
import { formatarData } from "@/lib/datas"
import { corDoDepartamento } from "@/lib/departamentos"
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
            "grid gap-x-6 gap-y-1.5 py-3",
            aberta ? "px-3" : "md:grid-cols-[7.5rem_minmax(0,1fr)_14rem_9rem] md:items-center",
            aberta === item.id && "bg-primary-claro",
          )}
        >
          <p>
            <span className={cn("inline-block rounded px-2 py-0.5 text-sm", DESTAQUE[item.prioridade])}>
              {PRIORIDADES[item.prioridade]}
            </span>
          </p>
          <div className="min-w-0">
            <p className="font-extrabold break-words">
              <Link
                id={idDoItem(item.id)}
                to={enderecoDe(item.id)}
                aria-current={aberta === item.id ? "true" : undefined}
                className="rounded underline-offset-4 hover:text-primary hover:underline focus-visible:outline-3 focus-visible:outline-primary"
              >
                {item.assunto}
              </Link>
            </p>
            <p className="text-sm break-words text-muted-foreground">
              {item.nome} · <span className="tabular-nums">{item.protocolo}</span>
            </p>
            {item.origem === "contingencia" && (
              <p className="mt-1 inline-flex items-center gap-1.5 rounded border-2 border-dashed border-foreground px-2 py-0.5 text-sm font-bold">
                <TriangleAlert aria-hidden="true" className="size-4" strokeWidth={2.5} />
                Revisar classificação
              </p>
            )}
          </div>
          <p className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-3 shrink-0 rounded-full"
              style={{ backgroundColor: corDoDepartamento(item.departamento.slug) }}
            />
            {item.departamento.nome}
          </p>
          <p className="text-sm">
            <span className="block font-bold">{STATUS[item.status]}</span>
            <time dateTime={item.criado_em} className="text-muted-foreground tabular-nums">
              {formatarData(item.criado_em)}
            </time>
          </p>
        </li>
      ))}
    </ul>
  )
}
