import { Link } from "react-router"
import { AreaDaEquipe, useAtendente } from "@/components/AreaDaEquipe"
import { Aviso } from "@/components/chat/controles"
import { Contadores } from "@/components/dashboard/Contadores"
import { BOTAO_SECUNDARIO } from "@/components/dashboard/estilos"
import { useResumo } from "@/lib/consultas"

export function Indicadores() {
  const eu = useAtendente()
  const resumo = useResumo("", !!eu.data)

  return (
    <AreaDaEquipe titulo="Indicadores" eu={eu} erros={[resumo.error]}>
      {() => (
        <div className="flex flex-col items-center gap-8 pt-2 text-center">
          {resumo.data ? (
            <>
              {resumo.error && <Aviso>Não foi possível atualizar. Mostrando os últimos dados.</Aviso>}
              <Contadores resumo={resumo.data} />
            </>
          ) : resumo.error ? (
            <div className="space-y-3">
              <Aviso>Não foi possível carregar os indicadores.</Aviso>
              <button type="button" className={BOTAO_SECUNDARIO} onClick={() => resumo.refetch()}>
                Tentar novamente
              </button>
            </div>
          ) : (
            <p role="status" className="text-muted-foreground">
              Carregando os indicadores.
            </p>
          )}
          <Link
            to="/dashboard"
            className="rounded py-1 font-bold text-primary underline underline-offset-4 hover:text-primary-forte focus-visible:outline-3 focus-visible:outline-primary"
          >
            Ver solicitações
          </Link>
        </div>
      )}
    </AreaDaEquipe>
  )
}
