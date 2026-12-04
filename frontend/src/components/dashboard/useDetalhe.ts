import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { ATUALIZACAO } from "@/lib/consultas"
import { buscarDaEquipe, ErroDaApi, type Usuario } from "@/lib/equipe"
import type { Alteracao, Departamento, Detalhada } from "@/lib/solicitacoes"

const caminho = (id: number) => `/api/solicitacoes/${id}/`

export const saiuDoAlcance = (erro: unknown) => erro instanceof ErroDaApi && erro.status === 404

/** Depois desta mudança o atendente continua enxergando a solicitação? */
export const vaiPerderDeVista = (usuario: Usuario, destino: string | undefined) =>
  !usuario.admin && !!destino && !usuario.departamentos.some((d) => d.slug === destino)

type Pedido = { id: number; mudancas: Alteracao }

export function useDetalhe(
  aberta: number | null,
  usuario: Usuario | undefined,
  aoTransferir: () => void,
) {
  const cliente = useQueryClient()
  const [transferida, setTransferida] = useState("")
  const detalhe = useQuery({
    ...ATUALIZACAO,
    queryKey: ["solicitacao", aberta],
    queryFn: () => buscarDaEquipe<Detalhada>(caminho(aberta!)),
    enabled: !!usuario && !!aberta,
  })
  const departamentos = useQuery({
    queryKey: ["departamentos"],
    queryFn: () => buscarDaEquipe<Departamento[]>("/api/departamentos/"),
    enabled: !!usuario && !!aberta,
    retry: false,
    networkMode: "always",
  })
  // Trava imediata contra clique duplo, antes de o React redesenhar o botão
  const gravando = useRef(new Set<number>())
  const atualizarListas = () => {
    cliente.invalidateQueries({ queryKey: ["solicitacoes"] })
    cliente.invalidateQueries({ queryKey: ["resumo"] })
  }
  const envio = useMutation<Detalhada, Error, Pedido>({
    mutationFn: ({ id, mudancas }) => buscarDaEquipe<Detalhada>(caminho(id), mudancas),
    networkMode: "always",
    onSuccess: (nova, { id, mudancas }) => {
      if (usuario && vaiPerderDeVista(usuario, mudancas.departamento)) {
        setTransferida(`Solicitação ${nova.protocolo} transferida para ${nova.departamento.nome}.`)
        cliente.removeQueries({ queryKey: ["solicitacao", id] })
        // Quem já abriu outra enquanto gravava não tem o painel fechado
        if (id === aberta) aoTransferir()
      } else {
        cliente.setQueryData(["solicitacao", id], nova)
      }
      atualizarListas()
    },
    onError: (erro) => {
      if (saiuDoAlcance(erro)) atualizarListas()
    },
    onSettled: (_nova, _erro, { id }) => {
      gravando.current.delete(id)
    },
  })

  const { reset } = envio
  // O resultado de uma gravação pertence à solicitação em que ela foi feita
  useEffect(() => {
    reset()
    if (aberta) setTransferida("")
  }, [aberta, reset])

  function salvar(pedido: Pedido) {
    if (gravando.current.has(pedido.id)) return
    gravando.current.add(pedido.id)
    envio.mutate(pedido)
  }

  return { detalhe, departamentos, envio, salvar, transferida }
}
