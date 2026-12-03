import { DADOS_VAZIOS, ETAPAS, type Dados, type Etapa } from "@/lib/solicitacao"

export type Rascunho = { etapa: Etapa; alcancada: number; dados: Dados }

export const RASCUNHO_VAZIO: Rascunho = { etapa: "nome", alcancada: 0, dados: DADOS_VAZIOS }

// sessionStorage: sobrevive a recarregar, mas não deixa dados pessoais num computador compartilhado
const CHAVE = "atendimento:rascunho"

function valido(valor: unknown): valor is Rascunho {
  const r = valor as Rascunho | null
  return (
    !!r &&
    ETAPAS.includes(r.etapa) &&
    Number.isInteger(r.alcancada) &&
    r.alcancada >= 0 &&
    r.alcancada < ETAPAS.length &&
    !!r.dados &&
    Object.keys(DADOS_VAZIOS).every((campo) => typeof r.dados[campo as keyof Dados] === "string")
  )
}

export function lerRascunho(): Rascunho {
  try {
    const salvo: unknown = JSON.parse(sessionStorage.getItem(CHAVE) ?? "null")
    return valido(salvo) ? salvo : RASCUNHO_VAZIO
  } catch {
    return RASCUNHO_VAZIO
  }
}

export function guardarRascunho(rascunho: Rascunho | null) {
  try {
    const vazio =
      !rascunho || (rascunho.alcancada === 0 && Object.values(rascunho.dados).every((v) => !v))
    if (vazio) sessionStorage.removeItem(CHAVE)
    else sessionStorage.setItem(CHAVE, JSON.stringify(rascunho))
  } catch {
    // Armazenamento bloqueado pelo navegador: o chat funciona, só não guarda o rascunho
  }
}
