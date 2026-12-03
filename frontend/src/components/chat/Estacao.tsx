import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export type Situacao = "feita" | "atual" | "adiante"

type Props = {
  titulo: string
  situacao: Situacao
  /** Cor da estação de destino, quando a solicitação chega a um departamento. */
  cor?: string
  /** Trecho da linha que desce desta estação até a próxima. */
  trecho?: "percorrido" | "adiante" | "chegando" | "nenhum"
  departamento?: string
  corDoTrecho?: string
  acao?: ReactNode
  children?: ReactNode
}

export function Estacao(props: Props) {
  const { titulo, situacao, cor, trecho = "nenhum", departamento, corDoTrecho, acao, children } =
    props

  return (
    <li
      aria-current={situacao === "atual" ? "step" : undefined}
      data-departamento={departamento}
      className="relative pb-7 pl-14 last:pb-0"
    >
      {trecho !== "nenhum" && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute top-8 -bottom-0.5 left-[13px] w-2",
            trecho === "percorrido" && "bg-foreground",
            trecho === "adiante" && "bg-trilho",
            trecho === "chegando" && "linha-chegando",
          )}
          style={trecho === "chegando" ? { backgroundColor: corDoTrecho } : undefined}
        />
      )}
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-0 left-0 size-[34px] rounded-full border-8 bg-background",
          situacao === "feita" && "border-foreground bg-foreground",
          situacao === "atual" && "border-primary ring-6 ring-primary-claro",
          situacao === "adiante" && "border-trilho",
        )}
        style={cor ? { borderColor: cor, boxShadow: "none" } : undefined}
      />
      <div className="flex min-h-[34px] items-center justify-between gap-3">
        <h2
          className={cn(
            "text-xl leading-tight font-extrabold",
            situacao === "adiante" && "text-muted-foreground",
          )}
        >
          {titulo}
        </h2>
        {acao}
      </div>
      {children}
    </li>
  )
}
