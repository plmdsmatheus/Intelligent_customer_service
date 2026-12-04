import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { App } from "@/App"
import { guardarSessao } from "@/lib/sessao"

const ADMIN = { usuario: "chefe", nome: "Chefe", admin: true, departamentos: [] }

const RELATORIO = {
  gerado_em: "2026-12-04T15:30:00-03:00",
  modelo: "openai/gpt-oss-20b",
  casos: 50,
  respondidos: 49,
  falhas: 1,
  tempo_medio_ms: 912,
  acertos: { departamento: 45, prioridade: 39, ambos: 37 },
  departamentos: [
    { slug: "financeiro", nome: "Financeiro", esperados: 10, acertos: 9, falsos_positivos: 2, falsos_negativos: 1 },
    { slug: "ouvidoria", nome: "Ouvidoria", esperados: 9, acertos: 7, falsos_positivos: 0, falsos_negativos: 2 },
  ],
  urgencia: { verdadeiros_positivos: 15, verdadeiros_negativos: 29, falsos_positivos: 4, falsos_negativos: 1 },
  erros: [],
  nao_respondidos: [],
}

function json(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

let eu: typeof ADMIN
let avaliacao: () => Response
const servidor = vi.fn<typeof fetch>()
const pedidosDaAvaliacao = () =>
  servidor.mock.calls.filter(([url]) => String(url).endsWith("/api/avaliacao/"))

beforeEach(() => {
  guardarSessao({ access: "acesso-1", refresh: "renovacao-1" })
  eu = ADMIN
  avaliacao = () => json(RELATORIO)
  servidor.mockReset()
  servidor.mockImplementation(async (entrada) => {
    const caminho = new URL(String(entrada), "http://teste").pathname
    if (caminho === "/api/auth/me/") return json(eu)
    if (caminho === "/api/avaliacao/") return avaliacao()
    if (caminho === "/api/solicitacoes/resumo/") {
      return json({ total: 0, contingencia: 0, urgentes_pendentes: 0, por_status: {}, por_prioridade: {}, por_departamento: [] })
    }
    return json({}, 404)
  })
  vi.stubGlobal("fetch", servidor)
})

afterEach(() => {
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

function abrir() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/indicadores"]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

const secao = () => screen.findByRole("region", { name: "Avaliação da IA" })

async function comRelatorio() {
  abrir()
  const regiao = await secao()
  await within(regiao).findByRole("table")
  const metrica = (nome: string) => regiao.querySelector<HTMLElement>(`[data-metrica="${nome}"]`)!
  return { regiao, dentro: within(regiao), metrica }
}

describe("avaliação da IA nos indicadores", () => {
  it("diz quando foi feita, quantos casos e quantas falhas", async () => {
    const { regiao } = await comRelatorio()

    expect(regiao.querySelector("time")).toHaveAttribute("datetime", RELATORIO.gerado_em)
    expect(regiao).toHaveTextContent("50 casos")
    expect(regiao).toHaveTextContent("49 respondidos")
    expect(regiao).toHaveTextContent("1 falha")
    expect(regiao).toHaveTextContent("openai/gpt-oss-20b")
  })

  it("mostra o tempo médio e a taxa de acerto sobre os respondidos", async () => {
    const { metrica } = await comRelatorio()

    expect(metrica("tempo")).toHaveTextContent("0,9 s")
    for (const [nome, rotulo, fracao, taxa] of [
      ["departamento", "Departamento", "45 de 49", "92%"],
      ["prioridade", "Prioridade", "39 de 49", "80%"],
      ["ambos", "Os dois", "37 de 49", "76%"],
    ]) {
      expect(metrica(nome)).toHaveTextContent(rotulo)
      expect(metrica(nome)).toHaveTextContent(fracao)
      expect(metrica(nome)).toHaveTextContent(taxa)
    }
  })

  it("compara os departamentos numa tabela", async () => {
    const { dentro } = await comRelatorio()

    const tabela = within(dentro.getByRole("table", { name: "Por departamento" }))
    const linhas = tabela
      .getAllByRole("row")
      .map((linha) => [...linha.querySelectorAll("th, td")].map((c) => c.textContent))
    expect(linhas).toEqual([
      ["Departamento", "Acertos", "Falsos positivos", "Falsos negativos"],
      ["Financeiro", "9 de 10", "2", "1"],
      ["Ouvidoria", "7 de 9", "0", "2"],
    ])
  })

  it("explica os falsos positivos e negativos de urgência", async () => {
    const { metrica } = await comRelatorio()

    expect(metrica("falsos-positivos")).toHaveTextContent("4")
    expect(metrica("falsos-positivos")).toHaveTextContent(/marcou como urgente ou alta sem ser/i)
    expect(metrica("falsos-negativos")).toHaveTextContent("1")
    expect(metrica("falsos-negativos")).toHaveTextContent(/deixou passar um urgente ou alta/i)
  })

  it("não inventa números quando nenhum caso foi respondido", async () => {
    avaliacao = () =>
      json({ ...RELATORIO, respondidos: 0, falhas: 50, tempo_medio_ms: null, acertos: { departamento: 0, prioridade: 0, ambos: 0 }, departamentos: [] })

    const { regiao, metrica } = await comRelatorio()

    expect(metrica("tempo")).toHaveTextContent("—")
    expect(regiao).toHaveTextContent("50 falhas")
    expect(regiao).not.toHaveTextContent("NaN")
  })

  it("sem avaliação ainda, ensina a rodar", async () => {
    avaliacao = () => json({}, 404)
    abrir()

    const regiao = await secao()

    expect(await within(regiao).findByText("Nenhuma avaliação ainda.")).toBeInTheDocument()
    expect(regiao).toHaveTextContent("manage.py avaliar_ia")
  })

  it("se falhar, avisa e deixa tentar de novo", async () => {
    avaliacao = () => json({}, 500)
    const usuario = abrir()
    const regiao = within(await secao())
    expect(await regiao.findByRole("alert")).toHaveTextContent("Não foi possível carregar a avaliação.")

    avaliacao = () => json(RELATORIO)
    await usuario.click(regiao.getByRole("button", { name: "Tentar novamente" }))

    expect(await regiao.findByRole("table")).toBeInTheDocument()
  })

  it("não aparece nem é pedida para quem não é administrador", async () => {
    eu = { ...ADMIN, admin: false }
    abrir()

    await screen.findByRole("region", { name: "Contadores" })

    expect(screen.queryByRole("region", { name: "Avaliação da IA" })).not.toBeInTheDocument()
    expect(pedidosDaAvaliacao()).toHaveLength(0)
  })
})
