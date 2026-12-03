import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useCallback, useRef, useState, type FormEvent } from "react"
import { Navigate, useLocation, useNavigate } from "react-router"
import { Cabecalho } from "@/components/Cabecalho"
import { Aviso, Botao, Campo } from "@/components/chat/controles"
import { AVISO_DE_TENTATIVAS, entrar, ErroDeLogin } from "@/lib/equipe"
import { guardarSessao, lerSessao, type Sessao } from "@/lib/sessao"
import { formatarEspera, useEspera } from "@/lib/useEspera"

export type EstadoDoLogin = { de?: string; expirada?: boolean } | null

type Credenciais = { usuario: string; senha: string }
type Problema = { campo: keyof Credenciais; texto: string }

export function Login() {
  const estado = useLocation().state as EstadoDoLogin
  const destino = estado?.de ?? "/dashboard"
  const navegar = useNavigate()
  const cliente = useQueryClient()
  const [credenciais, setCredenciais] = useState<Credenciais>({ usuario: "", senha: "" })
  const [problema, setProblema] = useState<Problema | null>(null)
  const campoDaSenha = useRef<HTMLInputElement & HTMLTextAreaElement>(null)
  // Trava imediata contra clique duplo, antes de o React redesenhar o botão
  const enviando = useRef(false)

  const envio = useMutation<Sessao, Error, Credenciais>({
    mutationFn: entrar,
    networkMode: "always",
    onSuccess: (sessao) => {
      guardarSessao(sessao)
      // Nada do que o usuário anterior desta aba consultou pode aparecer
      cliente.removeQueries()
      navegar(destino, { replace: true })
    },
    onError: (falha) => {
      if (!(falha instanceof ErroDeLogin)) return
      if (falha.esperaEmSegundos) iniciarEspera(falha.esperaEmSegundos)
      if (falha.credenciais) {
        setCredenciais((atual) => ({ ...atual, senha: "" }))
        campoDaSenha.current?.focus()
      }
    },
    onSettled: () => {
      enviando.current = false
    },
  })
  const { reset } = envio
  const { restante, iniciar: iniciarEspera } = useEspera(useCallback(() => reset(), [reset]))

  if (lerSessao()) return <Navigate to={destino} replace />

  function mudar(campo: keyof Credenciais, valor: string) {
    setCredenciais((atual) => ({ ...atual, [campo]: valor }))
    if (problema?.campo === campo) setProblema(null)
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (enviando.current || restante > 0) return
    const falta: Problema | null = !credenciais.usuario.trim()
      ? { campo: "usuario", texto: "Informe seu usuário." }
      : !credenciais.senha
        ? { campo: "senha", texto: "Informe sua senha." }
        : null
    setProblema(falta)
    reset()
    if (falta) {
      document.getElementById(falta.campo)?.focus()
      return
    }
    enviando.current = true
    envio.mutate(credenciais)
  }

  const campo = (nome: keyof Credenciais) => ({
    id: nome,
    valor: credenciais[nome],
    aoMudar: (valor: string) => mudar(nome, valor),
    erro: problema?.campo === nome ? problema.texto : undefined,
    descricao: problema?.campo === nome ? `erro-${nome}` : undefined,
  })
  const erroDe = (nome: keyof Credenciais) =>
    problema?.campo === nome && <Aviso id={`erro-${nome}`}>{problema.texto}</Aviso>
  const aviso = restante > 0 ? AVISO_DE_TENTATIVAS : envio.error?.message

  function rotulo() {
    if (envio.isPending) return "Entrando…"
    return restante > 0 ? `Aguarde ${formatarEspera(restante)}` : "Entrar"
  }

  return (
    <div className="min-h-dvh">
      <Cabecalho titulo="Entrar" largura="max-w-md" />
      <main className="mx-auto max-w-md px-5 pt-8 pb-12">
        {estado?.expirada && (
          <p className="mb-5 font-bold">Sua sessão expirou. Entre novamente.</p>
        )}
        <form onSubmit={enviar} noValidate className="space-y-5">
          <div className="space-y-2">
            <Campo {...campo("usuario")} rotulo="Usuário" limite={150} autoComplete="username" />
            {erroDe("usuario")}
          </div>
          <div className="space-y-2">
            <Campo
              {...campo("senha")}
              ref={campoDaSenha}
              rotulo="Senha"
              limite={128}
              type="password"
              autoComplete="current-password"
            />
            {erroDe("senha")}
          </div>
          {aviso && <Aviso>{aviso}</Aviso>}
          <Botao type="submit" aria-disabled={envio.isPending || restante > 0}>
            {rotulo()}
          </Botao>
        </form>
      </main>
    </div>
  )
}
