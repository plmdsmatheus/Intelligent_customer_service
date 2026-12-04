import { LogOut, RotateCcw } from "lucide-react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { Navigate, useLocation, useNavigate } from "react-router"
import { Cabecalho } from "@/components/Cabecalho"
import { Aviso } from "@/components/chat/controles"
import { BOTAO_SECUNDARIO } from "@/components/dashboard/estilos"
import { corDoDepartamento } from "@/lib/departamentos"
import { buscarDaEquipe, SessaoExpirada, type Usuario } from "@/lib/equipe"
import { apagarSessao, lerSessao } from "@/lib/sessao"

export function useAtendente() {
  return useQuery({
    queryKey: ["eu"],
    queryFn: () => buscarDaEquipe<Usuario>("/api/auth/me/"),
    enabled: !!lerSessao(),
    retry: false,
    networkMode: "always",
  })
}

type Props = {
  titulo: string
  eu: ReturnType<typeof useAtendente>
  /** Erros dos pedidos da página: qualquer um pode revelar que a sessão acabou. */
  erros: unknown[]
  children: (usuario: Usuario) => ReactNode
}

export function AreaDaEquipe({ titulo, eu, erros, children }: Props) {
  const local = useLocation()
  const navegar = useNavigate()
  const cliente = useQueryClient()

  const de = local.pathname + local.search
  const expirada = [eu.error, ...erros].some((erro) => erro instanceof SessaoExpirada)
  if (expirada || !lerSessao()) {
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
        titulo={titulo}
        largura="max-w-6xl"
        centralizado
        acao={
          <button
            type="button"
            onClick={sair}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-md border-2 border-background font-bold sm:px-4 hover:bg-background hover:text-foreground focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-background"
          >
            <LogOut aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2.25} />
            <span className="max-sm:sr-only">Sair</span>
          </button>
        }
      >
        {eu.data && <Identificacao usuario={eu.data} />}
      </Cabecalho>

      <main className="mx-auto max-w-6xl px-5 pt-6 pb-12">
        {eu.data ? (
          children(eu.data)
        ) : eu.error ? (
          <div className="mx-auto max-w-sm space-y-3 text-center">
            <Aviso>Não foi possível carregar seus dados.</Aviso>
            <button type="button" className={BOTAO_SECUNDARIO} onClick={() => eu.refetch()}>
              <RotateCcw aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2.25} />
              Tentar novamente
            </button>
          </div>
        ) : (
          <p role="status" className="text-center text-muted-foreground">
            Carregando seus dados.
          </p>
        )}
      </main>
    </div>
  )
}

function Identificacao({ usuario }: { usuario: Usuario }) {
  return (
    <div className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 sm:mt-4">
      <p className="font-extrabold break-words">{usuario.nome || usuario.usuario}</p>
      {usuario.admin ? (
        <p>Todos os departamentos</p>
      ) : usuario.departamentos.length ? (
        <ul aria-label="Seus departamentos" className="flex flex-wrap justify-center gap-x-4 gap-y-1">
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
