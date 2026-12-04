import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, fireEvent, render, screen, within } from "@testing-library/react"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import { MemoryRouter, useLocation } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { App } from "@/App"
import { guardarSessao } from "@/lib/sessao"

const FINANCEIRO = { id: 1, nome: "Financeiro", slug: "financeiro" }
const COMERCIAL = { id: 2, nome: "Comercial", slug: "comercial" }
const OUVIDORIA = { id: 3, nome: "Ouvidoria", slug: "ouvidoria" }
const EU = { usuario: "ana", nome: "Ana Souza", admin: false, departamentos: [FINANCEIRO, COMERCIAL] }

const item = (id: number, assunto: string) => ({
  id,
  protocolo: `ATD-20261203-00000${id}`,
  nome: "Loja Souza",
  departamento: FINANCEIRO,
  assunto,
  prioridade: "alta",
  status: "aberta",
  origem: "ia",
  revisar: false,
  criado_em: "2026-12-03T12:00:00Z",
  atualizado_em: "2026-12-03T12:00:00Z",
})

const detalhado = (id: number, assunto: string) => ({
  ...item(id, assunto),
  email: "compras@lojasouza.com.br",
  telefone: "83999990000",
  mensagem: "Fui cobrado duas vezes.\nPreciso do estorno.",
  dados: {
    resposta: "Olá, Loja Souza! O departamento Financeiro entrará em contato.",
    classificacao: {
      departamento: "comercial",
      assunto,
      prioridade: "urgente",
      origem: "ia",
    } as Record<string, unknown>,
    historico: [] as unknown[],
  },
})

type Detalhado = ReturnType<typeof detalhado>

