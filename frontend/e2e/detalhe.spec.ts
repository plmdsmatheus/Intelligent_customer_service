import { expect, test } from "@playwright/test"

const D = { id: 1, nome: "Atendimento Geral", slug: "atendimento-geral" }
const ITEM = {
  id: 1,
  protocolo: "ATD-20261203-AB12CD",
  nome: "Maria Aparecida dos Santos Albuquerque",
  departamento: D,
  assunto: "Nota fiscal não emitida",
  prioridade: "media",
  status: "aberta",
  origem: "ia",
  criado_em: "2026-12-03T12:00:00Z",
  atualizado_em: "2026-12-03T12:00:00Z",
}

// A API é simulada: o teste não depende dos dados do banco
test("o detalhe fica ao lado no computador e ocupa a tela no celular", async ({ page }) => {
  await page.addInitScript(() =>
    sessionStorage.setItem("atendimento:sessao", '{"access":"a","refresh":"r"}'),
  )
  await page.route(/\/api\//, (rota) => {
    const caminho = new URL(rota.request().url()).pathname
    const corpo =
      caminho === "/api/auth/me/"
        ? { usuario: "maria", nome: "Maria", admin: false, departamentos: [D] }
        : caminho === "/api/departamentos/"
          ? [D]
          : caminho.endsWith("/resumo/")
            ? { total: 1, contingencia: 0, urgentes_pendentes: 0, por_status: {}, por_prioridade: {} }
            : caminho === "/api/solicitacoes/1/"
              ? {
                  ...ITEM,
                  email: "maria.aparecida.dos.santos@lojasouzaecomercio.com.br",
                  telefone: "83999990000",
                  mensagem: "x".repeat(300),
                  dados: { resposta: "Olá!", historico: [] },
                }
              : { count: 1, results: [ITEM] }
    return rota.fulfill({ json: corpo })
  })
  await page.setViewportSize({ width: 1440, height: 800 })
  await page.goto("/dashboard")
  const lista = page.getByRole("list", { name: "Solicitações" })
  await lista.getByRole("link", { name: ITEM.assunto }).click({ timeout: 2000 })
  const painel = page.getByRole("region", { name: "Detalhe da solicitação" })
  await expect(painel.getByRole("heading", { name: ITEM.assunto })).toBeVisible()

  await expect(lista).toBeVisible()
  const [esquerda, direita] = [await lista.boundingBox(), await painel.boundingBox()]
  expect(direita!.x).toBeGreaterThanOrEqual(esquerda!.x + esquerda!.width)

  await page.setViewportSize({ width: 320, height: 700 })
  await expect(lista).toBeHidden()
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(sobra).toBe(0)
  await painel.getByRole("button", { name: "Voltar à lista" }).click()
  await expect(lista).toBeVisible()
})
