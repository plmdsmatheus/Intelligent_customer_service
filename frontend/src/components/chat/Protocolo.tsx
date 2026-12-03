import { Check, Clipboard } from "lucide-react"
import { useState } from "react"

export function Protocolo({ codigo }: { codigo: string }) {
  const [retorno, setRetorno] = useState("")
  const [copiado, setCopiado] = useState(false)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo)
      setCopiado(true)
      setRetorno("Protocolo copiado.")
    } catch {
      // Sem permissão, ou fora de HTTPS, onde a área de transferência não existe
      setRetorno("Não foi possível copiar. Selecione o protocolo e copie.")
    }
  }

  const Icone = copiado ? Check : Clipboard

  return (
    <div>
      <dl id="protocolo">
        <dt className="text-muted-foreground">Protocolo</dt>
        <dd className="-mr-4 flex items-center gap-1">
          <span className="text-[clamp(0.9375rem,4.85vw,1.5rem)] font-extrabold tabular-nums select-all">
            {codigo}
          </span>
          {/* Só o ícone à vista: o nome vem do aria-label e da dica ao passar o mouse */}
          <button
            type="button"
            onClick={copiar}
            aria-label="Copiar protocolo"
            title="Copiar protocolo"
            className="grid size-11 shrink-0 place-items-center rounded-md text-primary transition-colors hover:bg-primary-claro focus-visible:outline-3 focus-visible:outline-primary"
          >
            <Icone aria-hidden="true" className="size-5" strokeWidth={2.5} />
          </button>
        </dd>
      </dl>
      <p role="status" className="text-muted-foreground">
        {retorno}
      </p>
    </div>
  )
}
