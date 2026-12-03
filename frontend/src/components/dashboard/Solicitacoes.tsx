import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { Link, useSearchParams } from "react-router"
import { Aviso } from "@/components/chat/controles"
import { BOTAO_SECUNDARIO } from "@/components/dashboard/estilos"
import { Filtros } from "@/components/dashboard/Filtros"
import { Lista } from "@/components/dashboard/Lista"
import { ATUALIZACAO, useResumo } from "@/lib/consultas"
import { buscarDaEquipe, ErroDaApi, type Usuario } from "@/lib/equipe"
import {
  consulta,
  departamentosFiltraveis,
  lerEndereco,
  POR_PAGINA,
  resumoEmUmaLinha,
  type Pagina,
  type Filtros as Valores,
} from "@/lib/solicitacoes"

export function useSolicitacoes(usuario: Usuario | undefined) {
  const [parametros, definirParametros] = useSearchParams()
  const { filtros, pagina } = lerEndereco(
    parametros,
    usuario ? departamentosFiltraveis(usuario) : [],
  )
  const daLista = consulta({ ...filtros, page: pagina > 1 ? pagina : undefined })
  const doResumo = consulta(filtros)

  const lista = useQuery({
    ...ATUALIZACAO,
    queryKey: ["solicitacoes", daLista],
    queryFn: () => buscarDaEquipe<Pagina>(`/api/solicitacoes/${daLista}`),
    enabled: !!usuario,
    placeholderData: keepPreviousData,
  })
  const resumo = useResumo(doResumo, !!usuario)

  /** Mudar filtro volta à primeira página, pois o total muda. */
  function irPara(novos: Valores, novaPagina = 1, substituir = false) {
    definirParametros(
      consulta({ ...novos, pagina: novaPagina > 1 ? novaPagina : undefined }),
      { replace: substituir },
    )
  }

  const paginaSumiu = pagina > 1 && lista.error instanceof ErroDaApi && lista.error.status === 404
  useEffect(() => {
    if (paginaSumiu) irPara(filtros, 1, true)
  })

  return { filtros, pagina, lista, resumo, irPara }
}

type Props = { usuario: Usuario } & ReturnType<typeof useSolicitacoes>

export function Solicitacoes({ usuario, filtros, pagina, lista, resumo, irPara }: Props) {
  // Só o clique muda o botão: a atualização automática não fica piscando o rótulo
  const [atualizando, setAtualizando] = useState(false)

  async function atualizar() {
    if (atualizando) return
    setAtualizando(true)
    await Promise.all([lista.refetch(), resumo.refetch()])
    setAtualizando(false)
  }

  const paginas = Math.ceil((lista.data?.count ?? 0) / POR_PAGINA)
  const filtrado = Object.values(filtros).some(Boolean)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p className="text-xl font-extrabold tabular-nums">
          {resumo.data && resumoEmUmaLinha(resumo.data)}
        </p>
        <Link
          to="/indicadores"
          className="rounded py-1 font-bold text-primary underline underline-offset-4 hover:text-primary-forte focus-visible:outline-3 focus-visible:outline-primary"
        >
          Ver indicadores
        </Link>
      </div>

      <Filtros
        valores={filtros}
        departamentos={departamentosFiltraveis(usuario)}
        aoMudar={irPara}
      />

      {lista.data && (lista.error || resumo.error) && (
        <Aviso>Não foi possível atualizar. Mostrando os últimos dados.</Aviso>
      )}

      {lista.data ? (
        lista.data.results.length ? (
          <div aria-busy={lista.isPlaceholderData}>
            <Lista itens={lista.data.results} />
          </div>
        ) : (
          <p className="py-6 text-muted-foreground">
            {filtrado
              ? "Nenhuma solicitação com esses filtros."
              : "Nenhuma solicitação por aqui ainda."}
          </p>
        )
      ) : lista.error ? (
        <div className="space-y-3">
          <Aviso>Não foi possível carregar as solicitações.</Aviso>
          <button type="button" className={BOTAO_SECUNDARIO} onClick={atualizar}>
            Tentar novamente
          </button>
        </div>
      ) : (
        <p role="status" className="py-6 text-muted-foreground">
          Carregando solicitações.
        </p>
      )}

      {paginas > 1 && (
        <nav aria-label="Páginas" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <button
            type="button"
            className={BOTAO_SECUNDARIO}
            aria-disabled={pagina <= 1}
            onClick={() => pagina > 1 && irPara(filtros, pagina - 1)}
          >
            Anterior
          </button>
          <p className="order-first w-full text-center tabular-nums sm:order-none sm:w-auto">
            Página {pagina} de {paginas}
          </p>
          <button
            type="button"
            className={BOTAO_SECUNDARIO}
            aria-disabled={pagina >= paginas}
            onClick={() => pagina < paginas && irPara(filtros, pagina + 1)}
          >
            Próxima
          </button>
        </nav>
      )}

      <div className="flex justify-center">
        <button
          type="button"
          className={BOTAO_SECUNDARIO}
          onClick={atualizar}
          aria-disabled={atualizando}
        >
          {atualizando ? "Atualizando…" : "Atualizar"}
        </button>
      </div>
    </div>
  )
}
