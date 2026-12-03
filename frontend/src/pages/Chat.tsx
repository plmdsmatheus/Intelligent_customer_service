import { useMutation } from "@tanstack/react-query"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { Aviso, Botao, Campo, Link } from "@/components/chat/controles"
import { Estacao, type Situacao } from "@/components/chat/Estacao"
import { registrarSolicitacao, type Registrada } from "@/lib/api"
import { CORES_DAS_LINHAS, corDoDepartamento } from "@/lib/departamentos"
import { NOME_DO_PRODUTO } from "@/lib/marca"
import { guardarRascunho, lerRascunho, RASCUNHO_VAZIO } from "@/lib/rascunho"
import { ETAPAS, LIMITES, validar, type Dados, type Erro, type Etapa } from "@/lib/solicitacao"

const AVISO_DE_DEMORA_MS = 8000

export function Chat() {
  const [rascunho, setRascunho] = useState(lerRascunho)
  const [erro, setErro] = useState<Erro | null>(null)
  const [demorando, setDemorando] = useState(false)
  const envio = useMutation<Registrada, Error, Dados>({
    mutationFn: registrarSolicitacao,
    // Sem rede, falhar na hora e avisar, em vez de deixar o envio pausado em silêncio
    networkMode: "always",
    onSettled: () => {
      enviando.current = false
    },
  })
  // Trava imediata contra clique duplo, antes de o React redesenhar o botão
  const enviando = useRef(false)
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
    if (moveuFoco.current) foco.current?.focus()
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
    envio.reset()
    setRascunho((atual) => ({ ...atual, etapa: destino, alcancada: alcance }))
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
      foco.current?.focus()
      return
    }
    // Quem veio editar volta ao ponto onde estava
    const proxima = Math.max(ETAPAS.indexOf(etapa) + 1, alcancada)
    irPara(ETAPAS[proxima], proxima)
  }

  function enviar() {
    if (enviando.current) return
    const incompleta = ETAPAS.find((e) => validar(e, dados))
    if (incompleta) {
      irPara(incompleta)
      setErro(validar(incompleta, dados))
      return
    }
    enviando.current = true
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
        Editar
      </Link>
    )
  }

  const erroDe = (...campos: Erro["campo"][]) => erro && campos.includes(erro.campo)

  return (
    <div className="min-h-dvh">
      <header className="bg-foreground text-background">
        <div className="mx-auto max-w-xl px-5 py-5">
          <h1 className="text-[1.65rem] leading-tight font-extrabold text-balance">
            Sua solicitação a caminho
          </h1>
          <p className="mt-0.5 text-sm text-background/80">{NOME_DO_PRODUTO}</p>
        </div>
      </header>
      <div aria-hidden="true" className="flex h-2.5">
        {CORES_DAS_LINHAS.map((linha) => (
          <span key={linha} className="flex-1" style={{ backgroundColor: linha }} />
        ))}
      </div>

      <main className="mx-auto max-w-xl px-5 pt-8 pb-12">
        <ol>
          <Estacao
            titulo="Nome"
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
                <Botao type="submit">Continuar</Botao>
              </form>
            ) : (
              situacao(0) === "feita" && <Valor>{dados.nome}</Valor>
            )}
          </Estacao>

          <Estacao
            titulo="Contato"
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
                <Botao type="submit">Continuar</Botao>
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
                <Botao type="submit">Revisar antes de enviar</Botao>
              </form>
            ) : (
              situacao(2) === "feita" && <Valor>{dados.mensagem}</Valor>
            )}
          </Estacao>

          <Estacao
            titulo="Revisão e envio"
            situacao={situacao(3)}
            trecho={registrada ? "chegando" : trecho(3)}
            corDoTrecho={cor}
          >
            {situacao(3) === "atual" && (
              <div className="mt-2 space-y-3">
                <p className="text-muted-foreground">Confira os dados acima e envie.</p>
                {envio.error && <Aviso>{envio.error.message}</Aviso>}
                <Botao ref={focar} onClick={enviar} disabled={pendente}>
                  {pendente ? "Enviando…" : "Enviar solicitação"}
                </Botao>
                {pendente && (
                  <p role="status" className="text-muted-foreground">
                    {demorando
                      ? "Está demorando mais que o normal. Não feche a página."
                      : "Registrando sua solicitação."}
                  </p>
                )}
              </div>
            )}
          </Estacao>

          <Estacao
            titulo="Departamento responsável"
            situacao={registrada ? "atual" : "adiante"}
            cor={cor}
            departamento={registrada?.departamento_slug}
          >
            {registrada ? (
              <div className="mt-3 space-y-4">
                <p
                  ref={focar}
                  tabIndex={-1}
                  className="rounded-md px-4 py-4 text-3xl leading-tight font-extrabold text-white outline-offset-3"
                  style={{ backgroundColor: cor }}
                >
                  {registrada.departamento}
                </p>
                <dl>
                  <dt className="text-muted-foreground">Protocolo</dt>
                  <dd className="text-2xl font-extrabold break-all tabular-nums select-all">
                    {registrada.protocolo}
                  </dd>
                </dl>
                <p className="leading-relaxed text-pretty">{registrada.resposta}</p>
                <Botao onClick={recomecar}>Nova solicitação</Botao>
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
