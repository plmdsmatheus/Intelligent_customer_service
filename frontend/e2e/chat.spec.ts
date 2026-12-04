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
  // "Nova solicitação" é um botão de ícone, com o nome numa dica
  const nova = page.getByRole("button", { name: "Nova solicitação" })
  const caixa = (await nova.boundingBox())!
  expect(caixa.width).toBeGreaterThanOrEqual(44)
  expect(caixa.width).toBeLessThanOrEqual(56)
  expect(caixa.height).toBeGreaterThanOrEqual(44)
  expect((await nova.innerText()).trim()).toBe("")
  const dica = nova.getByRole("tooltip", { includeHidden: true })
  await expect(dica).toBeHidden()
  await nova.focus()
  await expect(dica).toBeVisible()
  const nome = (await dica.boundingBox())!
  expect(nome.x).toBeGreaterThanOrEqual(0)
  expect(nome.x + nome.width).toBeLessThanOrEqual(320)
})

test("o campo de mensagem cresce com o texto", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("textbox", { name: "Seu nome" }).fill("Ana Souza")
  await page.getByRole("button", { name: "Continuar" }).click()
  await page.getByRole("textbox", { name: "E-mail" }).fill("ana@lojasouza.com.br")
  await page.getByRole("button", { name: "Continuar" }).click()
  const mensagem = page.getByRole("textbox", { name: "Sua mensagem" })
  const altura = () => mensagem.evaluate((el) => el.clientHeight)
  const inicial = await altura()

  await mensagem.fill("Uma linha do problema.\n".repeat(10))

  expect(await altura()).toBeGreaterThan(inicial)
  // O começo do texto continua visível, sem rolagem dentro do campo
  expect(await mensagem.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
})

test("a aba tem ícone e a barra do navegador acompanha o cabeçalho", async ({ page }) => {
  await page.goto("/")

  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#101828")
  const icone = await page.locator('link[rel="icon"]').getAttribute("href", { timeout: 2000 })
  const resposta = await page.request.get(icone!)
  expect(resposta.headers()["content-type"]).toContain("image/svg+xml")
})
