import type { ReactNode } from "react"
import { CORES_DAS_LINHAS } from "@/lib/departamentos"
import { NOME_DO_PRODUTO } from "@/lib/marca"
import { cn } from "@/lib/utils"

type Props = { titulo: string; largura?: string; acao?: ReactNode; children?: ReactNode }

export function Cabecalho({ titulo, largura = "max-w-xl", acao, children }: Props) {
  return (
    <>
      <header className="bg-foreground text-background">
        <div className={cn("mx-auto px-5 py-5", largura)}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-[1.65rem] leading-tight font-extrabold text-balance">{titulo}</h1>
              <p className="mt-0.5 text-sm text-background/80">{NOME_DO_PRODUTO}</p>
            </div>
            {acao}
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
