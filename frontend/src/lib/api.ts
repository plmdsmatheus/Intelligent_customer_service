import { aparar, type Dados } from "@/lib/solicitacao"

export type Registrada = {
  protocolo: string
  departamento: string
  departamento_slug: string
  resposta: string
}

/** Erro com texto pronto para o assinante. */
export class ErroDeEnvio extends Error {}

const FALHA = "Não foi possível enviar. Sua mensagem continua aqui; tente novamente."

function espera(cabecalho: string | null) {
  const segundos = Number(cabecalho)
  if (!segundos) return "alguns minutos"
  if (segundos < 60) return `${segundos} segundos`
  const minutos = Math.ceil(segundos / 60)
  return minutos === 1 ? "1 minuto" : `${minutos} minutos`
}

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
    const quando = espera(resposta.headers.get("Retry-After"))
    throw new ErroDeEnvio(`Muitos envios em pouco tempo. Tente novamente em ${quando}.`)
  }

  const corpo = await resposta.json().catch(() => null)
  if (resposta.status === 400 && corpo) {
    const motivos = Object.values(corpo as Record<string, string[]>).flat()
    throw new ErroDeEnvio(motivos.join(" ") || FALHA)
  }
  if (!resposta.ok || !corpo) throw new ErroDeEnvio(FALHA)
  return corpo as Registrada
}
