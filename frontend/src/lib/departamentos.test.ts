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
