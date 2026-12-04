import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, useLocation } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { App } from "@/App"
import { guardarSessao, lerSessao } from "@/lib/sessao"

const FINANCEIRO = { id: 1, nome: "Financeiro", slug: "financeiro" }
const COMERCIAL = { id: 2, nome: "Comercial", slug: "comercial" }
const EU = { usuario: "ana", nome: "Ana Souza", admin: false, departamentos: [FINANCEIRO, COMERCIAL] }

const item = (numero: number, extra: Record<string, unknown> = {}) => ({
  id: numero,
  protocolo: `ATD-20261203-00000${numero}`,
  nome: `Cliente ${numero}`,
  departamento: FINANCEIRO,
  assunto: `Assunto ${numero}`,
  prioridade: "media",
  status: "aberta",
  origem: "ia",
  revisar: false,
  criado_em: "2026-12-03T12:00:00Z",
  atualizado_em: "2026-12-03T12:00:00Z",
  ...extra,
})

const URGENTE = item(1, {
  nome: "Loja Souza",
  assunto: "Cobrança duplicada",
  prioridade: "urgente",
  status: "em_andamento",
})
const TRIAGEM = item(2, {
  departamento: COMERCIAL,
  assunto: "Triagem manual",
  origem: "contingencia",
})

const RESUMO = {
  total: 31,
  contingencia: 4,
  por_status: { aberta: 17, em_andamento: 9, resolvida: 5 },
  por_prioridade: { baixa: 3, media: 15, alta: 11, urgente: 2 },
  urgentes_pendentes: 1,
  por_departamento: [
    { departamento: FINANCEIRO, total: 16, abertas: 9, em_andamento: 3 },
    { departamento: COMERCIAL, total: 12, abertas: 4, em_andamento: 2 },
    { departamento: { id: 3, nome: "Ouvidoria", slug: "ouvidoria" }, total: 3, abertas: 0, em_andamento: 0 },
  ],
}

