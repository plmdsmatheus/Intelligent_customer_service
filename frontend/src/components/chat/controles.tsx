import type { ComponentProps, Ref } from "react"
import { cn } from "@/lib/utils"

export function Botao({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      className={cn(
        "flex min-h-13 w-full items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 text-lg font-extrabold text-primary-foreground",
        "transition-colors hover:bg-primary-forte focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-primary",
        // aria-disabled em vez de disabled: o botão ocupado não perde o foco do teclado
        "aria-disabled:cursor-wait aria-disabled:bg-muted-foreground",
        className,
      )}
      {...props}
    />
  )
}

export function Link({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "-my-2 inline-flex shrink-0 items-center gap-1.5 rounded px-1 py-2.5 font-bold text-primary underline underline-offset-4",
        "hover:text-primary-forte focus-visible:outline-3 focus-visible:outline-primary",
        className,
      )}
      {...props}
    />
  )
}

const CAIXA = cn(
  "block w-full rounded-md border-2 border-borda-campo bg-background px-3.5 py-3 text-lg",
  "focus:border-primary focus:outline-3 focus:outline-primary-claro aria-invalid:border-destructive",
)

type CampoProps = {
  id: string
  rotulo: string
  valor: string
  aoMudar: (valor: string) => void
  limite: number
  erro?: string
  descricao?: string
  ref?: Ref<HTMLInputElement & HTMLTextAreaElement>
  multilinha?: boolean
} & Pick<ComponentProps<"input">, "type" | "autoComplete" | "inputMode">

export function Campo(props: CampoProps) {
  const { id, rotulo, valor, aoMudar, limite, erro, descricao, ref, multilinha, ...resto } = props
  const comum = {
    id,
    ref,
    value: valor,
    maxLength: limite,
    className: CAIXA,
    "aria-invalid": erro ? true : undefined,
    "aria-describedby": descricao,
    onChange: (e: { target: { value: string } }) => aoMudar(e.target.value),
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-bold">
        {rotulo}
      </label>
      {multilinha ? (
        // Cresce com o texto onde há field-sizing; nos demais navegadores fica na altura mínima
        <textarea
          {...comum}
          className={cn(CAIXA, "field-sizing-content max-h-[60vh] min-h-36 resize-y leading-snug")}
        />
      ) : (
        <input {...comum} {...resto} />
      )}
    </div>
  )
}

export function Aviso({ id, children }: { id?: string; children: string }) {
  return (
    <p id={id} role="alert" className="font-bold text-destructive">
      {children}
    </p>
  )
}
