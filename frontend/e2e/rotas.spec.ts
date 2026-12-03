import { expect, test } from "@playwright/test"

for (const [rota, titulo] of [
  ["/", "Sua solicitação a caminho"],
  ["/login", "Entrar"],
  // Sem sessão, a área da equipe pede o login
  ["/dashboard", "Entrar"],
  ["/indicadores", "Entrar"],
]) {
  test(`${rota} abre a tela ${titulo}`, async ({ page }) => {
    await page.goto(rota)

    await expect(page.getByRole("heading", { name: titulo })).toBeVisible()
  })
}
