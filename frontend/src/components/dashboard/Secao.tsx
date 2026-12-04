import type { LucideIcon } from "lucide-react"
import { useId, type ReactNode } from "react"

/** Bloco dos indicadores, nomeado pelo próprio título. */
export function Secao(props: { titulo: string; simbolo: LucideIcon; children: ReactNode }) {
  const { titulo, simbolo: Simbolo, children } = props
  const id = useId()
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="flex items-center gap-2 text-xl font-extrabold">
        <Simbolo aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.25} />
        {titulo}
      </h2>
      {children}
    </section>
  )
}
