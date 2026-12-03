import { defineConfig, devices } from "@playwright/test"

/** Testes ponta a ponta. Rodam no host (a imagem Alpine do container não tem os navegadores). */
export default defineConfig({
  testDir: "./e2e",
  use: { baseURL: "http://localhost:5173", locale: "pt-BR", trace: "retain-on-failure" },
  // Reaproveita o frontend do Docker Compose, se já estiver no ar
  webServer: { command: "npm run dev", url: "http://localhost:5173", reuseExistingServer: true },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // O assinante usa o chat principalmente no celular
    { name: "celular", use: { ...devices["Pixel 7"] } },
  ],
})
