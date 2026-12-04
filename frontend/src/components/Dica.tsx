import { cn } from "@/lib/utils"

/** Botão que mostra só o símbolo. O nome vai em aria-label e na <Dica />. */
export const BOTAO_DE_ICONE = cn(
  "group inline-flex size-12 shrink-0 items-center justify-center rounded-md",
  "border-2 border-borda-campo bg-background text-foreground",
  "hover:border-primary hover:text-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary",
)

/** Nome do botão, à vista sob o ponteiro ou com o botão em foco. Fica abaixo do ancestral posicionado. */
export function Dica({ texto, className }: { texto: string; className?: string }) {
  return (
    <span
      role="tooltip"
      className={cn(
        "pointer-events-none invisible absolute top-full left-0 z-10 mt-1.5 w-max rounded bg-foreground",
        "px-2.5 py-1 text-left text-sm font-bold text-background",
        "group-hover:visible group-focus:visible",
        className,
      )}
    >
      {texto}
    </span>
  )
}
