import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { describe, expect, it } from "vitest"
import { App } from "@/App"

describe("rotas", () => {
  it.each([
    ["/", "Fale com a gente"],
    ["/login", "Entrar"],
    ["/dashboard", "Solicitações"],
    ["/nao-existe", "Fale com a gente"],
  ])("%s mostra a tela %s", (rota, titulo) => {
    render(
      <MemoryRouter initialEntries={[rota]}>
        <App />
      </MemoryRouter>,
    )

    expect(screen.getByRole("heading", { name: titulo })).toBeInTheDocument()
  })
})
