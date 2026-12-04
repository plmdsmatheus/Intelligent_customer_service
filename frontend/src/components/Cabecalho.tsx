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
        <div
          className={cn(
            "relative mx-auto px-5 py-5",
            largura,
            centralizado && "py-3 text-center sm:py-5",
          )}
        >
          <div
            className={cn(
              "flex gap-4",
              // Recuo igual dos dois lados: o título fica no centro sem passar sob a ação
              centralizado ? "flex-col items-center px-12 sm:px-24" : "items-start justify-between",
            )}
          >
            <div>
              <h1
                className={cn(
                  "text-[1.65rem] leading-tight font-extrabold text-balance",
                  // Menor no celular, para caber ao lado da ação no canto
                  centralizado && "text-2xl sm:text-[1.65rem]",
                )}
              >
                {titulo}
              </h1>
              <p className="mt-0.5 text-sm text-background/80">{NOME_DO_PRODUTO}</p>
            </div>
            {acao && centralizado ? (
              <div className="absolute top-3 right-3 sm:top-5 sm:right-5">{acao}</div>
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
