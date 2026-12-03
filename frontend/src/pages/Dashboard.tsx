import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Navigate, useLocation, useNavigate } from "react-router"
import { Cabecalho } from "@/components/Cabecalho"
import { Aviso, Botao } from "@/components/chat/controles"
import { Solicitacoes, useSolicitacoes } from "@/components/dashboard/Solicitacoes"
import { corDoDepartamento } from "@/lib/departamentos"
import { buscarDaEquipe, SessaoExpirada, type Usuario } from "@/lib/equipe"
import { apagarSessao, lerSessao } from "@/lib/sessao"

export function Dashboard() {
  const local = useLocation()
  const navegar = useNavigate()
  const cliente = useQueryClient()
  const sessao = lerSessao()
  const eu = useQuery({
    queryKey: ["eu"],
    queryFn: () => buscarDaEquipe<Usuario>("/api/auth/me/"),
    enabled: !!sessao,
    retry: false,
    networkMode: "always",
  })

  const solicitacoes = useSolicitacoes(eu.data)

  const de = local.pathname + local.search
  const expirada = [eu, solicitacoes.lista, solicitacoes.resumo].some(
    (pedido) => pedido.error instanceof SessaoExpirada,
  )
  if (expirada || !sessao) {
    return <Navigate to="/login" replace state={{ de, expirada }} />
  }

  function sair() {
    apagarSessao()
    // O próximo a entrar nesta aba não pode ver dados guardados do anterior
    cliente.removeQueries()
    navegar("/login", { replace: true })
  }

  return (
    <div className="min-h-dvh">
      <Cabecalho
        titulo="Solicitações"
        largura="max-w-6xl"
        acao={
          <button
            type="button"
            onClick={sair}
            className="min-h-11 shrink-0 rounded-md border-2 border-background px-4 font-bold hover:bg-background hover:text-foreground focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-background"
          >
            Sair
          </button>
        }
      >
        {eu.data && <Identificacao usuario={eu.data} />}
      </Cabecalho>

      <main className="mx-auto max-w-6xl px-5 pt-6 pb-12">
        {eu.data ? (
          <Solicitacoes usuario={eu.data} {...solicitacoes} />
        ) : eu.error ? (
          <div className="max-w-sm space-y-3">
            <Aviso>Não foi possível carregar seus dados.</Aviso>
            <Botao onClick={() => eu.refetch()}>Tentar novamente</Botao>
          </div>
        ) : (
          <p role="status" className="text-muted-foreground">
            Carregando seus dados.
          </p>
        )}
      </main>
    </div>
  )
}

function Identificacao({ usuario }: { usuario: Usuario }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1">
      <p className="font-extrabold break-words">{usuario.nome || usuario.usuario}</p>
      {usuario.admin ? (
        <p>Todos os departamentos</p>
      ) : usuario.departamentos.length ? (
        <ul aria-label="Seus departamentos" className="flex flex-wrap gap-x-4 gap-y-1">
          {usuario.departamentos.map((departamento) => (
            <li key={departamento.id} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-3 rounded-full ring-2 ring-background"
                style={{ backgroundColor: corDoDepartamento(departamento.slug) }}
              />
              {departamento.nome}
            </li>
          ))}
        </ul>
      ) : (
        <p>Nenhum departamento vinculado. Fale com o administrador.</p>
      )}
    </div>
  )
}