function json(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

let eu: typeof EU
let guardadas: Record<number, Detalhado>
let aoDetalhar: (id: number) => Promise<Response>
let aoAlterar: (id: number, mudancas: Record<string, string>) => Promise<Response>
let acessoValido: string
const servidor = vi.fn<typeof fetch>()

/** Aplica a mudança como o backend: devolve o detalhe novo, com o histórico. */
function alterar(id: number, mudancas: Record<string, string>) {
  const atual = guardadas[id]
  const departamentos = [FINANCEIRO, COMERCIAL, OUVIDORIA]
  const novo = {
    ...atual,
    status: mudancas.status ?? atual.status,
    prioridade: mudancas.prioridade ?? atual.prioridade,
    departamento: departamentos.find((d) => d.slug === mudancas.departamento) ?? atual.departamento,
    revisar: "revisar" in mudancas ? false : atual.revisar,
    dados: {
      ...atual.dados,
      historico: [
        {
          usuario: "ana",
          quando: "2026-12-03T12:30:00Z",
          alteracoes: Object.fromEntries(
            Object.entries(mudancas).map(([campo, para]) => [campo, { de: "aberta", para }]),
          ),
        },
      ],
    },
  }
  guardadas[id] = novo
  return json(novo)
}

const pedidos = (metodo: string, caminho: RegExp) =>
  servidor.mock.calls.filter(
    ([url, init]) => (init?.method ?? "GET") === metodo && caminho.test(String(url)),
  )
const alteracoes = () => pedidos("PATCH", /\/api\/solicitacoes\/\d+\/$/)
const buscasDaLista = () => pedidos("GET", /\/api\/solicitacoes\/(\?.*)?$/)

beforeEach(() => {
  guardarSessao({ access: "acesso-1", refresh: "renovacao-1" })
  acessoValido = "acesso-1"
  eu = EU
  guardadas = { 1: detalhado(1, "Cobrança duplicada"), 2: detalhado(2, "Boleto vencido") }
  aoDetalhar = async (id) => (guardadas[id] ? json(guardadas[id]) : json({}, 404))
  aoAlterar = async (id, mudancas) => alterar(id, mudancas)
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
    if (url.pathname === "/api/departamentos/") return json([COMERCIAL, FINANCEIRO, OUVIDORIA])
    if (url.pathname === "/api/solicitacoes/resumo/") {
      return json({ total: 2, contingencia: 0, urgentes_pendentes: 0, por_status: {}, por_prioridade: {} })
    }
    if (url.pathname === "/api/solicitacoes/") {
      const results = [item(1, "Cobrança duplicada"), item(2, "Boleto vencido")].filter(
        ({ id }) => guardadas[id].departamento.id !== OUVIDORIA.id,
      )
      return json({ count: results.length, results })
    }
    const id = Number(url.pathname.match(/^\/api\/solicitacoes\/(\d+)\/$/)?.[1])
    if (!id) return json({}, 404)
    return init.method === "PATCH" ? aoAlterar(id, JSON.parse(String(init.body))) : aoDetalhar(id)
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

const endereco = () => screen.getByTestId("endereco").textContent
const painel = () => screen.findByRole("region", { name: "Detalhe da solicitação" })
const semPainel = () =>
  expect(screen.queryByRole("region", { name: "Detalhe da solicitação" })).not.toBeInTheDocument()
const abrirItem = async (usuario: UserEvent, assunto: string) =>
  usuario.click(await screen.findByRole("link", { name: assunto }))

/** O desenho acompanha o texto e não é lido em voz alta. */
const comIcone = (elemento: Element) =>
  expect(elemento.querySelector("svg")).toHaveAttribute("aria-hidden", "true")

/** Painel aberto na solicitação 1, já carregado. */
async function noDetalhe(rota = "/dashboard?solicitacao=1") {
  const usuario = abrir(rota)
  const dentro = within(await painel())
  await dentro.findByRole("heading", { name: "Cobrança duplicada" })
  await dentro.findByRole("option", { name: "Ouvidoria" })
  const campo = (nome: string) => dentro.getByRole("combobox", { name: nome })
  const botao = (nome: string) => dentro.getByRole("button", { name: nome })
  return { usuario, dentro, campo, botao }
}

/** Trecho do painel identificado pelo título. */
const secao = (dentro: ReturnType<typeof within>, nome: string) =>
  within(dentro.getByRole("group", { name: nome }))

describe("abrir e fechar", () => {
  it("clicar no assunto abre o painel ao lado, com a lista ainda na tela", async () => {
    const usuario = abrir()

    await abrirItem(usuario, "Cobrança duplicada")

    const dentro = within(await painel())
    const titulo = await dentro.findByRole("heading", { name: "Cobrança duplicada" })
    expect(titulo).toHaveFocus()
    expect(endereco()).toBe("/dashboard?solicitacao=1")
    expect(screen.getByRole("list", { name: "Solicitações" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Cobrança duplicada" })).toHaveAttribute(
      "aria-current",
      "true",
    )
  })

  it("voltar à lista fecha e devolve o foco ao item", async () => {
    const usuario = abrir()
    await abrirItem(usuario, "Boleto vencido")
    const dentro = within(await painel())

    await usuario.click(dentro.getByRole("button", { name: /Voltar à lista/ }))

    semPainel()
    expect(endereco()).toBe("/dashboard")
    expect(screen.getByRole("link", { name: "Boleto vencido" })).toHaveFocus()
  })

  it("mantém filtros e página, e continua aberto ao filtrar", async () => {
    const usuario = abrir("/dashboard?status=aberta")
    await abrirItem(usuario, "Cobrança duplicada")
    expect(endereco()).toBe("/dashboard?status=aberta&solicitacao=1")

    const [filtroDePrioridade] = screen.getAllByRole("combobox", { name: "Prioridade" })
    await usuario.selectOptions(filtroDePrioridade, "Alta")

    expect(endereco()).toBe("/dashboard?prioridade=alta&status=aberta&solicitacao=1")
    expect(await painel()).toBeInTheDocument()
  })

  it("ignora um identificador inválido no endereço", async () => {
    abrir("/dashboard?solicitacao=abc")

    await screen.findByRole("list", { name: "Solicitações" })

    semPainel()
  })
})

describe("conteúdo", () => {
  it("mostra protocolo, cliente e a mensagem como foi escrita", async () => {
    const { dentro } = await noDetalhe()

    expect(dentro.getByText("ATD-20261203-000001")).toBeInTheDocument()
    expect(dentro.getByText("Loja Souza")).toBeInTheDocument()
    expect(dentro.getByText(/Fui cobrado duas vezes\./)).toHaveClass("whitespace-pre-line")
  })

  it("o e-mail abre o programa com o protocolo no assunto", async () => {
    const { dentro } = await noDetalhe()

    expect(dentro.getByRole("link", { name: "E-mail: compras@lojasouza.com.br" })).toHaveAttribute(
      "href",
      "mailto:compras@lojasouza.com.br?subject=Protocolo%20ATD-20261203-000001",
    )
  })

  it("os contatos são só símbolos, com a identificação numa dica", async () => {
    const { dentro } = await noDetalhe()

    const desenhos = [
      "E-mail: compras@lojasouza.com.br",
      "Ligar: +55 83 99999-0000",
      "WhatsApp: +55 83 99999-0000",
    ].map((nome) => {
      const link = dentro.getByRole("link", { name: nome })
      expect(within(link).getByRole("tooltip", { hidden: true })).toHaveTextContent(nome)
      return link.querySelector("svg")!.innerHTML
    })
    // Um símbolo para cada meio de contato
    expect(new Set(desenhos).size).toBe(3)
  })

  it.each([
    ["83999990000", "5583999990000", "+55 83 99999-0000"],
    ["5583999990000", "5583999990000", "+55 83 99999-0000"],
    ["5532220000", "555532220000", "+55 55 3222-0000"],
  ])("telefone %s liga em +%s e é identificado como %s", async (guardado, completo, escrito) => {
    guardadas[1].telefone = guardado
    const { dentro } = await noDetalhe()

    expect(dentro.getByRole("link", { name: `Ligar: ${escrito}` })).toHaveAttribute(
      "href",
      `tel:+${completo}`,
    )
    const conversa = dentro.getByRole("link", { name: `WhatsApp: ${escrito}` })
    expect(conversa).toHaveAttribute("href", `https://wa.me/${completo}`)
    expect(conversa).toHaveAttribute("target", "_blank")
    expect(conversa).toHaveAttribute("rel", "noopener noreferrer")
  })

  it("sem e-mail ou sem telefone, não mostra os links correspondentes", async () => {
    guardadas[1].telefone = ""
    guardadas[1].email = ""
    const { dentro } = await noDetalhe()

    expect(dentro.queryByRole("link", { name: /^(E-mail|Ligar|WhatsApp)/ })).not.toBeInTheDocument()
  })

  it("acompanha protocolo, cliente e data com um ícone", async () => {
    const { dentro } = await noDetalhe()

    comIcone(dentro.getByText("ATD-20261203-000001"))
    comIcone(dentro.getByText("Loja Souza"))
    comIcone(dentro.getByText(/Recebida em/))
  })

  it("acompanha os títulos das seções e os campos com um ícone", async () => {
    const { dentro } = await noDetalhe()

    for (const nome of ["Resposta ao cliente", "Sugestão da IA", "Histórico de alterações"]) {
      comIcone(dentro.getByRole("heading", { level: 3, name: nome }))
    }
    for (const nome of ["Status", "Prioridade", "Departamento"]) {
      comIcone(dentro.getByText(nome, { selector: "label span" }))
    }
  })

  it("voltar tem seta, fechar tem um xis e salvar tem seu ícone", async () => {
    const { dentro, botao } = await noDetalhe()

    const [voltar, fechar] = ["Voltar à lista", "Fechar"].map((texto) => {
      const rotulo = dentro.getByText(texto)
      comIcone(rotulo)
      return rotulo.querySelector("svg")!.innerHTML
    })
    expect(voltar).not.toBe(fechar)
    comIcone(botao("Salvar"))
  })

  it("mostra a resposta enviada ao cliente", async () => {
    const { dentro } = await noDetalhe()

    expect(secao(dentro, "Resposta ao cliente").getByText(/entrará em contato/)).toBeInTheDocument()
  })

  it("mostra o que a IA sugeriu, para comparar com o atual", async () => {
    const { dentro } = await noDetalhe()

    const sugestao = secao(dentro, "Sugestão da IA")
    expect(sugestao.getByText("Comercial")).toBeInTheDocument()
    expect(sugestao.getByText("Urgente")).toBeInTheDocument()
  })

  it("avisa quando a IA não classificou", async () => {
    guardadas[1].dados.classificacao.origem = "contingencia"
    const { dentro } = await noDetalhe()

    expect(
      secao(dentro, "Sugestão da IA").getByText("A IA não classificou esta solicitação."),
    ).toBeInTheDocument()
  })

  it("o administrador vê os detalhes técnicos", async () => {
    eu = { ...EU, admin: true }
    Object.assign(guardadas[1].dados.classificacao, {
      modelo: "openai/gpt-oss-20b",
      tempo_ms: 850,
      erro: "Tempo esgotado",
    })
    const { dentro } = await noDetalhe()

    const tecnicos = secao(dentro, "Detalhes técnicos")
    expect(tecnicos.getByText("openai/gpt-oss-20b")).toBeInTheDocument()
    expect(tecnicos.getByText("850 ms")).toBeInTheDocument()
    expect(tecnicos.getByText("Tempo esgotado")).toBeInTheDocument()
  })

  it("o atendente não vê os detalhes técnicos", async () => {
    const { dentro } = await noDetalhe()

    expect(dentro.queryByRole("group", { name: "Detalhes técnicos" })).not.toBeInTheDocument()
  })

  it("histórico vazio", async () => {
    const { dentro } = await noDetalhe()

    expect(
      secao(dentro, "Histórico de alterações").getByText("Nenhuma alteração até agora."),
    ).toBeInTheDocument()
  })

  it("histórico com quem, quando e o que mudou, por extenso", async () => {
    guardadas[1].dados.historico = [
      {
        usuario: "bruno",
        quando: "2026-12-03T12:30:00Z",
        alteracoes: {
          status: { de: "aberta", para: "em_andamento" },
          departamento: { de: "comercial", para: "financeiro" },
          prioridade: { de: "media", para: "alta" },
        },
      },
    ]
    const { dentro } = await noDetalhe()

    const registro = secao(dentro, "Histórico de alterações").getByRole("listitem")
    for (const texto of [
      "bruno",
      "03/12",
      "Status: Aberta → Em andamento",
      "Departamento: Comercial → Financeiro",
      "Prioridade: Média → Alta",
    ]) {
      expect(registro).toHaveTextContent(texto)
    }
  })

  it("se falhar ao abrir, deixa tentar de novo", async () => {
    aoDetalhar = async () => json({}, 500)
    const usuario = abrir("/dashboard?solicitacao=1")
    const dentro = within(await painel())
    expect(await dentro.findByRole("alert")).toHaveTextContent("Não foi possível abrir a solicitação.")

    aoDetalhar = async (id) => json(guardadas[id])
    await usuario.click(dentro.getByRole("button", { name: "Tentar novamente" }))

    expect(await dentro.findByRole("heading", { name: "Cobrança duplicada" })).toBeInTheDocument()
  })

  it("solicitação fora do alcance do atendente", async () => {
    abrir("/dashboard?solicitacao=99")

    const dentro = within(await painel())

    expect(
      await dentro.findByText("Esta solicitação não está mais disponível para você."),
    ).toBeInTheDocument()
  })
})

describe("histórico como linha de estações", () => {
  const registro = (alteracoes: Record<string, { de: string; para: string }>) => ({
    usuario: "bruno",
    quando: "2026-12-03T12:30:00Z",
    alteracoes,
  })

  it("cada registro é uma estação, ligada à seguinte", async () => {
    guardadas[1].dados.historico = [
      registro({ departamento: { de: "comercial", para: "financeiro" } }),
      registro({ status: { de: "aberta", para: "em_andamento" } }),
    ]
    const { dentro } = await noDetalhe()

    const [transferencia, andamento] = secao(dentro, "Histórico de alterações").getAllByRole(
      "listitem",
    )

    expect(transferencia.querySelector("[data-estacao]")).toHaveAttribute("aria-hidden", "true")
    expect(andamento.querySelector("[data-estacao]")).toBeInTheDocument()
    expect(transferencia.querySelector("[data-trecho]")).toBeInTheDocument()
    expect(andamento.querySelector("[data-trecho]")).not.toBeInTheDocument()
    // A transferência leva a cor do departamento de destino
    expect(transferencia).toHaveAttribute("data-departamento", "financeiro")
    expect(andamento).not.toHaveAttribute("data-departamento")
  })
})

describe("alterar", () => {
  it("os campos começam com os valores atuais e Salvar espera uma mudança", async () => {
    const { usuario, campo, botao } = await noDetalhe()

    expect(campo("Status")).toHaveValue("aberta")
    expect(campo("Prioridade")).toHaveValue("alta")
    expect(campo("Departamento")).toHaveValue("financeiro")
    expect(botao("Salvar")).toHaveAttribute("aria-disabled", "true")
    await usuario.click(botao("Salvar"))
    expect(alteracoes()).toHaveLength(0)
  })

  it("nada é gravado antes de Salvar; depois vai só o que mudou", async () => {
    const { usuario, dentro, campo, botao } = await noDetalhe()

    await usuario.selectOptions(campo("Status"), "Em andamento")
    await usuario.selectOptions(campo("Prioridade"), "Urgente")
    expect(alteracoes()).toHaveLength(0)
    const antes = buscasDaLista().length
    await usuario.click(botao("Salvar"))

    expect(await dentro.findByText("Alterações salvas.")).toBeInTheDocument()
    expect(JSON.parse(String(alteracoes()[0][1]?.body))).toEqual({
      status: "em_andamento",
      prioridade: "urgente",
    })
    expect(campo("Status")).toHaveValue("em_andamento")
    expect(botao("Salvar")).toHaveAttribute("aria-disabled", "true")
    expect(secao(dentro, "Histórico de alterações").getByRole("listitem")).toHaveTextContent("ana")
    await vi.waitFor(() => expect(buscasDaLista().length).toBeGreaterThan(antes))
  })

  it("enquanto salva, avisa e o clique duplo grava uma vez", async () => {
    aoAlterar = () => new Promise<Response>(() => {})
    const { usuario, campo, botao } = await noDetalhe()
    await usuario.selectOptions(campo("Status"), "Resolvida")

    await usuario.dblClick(botao("Salvar"))

    expect(botao("Salvando…")).toHaveAttribute("aria-disabled", "true")
    expect(alteracoes()).toHaveLength(1)
  })

  it.each([
    [500, {}, "Não foi possível salvar. Tente novamente."],
    [400, { departamento: ["Departamento inválido."] }, "Departamento inválido."],
  ])("erro %s mantém as escolhas e explica", async (status, corpo, texto) => {
    aoAlterar = async () => json(corpo, status)
    const { usuario, dentro, campo, botao } = await noDetalhe()
    await usuario.selectOptions(campo("Status"), "Resolvida")

    await usuario.click(botao("Salvar"))

    expect(await dentro.findByRole("alert")).toHaveTextContent(texto)
    expect(campo("Status")).toHaveValue("resolvida")
    expect(botao("Salvar")).not.toHaveAttribute("aria-disabled", "true")
  })

  it("se outra pessoa transferiu antes, informa que saiu do alcance", async () => {
    aoAlterar = async () => json({}, 404)
    const { usuario, dentro, campo, botao } = await noDetalhe()
    await usuario.selectOptions(campo("Status"), "Resolvida")

    await usuario.click(botao("Salvar"))

    expect(
      await dentro.findByText("Esta solicitação não está mais disponível para você."),
    ).toBeInTheDocument()
  })

  it("com o acesso vencido, renova e grava", async () => {
    const { usuario, dentro, campo, botao } = await noDetalhe()
    await usuario.selectOptions(campo("Status"), "Resolvida")
    acessoValido = "vencido"

    await usuario.click(botao("Salvar"))

    expect(await dentro.findByText("Alterações salvas.")).toBeInTheDocument()
    expect(guardadas[1].status).toBe("resolvida")
  })

  it("a atualização automática não apaga o que ainda não foi salvo", async () => {
    vi.useFakeTimers()
    abrir("/dashboard?solicitacao=1")
    await act(() => vi.advanceTimersByTimeAsync(1000))
    const dentro = within(screen.getByRole("region", { name: "Detalhe da solicitação" }))
    const campo = (nome: string) => dentro.getByRole("combobox", { name: nome })
    fireEvent.change(campo("Status"), { target: { value: "resolvida" } })
    guardadas[1] = { ...guardadas[1], prioridade: "baixa" }

    await act(() => vi.advanceTimersByTimeAsync(30_000))

    expect(campo("Status")).toHaveValue("resolvida")
    expect(campo("Prioridade")).toHaveValue("baixa")
  })

  it("trocar de solicitação descarta escolhas não salvas", async () => {
    const { usuario, campo } = await noDetalhe()
    await usuario.selectOptions(campo("Status"), "Resolvida")

    await abrirItem(usuario, "Boleto vencido")

    const dentro = within(await painel())
    await dentro.findByRole("heading", { name: "Boleto vencido" })
    expect(dentro.getByRole("combobox", { name: "Status" })).toHaveValue("aberta")
  })
})

describe("transferir", () => {
  const AVISO = "Depois de transferir, você deixa de ver esta solicitação."

  it("para fora dos meus departamentos, avisa e o botão diz Transferir", async () => {
    const { usuario, dentro, campo } = await noDetalhe()

    await usuario.selectOptions(campo("Departamento"), "Ouvidoria")

    expect(dentro.getByText(AVISO)).toBeInTheDocument()
    expect(dentro.getByRole("button", { name: "Transferir" })).toBeInTheDocument()
    expect(alteracoes()).toHaveLength(0)
  })

  it("ao confirmar, fecha o painel e diz para onde foi", async () => {
    const { usuario, campo, botao } = await noDetalhe()
    await usuario.selectOptions(campo("Departamento"), "Ouvidoria")

    await usuario.click(botao("Transferir"))

    expect(
      await screen.findByText("Solicitação ATD-20261203-000001 transferida para Ouvidoria."),
    ).toBeInTheDocument()
    semPainel()
    expect(endereco()).toBe("/dashboard")
    expect(JSON.parse(String(alteracoes()[0][1]?.body))).toEqual({ departamento: "ouvidoria" })
    // O item sai da lista, e o foco continua na explicação
    await vi.waitFor(() =>
      expect(screen.queryByRole("link", { name: "Cobrança duplicada" })).not.toBeInTheDocument(),
    )
    expect(screen.getByText(/transferida para Ouvidoria/)).toHaveFocus()
  })

  it.each([
    ["para outro departamento meu", false, "Comercial"],
    ["feita pelo administrador", true, "Ouvidoria"],
  ])("%s, não avisa e o painel continua", async (_, admin, destino) => {
    eu = { ...EU, admin }
    const { usuario, dentro, campo, botao } = await noDetalhe()

    await usuario.selectOptions(campo("Departamento"), destino)
    expect(dentro.queryByText(AVISO)).not.toBeInTheDocument()
    await usuario.click(botao("Salvar"))

    expect(await dentro.findByText("Alterações salvas.")).toBeInTheDocument()
  })
})

describe("revisar classificação", () => {
  const aviso = (dentro: ReturnType<typeof within>) => dentro.queryByText("Revisar classificação")
  const confirmar = (dentro: ReturnType<typeof within>) =>
    dentro.queryByRole("button", { name: "Confirmar classificação" })

  it("sem a marca não há aviso nem botão", async () => {
    const { dentro } = await noDetalhe()

    expect(aviso(dentro)).not.toBeInTheDocument()
    expect(confirmar(dentro)).not.toBeInTheDocument()
  })

  it("marcada, explica o motivo e oferece confirmar", async () => {
    guardadas[1].revisar = true
    const { dentro, botao } = await noDetalhe()

    expect(aviso(dentro)).toBeInTheDocument()
    expect(dentro.getByText(/tenta ditar a própria classificação/)).toBeInTheDocument()
    comIcone(botao("Confirmar classificação"))
  })

  it("confirmar envia só isso e tira o aviso", async () => {
    guardadas[1].revisar = true
    const { usuario, dentro, botao } = await noDetalhe()

    await usuario.click(botao("Confirmar classificação"))

    await vi.waitFor(() => expect(aviso(dentro)).not.toBeInTheDocument())
    expect(confirmar(dentro)).not.toBeInTheDocument()
    expect(alteracoes()).toHaveLength(1)
    expect(JSON.parse(String(alteracoes()[0][1]?.body))).toEqual({ revisar: false })
  })

  it("se a confirmação falhar, avisa e mantém a marca", async () => {
    guardadas[1].revisar = true
    aoAlterar = async () => json({}, 500)
    const { usuario, dentro, botao } = await noDetalhe()

    await usuario.click(botao("Confirmar classificação"))

    expect(await dentro.findByRole("alert")).toBeInTheDocument()
    expect(aviso(dentro)).toBeInTheDocument()
    expect(confirmar(dentro)).toBeInTheDocument()
  })

  it("o histórico diz que a classificação foi confirmada", async () => {
    guardadas[1].dados.historico = [
      {
        usuario: "bruno",
        quando: "2026-12-03T12:30:00Z",
        alteracoes: { revisar: { de: "True", para: "False" } },
      },
    ]
    const { dentro } = await noDetalhe()

    const registro = secao(dentro, "Histórico de alterações").getByRole("listitem")
    expect(registro).toHaveTextContent("Classificação confirmada")
    expect(registro).not.toHaveTextContent(/revisar|True|False/)
  })
})
