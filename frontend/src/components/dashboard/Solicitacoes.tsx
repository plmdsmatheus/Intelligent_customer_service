import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { ChartColumn, ChevronLeft, ChevronRight, CircleAlert, Inbox, RefreshCw, RotateCcw } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router"
import { Aviso } from "@/components/chat/controles"
import { BOTAO_DE_ICONE, Dica } from "@/components/Dica"
import { Detalhe } from "@/components/dashboard/Detalhe"
import { BOTAO_SECUNDARIO } from "@/components/dashboard/estilos"
import { Filtros } from "@/components/dashboard/Filtros"
import { idDoItem, Lista } from "@/components/dashboard/Lista"
import { useDetalhe } from "@/components/dashboard/useDetalhe"
import { ATUALIZACAO, useResumo } from "@/lib/consultas"
import { buscarDaEquipe, ErroDaApi, type Usuario } from "@/lib/equipe"
import { painelAoLado } from "@/lib/tela"
import { cn } from "@/lib/utils"
import {
  consulta,
  departamentosFiltraveis,
  lerEndereco,
  POR_PAGINA,
  partesDoResumo,
  type Pagina,
  type Filtros as Valores,
} from "@/lib/solicitacoes"

export function useSolicitacoes(usuario: Usuario | undefined) {
  const [parametros, definirParametros] = useSearchParams()
  const { filtros, pagina, aberta } = lerEndereco(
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

  const endereco = (novos: Valores, novaPagina: number, solicitacao: number | null) =>
    consulta({ ...novos, pagina: novaPagina > 1 ? novaPagina : undefined, solicitacao })

  /** Mudar filtro volta à primeira página, pois o total muda; o painel continua aberto. */
  function irPara(novos: Valores, novaPagina = 1, substituir = false) {
    definirParametros(endereco(novos, novaPagina, aberta), { replace: substituir })
  }

  const enderecoDe = (id: number) => `/dashboard${endereco(filtros, pagina, id)}`
  const focoNoItem = useRef<number | null>(null)
  const semPainel = () => definirParametros(endereco(filtros, pagina, null))
  function fechar() {
    focoNoItem.current = aberta
    semPainel()
  }
  useEffect(() => {
    // A lista muda de formato ao abrir o painel: o item escolhido continua à vista
    if (aberta && painelAoLado()) {
      // A linha inteira, e não só o assunto, que é o elemento com o id
      document.getElementById(idDoItem(aberta))?.closest("li")?.scrollIntoView?.({ block: "nearest" })
    }
    if (aberta || !focoNoItem.current) return
    document.getElementById(idDoItem(focoNoItem.current))?.focus()
    focoNoItem.current = null
  }, [aberta])
  const painel = useDetalhe(aberta, usuario, semPainel)

  const paginaSumiu = pagina > 1 && lista.error instanceof ErroDaApi && lista.error.status === 404
  useEffect(() => {
    if (paginaSumiu) irPara(filtros, 1, true)
  })

  return { filtros, pagina, aberta, lista, resumo, painel, irPara, enderecoDe, fechar }
}

type Props = { usuario: Usuario } & ReturnType<typeof useSolicitacoes>

export function Solicitacoes(props: Props) {
  const { usuario, filtros, pagina, aberta, lista, resumo, painel } = props
  const { irPara, enderecoDe, fechar } = props
  // Só o clique muda o botão: a atualização automática não fica piscando o rótulo
  const [atualizando, setAtualizando] = useState(false)

  async function atualizar() {
    if (atualizando) return
    setAtualizando(true)
    await Promise.all([lista.refetch(), resumo.refetch()])
    setAtualizando(false)
  }

  // O item transferido sai da lista; o foco vai para a explicação
  const avisoDeTransferencia = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    // Só depois de o painel fechar: em tela estreita a coluna do aviso estava escondida
    if (!painel.transferida || aberta) return
    avisoDeTransferencia.current?.focus()
    avisoDeTransferencia.current?.scrollIntoView?.({ block: "nearest" })
  }, [painel.transferida, aberta])

  const paginas = Math.ceil((lista.data?.count ?? 0) / POR_PAGINA)
  const filtrado = Object.values(filtros).some(Boolean)

  return (
    <div className={cn(aberta && "lg:grid lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-start lg:gap-6")}>
      {/* Em tela estreita o painel ocupa o lugar da lista */}
      <div className={cn("min-w-0 space-y-6", aberta && "max-lg:hidden")}>
        <p
          ref={avisoDeTransferencia}
          tabIndex={-1}
          role="status"
          className="rounded font-bold empty:sr-only focus-visible:outline-3 focus-visible:outline-primary"
        >
          {painel.transferida}
        </p>

        <div className="flex items-center justify-between gap-x-4">
          {resumo.data ? (
          <ul
            aria-label="Resumo"
            className="flex min-w-0 flex-wrap gap-x-5 gap-y-1 text-xl font-extrabold tabular-nums"
          >
            {partesDoResumo(resumo.data).map((parte, indice) => {
                const Simbolo = indice ? CircleAlert : Inbox
                return (
                  <li key={indice} className="flex items-center gap-2">
                    <Simbolo aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.5} />
                    {parte}
                  </li>
                )
              })}
          </ul>
          ) : (
            <span />
          )}
          <Link
            to="/indicadores"
            aria-label="Ver indicadores"
            className={cn(BOTAO_DE_ICONE, "relative")}
          >
            <ChartColumn aria-hidden="true" className="size-6" strokeWidth={2.5} />
            <Dica texto="Ver indicadores" className="right-0 left-auto" />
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
              <Lista itens={lista.data.results} aberta={aberta} enderecoDe={enderecoDe} />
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
              <RotateCcw aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2.25} />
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
              <ChevronLeft aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2.25} />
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
              <ChevronRight aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2.25} />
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
            <RefreshCw aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2.25} />
            {atualizando ? "Atualizando…" : "Atualizar"}
          </button>
        </div>
      </div>
      {aberta && <Detalhe key={aberta} {...painel} usuario={usuario} aoFechar={fechar} />}
    </div>
  )
}
