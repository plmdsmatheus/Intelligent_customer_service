import { ArrowLeft, ArrowRightLeft, Bot, Calendar, Check, Hash, History, Mail, Phone, Reply, RotateCcw, Save, TriangleAlert, User, Wrench, X, type LucideIcon } from "lucide-react"
import { useCallback, useId, useState, type FormEvent, type ReactNode } from "react"
import { Aviso, Botao } from "@/components/chat/controles"
import { BOTAO_DE_ICONE, Dica } from "@/components/Dica"
import { IconeWhatsApp } from "@/components/IconeWhatsApp"
import { BOTAO_SECUNDARIO, SELETOR } from "@/components/dashboard/estilos"
import { RotuloDoCampo } from "@/components/dashboard/RotuloDoCampo"
import { saiuDoAlcance, vaiPerderDeVista, type useDetalhe } from "@/components/dashboard/useDetalhe"
import { formatarData } from "@/lib/datas"
import { COR_NEUTRA, corDoDepartamento } from "@/lib/departamentos"
import { ErroDaApi, type Usuario } from "@/lib/equipe"
import {
  PRIORIDADES,
  STATUS,
  telefoneInternacional,
  type Alteracao,
  type Departamento,
  type Detalhada,
} from "@/lib/solicitacoes"
import { painelAoLado } from "@/lib/tela"
import { formatarTelefone, SEPARADOR } from "@/lib/texto"
import { cn } from "@/lib/utils"

const INATIVO = cn(
  "border-2 border-trilho aria-disabled:cursor-default aria-disabled:bg-background",
  "aria-disabled:text-muted-foreground aria-disabled:hover:bg-background",
)

type Painel = ReturnType<typeof useDetalhe> & { usuario: Usuario }

export function Detalhe({ aoFechar, ...painel }: Painel & { aoFechar: () => void }) {
  const { detalhe, envio } = painel

  function conteudo() {
    if (saiuDoAlcance(detalhe.error) || saiuDoAlcance(envio.error)) {
      return <p>Esta solicitação não está mais disponível para você.</p>
    }
    if (detalhe.data) return <Conteudo {...painel} item={detalhe.data} />
    if (detalhe.error) {
      return (
        <div className="space-y-3">
          <Aviso>Não foi possível abrir a solicitação.</Aviso>
          <button type="button" className={BOTAO_SECUNDARIO} onClick={() => detalhe.refetch()}>
            <RotateCcw aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2.25} />
            Tentar novamente
          </button>
        </div>
      )
    }
    return (
      <p role="status" className="text-muted-foreground">
        Abrindo a solicitação.
      </p>
    )
  }

  return (
    <section
      aria-label="Detalhe da solicitação"
      // Ao lado da lista, o painel acompanha a rolagem e rola por dentro
      className="min-w-0 space-y-5 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto lg:rounded-md lg:border-2 lg:border-trilho lg:p-5"
    >
      <button type="button" className={BOTAO_SECUNDARIO} onClick={aoFechar}>
        <span className="inline-flex items-center gap-2 lg:hidden">
          <ArrowLeft aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2.25} />
          Voltar à lista
        </span>
        <span className="inline-flex items-center gap-2 max-lg:hidden">
          <X aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2.25} />
          Fechar
        </span>
      </button>
      {conteudo()}
    </section>
  )
}

