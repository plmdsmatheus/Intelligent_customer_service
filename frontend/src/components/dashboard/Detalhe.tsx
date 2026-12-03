import { useCallback, useId, useState, type FormEvent, type ReactNode } from "react"
import { Aviso, Botao } from "@/components/chat/controles"
import { BOTAO_SECUNDARIO } from "@/components/dashboard/estilos"
import { saiuDoAlcance, vaiPerderDeVista, type useDetalhe } from "@/components/dashboard/useDetalhe"
import { formatarData } from "@/lib/datas"
import { ErroDaApi, type Usuario } from "@/lib/equipe"
import {
  PRIORIDADES,
  STATUS,
  telefoneInternacional,
  type Alteracao,
  type Departamento,
  type Detalhada,
} from "@/lib/solicitacoes"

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
      className="min-w-0 space-y-5 lg:rounded-md lg:border-2 lg:border-trilho lg:p-5"
    >
      <button type="button" className={BOTAO_SECUNDARIO} onClick={aoFechar}>
        Voltar à lista
      </button>
      {conteudo()}
    </section>
  )
}

function Conteudo({ item, usuario, ...painel }: Painel & { item: Detalhada }) {
  const departamentos = painel.departamentos.data ?? []
  const nomeDe = (slug: string) => departamentos.find((d) => d.slug === slug)?.nome ?? slug
  // Estável: o foco vai ao título quando ele aparece, e não a cada atualização
  const focar = useCallback((titulo: HTMLHeadingElement | null) => titulo?.focus(), [])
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
        <p className="font-bold tabular-nums">{item.protocolo}</p>
        <p className="break-words">{item.nome}</p>
        <p className="text-sm text-muted-foreground">
          Recebida em <time dateTime={item.criado_em}>{formatarData(item.criado_em)}</time>
        </p>
      </div>

      <p className="break-words whitespace-pre-line">{item.mensagem}</p>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {item.email && (
          <Contato
            href={`mailto:${item.email}?subject=${encodeURIComponent(`Protocolo ${item.protocolo}`)}`}
          >
            {item.email}
          </Contato>
        )}
        {telefone && (
          <>
            <span className="tabular-nums">+{telefone}</span>
            <Contato href={`tel:+${telefone}`}>Ligar</Contato>
            {/* Abrir a conversa envia o número do cliente à Meta */}
            <Contato href={`https://wa.me/${telefone}`} externo>
              WhatsApp
            </Contato>
          </>
        )}
      </div>

      <Edicao item={item} usuario={usuario} {...painel} />

      {resposta && (
        <Secao titulo="Resposta ao cliente">
          <p className="break-words">{resposta}</p>
        </Secao>
      )}

      {classificacao && (
        <Secao titulo="Sugestão da IA">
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
        <Secao titulo="Detalhes técnicos">
          <Pares
            pares={[
              ["Modelo", classificacao.modelo],
              ["Tempo", classificacao.tempo_ms != null ? `${classificacao.tempo_ms} ms` : undefined],
              ["Erro", classificacao.erro],
            ]}
          />
        </Secao>
      )}

      <Secao titulo="Histórico de alterações">
        {historico.length ? (
          <ol className="space-y-3">
            {historico.map((registro, indice) => (
              <li key={indice}>
                <p className="font-bold">
                  {registro.usuario} · {formatarData(registro.quando)}
                </p>
                {Object.entries(registro.alteracoes).map(([campo, { de, para }]) => (
                  <p key={campo}>{descrever(campo, de, para, nomeDe)}</p>
                ))}
              </li>
            ))}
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
  const [rotulo, valores] = CAMPOS[campo] ?? [campo]
  const texto = (valor: string) =>
    campo === "departamento" ? nomeDe(valor) : (valores?.[valor] ?? valor)
  return `${rotulo}: ${texto(de)} → ${texto(para)}`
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
          <span className="text-sm font-bold">{titulo}</span>
          <select
            value={escolhas[nome] ?? atuais[nome]}
            onChange={(e) => {
              envio.reset()
              setEscolhas({ ...mudancas, [nome]: e.target.value })
            }}
            className="min-h-11 rounded-md border-2 border-borda-campo bg-background px-2.5 focus:border-primary focus:outline-3 focus:outline-primary-claro"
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
      <Botao type="submit" aria-disabled={!mudou || envio.isPending}>
        {rotulo()}
      </Botao>
      <p role="status" className="font-bold">
        {envio.isSuccess && !mudou ? "Alterações salvas." : ""}
      </p>
    </form>
  )
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = useId()
  return (
    <div role="group" aria-labelledby={id} className="space-y-1.5">
      <h3 id={id} className="font-extrabold">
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

function Contato({ href, externo, children }: { href: string; externo?: boolean; children: string }) {
  return (
    <a
      href={href}
      target={externo ? "_blank" : undefined}
      rel={externo ? "noopener noreferrer" : undefined}
      className="rounded py-1 font-bold break-all text-primary underline underline-offset-4 hover:text-primary-forte focus-visible:outline-3 focus-visible:outline-primary"
    >
      {children}
    </a>
  )
}
