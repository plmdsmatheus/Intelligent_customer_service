/** Cor de cada linha, só em tons frios: vermelho a verde é o sinal de prioridade. Departamentos criados depois no Admin usam a tinta, neutra. */
const CORES: Record<string, string> = {
  comercial: "#b0247f",
  "suporte-tecnico": "#1c64c8",
  financeiro: "#0e7c8b",
  ouvidoria: "#7a3fb8",
  "atendimento-geral": "#667085",
}

export const COR_NEUTRA = "#101828"
export const CORES_DAS_LINHAS = Object.values(CORES)

export const corDoDepartamento = (slug: string) => CORES[slug] ?? COR_NEUTRA