function Conteudo({ item, usuario, ...painel }: Painel & { item: Detalhada }) {
  const departamentos = painel.departamentos.data ?? []
  const nomeDe = (slug: string) => departamentos.find((d) => d.slug === slug)?.nome ?? slug
  // Estável: o foco vai ao título quando ele aparece, e não a cada atualização
  // Ao lado da lista, focar não pode tirar o atendente do lugar; sozinho, abre no topo
  const focar = useCallback(
    (titulo: HTMLHeadingElement | null) => titulo?.focus({ preventScroll: painelAoLado() }),
    [],
  )
  const { classificacao, resposta, historico = [] } = item.dados
  const telefone = item.telefone && telefoneInternacional(item.telefone)

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2
          ref={focar}
          tabIndex={-1}
          className="rounded text-2xl leading-tight font-extrabold break-words focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-primary"
        >
          {item.assunto}
        </h2>
        <p className="flex items-center gap-2 font-bold tabular-nums">
          <Hash aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.25} />
          {item.protocolo}
        </p>
        <p className="flex items-center gap-2 break-words">
          <User aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.25} />
          {item.nome}
        </p>
        <p className="text-sm text-muted-foreground">
          <Calendar aria-hidden="true" className="mr-2 inline size-4 align-[-3px]" strokeWidth={2.25} />
          Recebida em <time dateTime={item.criado_em}>{formatarData(item.criado_em)}</time>
        </p>
      </div>

      <p className="break-words whitespace-pre-line">{item.mensagem}</p>

      {/* relative: a dica ocupa a largura da linha, e um e-mail comprido não sai da tela */}
      <div className="relative flex gap-3">
        {item.email && (
          <Contato
            nome={`E-mail: ${item.email}`}
            href={`mailto:${item.email}?subject=${encodeURIComponent(`Protocolo ${item.protocolo}`)}`}
          >
            <Mail aria-hidden="true" className="size-6" strokeWidth={2} />
          </Contato>
        )}
        {telefone && (
          <>
            <Contato nome={`Ligar: ${formatarTelefone(telefone)}`} href={`tel:+${telefone}`}>
              <Phone aria-hidden="true" className="size-6" strokeWidth={2} />
            </Contato>
            {/* Abrir a conversa envia o número do cliente à Meta */}
            <Contato
              nome={`WhatsApp: ${formatarTelefone(telefone)}`}
              href={`https://wa.me/${telefone}`}
              externo
            >
              <IconeWhatsApp className="size-6" />
            </Contato>
          </>
        )}
      </div>

      {item.revisar && <Revisao id={item.id} {...painel} />}

      <Edicao item={item} usuario={usuario} {...painel} />

      {resposta && (
        <Secao titulo="Resposta ao cliente" simbolo={Reply}>
          <p className="break-words">{resposta}</p>
        </Secao>
      )}

      {classificacao && (
        <Secao titulo="Sugestão da IA" simbolo={Bot}>
          {classificacao.origem === "contingencia" ? (
            <p>A IA não classificou esta solicitação.</p>
          ) : (
            <Pares
              pares={[
                ["Departamento", nomeDe(classificacao.departamento)],
                ["Prioridade", PRIORIDADES[classificacao.prioridade]],
              ]}
            />
          )}
        </Secao>
      )}

      {usuario.admin && classificacao && (
        <Secao titulo="Detalhes técnicos" simbolo={Wrench}>
          <Pares
            pares={[
              ["Modelo", classificacao.modelo],
              ["Tempo", classificacao.tempo_ms != null ? `${classificacao.tempo_ms} ms` : undefined],
              ["Erro", classificacao.erro],
            ]}
          />
        </Secao>
      )}

      <Secao titulo="Histórico de alterações" simbolo={History}>
        {historico.length ? (
          <ol>
            {historico.map((registro, indice) => {
              const destino = registro.alteracoes.departamento?.para
              const cor = destino ? corDoDepartamento(destino) : COR_NEUTRA
              return (
                <li key={indice} data-departamento={destino} className="relative pb-4 pl-9 last:pb-0">
                  {indice < historico.length - 1 && (
                    <span
                      data-trecho
                      aria-hidden="true"
                      className="absolute top-5 -bottom-1 left-1.5 w-2 bg-foreground"
                    />
                  )}
                  <span
                    data-estacao
                    aria-hidden="true"
                    className="absolute top-0.5 left-0 size-5 rounded-full border-[5px] bg-background"
                    style={{ borderColor: cor }}
                  />
                  <p className="font-bold">
                    {registro.usuario}
                    {SEPARADOR}
                    {formatarData(registro.quando)}
                  </p>
                  {Object.entries(registro.alteracoes).map(([campo, { de, para }]) => (
                    <p key={campo}>{descrever(campo, de, para, nomeDe)}</p>
                  ))}
                </li>
              )
            })}
          </ol>
        ) : (
          <p>Nenhuma alteração até agora.</p>
        )}
      </Secao>
    </div>
  )
}

const CAMPOS: Record<string, [string, Record<string, string>?]> = {
  status: ["Status", STATUS],
  prioridade: ["Prioridade", PRIORIDADES],
  departamento: ["Departamento"],
}

function descrever(campo: string, de: string, para: string, nomeDe: (slug: string) => string) {
  if (campo === "revisar") return "Classificação confirmada"
  const [rotulo, valores] = CAMPOS[campo] ?? [campo]
  const texto = (valor: string) =>
    campo === "departamento" ? nomeDe(valor) : (valores?.[valor] ?? valor)
  return `${rotulo}: ${texto(de)} → ${texto(para)}`
}

function Revisao({ id, envio, salvar }: Pick<Painel, "envio" | "salvar"> & { id: number }) {
  return (
    <div className="space-y-3 rounded-md border-2 border-dashed border-foreground p-4">
      <p className="flex items-center gap-2 font-extrabold">
        <TriangleAlert aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2.5} />
        Revisar classificação
      </p>
      <p>
        A mensagem tenta ditar a própria classificação, então a prioridade ficou em no máximo
        média. Corrija abaixo ou confirme se estiver certa.
      </p>
      <button
        type="button"
        className={BOTAO_SECUNDARIO}
        aria-disabled={envio.isPending}
        onClick={() => salvar({ id, mudancas: { revisar: false } })}
      >
        <Check aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2.5} />
        Confirmar classificação
      </button>
    </div>
  )
}

