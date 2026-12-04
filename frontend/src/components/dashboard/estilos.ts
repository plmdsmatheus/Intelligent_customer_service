import { cn } from "@/lib/utils"

export const BOTAO_SECUNDARIO = cn(
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md border-2 border-borda-campo bg-background px-4 font-bold",
  "hover:border-primary hover:text-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary",
  "aria-disabled:cursor-default aria-disabled:border-trilho aria-disabled:text-muted-foreground",
)

export const SELETOR = cn(
  "min-h-11 rounded-md border-2 border-borda-campo bg-background px-2.5",
  "focus:border-primary focus:outline-3 focus:outline-primary-claro",
)
