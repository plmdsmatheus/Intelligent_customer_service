import { expect, test } from "@playwright/test"

// A API é simulada: o teste não depende de usuários cadastrados nem gasta o limite de login
test("a equipe entra, recarrega sem perder a sessão e sai", async ({ page }) => {
  await page.route("**/api/auth/token/", (rota) =>
    rota.fulfill({ json: { access: "acesso", refresh: "renovacao" } }),
  )
  await page.route("**/api/auth/me/", (rota) =>
    rota.fulfill({
      json: {
        usuario: "maria",
        nome: "Maria Aparecida dos Santos Albuquerque",
        admin: false,
        departamentos: [
          { id: 1, nome: "Suporte Técnico", slug: "suporte-tecnico" },
          { id: 2, nome: "Atendimento Geral", slug: "atendimento-geral" },
        ],
      },
    }),
  )
  await page.route(/\/api\/solicitacoes\//, (rota) =>
    rota.fulfill({
      json: rota.request().url().includes("resumo")
        ? { total: 0, contingencia: 0, por_status: {}, por_prioridade: {} }
        : { count: 0, results: [] },
    }),
  )
  await page.goto("/dashboard")

  await page.getByLabel("Usuário").fill("maria", { timeout: 2000 })
  await page.getByLabel("Senha").fill("senha-de-teste")
  await page.getByRole("button", { name: "Entrar" }).click()
  await expect(page.getByRole("heading", { name: "Solicitações" })).toBeVisible()
  await page.reload()
  await expect(page.getByText("Maria Aparecida dos Santos Albuquerque")).toBeVisible()

  // O cabeçalho cabe numa tela estreita
  await page.setViewportSize({ width: 320, height: 640 })
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(sobra).toBe(0)

  await page.getByRole("button", { name: "Sair" }).click()
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible()
})
