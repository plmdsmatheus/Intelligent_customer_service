import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { buscarDaEquipe } from "@/lib/equipe"
import type { Resumo } from "@/lib/solicitacoes"

export const ATUALIZACAO = {
  retry: false,
  networkMode: "always",
  // Pausa sozinho com a aba em segundo plano
  refetchInterval: 30_000,
} as const

export function useResumo(filtros: string, enabled: boolean) {
  return useQuery({
    ...ATUALIZACAO,
    queryKey: ["resumo", filtros],
    queryFn: () => buscarDaEquipe<Resumo>(`/api/solicitacoes/resumo/${filtros}`),
    enabled,
    placeholderData: keepPreviousData,
  })
}
