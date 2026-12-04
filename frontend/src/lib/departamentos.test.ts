import { describe, expect, it } from "vitest"
import { corDoDepartamento } from "@/lib/departamentos"

const SLUGS = ["suporte-tecnico", "financeiro", "comercial", "ouvidoria", "atendimento-geral"]

describe("cor do departamento", () => {
  it("é diferente para cada departamento inicial", () => {
    expect(new Set(SLUGS.map(corDoDepartamento)).size).toBe(SLUGS.length)
  })

  it("é neutra para um departamento criado depois no Admin", () => {
    expect(corDoDepartamento("retencao")).toBe("#101828")
    expect(SLUGS.map(corDoDepartamento)).not.toContain("#101828")
  })
})

/** Matiz (0–360) e saturação (0–1) de uma cor "#rrggbb". */
function matiz(cor: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16) / 255)
  const [maior, menor] = [Math.max(r, g, b), Math.min(r, g, b)]
  const faixa = maior - menor
  if (!faixa) return { h: 0, s: 0 }
  const h = maior === r ? (g - b) / faixa : maior === g ? (b - r) / faixa + 2 : (r - g) / faixa + 4
  return { h: (h * 60 + 360) % 360, s: faixa / (1 - Math.abs(maior + menor - 1)) }
}

// Vermelho, laranja, amarelo e verde ficam reservados para o sinal de prioridade
describe("família de cores dos departamentos", () => {
  it.each([
    ["comercial", 290, 335],
    ["suporte-tecnico", 205, 235],
    ["financeiro", 175, 200],
    ["ouvidoria", 250, 285],
  ])("%s usa um tom frio próprio", (slug, de, ate) => {
    const { h, s } = matiz(corDoDepartamento(slug))

    expect(s).toBeGreaterThan(0.4)
    expect(h).toBeGreaterThanOrEqual(de)
    expect(h).toBeLessThanOrEqual(ate)
  })

  it("atendimento geral é cinza", () => {
    expect(matiz(corDoDepartamento("atendimento-geral")).s).toBeLessThan(0.25)
  })
})
