import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { describe, expect, it } from "vitest"
import { App } from "@/App"

describe("rotas", () => {
  it.each([
    ["/", "Sua solicitação a caminho"],
    ["/login", "Entrar"],
    // Sem sessão, a área da equipe pede o login
    ["/dashboard", "Entrar"],
    ["/indicadores", "Entrar"],
    ["/nao-existe", "Sua solicitação a caminho"],
  ])("%s mostra a tela %s", (rota, titulo) => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[rota]}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(screen.getByRole("heading", { name: titulo })).toBeInTheDocument()
  })
})
