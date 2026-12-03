import type { ReactNode } from "react"
import { CORES_DAS_LINHAS } from "@/lib/departamentos"
import { NOME_DO_PRODUTO } from "@/lib/marca"
import { cn } from "@/lib/utils"

type Props = {
  titulo: string
  largura?: string
  /** Título e conteúdo no centro, com a ação no canto. */
  centralizado?: boolean
  acao?: ReactNode
  children?: ReactNode
}

export function Cabecalho(props: Props) {
  const { titulo, largura = "max-w-xl", centralizado, acao, children } = props

  return (
    <>
      <header className="bg-foreground text-background">
        <div className={cn("relative mx-auto px-5 py-5", largura, centralizado && "text-center")}>
          <div
            className={cn(
              "flex gap-4",
              // Em tela estreita a ação ganha a própria linha, para não cobrir o título
              centralizado ? "flex-col items-center" : "items-start justify-between",
            )}
          >
            <div>
              <h1 className="text-[1.65rem] leading-tight font-extrabold text-balance">{titulo}</h1>
              <p className="mt-0.5 text-sm text-background/80">{NOME_DO_PRODUTO}</p>
            </div>
            {acao && centralizado ? (
              <div className="order-first self-end sm:absolute sm:top-5 sm:right-5">{acao}</div>
            ) : (
              acao
            )}
          </div>
          {children}
        </div>
      </header>
      <div aria-hidden="true" className="flex h-2.5">
        {CORES_DAS_LINHAS.map((linha) => (
          <span key={linha} className="flex-1" style={{ backgroundColor: linha }} />
        ))}
      </div>
    </>
  )
}
