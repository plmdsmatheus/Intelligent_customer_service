import { useMutation } from "@tanstack/react-query"
import { ArrowRight, AtSign, Building2, ClipboardCheck, Eye, MessageSquare, MessageSquarePlus, Pencil, Send, User } from "lucide-react"
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import { Aviso, Botao, Campo, Link } from "@/components/chat/controles"
import { Cabecalho } from "@/components/Cabecalho"
import { Estacao, type Situacao } from "@/components/chat/Estacao"
import { Protocolo } from "@/components/chat/Protocolo"
import { BOTAO_DE_ICONE, Dica } from "@/components/Dica"
import { AVISO_DE_ESPERA, ErroDeEnvio, registrarSolicitacao, type Registrada } from "@/lib/api"
import { corDoDepartamento } from "@/lib/departamentos"
import { guardarRascunho, lerRascunho, RASCUNHO_VAZIO } from "@/lib/rascunho"
import {
  etapaDo,
  ETAPAS,
  idDoCampo,
  LIMITES,
  validar,
  type Dados,
  type Erro,
  type Etapa,
} from "@/lib/solicitacao"
import { formatarEspera, useEspera } from "@/lib/useEspera"
import { cn } from "@/lib/utils"

const AVISO_DE_DEMORA_MS = 8000

