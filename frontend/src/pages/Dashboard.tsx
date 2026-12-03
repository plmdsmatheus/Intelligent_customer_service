import { AreaDaEquipe, useAtendente } from "@/components/AreaDaEquipe"
import { Solicitacoes, useSolicitacoes } from "@/components/dashboard/Solicitacoes"

export function Dashboard() {
  const eu = useAtendente()
  const solicitacoes = useSolicitacoes(eu.data)

  return (
    <AreaDaEquipe
      titulo="Solicitações"
      eu={eu}
      erros={[
        solicitacoes.lista.error,
        solicitacoes.resumo.error,
        solicitacoes.painel.detalhe.error,
        solicitacoes.painel.departamentos.error,
        solicitacoes.painel.envio.error,
      ]}
    >
      {(usuario) => <Solicitacoes usuario={usuario} {...solicitacoes} />}
    </AreaDaEquipe>
  )
}
