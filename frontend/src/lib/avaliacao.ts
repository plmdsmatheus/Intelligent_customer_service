import { useQuery } from "@tanstack/react-query"
import { ATUALIZACAO } from "@/lib/consultas"
import { buscarDaEquipe, ErroDaApi } from "@/lib/equipe"

export type Avaliacao = {
  gerado_em: string
  modelo: string
  casos: number
  respondidos: number
  falhas: number
  tempo_medio_ms: number | null
  acertos: { departamento: number; prioridade: number; ambos: number }
  departamentos: {
    slug: string
    nome: string
    esperados: number
    acertos: number
    falsos_positivos: number
    falsos_negativos: number
  }[]
  urgencia: { falsos_positivos: number; falsos_negativos: number }
}

/** null quando o comando nunca foi rodado. */
async function buscarAvaliacao() {
  try {
    return await buscarDaEquipe<Avaliacao>("/api/avaliacao/")
  } catch (erro) {
    if (erro instanceof ErroDaApi && erro.status === 404) return null
    throw erro
  }
}

export function useAvaliacao(enabled: boolean) {
  return useQuery({ ...ATUALIZACAO, queryKey: ["avaliacao"], queryFn: buscarAvaliacao, enabled })
}