function json(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

let lista: (consulta: URLSearchParams) => Promise<Response>
let resumo: () => Promise<Response>
let eu: typeof EU
let acessoValido: string
const servidor = vi.fn<typeof fetch>()

const pagina = (results: unknown[], count = results.length) => json({ count, results })

/** Consultas já feitas a um caminho, só com os parâmetros. */
const consultas = (caminho: string) =>
  servidor.mock.calls
    .map(([url]) => new URL(String(url), "http://teste"))
    .filter((url) => url.pathname === caminho)
    .map((url) => url.search)
const consultasDaLista = () => consultas("/api/solicitacoes/")
const consultasDoResumo = () => consultas("/api/solicitacoes/resumo/")

beforeEach(() => {
  guardarSessao({ access: "acesso-1", refresh: "renovacao-1" })
  acessoValido = "acesso-1"
  lista = async () => pagina([URGENTE, TRIAGEM])
  resumo = async () => json(RESUMO)
  eu = EU
  servidor.mockReset()
  servidor.mockImplementation(async (entrada, init = {}) => {
    const url = new URL(String(entrada), "http://teste")
    if (url.pathname === "/api/auth/refresh/") {
      acessoValido = "acesso-2"
      return json({ access: "acesso-2" })
    }
    if (new Headers(init.headers).get("Authorization") !== `Bearer ${acessoValido}`) {
      return json({ detail: "Token inválido." }, 401)
    }
    if (url.pathname === "/api/auth/me/") return json(eu)
    if (url.pathname === "/api/solicitacoes/resumo/") return resumo()
    if (url.pathname === "/api/solicitacoes/") return lista(url.searchParams)
    return json({}, 404)
  })
  vi.stubGlobal("fetch", servidor)
})

afterEach(() => {
  focusManager.setFocused(undefined)
  vi.useRealTimers()
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

function Endereco() {
  const { pathname, search } = useLocation()
  return <output data-testid="endereco">{pathname + search}</output>
}

function abrir(rota = "/dashboard") {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[rota]}>
        <App />
        <Endereco />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

/** O desenho acompanha o texto e não é lido em voz alta. */
const comIcone = (elemento: Element) =>
  expect(elemento.querySelector("svg")).toHaveAttribute("aria-hidden", "true")

async function itensDoResumo() {
  const resumo = await screen.findByRole("list", { name: "Resumo" })
  return within(resumo)
    .getAllByRole("listitem")
    .map((parte) => {
      comIcone(parte)
      return parte.textContent
    })
}

const endereco = () => screen.getByTestId("endereco").textContent
const solicitacoes = () => screen.findByRole("list", { name: "Solicitações" })
const linhas = async () => within(await solicitacoes()).getAllByRole("listitem")
const filtro = (nome: string) => screen.findByRole("combobox", { name: nome })
const botao = (nome: string | RegExp) => screen.getByRole("button", { name: nome })

describe("lista de solicitações", () => {
  it("mostra cada uma com os dados por escrito, na ordem do servidor", async () => {
    abrir()

    const [primeira, segunda] = await linhas()

    for (const texto of [
      "ATD-20261203-000001",
      "Loja Souza",
      "Cobrança duplicada",
      "Financeiro",
      "Urgente",
      "Em andamento",
    ]) {
      expect(primeira).toHaveTextContent(texto)
    }
    expect(primeira.querySelector("time")).toHaveAttribute("datetime", "2026-12-03T12:00:00Z")
    expect(primeira.querySelector("time")).toHaveTextContent("03/12")
    expect(primeira).toHaveAttribute("data-departamento", "financeiro")
    expect(segunda).toHaveTextContent("Comercial")
    expect(segunda).toHaveTextContent("Média")
    expect(segunda).toHaveTextContent("Aberta")
  })

  it.each([
    ["aberta", "Aberta", 1],
    ["em_andamento", "Em andamento", 2],
    ["resolvida", "Resolvida", 3],
  ])("mostra o status %s num trilho de três estações", async (status, palavra, percorridas) => {
    lista = async () => pagina([item(7, { status })])
    abrir()

    const [linha] = await linhas()

    const trilho = linha.querySelector<HTMLElement>("[data-status]")!
    expect(trilho).toHaveAttribute("data-status", status)
    expect(trilho).toHaveTextContent(palavra)
    expect(trilho.querySelectorAll("[data-estacao]")).toHaveLength(3)
    expect(trilho.querySelectorAll("[data-estacao][data-percorrida]")).toHaveLength(percorridas)
    expect(trilho.querySelectorAll("[data-trecho]")).toHaveLength(2)
  })

  it("acompanha cliente, protocolo e data com um ícone", async () => {
    abrir()

    const [primeira] = await linhas()

    const dentro = within(primeira)
    comIcone(dentro.getByText("Loja Souza"))
    comIcone(dentro.getByText("ATD-20261203-000001"))
    comIcone(primeira.querySelector("time")!.parentElement!)
  })

  it("o link dos indicadores é um ícone com o nome numa dica", async () => {
    abrir()

    const link = await screen.findByRole("link", { name: "Ver indicadores" })

    expect(link.querySelector("svg")).toBeInTheDocument()
    expect(within(link).getByRole("tooltip", { hidden: true })).toHaveTextContent("Ver indicadores")
  })

  it("destaca o que a IA não classificou", async () => {
    abrir()

    const [primeira, segunda] = await linhas()

    expect(segunda).toHaveTextContent("Revisar classificação")
    expect(primeira).not.toHaveTextContent("Revisar classificação")
  })

  it("resume no topo o que está aberto e o que é urgente, cada um com seu ícone", async () => {
    abrir()

    expect(await itensDoResumo()).toEqual(["17 abertas", "1 urgente"])
    expect(screen.queryByRole("region", { name: "Contadores" })).not.toBeInTheDocument()
  })

  it("o resumo usa o plural certo", async () => {
    resumo = async () =>
      json({ ...RESUMO, por_status: { ...RESUMO.por_status, aberta: 1 }, urgentes_pendentes: 0 })
    abrir()

    expect(await itensDoResumo()).toEqual(["1 aberta", "0 urgentes"])
  })

  it("avisa enquanto carrega", async () => {
    lista = () => new Promise<Response>(() => {})
    abrir()

    expect(await screen.findByText("Carregando solicitações.")).toBeInTheDocument()
  })

  it.each([
    ["/dashboard", "Nenhuma solicitação por aqui ainda."],
    ["/dashboard?status=resolvida", "Nenhuma solicitação com esses filtros."],
  ])("lista vazia em %s", async (rota, texto) => {
    lista = async () => pagina([])
    abrir(rota)

    expect(await screen.findByText(texto)).toBeInTheDocument()
  })

  it("se falhar, avisa e deixa tentar de novo", async () => {
    lista = async () => json({}, 500)
    const usuario = abrir()
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível carregar as solicitações.",
    )

    lista = async () => pagina([URGENTE])
    await usuario.click(botao("Tentar novamente"))

    expect(await linhas()).toHaveLength(1)
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("com o acesso vencido, renova uma vez só para todos os pedidos", async () => {
    acessoValido = "vencido"
    abrir()

    await linhas()

    expect(consultas("/api/auth/refresh/")).toHaveLength(1)
  })

  it("se a sessão acabar durante o uso, volta ao login com a explicação", async () => {
    const usuario = abrir()
    await linhas()
    servidor.mockImplementation(async () => json({}, 401))

    await usuario.click(botao("Atualizar"))

    expect(await screen.findByText("Sua sessão expirou. Entre novamente.")).toBeInTheDocument()
    expect(lerSessao()).toBeNull()
  })
})

describe("marca de revisão na lista", () => {
  it("aparece no cartão que a IA pediu para revisar, e só nele", async () => {
    lista = async () => pagina([item(7, { revisar: true }), item(8)])
    abrir()

    const marcado = (await screen.findByRole("link", { name: "Assunto 7" })).closest("li")!
    const comum = screen.getByRole("link", { name: "Assunto 8" }).closest("li")!

    expect(marcado).toHaveTextContent("Revisar classificação")
    expect(comum).not.toHaveTextContent("Revisar classificação")
  })
})

describe("filtros", () => {
  it("oferecem os departamentos do atendente, as prioridades e os status", async () => {
    abrir()

    const opcoes = async (nome: string) =>
      within(await filtro(nome))
        .getAllByRole("option")
        .map((opcao) => opcao.textContent)

    expect(await opcoes("Departamento")).toEqual(["Todos", "Financeiro", "Comercial"])
    expect(await opcoes("Prioridade")).toEqual(["Todas", "Urgente", "Alta", "Média", "Baixa"])
    expect(await opcoes("Status")).toEqual(["Todos", "Aberta", "Em andamento", "Resolvida"])
  })

  it("vão para o endereço, para a lista e para os contadores", async () => {
    const usuario = abrir()
    await linhas()

    await usuario.selectOptions(await filtro("Departamento"), "Comercial")
    await usuario.selectOptions(await filtro("Prioridade"), "Alta")
    await usuario.selectOptions(await filtro("Status"), "Em andamento")

    const esperado = "?departamento=comercial&prioridade=alta&status=em_andamento"
    expect(endereco()).toBe(`/dashboard${esperado}`)
    await vi.waitFor(() => expect(consultasDaLista().at(-1)).toBe(esperado))
    expect(consultasDoResumo().at(-1)).toBe(esperado)
  })

  it("vêm preenchidos pelo endereço", async () => {
    abrir("/dashboard?prioridade=urgente&status=aberta")

    expect(await filtro("Prioridade")).toHaveValue("urgente")
    expect(await filtro("Status")).toHaveValue("aberta")
    await linhas()
    expect(consultasDaLista()).toEqual(["?prioridade=urgente&status=aberta"])
  })

  it("ignoram valores inválidos no endereço", async () => {
    abrir("/dashboard?prioridade=xyz&status=aberta&pagina=abc")

    await linhas()

    expect(await filtro("Prioridade")).toHaveValue("")
    expect(consultasDaLista()).toEqual(["?status=aberta"])
  })

  it("podem ser limpos de uma vez", async () => {
    const usuario = abrir("/dashboard?prioridade=alta&status=aberta")
    await linhas()

    await usuario.click(botao("Limpar filtros"))

    expect(endereco()).toBe("/dashboard")
    expect(await filtro("Prioridade")).toHaveValue("")
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).not.toBeInTheDocument()
  })
})

describe("filtro de departamento", () => {
  const FILTRO = { name: "Departamento" }

  it("não aparece para quem atende um departamento só, nem vale pelo endereço", async () => {
    eu = { ...EU, departamentos: [FINANCEIRO] }
    abrir("/dashboard?departamento=financeiro")

    await linhas()

    expect(screen.queryByRole("combobox", FILTRO)).not.toBeInTheDocument()
    expect(screen.getByRole("combobox", { name: "Prioridade" })).toBeInTheDocument()
    expect(consultasDaLista()).toEqual([""])
  })

  it("aparece para o administrador, mesmo com um departamento só", async () => {
    eu = { ...EU, admin: true, departamentos: [FINANCEIRO] }
    abrir()

    expect(await screen.findByRole("combobox", FILTRO)).toBeInTheDocument()
  })
})

describe("botão Atualizar", () => {
  it("fica abaixo da lista e da paginação", async () => {
    lista = async () => pagina([URGENTE], 45)
    abrir()
    const abaixo = (antes: Element, depois: Element) =>
      Boolean(antes.compareDocumentPosition(depois) & Node.DOCUMENT_POSITION_FOLLOWING)

    const itens = await solicitacoes()

    const paginacao = screen.getByRole("navigation", { name: "Páginas" })
    expect(abaixo(itens, paginacao)).toBe(true)
    expect(abaixo(paginacao, botao("Atualizar"))).toBe(true)
  })
})

describe("ícones", () => {
  it("acompanham os botões de ação", async () => {
    lista = async () => pagina([URGENTE], 45)
    abrir("/dashboard?status=aberta")
    await solicitacoes()

    for (const nome of ["Sair", "Atualizar", "Anterior", "Próxima", "Limpar filtros"]) {
      comIcone(screen.getByRole("button", { name: nome }))
    }
  })

  it("acompanham o botão de tentar de novo", async () => {
    lista = async () => json({}, 500)
    abrir()

    comIcone(await screen.findByRole("button", { name: "Tentar novamente" }))
  })

  it("acompanham os rótulos dos filtros", async () => {
    abrir()
    await linhas()

    for (const nome of ["Departamento", "Prioridade", "Status"]) {
      comIcone(screen.getByText(nome, { selector: "label span" }))
    }
  })
})

describe("barras de pendências", () => {
  const regiao = async (nome: string) => within(await screen.findByRole("region", { name: nome }))

  it("compara abertas e em andamento, sem as resolvidas", async () => {
    abrir("/indicadores")

    const status = await regiao("Pendências por status")

    const barras = status.getAllByRole("listitem")
    expect(barras).toHaveLength(2)
    expect(barras[0]).toHaveTextContent(/Abertas.*17/)
    expect(barras[1]).toHaveTextContent(/Em andamento.*9/)
    expect(status.queryByText(/Resolvidas/)).not.toBeInTheDocument()
  })

  it("mostra por departamento a quantidade pendente e o percentual dele", async () => {
    abrir("/indicadores")

    const departamentos = await regiao("Pendências por departamento")

    const linhas = departamentos.getAllByRole("listitem")
    for (const [linha, nome, pendentes, percentual, divisao] of [
      [linhas[0], "Financeiro", "12", "75%", "9 abertas, 3 em andamento"],
      [linhas[1], "Comercial", "6", "50%", "4 abertas, 2 em andamento"],
      [linhas[2], "Ouvidoria", "0", "0%", "0 abertas, 0 em andamento"],
    ] as const) {
      expect(linha).toHaveTextContent(nome)
      expect(within(linha).getByText(pendentes, { exact: true })).toBeInTheDocument()
      expect(linha).toHaveTextContent(percentual)
      // O que a barra desenha também é dito por escrito
      expect(linha).toHaveTextContent(divisao)
      expect(linha).toHaveAttribute("data-departamento", nome.toLowerCase())
    }
    expect(linhas).toHaveLength(3)
  })

  it("explica as duas cores da barra e o que é o percentual", async () => {
    abrir("/indicadores")

    const departamentos = await regiao("Pendências por departamento")

    expect(departamentos.getByText("Abertas", { exact: true })).toBeInTheDocument()
    expect(departamentos.getByText("Em andamento", { exact: true })).toBeInTheDocument()
    expect(departamentos.getByText(/% do departamento ainda pendente/)).toBeInTheDocument()
  })

  it("avisa quando não há pendência nenhuma", async () => {
    resumo = async () =>
      json({ ...RESUMO, por_status: { resolvida: 5 }, por_departamento: [] })
    abrir("/indicadores")

    expect(await screen.findByText("Nenhuma pendência no momento.")).toBeInTheDocument()
    expect(
      screen.queryByRole("region", { name: "Pendências por departamento" }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole("region", { name: "Contadores" })).toBeInTheDocument()
  })
})

describe("página de indicadores", () => {
  const contadores = () => screen.findByRole("region", { name: "Contadores" })

  it("o botão de voltar fica antes dos contadores, com uma seta", async () => {
    abrir("/indicadores")

    const regiao = await contadores()

    const voltar = screen.getByRole("link", { name: "Voltar às solicitações" })
    comIcone(voltar)
    expect(voltar.compareDocumentPosition(regiao) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByRole("link", { name: "Ver solicitações" })).not.toBeInTheDocument()
  })

  it("o dashboard leva até ela, e ela leva de volta", async () => {
    const usuario = abrir()

    await usuario.click(await screen.findByRole("link", { name: "Ver indicadores" }))

    expect(endereco()).toBe("/indicadores")
    expect(screen.getByRole("heading", { level: 1, name: "Indicadores" })).toBeInTheDocument()
    await usuario.click(screen.getByRole("link", { name: "Voltar às solicitações" }))
    expect(endereco()).toBe("/dashboard")
  })

  it("mostra todos os contadores, sem filtros", async () => {
    abrir("/indicadores")

    const regiao = await contadores()

    for (const [rotulo, valor] of [
      ["Total", "31"],
      ["Abertas", "17"],
      ["Em andamento", "9"],
      ["Resolvidas", "5"],
      ["Urgente", "2"],
      ["Alta", "11"],
      ["Média", "15"],
      ["Baixa", "3"],
      ["Triagem manual", "4"],
    ]) {
      const termo = within(regiao).getByText(rotulo, { selector: "dt" })
      expect(termo.parentElement!.querySelector("dd")).toHaveTextContent(valor)
      comIcone(termo.parentElement!)
    }
    expect(consultasDoResumo()).toEqual([""])
    expect(screen.getByText("Ana Souza")).toBeInTheDocument()
    expect(botao("Sair")).toBeInTheDocument()
  })

  it("sem sessão, pede o login e depois volta a ela", async () => {
    sessionStorage.clear()
    abrir("/indicadores")

    expect(await screen.findByRole("heading", { level: 1, name: "Entrar" })).toBeInTheDocument()
    expect(servidor).not.toHaveBeenCalled()
  })

  it("se falhar, avisa e deixa tentar de novo", async () => {
    resumo = async () => json({}, 500)
    const usuario = abrir("/indicadores")
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível carregar os indicadores.",
    )

    resumo = async () => json(RESUMO)
    await usuario.click(botao("Tentar novamente"))

    expect(await contadores()).toBeInTheDocument()
  })

  it("se a sessão acabar, volta ao login com a explicação", async () => {
    // O acesso é recusado nos contadores e a renovação também
    resumo = async () => json({}, 401)
    const responder = servidor.getMockImplementation()!
    servidor.mockImplementation(async (entrada, init) =>
      String(entrada).endsWith("/api/auth/refresh/") ? json({}, 401) : responder(entrada, init),
    )
    abrir("/indicadores")

    expect(await screen.findByText("Sua sessão expirou. Entre novamente.")).toBeInTheDocument()
  })

  it("se atualiza a cada 30 segundos", async () => {
    vi.useFakeTimers()
    abrir("/indicadores")
    await act(() => vi.advanceTimersByTimeAsync(1000))

    await act(() => vi.advanceTimersByTimeAsync(30_000))

    expect(consultasDoResumo()).toHaveLength(2)
  })
})

describe("páginas", () => {
  beforeEach(() => {
    lista = async (consulta) => pagina([item(Number(consulta.get("page") ?? 1))], 45)
  })

  it("avança e volta, guardando a página no endereço", async () => {
    const usuario = abrir()
    expect(await screen.findByText("Página 1 de 3")).toBeInTheDocument()
    expect(botao("Anterior")).toHaveAttribute("aria-disabled", "true")

    await usuario.click(botao("Próxima"))

    expect(await screen.findByText("ATD-20261203-000002")).toBeInTheDocument()
    expect(endereco()).toBe("/dashboard?pagina=2")
    expect(consultasDaLista().at(-1)).toBe("?page=2")
    await usuario.click(botao("Anterior"))
    expect(await screen.findByText("ATD-20261203-000001")).toBeInTheDocument()
    expect(endereco()).toBe("/dashboard")
  })

  it("na última, não avança", async () => {
    abrir("/dashboard?pagina=3")

    expect(await screen.findByText("Página 3 de 3")).toBeInTheDocument()
    expect(botao("Próxima")).toHaveAttribute("aria-disabled", "true")
  })

  it("trocar um filtro volta para a primeira", async () => {
    const usuario = abrir("/dashboard?pagina=2")
    await linhas()

    await usuario.selectOptions(await filtro("Status"), "Aberta")

    expect(endereco()).toBe("/dashboard?status=aberta")
  })

  it("página que deixou de existir volta para a primeira", async () => {
    lista = async (consulta) =>
      consulta.has("page") ? json({ detail: "Página inválida." }, 404) : pagina([URGENTE])
    abrir("/dashboard?pagina=9&status=aberta")

    expect(await linhas()).toHaveLength(1)
    expect(endereco()).toBe("/dashboard?status=aberta")
  })

  it("com uma página só, não mostra a navegação", async () => {
    lista = async () => pagina([URGENTE])
    abrir()

    await linhas()

    expect(screen.queryByRole("button", { name: "Próxima" })).not.toBeInTheDocument()
  })
})

describe("atualização", () => {
  async function abrirComRelogio() {
    vi.useFakeTimers()
    abrir()
    await passar(1)
  }

  const passar = (segundos: number) => act(() => vi.advanceTimersByTimeAsync(segundos * 1000))

  it("a cada 30 segundos traz a lista e os contadores", async () => {
    await abrirComRelogio()
    expect(consultasDaLista()).toHaveLength(1)
    lista = async () => pagina([item(7), URGENTE])

    await passar(30)

    expect(screen.getByText("ATD-20261203-000007")).toBeInTheDocument()
    expect(consultasDoResumo()).toHaveLength(2)
  })

  it("pausa com a aba em segundo plano", async () => {
    await abrirComRelogio()
    act(() => focusManager.setFocused(false))

    await passar(90)

    expect(consultasDaLista()).toHaveLength(1)
  })

  it("o botão Atualizar busca na hora e avisa enquanto busca", async () => {
    await abrirComRelogio()
    lista = () => new Promise<Response>(() => {})

    await act(async () => {
      fireEvent.click(botao("Atualizar"))
      await vi.advanceTimersByTimeAsync(10)
    })

    expect(botao("Atualizando…")).toHaveAttribute("aria-disabled", "true")
    expect(consultasDaLista()).toHaveLength(2)
    expect(consultasDoResumo()).toHaveLength(2)
  })

  it("se a atualização falhar, mantém os últimos dados e avisa", async () => {
    await abrirComRelogio()
    lista = async () => json({}, 500)

    await passar(31)

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Não foi possível atualizar. Mostrando os últimos dados.",
    )
    expect(screen.getByText("ATD-20261203-000001")).toBeInTheDocument()
  })
})
