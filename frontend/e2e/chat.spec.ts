import { expect, test } from "@playwright/test"

// A API é simulada: o teste não grava no banco nem gasta a cota da IA
test("o assinante registra uma solicitação e vê o departamento", async ({ page }) => {
  await page.route("**/api/solicitacoes/", (rota) =>
    rota.fulfill({
      status: 201,
      json: {
        protocolo: "ATD-20261203-AB12CD",
        departamento: "Financeiro",
        departamento_slug: "financeiro",
        resposta: "Sua solicitação foi registrada.",
      },
    }),
  )
  await page.goto("/")

  await page.getByRole("textbox", { name: "Seu nome" }).fill("Ana Souza")
  await page.getByRole("button", { name: "Continuar" }).click()
  await page.getByRole("textbox", { name: "E-mail" }).fill("ana@lojasouza.com.br")
  await page.getByRole("button", { name: "Continuar" }).click()
  await page.getByRole("textbox", { name: "Sua mensagem" }).fill("Fui cobrado duas vezes.")
  await page.getByRole("button", { name: "Revisar antes de enviar" }).click()
  await page.getByRole("button", { name: "Enviar solicitação" }).click()

  await expect(page.getByText("ATD-20261203-AB12CD")).toBeVisible()
  await expect(page.locator('[data-departamento="financeiro"]')).toContainText("Financeiro")
  // Numa tela estreita o protocolo cabe em uma linha só
  await page.setViewportSize({ width: 320, height: 640 })
  const linhas = await page.getByText("ATD-20261203-AB12CD", { exact: true }).evaluate((el) => {
    const trecho = document.createRange()
    trecho.selectNodeContents(el)
    return new Set([...trecho.getClientRects()].map((r) => Math.round(r.top))).size
  })
  expect(linhas).toBe(1)
  // Nada deve estourar a largura da tela, inclusive no celular
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(sobra).toBeLessThanOrEqual(0)
})
