/** Cor de cada linha. Departamentos criados depois no Admin usam a tinta, neutra. */
const CORES: Record<string, string> = {
  comercial: "#e8590c",
  "suporte-tecnico": "#1c64c8",
  financeiro: "#0f8a5f",
  ouvidoria: "#7a3fb8",
  "atendimento-geral": "#667085",
}

export const COR_NEUTRA = "#101828"
export const CORES_DAS_LINHAS = Object.values(CORES)

export const corDoDepartamento = (slug: string) => CORES[slug] ?? COR_NEUTRA
