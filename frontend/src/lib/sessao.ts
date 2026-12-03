export type Sessao = { access: string; refresh: string }

// sessionStorage por decisão do projeto: fechar a aba encerra o acesso da equipe
const CHAVE = "atendimento:sessao"

export function lerSessao(): Sessao | null {
  try {
    const salva = JSON.parse(sessionStorage.getItem(CHAVE) ?? "null")
    return typeof salva?.access === "string" && typeof salva?.refresh === "string" ? salva : null
  } catch {
    return null
  }
}

export const guardarSessao = (sessao: Sessao) =>
  sessionStorage.setItem(CHAVE, JSON.stringify(sessao))

export const apagarSessao = () => sessionStorage.removeItem(CHAVE)
