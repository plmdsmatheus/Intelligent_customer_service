import { aparar, erroDoServidor, type Dados, type Erro } from "@/lib/solicitacao"

export type Registrada = {
  protocolo: string
  departamento: string
  departamento_slug: string
  resposta: string
}

/** Erro com texto pronto para o assinante. */
export class ErroDeEnvio extends Error {
  /** Segundos até o servidor aceitar um novo envio, quando ele informa. */
  readonly esperaEmSegundos?: number

  /** Campo recusado pelo servidor, para o chat abrir a estação certa. */
  readonly recusado?: Erro

  constructor(mensagem: string, detalhes: { esperaEmSegundos?: number; recusado?: Erro } = {}) {
    super(mensagem)
    this.esperaEmSegundos = detalhes.esperaEmSegundos
    this.recusado = detalhes.recusado
  }
}

/** Sem número: o tempo restante aparece no botão e a frase não fica desatualizada. */
export const AVISO_DE_ESPERA =
  "Muitos envios em pouco tempo. Aguarde a contagem para tentar novamente."

const FALHA = "Não foi possível enviar. Sua mensagem continua aqui; tente novamente."

export async function registrarSolicitacao(dados: Dados): Promise<Registrada> {
  // Sem limite de tempo no navegador: o backend pode esperar a cota da IA por mais de um minuto
  const resposta = await fetch("/api/solicitacoes/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(aparar(dados)),
  }).catch(() => {
    throw new ErroDeEnvio(FALHA)
  })

  if (resposta.status === 429) {
    const segundos = Number(resposta.headers.get("Retry-After")) || undefined
    const aviso = segundos
      ? AVISO_DE_ESPERA
      : "Muitos envios em pouco tempo. Tente novamente em alguns minutos."
    throw new ErroDeEnvio(aviso, { esperaEmSegundos: segundos })
  }

  const corpo = await resposta.json().catch(() => null)
  if (resposta.status === 400 && corpo) {
    const recusas = corpo as Record<string, string[]>
    const motivos = Object.values(recusas).flat()
    throw new ErroDeEnvio(motivos.join(" ") || FALHA, { recusado: erroDoServidor(recusas) })
  }
  if (!resposta.ok || !corpo) throw new ErroDeEnvio(FALHA)
  return corpo as Registrada
}
