import { apagarSessao, guardarSessao, lerSessao, type Sessao } from "@/lib/sessao"

export type Usuario = {
  usuario: string
  nome: string
  admin: boolean
  departamentos: { id: number; nome: string; slug: string }[]
}

export class ErroDeLogin extends Error {
  readonly esperaEmSegundos?: number
  readonly credenciais: boolean

  constructor(mensagem: string, detalhes: { esperaEmSegundos?: number; credenciais?: boolean } = {}) {
    super(mensagem)
    this.esperaEmSegundos = detalhes.esperaEmSegundos
    this.credenciais = detalhes.credenciais ?? false
  }
}

export class SessaoExpirada extends Error {}

export const AVISO_DE_TENTATIVAS =
  "Muitas tentativas de entrada. Aguarde a contagem para tentar novamente."

const FALHA = "Não foi possível entrar. Tente novamente."

const enviarJson = (url: string, corpo: unknown) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  })

export async function entrar(credenciais: { usuario: string; senha: string }): Promise<Sessao> {
  const resposta = await enviarJson("/api/auth/token/", {
    username: credenciais.usuario.trim(),
    password: credenciais.senha,
  }).catch(() => {
    throw new ErroDeLogin(FALHA)
  })

  if (resposta.status === 401) {
    throw new ErroDeLogin("Usuário ou senha incorretos.", { credenciais: true })
  }
  if (resposta.status === 429) {
    const segundos = Number(resposta.headers.get("Retry-After")) || undefined
    const aviso = segundos
      ? AVISO_DE_TENTATIVAS
      : "Muitas tentativas de entrada. Tente novamente em alguns minutos."
    throw new ErroDeLogin(aviso, { esperaEmSegundos: segundos })
  }
  const corpo = await resposta.json().catch(() => null)
  if (!resposta.ok || !corpo) throw new ErroDeLogin(FALHA)
  return corpo as Sessao
}

export class ErroDaApi extends Error {
  readonly status: number
  /** Motivos por campo, como o backend devolve nas recusas. */
  readonly corpo: Record<string, string[]> | null

  constructor(status: number, corpo: Record<string, string[]> | null = null) {
    super("Falha ao consultar a API.")
    this.status = status
    this.corpo = corpo
  }
}

/** Só a recusa do servidor encerra a sessão; falha de rede ou 500 mantém o login. */
async function renovar(sessao: Sessao): Promise<string> {
  const resposta = await enviarJson("/api/auth/refresh/", { refresh: sessao.refresh })
  const corpo = resposta.ok ? ((await resposta.json()) as { access: string }) : null
  // Enquanto o servidor respondia, alguém pode ter saído ou outra pessoa ter entrado
  if (lerSessao()?.refresh !== sessao.refresh) throw new Error("A sessão mudou.")
  if (resposta.status === 401) {
    apagarSessao()
    throw new SessaoExpirada()
  }
  if (!corpo) throw new Error("Falha ao renovar o acesso.")
  guardarSessao({ ...sessao, access: corpo.access })
  return corpo.access
}

let renovacao: { refresh: string; acesso: Promise<string> } | null = null

/** Lista, contadores e perfil vencem juntos: todos esperam a mesma renovação. */
function renovarUmaVez(sessao: Sessao) {
  if (renovacao?.refresh !== sessao.refresh) {
    const acesso = renovar(sessao).finally(() => {
      renovacao = null
    })
    renovacao = { refresh: sessao.refresh, acesso }
  }
  return renovacao.acesso
}

export async function buscarDaEquipe<T>(url: string, alteracao?: object): Promise<T> {
  const sessao = lerSessao()
  if (!sessao) throw new SessaoExpirada()
  const pedir = (access: string) => {
    const autorizacao = { Authorization: `Bearer ${access}` }
    if (!alteracao) return fetch(url, { headers: autorizacao })
    return fetch(url, {
      method: "PATCH",
      headers: { ...autorizacao, "Content-Type": "application/json" },
      body: JSON.stringify(alteracao),
    })
  }

  let resposta = await pedir(sessao.access)
  if (resposta.status === 401) resposta = await pedir(await renovarUmaVez(sessao))
  if (!resposta.ok) {
    throw new ErroDaApi(resposta.status, await resposta.json().catch(() => null))
  }
  return (await resposta.json()) as T
}
