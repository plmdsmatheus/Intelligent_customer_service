import type { Usuario } from "@/lib/equipe"

export const PRIORIDADES = { urgente: "Urgente", alta: "Alta", media: "Média", baixa: "Baixa" }
export const STATUS = { aberta: "Aberta", em_andamento: "Em andamento", resolvida: "Resolvida" }
export const POR_PAGINA = 20

export type Prioridade = keyof typeof PRIORIDADES
export type Status = keyof typeof STATUS
export type Departamento = Usuario["departamentos"][number]

export type Solicitacao = {
  id: number
  protocolo: string
  nome: string
  departamento: Departamento
  assunto: string
  prioridade: Prioridade
  status: Status
  origem: "ia" | "contingencia" | "manual"
  /** A mensagem tentou ditar a classificação e alguém precisa conferir. */
  revisar: boolean
  criado_em: string
}

export type Detalhada = Solicitacao & {
  email: string
  telefone: string
  mensagem: string
  dados: {
    resposta?: string
    classificacao?: {
      departamento: string
      prioridade: Prioridade
      origem: string
      modelo?: string
      tempo_ms?: number | null
      erro?: string | null
    }
    historico?: {
      usuario: string
      quando: string
      alteracoes: Record<string, { de: string; para: string }>
    }[]
  }
}

export type Alteracao = Partial<{ status: string; prioridade: string; departamento: string }>

/** O que o PATCH aceita: as edições ou a confirmação da classificação. */
export type Gravacao = Alteracao & { revisar?: false }

/** Número com o código do Brasil; o cliente não atende fora do país. */
export const telefoneInternacional = (digitos: string) =>
  digitos.length >= 12 && digitos.startsWith("55") ? digitos : `55${digitos}`

export type Pagina = { count: number; results: Solicitacao[] }

export type Resumo = {
  total: number
  contingencia: number
  por_status: Partial<Record<Status, number>>
  por_prioridade: Partial<Record<Prioridade, number>>
  urgentes_pendentes: number
  por_departamento: {
    departamento: Departamento
    total: number
    abertas: number
    em_andamento: number
  }[]
}

/** Com um departamento só não há o que filtrar; o admin sempre pode. */
export const departamentosFiltraveis = (usuario: Usuario) =>
  usuario.admin || usuario.departamentos.length > 1 ? usuario.departamentos : []

/** O resumo do topo: quantas estão abertas e quantas urgentes ainda pendem. */
export function partesDoResumo(resumo: Resumo): [aberta: string, urgente: string] {
  const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
  return [
    contar(resumo.por_status.aberta ?? 0, "aberta", "abertas"),
    contar(resumo.urgentes_pendentes, "urgente", "urgentes"),
  ]
}

export type Filtros = { departamento: string; prioridade: string; status: string }

export const SEM_FILTROS: Filtros = { departamento: "", prioridade: "", status: "" }

/** O endereço é editável pelo usuário: só entra o que a API aceita. */
export function lerEndereco(parametros: URLSearchParams, departamentos: Departamento[]) {
  const aceito = (nome: keyof Filtros, validos: string[]) => {
    const valor = parametros.get(nome) ?? ""
    return validos.includes(valor) ? valor : ""
  }
  const inteiro = (nome: string) => {
    const valor = parametros.get(nome) ?? ""
    return /^[1-9]\d*$/.test(valor) ? Number(valor) : null
  }
  return {
    filtros: {
      departamento: aceito("departamento", departamentos.map((d) => d.slug)),
      prioridade: aceito("prioridade", Object.keys(PRIORIDADES)),
      status: aceito("status", Object.keys(STATUS)),
    },
    pagina: inteiro("pagina") ?? 1,
    aberta: inteiro("solicitacao"),
  }
}

/** Monta "?a=1&b=2" sem os valores vazios, ou texto vazio. */
export function consulta(valores: Record<string, string | number | null | undefined>) {
  const parametros = new URLSearchParams()
  for (const [nome, valor] of Object.entries(valores)) {
    if (valor) parametros.set(nome, String(valor))
  }
  const texto = parametros.toString()
  return texto && `?${texto}`
}
