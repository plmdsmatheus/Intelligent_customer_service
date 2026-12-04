import type { LucideIcon } from "lucide-react"
import type { ReactNode, Ref } from "react"
import { cn } from "@/lib/utils"

export type Situacao = "feita" | "atual" | "adiante"

type Props = {
  titulo: string
  simbolo: LucideIcon
  situacao: Situacao
  /** Trecho da linha que desce desta estação até a próxima. */
  trecho?: "percorrido" | "adiante" | "chegando" | "nenhum"
  corDoTrecho?: string
  /** Estação final já alcançada: vira o terminal, na cor do departamento. */
  terminal?: { cor: string; placa: ReactNode }
  departamento?: string
  acao?: ReactNode
  children?: ReactNode
  className?: string
  ref?: Ref<HTMLLIElement>
}

export function Estacao(props: Props) {
  const { titulo, simbolo: Simbolo, situacao, trecho = "nenhum", corDoTrecho, terminal } = props

  const nomeDaEstacao = (
    <h2
      className={cn(
        "flex items-center gap-2 text-xl leading-tight font-extrabold",
        situacao === "adiante" && "text-muted-foreground",
        // Sobre a cor da linha, texto grande e em negrito para manter o contraste
        terminal && "text-lg font-bold",
      )}
    >
      <Simbolo aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.25} />
      {titulo}
    </h2>
  )

  return (
    <li
      ref={props.ref}
      aria-current={situacao === "atual" ? "step" : undefined}
      data-departamento={props.departamento}
      className={cn("relative scroll-mt-4 pb-7 pl-14 last:pb-0", props.className)}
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
      {terminal ? (
        // Placa de sinalização: faixa sem cantos arredondados, que a linha alcança por cima
        <div
          className="relative -mr-5 -ml-19 py-5 pr-5 pl-19 text-white"
          style={{ backgroundColor: terminal.cor }}
        >
          <span
            aria-hidden="true"
            className="absolute top-6 left-[17px] size-10 rounded-full border-[12px] border-white"
          />
          {terminal.placa}
          {nomeDaEstacao}
        </div>
      ) : (
        <>
          <span
            aria-hidden="true"
            className={cn(
              "absolute top-0 left-0 size-[34px] rounded-full border-8 bg-background",
              situacao === "feita" && "border-foreground bg-foreground",
              situacao === "atual" && "border-primary ring-6 ring-primary-claro",
              situacao === "adiante" && "border-trilho",
            )}
          />
          <div className="flex min-h-[34px] items-center justify-between gap-3">
            {nomeDaEstacao}
            {props.acao}
          </div>
        </>
      )}
      {props.children}
    </li>
  )
}
