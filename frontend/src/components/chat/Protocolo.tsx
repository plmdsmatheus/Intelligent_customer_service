import { useState } from "react"
import { Link } from "@/components/chat/controles"

export function Protocolo({ codigo }: { codigo: string }) {
  const [retorno, setRetorno] = useState("")

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo)
      setRetorno("Protocolo copiado.")
    } catch {
      // Sem permissão, ou fora de HTTPS, onde a área de transferência não existe
      setRetorno("Não foi possível copiar. Selecione o protocolo e copie.")
    }
  }

  return (
    <div>
      <dl id="protocolo">
        <dt className="text-muted-foreground">Protocolo</dt>
        <dd className="text-[clamp(1rem,5.6vw,1.5rem)] font-extrabold tabular-nums select-all">
          {codigo}
        </dd>
      </dl>
      <Link className="my-0" onClick={copiar}>
        Copiar protocolo
      </Link>
      <p role="status" className="text-muted-foreground">
        {retorno}
      </p>
    </div>
  )
}
