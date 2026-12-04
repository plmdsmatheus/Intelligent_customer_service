import { ArrowLeft, RotateCcw } from "lucide-react"
import { Link } from "react-router"
import { AreaDaEquipe, useAtendente } from "@/components/AreaDaEquipe"
import { Aviso } from "@/components/chat/controles"
import { AvaliacaoDaIA } from "@/components/dashboard/AvaliacaoDaIA"
import { Contadores } from "@/components/dashboard/Contadores"
import { BOTAO_SECUNDARIO } from "@/components/dashboard/estilos"
import { Pendencias } from "@/components/dashboard/Pendencias"
import { useAvaliacao } from "@/lib/avaliacao"
import { useResumo } from "@/lib/consultas"
import { cn } from "@/lib/utils"

export function Indicadores() {
  const eu = useAtendente()
  const resumo = useResumo("", !!eu.data)
  const avaliacao = useAvaliacao(!!eu.data?.admin)

  return (
    <AreaDaEquipe titulo="Indicadores" eu={eu} erros={[resumo.error, avaliacao.error]}>
      {(usuario) => (
        <div className="flex flex-col items-center gap-8 text-center">
          <Link to="/dashboard" className={cn(BOTAO_SECUNDARIO, "self-start")}>
            <ArrowLeft aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2.25} />
            Voltar às solicitações
          </Link>
          {resumo.data ? (
            <>
              {resumo.error && <Aviso>Não foi possível atualizar. Mostrando os últimos dados.</Aviso>}
              <Contadores resumo={resumo.data} />
              <Pendencias resumo={resumo.data} />
            </>
          ) : resumo.error ? (
            <div className="space-y-3">
              <Aviso>Não foi possível carregar os indicadores.</Aviso>
              <button type="button" className={BOTAO_SECUNDARIO} onClick={() => resumo.refetch()}>
                <RotateCcw aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2.25} />
                Tentar novamente
              </button>
            </div>
          ) : (
            <p role="status" className="text-muted-foreground">
              Carregando os indicadores.
            </p>
          )}
          {usuario.admin && <AvaliacaoDaIA consulta={avaliacao} />}
        </div>
      )}
    </AreaDaEquipe>
  )
}
