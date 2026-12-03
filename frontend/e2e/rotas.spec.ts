import { expect, test } from "@playwright/test"

for (const [rota, titulo] of [
  ["/", "Fale com a gente"],
  ["/login", "Entrar"],
  ["/dashboard", "Solicitações"],
]) {
  test(`${rota} abre a tela ${titulo}`, async ({ page }) => {
    await page.goto(rota)

    await expect(page.getByRole("heading", { name: titulo })).toBeVisible()
  })
}
