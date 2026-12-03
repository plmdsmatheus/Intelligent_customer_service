export type Dados = { nome: string; email: string; telefone: string; mensagem: string }

export const DADOS_VAZIOS: Dados = { nome: "", email: "", telefone: "", mensagem: "" }

/** Etapas preenchidas pelo assinante, na ordem da linha. */
export const ETAPAS = ["nome", "contato", "mensagem", "revisao"] as const
export type Etapa = (typeof ETAPAS)[number]

export const LIMITES = { nome: 120, email: 254, telefone: 30, mensagem: 2000 }

export type Erro = { campo: keyof Dados | "contato"; texto: string }

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// As mesmas regras do backend: só Brasil, 10 a 13 dígitos
const CARACTERES_TELEFONE = /^[\d\s()+-]*$/

export function validar(etapa: Etapa, dados: Dados): Erro | null {
  if (etapa === "nome" && !dados.nome.trim()) {
    return { campo: "nome", texto: "Informe seu nome." }
  }
  if (etapa === "contato") {
    const email = dados.email.trim()
    const telefone = dados.telefone.trim()
    if (!email && !telefone) {
      return { campo: "contato", texto: "Informe um e-mail ou um telefone." }
    }
    if (email && !EMAIL.test(email)) {
      return { campo: "email", texto: "Informe um e-mail válido." }
    }
    const digitos = telefone.replace(/\D/g, "").length
    if (telefone && (!CARACTERES_TELEFONE.test(telefone) || digitos < 10 || digitos > 13)) {
      return { campo: "telefone", texto: "Informe um telefone válido, com DDD." }
    }
  }
  if (etapa === "mensagem" && !dados.mensagem.trim()) {
    return { campo: "mensagem", texto: "Conte o que está acontecendo." }
  }
  return null
}

// Chaves da resposta 400 do backend, na ordem em que aparecem na linha
const RECUSAS: [chave: string, campo: Erro["campo"]][] = [
  ["nome", "nome"],
  ["email", "email"],
  ["telefone", "telefone"],
  ["non_field_errors", "contato"],
  ["mensagem", "mensagem"],
]

export function erroDoServidor(recusas: Record<string, string[]>): Erro | undefined {
  const achada = RECUSAS.find(([chave]) => recusas[chave]?.length)
  if (!achada) return undefined
  const [chave, campo] = achada
  return { campo, texto: recusas[chave].join(" ") }
}

export function etapaDo(campo: Erro["campo"]): Etapa {
  return campo === "nome" || campo === "mensagem" ? campo : "contato"
}

/** Id do elemento que recebe o foco quando o campo tem erro. */
export const idDoCampo = (campo: Erro["campo"]) => (campo === "contato" ? "email" : campo)

export const aparar = (dados: Dados): Dados => ({
  nome: dados.nome.trim(),
  email: dados.email.trim(),
  telefone: dados.telefone.trim(),
  mensagem: dados.mensagem.trim(),
})
