import { Building2, CircleDot, Flag } from "lucide-react"

const SIMBOLOS = { departamento: Building2, prioridade: Flag, status: CircleDot }

/** Rótulo dos campos que filtram e que editam: o mesmo símbolo nos dois lugares. */
export function RotuloDoCampo(props: { campo: keyof typeof SIMBOLOS; children: string }) {
  const Simbolo = SIMBOLOS[props.campo]
  return (
    <span className="flex items-center gap-1.5 text-sm font-bold">
      <Simbolo aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.25} />
      {props.children}
    </span>
  )
}
