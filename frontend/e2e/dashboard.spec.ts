import { expect, test, type Locator } from "@playwright/test"

const DEPARTAMENTO = { id: 1, nome: "Atendimento Geral", slug: "atendimento-geral" }

// A API é simulada: o teste não depende dos dados do banco
test("o atendente vê a lista, filtra e a tela não estoura a largura", async ({ page }) => {
  await page.addInitScript(() =>
    sessionStorage.setItem("atendimento:sessao", '{"access":"a","refresh":"r"}'),
  )
  await page.route("**/api/auth/me/", (rota) =>
    rota.fulfill({
      json: { usuario: "maria", nome: "Maria", admin: false, departamentos: [DEPARTAMENTO] },
    }),
  )
  await page.route(/\/api\/solicitacoes\//, (rota) =>
    rota.fulfill({
      json: rota.request().url().includes("resumo")
        ? {
            total: 1,
            contingencia: 1,
            por_status: { aberta: 1, em_andamento: 0, resolvida: 0 },
            por_prioridade: { baixa: 0, media: 1, alta: 0, urgente: 0 },
            urgentes_pendentes: 0,
          }
        : {
            count: 1,
            results: [
              {
                id: 1,
                protocolo: "ATD-20261203-AB12CD",
                nome: "Maria Aparecida dos Santos Albuquerque",
                departamento: DEPARTAMENTO,
                assunto: "Não consigo emitir a nota fiscal desde a última atualização do sistema",
                prioridade: "media",
                status: "aberta",
                origem: "contingencia",
                criado_em: "2026-12-03T12:00:00Z",
                atualizado_em: "2026-12-03T12:00:00Z",
              },
            ],
          },
    }),
  )
  await page.goto("/dashboard")
  const lista = page.getByRole("list", { name: "Solicitações" })
  await expect(lista.getByText("ATD-20261203-AB12CD")).toBeVisible()

  await page.getByRole("combobox", { name: "Prioridade" }).selectOption("alta", { timeout: 2000 })
  await expect(page).toHaveURL(/\/dashboard\?prioridade=alta$/)

  for (const largura of [1440, 320]) {
    await page.setViewportSize({ width: largura, height: 700 })
    const sobra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(sobra).toBe(0)
  }

  // Cabeçalho e botão Atualizar no centro; o Sair continua no canto
  await page.setViewportSize({ width: 1440, height: 800 })
  // Mede o texto desenhado, pois a caixa de um bloco ocupa a largura toda mesmo sem centralizar
  const bordas = (alvo: Locator) =>
    alvo.evaluate((el) => {
      const trecho = document.createRange()
      trecho.selectNodeContents(el)
      const caixa = trecho.getBoundingClientRect()
      return [caixa.left, caixa.right]
    })
  const meio = async (primeiro: Locator, ultimo = primeiro) =>
    ((await bordas(primeiro))[0] + (await bordas(ultimo))[1]) / 2
  const cabecalho = page.getByRole("banner")
  const nomeDoAtendente = cabecalho.getByText("Maria", { exact: true })
  for (const centro of [
    await meio(cabecalho.getByText("Solicitações", { exact: true })),
    await meio(cabecalho.getByText("Atendimento Inteligente")),
    await meio(nomeDoAtendente, cabecalho.getByText("Atendimento Geral")),
  ]) {
    expect(Math.abs(centro - 720)).toBeLessThan(12)
  }
  const caixa = (await page.getByRole("button", { name: "Atualizar" }).boundingBox())!
  expect(Math.abs(caixa.x + caixa.width / 2 - 720)).toBeLessThan(12)
  expect(await meio(page.getByRole("button", { name: "Sair" }))).toBeGreaterThan(1000)
})