export function Chat() {
  const [rascunho, setRascunho] = useState(lerRascunho)
  const [erro, setErro] = useState<Erro | null>(null)
  const [demorando, setDemorando] = useState(false)
  const [liberado, setLiberado] = useState(false)
  // Trava imediata contra clique duplo, antes de o React redesenhar o botão
  const enviando = useRef(false)
  const envio = useMutation<Registrada, Error, Dados>({
    mutationFn: registrarSolicitacao,
    // Sem rede, falhar na hora e avisar, em vez de deixar o envio pausado em silêncio
    networkMode: "always",
    onError: (falha) => {
      if (!(falha instanceof ErroDeEnvio)) return
      if (falha.esperaEmSegundos) iniciarEspera(falha.esperaEmSegundos)
      if (falha.recusado) abrirRecusado(falha.recusado)
    },
    onSettled: () => {
      enviando.current = false
    },
  })
  const { reset } = envio
  const liberar = useCallback(() => {
    reset()
    setLiberado(true)
  }, [reset])
  // Fica fora da mutação: editar um item não encurta a espera imposta pelo servidor
  const { restante, iniciar: iniciarEspera } = useEspera(liberar)
  const destino = useRef<HTMLLIElement>(null)
  const focoPedido = useRef<string | null>(null)
  const foco = useRef<HTMLElement | null>(null)
  const moveuFoco = useRef(false)

  const { etapa, alcancada, dados } = rascunho
  const registrada = envio.data
  const pendente = envio.isPending
  const cor = registrada && corDoDepartamento(registrada.departamento_slug)

  useEffect(() => {
    guardarRascunho(registrada ? null : rascunho)
  }, [rascunho, registrada])

  // Leva o foco à estação atual a cada avanço, mas não ao abrir a página
  useEffect(() => {
    if (!moveuFoco.current) return
    const pedido = focoPedido.current && document.getElementById(focoPedido.current)
    focoPedido.current = null
    ;(pedido || foco.current)?.focus({ preventScroll: !!registrada })
    // A mensagem pode ser longa: o destino vai para o topo, com protocolo e resposta à vista
    if (registrada) destino.current?.scrollIntoView?.({ block: "start" })
  }, [etapa, registrada])

  useEffect(() => {
    if (!pendente) return
    const aviso = setTimeout(() => setDemorando(true), AVISO_DE_DEMORA_MS)
    return () => {
      clearTimeout(aviso)
      setDemorando(false)
    }
  }, [pendente])

  const focar = (elemento: HTMLElement | null) => {
    if (elemento) foco.current = elemento
  }

  function irPara(destino: Etapa, alcance = alcancada) {
    moveuFoco.current = true
    setErro(null)
    setLiberado(false)
    envio.reset()
    setRascunho((atual) => ({ ...atual, etapa: destino, alcancada: alcance }))
  }

  function abrirRecusado(recusa: Erro) {
    moveuFoco.current = true
    focoPedido.current = idDoCampo(recusa.campo)
    setErro(recusa)
    setRascunho((atual) => ({ ...atual, etapa: etapaDo(recusa.campo) }))
  }

  function mudar(campo: keyof Dados) {
    return (valor: string) => {
      setErro(null)
      setRascunho((atual) => ({ ...atual, dados: { ...atual.dados, [campo]: valor } }))
    }
  }

  function avancar(evento: FormEvent) {
    evento.preventDefault()
    const problema = validar(etapa, dados)
    if (problema) {
      setErro(problema)
      document.getElementById(idDoCampo(problema.campo))?.focus()
      return
    }
    // Quem veio editar volta ao ponto onde estava
    const proxima = Math.max(ETAPAS.indexOf(etapa) + 1, alcancada)
    irPara(ETAPAS[proxima], proxima)
  }

  function enviar() {
    if (enviando.current || restante > 0) return
    const incompleta = ETAPAS.find((e) => validar(e, dados))
    if (incompleta) {
      irPara(incompleta)
      setErro(validar(incompleta, dados))
      return
    }
    enviando.current = true
    // Vale também para quem recarregou na revisão e ainda não tinha navegado
    moveuFoco.current = true
    setLiberado(false)
    envio.mutate(dados)
  }

  function recomecar() {
    moveuFoco.current = true
    envio.reset()
    setRascunho(RASCUNHO_VAZIO)
  }

  function situacao(indice: number): Situacao {
    if (registrada) return "feita"
    if (ETAPAS[indice] === etapa) return "atual"
    return indice < alcancada ? "feita" : "adiante"
  }

  const trecho = (indice: number) => (registrada || indice < alcancada ? "percorrido" : "adiante")

  function editar(indice: number, nome: string) {
    if (situacao(indice) !== "feita" || registrada || pendente) return null
    return (
      <Link aria-label={`Editar ${nome}`} onClick={() => irPara(ETAPAS[indice])}>
        <Pencil aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.25} />
        Editar
      </Link>
    )
  }

  const rotulo = (avanco: string) =>
    alcancada === ETAPAS.indexOf("revisao") ? "Voltar à revisão" : avanco

  function anuncio() {
    if (pendente) {
      return demorando
        ? "Está demorando mais que o normal. Não feche a página."
        : "Registrando sua solicitação."
    }
    return liberado ? "Você já pode tentar novamente." : ""
  }

  // Deriva da espera, e não só do último erro, para sobreviver à edição de um item
  const aviso = restante > 0 ? AVISO_DE_ESPERA : envio.error?.message

  function rotuloDoEnvio() {
    if (pendente) return "Enviando…"
    return restante > 0 ? `Aguarde ${formatarEspera(restante)}` : "Enviar solicitação"
  }

  const erroDe = (...campos: Erro["campo"][]) => erro && campos.includes(erro.campo)

  return (
    <div className="min-h-dvh">
      <Cabecalho titulo="Sua solicitação a caminho" />
      <main className="mx-auto max-w-xl px-5 pt-8 pb-12">
        <ol>
          <Estacao
            titulo="Nome"
            simbolo={User}
            situacao={situacao(0)}
            trecho={trecho(0)}
            acao={editar(0, "nome")}
          >
            {situacao(0) === "atual" ? (
              <form noValidate onSubmit={avancar} className="mt-3 space-y-3">
                <Campo
                  id="nome"
                  rotulo="Seu nome"
                  ref={focar}
                  autoComplete="name"
                  limite={LIMITES.nome}
                  valor={dados.nome}
                  aoMudar={mudar("nome")}
                  erro={erroDe("nome") ? erro!.texto : undefined}
                  descricao={erroDe("nome") ? "erro-nome" : undefined}
                />
                {erroDe("nome") && <Aviso id="erro-nome">{erro!.texto}</Aviso>}
                <Botao type="submit">
                  {rotulo("Continuar")}
                  <ArrowRight aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.25} />
                </Botao>
              </form>
            ) : (
              situacao(0) === "feita" && <Valor>{dados.nome}</Valor>
            )}
          </Estacao>

          <Estacao
            titulo="Contato"
            simbolo={AtSign}
            situacao={situacao(1)}
            trecho={trecho(1)}
            acao={editar(1, "contato")}
          >
            {situacao(1) === "atual" ? (
              <form noValidate onSubmit={avancar} className="mt-3 space-y-3">
                <p className="text-muted-foreground">
                  O departamento retorna por um destes. Preencha pelo menos um.
                </p>
                <Campo
                  id="email"
                  rotulo="E-mail"
                  type="email"
                  autoComplete="email"
                  ref={focar}
                  limite={LIMITES.email}
                  valor={dados.email}
                  aoMudar={mudar("email")}
                  erro={erroDe("email", "contato") ? erro!.texto : undefined}
                  descricao={erroDe("email", "contato") ? "erro-contato" : undefined}
                />
                <Campo
                  id="telefone"
                  rotulo="Telefone com DDD"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  limite={LIMITES.telefone}
                  valor={dados.telefone}
                  aoMudar={mudar("telefone")}
                  erro={erroDe("telefone", "contato") ? erro!.texto : undefined}
                  descricao={erroDe("telefone", "contato") ? "erro-contato" : undefined}
                />
                {erroDe("email", "telefone", "contato") && (
                  <Aviso id="erro-contato">{erro!.texto}</Aviso>
                )}
                <Botao type="submit">
                  {rotulo("Continuar")}
                  <ArrowRight aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.25} />
                </Botao>
              </form>
            ) : (
              situacao(1) === "feita" && (
                <>
                  {dados.email && <Valor>{dados.email}</Valor>}
                  {dados.telefone && <Valor>{dados.telefone}</Valor>}
                </>
              )
            )}
          </Estacao>

          <Estacao
            titulo={situacao(2) === "atual" ? "O que está acontecendo?" : "Mensagem"}
            simbolo={MessageSquare}
            situacao={situacao(2)}
            trecho={trecho(2)}
            acao={editar(2, "mensagem")}
          >
            {situacao(2) === "atual" ? (
              <form noValidate onSubmit={avancar} className="mt-3 space-y-2">
                <Campo
                  id="mensagem"
                  rotulo="Sua mensagem"
                  multilinha
                  ref={focar}
                  limite={LIMITES.mensagem}
                  valor={dados.mensagem}
                  aoMudar={mudar("mensagem")}
                  erro={erroDe("mensagem") ? erro!.texto : undefined}
                  descricao={erroDe("mensagem") ? "erro-mensagem contador" : "contador"}
                />
                <p id="contador" className="text-right text-sm text-muted-foreground tabular-nums">
                  {dados.mensagem.length} de {LIMITES.mensagem} caracteres
                </p>
                {erroDe("mensagem") && <Aviso id="erro-mensagem">{erro!.texto}</Aviso>}
                <Botao type="submit">
                  <Eye aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.25} />
                  {rotulo("Revisar antes de enviar")}
                </Botao>
              </form>
            ) : (
              situacao(2) === "feita" && <Valor>{dados.mensagem}</Valor>
            )}
          </Estacao>

          <Estacao
            titulo="Revisão e envio"
            simbolo={ClipboardCheck}
            situacao={situacao(3)}
            trecho={registrada ? "chegando" : trecho(3)}
            corDoTrecho={cor}
            // No fim, o trecho até o departamento fica longo o bastante para ser visto
            className={registrada && "pb-20"}
          >
            {registrada && <Valor>Enviada</Valor>}
            {situacao(3) === "atual" && (
              <div className="mt-2">
                <div className="space-y-3">
                  <p className="text-muted-foreground">Confira os dados acima e envie.</p>
                  {aviso && <Aviso>{aviso}</Aviso>}
                  <Botao ref={focar} onClick={enviar} aria-disabled={pendente || restante > 0}>
                    <Send aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.25} />
                    {rotuloDoEnvio()}
                  </Botao>
                </div>
                {/* Sempre montada: leitores de tela só anunciam mudanças numa região existente */}
                <p role="status" className="text-muted-foreground not-empty:mt-3">
                  {anuncio()}
                </p>
              </div>
            )}
          </Estacao>

          <Estacao
            ref={destino}
            titulo="Departamento responsável"
            simbolo={Building2}
            situacao={registrada ? "atual" : "adiante"}
            departamento={registrada?.departamento_slug}
            terminal={
              registrada && {
                cor: cor!,
                placa: (
                  <p
                    ref={focar}
                    tabIndex={-1}
                    aria-describedby="protocolo resposta"
                    className="text-3xl leading-tight font-extrabold text-balance outline-offset-4 outline-white"
                  >
                    {registrada.departamento}
                  </p>
                ),
              }
            }
          >
            {registrada ? (
              <div className="mt-5 space-y-4">
                <Protocolo codigo={registrada.protocolo} />
                <p id="resposta" className="leading-relaxed text-pretty">
                  {registrada.resposta}
                </p>
                <button
                  type="button"
                  aria-label="Nova solicitação"
                  className={cn(BOTAO_DE_ICONE, "relative")}
                  onClick={recomecar}
                >
                  <MessageSquarePlus aria-hidden="true" className="size-6" strokeWidth={2.5} />
                  <Dica texto="Nova solicitação" />
                </button>
              </div>
            ) : (
              <p className="text-muted-foreground">Aparece depois do envio.</p>
            )}
          </Estacao>
        </ol>
      </main>
    </div>
  )
}

function Valor({ children }: { children: string }) {
  return <p className="mt-0.5 break-words whitespace-pre-wrap text-muted-foreground">{children}</p>
}