function Edicao({ item, usuario, departamentos, envio, salvar }: Painel & { item: Detalhada }) {
  // Só as escolhas pendentes ficam aqui; o resto acompanha a atualização automática
  const [escolhas, setEscolhas] = useState<Alteracao>({})
  const atuais = {
    status: item.status as string,
    prioridade: item.prioridade as string,
    departamento: item.departamento.slug,
  }
  const mudancas = Object.fromEntries(
    Object.entries(escolhas).filter(([campo, valor]) => valor !== atuais[campo as keyof Alteracao]),
  ) as Alteracao
  const mudou = Object.keys(mudancas).length > 0
  const transferencia = vaiPerderDeVista(usuario, mudancas.departamento)

  const opcoes: Departamento[] = departamentos.data ?? []
  const comAtual = opcoes.some((d) => d.slug === atuais.departamento)
    ? opcoes
    : [item.departamento, ...opcoes]
  const campos: [keyof Alteracao, string, [string, string][]][] = [
    ["status", "Status", Object.entries(STATUS)],
    ["prioridade", "Prioridade", Object.entries(PRIORIDADES)],
    ["departamento", "Departamento", comAtual.map((d) => [d.slug, d.nome])],
  ]

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (!mudou || envio.isPending) return
    salvar({ id: item.id, mudancas })
  }

  function rotulo() {
    if (envio.isPending) return "Salvando…"
    return transferencia ? "Transferir" : "Salvar"
  }

  // Depois de gravar, os valores novos chegam em item e a diferença some sozinha
  const falha =
    envio.error &&
    ((envio.error instanceof ErroDaApi &&
      envio.error.status === 400 &&
      Object.values(envio.error.corpo ?? {}).flat().join(" ")) ||
      "Não foi possível salvar. Tente novamente.")

  return (
    <form onSubmit={enviar} className="space-y-3 border-y-2 border-trilho py-5">
      {campos.map(([nome, titulo, valores]) => (
        <label key={nome} className="flex flex-col gap-1">
          <RotuloDoCampo campo={nome}>{titulo}</RotuloDoCampo>
          <select
            value={escolhas[nome] ?? atuais[nome]}
            onChange={(e) => {
              envio.reset()
              setEscolhas({ ...mudancas, [nome]: e.target.value })
            }}
            className={SELETOR}
          >
            {valores.map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </select>
        </label>
      ))}
      {transferencia && (
        <p className="font-bold">Depois de transferir, você deixa de ver esta solicitação.</p>
      )}
      {falha && <Aviso>{falha}</Aviso>}
      <Botao
        type="submit"
        aria-disabled={!mudou || envio.isPending}
        // Sem nada a salvar o botão parece inativo; o cinza cheio fica só para "Salvando…"
        className={cn(!mudou && !envio.isPending && INATIVO)}
      >
        {transferencia ? (
          <ArrowRightLeft aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.25} />
        ) : (
          <Save aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.25} />
        )}
        {rotulo()}
      </Botao>
      <p role="status" className="font-bold">
        {envio.isSuccess && !mudou ? "Alterações salvas." : ""}
      </p>
    </form>
  )
}

function Secao(props: { titulo: string; simbolo: LucideIcon; children: ReactNode }) {
  const { titulo, simbolo: Simbolo, children } = props
  const id = useId()
  return (
    <div role="group" aria-labelledby={id} className="space-y-1.5">
      <h3 id={id} className="flex items-center gap-2 font-extrabold">
        <Simbolo aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2.25} />
        {titulo}
      </h3>
      {children}
    </div>
  )
}

function Pares({ pares }: { pares: [string, string | null | undefined][] }) {
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
      {pares.map(([termo, valor]) => (
        <div key={termo} className="contents">
          <dt className="text-muted-foreground">{termo}</dt>
          <dd className="break-words">{valor || "—"}</dd>
        </div>
      ))}
    </dl>
  )
}

function Contato(props: { nome: string; href: string; externo?: boolean; children: ReactNode }) {
  const { nome, href, externo, children } = props
  return (
    <a
      href={href}
      aria-label={nome}
      target={externo ? "_blank" : undefined}
      rel={externo ? "noopener noreferrer" : undefined}
      className={BOTAO_DE_ICONE}
    >
      {children}
      <Dica texto={nome} className="max-w-full wrap-anywhere" />
    </a>
  )
}
