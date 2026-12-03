import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, fireEvent, render, screen, within } from "@testing-library/react"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import { MemoryRouter, useLocation } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { App } from "@/App"
import { lerSessao } from "@/lib/sessao"

const SENHA = " senha-de-teste "
const ANA = {
  usuario: "ana",
  nome: "Ana Souza",
  admin: false,
  departamentos: [
    { id: 1, nome: "Financeiro", slug: "financeiro" },
    { id: 2, nome: "Comercial", slug: "comercial" },
  ],
}

function json(corpo: unknown, status = 200, cabecalhos: Record<string, string> = {}) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json", ...cabecalhos },
  })
}

type Rota = (init: RequestInit) => Promise<Response>

/** Dublê da API: tokens "acesso-N" só valem enquanto estiverem em `validos`. */
let api: { token: Rota; refresh: Rota; me: Rota }
let perfil: typeof ANA
const validos = new Set<string>()
const servidor = vi.fn<typeof fetch>()

const autorizacao = (init: RequestInit) => new Headers(init.headers).get("Authorization") ?? ""
const chamadas = (caminho: string) =>
  servidor.mock.calls.filter(([url]) => String(url).endsWith(caminho))

beforeEach(() => {
  perfil = ANA
  validos.clear()
  api = {
    token: async () => {
      validos.add("acesso-1")
      return json({ access: "acesso-1", refresh: "renovacao-1" })
    },
    refresh: async () => {
      validos.add("acesso-2")
      return json({ access: "acesso-2" })
    },
    me: async (init) =>
      validos.has(autorizacao(init).replace("Bearer ", ""))
        ? json(perfil)
        : json({ detail: "Token inválido." }, 401),
  }
  servidor.mockReset()
  servidor.mockImplementation(async (url, init = {}) => {
    const caminho = String(url)
    if (caminho.endsWith("/api/auth/token/")) return api.token(init)
    if (caminho.endsWith("/api/auth/refresh/")) return api.refresh(init)
    if (caminho.endsWith("/api/auth/me/")) return api.me(init)
    if (caminho.includes("/api/solicitacoes/resumo/")) {
      return json({ total: 0, contingencia: 0, por_status: {}, por_prioridade: {}, urgentes_pendentes: 0 })
    }
    if (caminho.includes("/api/solicitacoes/")) return json({ count: 0, results: [] })
    return json({}, 404)
  })
  vi.stubGlobal("fetch", servidor)
})

afterEach(() => {
  focusManager.setFocused(undefined)
  vi.useRealTimers()
  vi.unstubAllGlobals()
  sessionStorage.clear()
  localStorage.clear()
})

function Endereco() {
  const { pathname, search } = useLocation()
  return <output data-testid="endereco">{pathname + search}</output>
}

function abrir(rota = "/login") {
  const tela = render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[rota]}>
        <App />
        <Endereco />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { ...tela, usuario: userEvent.setup() }
}

const endereco = () => screen.getByTestId("endereco").textContent
const titulo = (nome: string) => screen.findByRole("heading", { level: 1, name: nome })
const botao = (nome: string) => screen.getByRole("button", { name: nome })
const campoUsuario = () => screen.getByLabelText("Usuário")
const campoSenha = () => screen.getByLabelText("Senha")

async function preencher(usuario: UserEvent, nome = "ana", senha = SENHA) {
  await usuario.type(campoUsuario(), nome)
  await usuario.type(campoSenha(), senha)
}

async function entrar(usuario: UserEvent, nome = "ana") {
  await preencher(usuario, nome)
  await usuario.click(botao("Entrar"))
}

/** Entra e fecha a tela, deixando a sessão guardada na aba. */
async function comSessao() {
  const tela = abrir()
  await entrar(tela.usuario)
  await screen.findByText("Ana Souza")
  tela.unmount()
  servidor.mockClear()
}

describe("tela de entrar", () => {
  it("tem usuário, senha escondida e o botão", () => {
    abrir()

    expect(campoUsuario()).toHaveAttribute("autocomplete", "username")
    expect(campoSenha()).toHaveAttribute("type", "password")
    expect(campoSenha()).toHaveAttribute("autocomplete", "current-password")
    expect(botao("Entrar")).toBeInTheDocument()
  })

  it.each([
    ["", "", "Informe seu usuário.", "Usuário"],
    ["ana", "", "Informe sua senha.", "Senha"],
  ])("não envia com campo vazio (%j, %j)", async (nome, senha, motivo, rotulo) => {
    const { usuario } = abrir()
    if (nome) await usuario.type(campoUsuario(), nome)
    if (senha) await usuario.type(campoSenha(), senha)

    await usuario.click(botao("Entrar"))

    expect(screen.getByRole("alert")).toHaveTextContent(motivo)
    expect(screen.getByLabelText(rotulo)).toHaveFocus()
    expect(screen.getByLabelText(rotulo)).toHaveAttribute("aria-invalid", "true")
    expect(servidor).not.toHaveBeenCalled()
  })

  it("apara o usuário, envia a senha como digitada e abre o dashboard", async () => {
    const { usuario } = abrir()
    await preencher(usuario, "  ana  ")

    await usuario.keyboard("{Enter}")

    expect(await titulo("Solicitações")).toBeInTheDocument()
    expect(endereco()).toBe("/dashboard")
    const [[, pedido]] = chamadas("/api/auth/token/")
    expect(JSON.parse(String(pedido?.body))).toEqual({ username: "ana", password: SENHA })
    expect(autorizacao(chamadas("/api/auth/me/")[0][1]!)).toBe("Bearer acesso-1")
  })

  it("com senha errada, mantém o usuário, limpa a senha e foca nela", async () => {
    api.token = async () => json({ detail: "Sem conta ativa." }, 401)
    const { usuario } = abrir()

    await entrar(usuario)

    expect(await screen.findByRole("alert")).toHaveTextContent("Usuário ou senha incorretos.")
    expect(campoUsuario()).toHaveValue("ana")
    expect(campoSenha()).toHaveValue("")
    expect(campoSenha()).toHaveFocus()
    expect(endereco()).toBe("/login")
  })

  it.each([
    ["erro do servidor", async () => json({}, 500)],
    ["sem rede", async () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("%s: avisa e deixa tentar de novo", async (_, falha) => {
    api.token = falha
    const { usuario } = abrir()

    await entrar(usuario)

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível entrar. Tente novamente.",
    )
    expect(campoSenha()).toHaveValue(SENHA)
    expect(botao("Entrar")).not.toHaveAttribute("aria-disabled", "true")
  })

  it("enquanto entra, o botão avisa e o clique duplo envia uma vez", async () => {
    api.token = () => new Promise<Response>(() => {})
    const { usuario } = abrir()
    await preencher(usuario)

    await usuario.dblClick(botao("Entrar"))

    expect(botao("Entrando…")).toHaveAttribute("aria-disabled", "true")
    expect(chamadas("/api/auth/token/")).toHaveLength(1)
  })

  it("no limite de tentativas, conta a espera no botão", async () => {
    api.token = async () => json({}, 429, { "Retry-After": "45" })
    const { usuario } = abrir()
    await preencher(usuario)
    vi.useFakeTimers()
    const passar = (segundos: number) => act(() => vi.advanceTimersByTimeAsync(segundos * 1000))

    await act(async () => {
      fireEvent.click(botao("Entrar"))
      await vi.advanceTimersByTimeAsync(10)
    })

    expect(screen.getByRole("alert").textContent).toBe(
      "Muitas tentativas de entrada. Aguarde a contagem para tentar novamente.",
    )
    await passar(5)
    fireEvent.click(botao("Aguarde 40 s"))
    expect(botao("Aguarde 40 s")).toHaveAttribute("aria-disabled", "true")
    expect(chamadas("/api/auth/token/")).toHaveLength(1)
    await passar(41)
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(botao("Entrar")).not.toHaveAttribute("aria-disabled", "true")
  })
})

describe("área da equipe", () => {
  it("sem sessão, leva para entrar sem consultar a API", async () => {
    abrir("/dashboard")

    expect(await titulo("Entrar")).toBeInTheDocument()
    expect(endereco()).toBe("/login")
    expect(servidor).not.toHaveBeenCalled()
  })

  it("depois de entrar, volta ao endereço pedido, com os filtros", async () => {
    const { usuario } = abrir("/dashboard?prioridade=alta")
    await titulo("Entrar")

    await entrar(usuario)

    await titulo("Solicitações")
    expect(endereco()).toBe("/dashboard?prioridade=alta")
  })

  it("a sessão vale para a aba: sobrevive ao recarregar e não guarda a senha", async () => {
    await comSessao()

    abrir("/dashboard")

    expect(await screen.findByText("Ana Souza")).toBeInTheDocument()
    expect(localStorage).toHaveLength(0)
    expect(sessionStorage.length).toBeGreaterThan(0)
    expect(JSON.stringify({ ...sessionStorage })).not.toContain(SENHA.trim())
  })

  it("quem já entrou não vê a tela de entrar", async () => {
    await comSessao()

    abrir("/login")

    expect(await titulo("Solicitações")).toBeInTheDocument()
    expect(endereco()).toBe("/dashboard")
  })
})

describe("cabeçalho do dashboard", () => {
  async function entrarComo(dados: Partial<typeof ANA>) {
    perfil = { ...ANA, ...dados }
    const tela = abrir()
    await entrar(tela.usuario)
    await titulo("Solicitações")
    return tela
  }

  it("mostra o nome e os departamentos", async () => {
    await entrarComo({})

    expect(await screen.findByText("Ana Souza")).toBeInTheDocument()
    const meus = within(screen.getByRole("list", { name: "Seus departamentos" }))
    expect(meus.getByText("Financeiro")).toBeInTheDocument()
    expect(meus.getByText("Comercial")).toBeInTheDocument()
  })

  it("sem nome cadastrado, mostra o usuário", async () => {
    await entrarComo({ nome: "" })

    expect(await screen.findByText("ana")).toBeInTheDocument()
  })

  it("para o administrador, mostra que vê tudo", async () => {
    await entrarComo({ admin: true, departamentos: [] })

    expect(await screen.findByText("Todos os departamentos")).toBeInTheDocument()
  })

  it("sem departamento, orienta a falar com o administrador", async () => {
    await entrarComo({ departamentos: [] })

    expect(
      await screen.findByText("Nenhum departamento vinculado. Fale com o administrador."),
    ).toBeInTheDocument()
  })

  it("Sair apaga a sessão, e outro usuário não vê dados do anterior", async () => {
    const { usuario } = await entrarComo({})
    await screen.findByText("Ana Souza")

    await usuario.click(botao("Sair"))

    expect(await titulo("Entrar")).toBeInTheDocument()
    expect(sessionStorage).toHaveLength(0)

    perfil = { ...ANA, usuario: "bruno", nome: "Bruno Lima" }
    api.me = () => new Promise<Response>(() => {})
    await entrar(usuario, "bruno")
    await titulo("Solicitações")
    expect(screen.queryByText("Ana Souza")).not.toBeInTheDocument()
  })
})

describe("renovação da sessão", () => {
  it("com o acesso vencido, renova e repete o pedido", async () => {
    await comSessao()
    validos.clear()

    abrir("/dashboard")

    expect(await screen.findByText("Ana Souza")).toBeInTheDocument()
    const [[, pedido]] = chamadas("/api/auth/refresh/")
    expect(JSON.parse(String(pedido?.body))).toEqual({ refresh: "renovacao-1" })
    expect(autorizacao(chamadas("/api/auth/me/").at(-1)![1]!)).toBe("Bearer acesso-2")
  })

  it("o acesso renovado fica guardado", async () => {
    await comSessao()
    validos.clear()
    const tela = abrir("/dashboard")
    await screen.findByText("Ana Souza")
    tela.unmount()
    servidor.mockClear()

    abrir("/dashboard")

    await screen.findByText("Ana Souza")
    expect(chamadas("/api/auth/refresh/")).toHaveLength(0)
  })

  it("com a renovação recusada, encerra a sessão e explica", async () => {
    await comSessao()
    validos.clear()
    api.refresh = async () => json({ detail: "Token expirado." }, 401)

    abrir("/dashboard")

    expect(await titulo("Entrar")).toBeInTheDocument()
    expect(screen.getByText("Sua sessão expirou. Entre novamente.")).toBeInTheDocument()
    expect(sessionStorage).toHaveLength(0)
  })

  it.each([
    ["erro do servidor", async () => json({}, 500)],
    ["sem rede", async () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("%s na renovação não derruba a sessão", async (_, falha) => {
    await comSessao()
    validos.clear()
    const renovar = api.refresh
    api.refresh = falha

    const { usuario } = abrir("/dashboard")

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível carregar seus dados.",
    )
    expect(endereco()).toBe("/dashboard")
    api.refresh = renovar
    await usuario.click(botao("Tentar novamente"))
    expect(await screen.findByText("Ana Souza")).toBeInTheDocument()
  })
})

describe("sair durante uma renovação", () => {
  /** Dashboard aberto, acesso vencido e a renovação esperando a resposta do servidor. */
  async function renovandoAoFundo() {
    const tela = abrir()
    await entrar(tela.usuario)
    await screen.findByText("Ana Souza")
    validos.clear()
    let responder!: (resposta: Response) => void
    api.refresh = () => new Promise<Response>((resolver) => (responder = resolver))
    // Voltar para a aba faz o dashboard consultar os dados de novo
    act(() => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })
    await vi.waitFor(() => expect(chamadas("/api/auth/refresh/")).toHaveLength(1))
    await tela.usuario.click(botao("Sair"))

    const chegar = (resposta: Response) =>
      act(async () => {
        responder(resposta)
        await new Promise((resolver) => setTimeout(resolver, 20))
      })
    return { ...tela, chegar }
  }

  async function entrarOutraPessoa(usuario: UserEvent) {
    perfil = { ...ANA, usuario: "bruno", nome: "Bruno Lima" }
    api.token = async () => {
      validos.add("acesso-bruno")
      return json({ access: "acesso-bruno", refresh: "renovacao-bruno" })
    }
    await entrar(usuario, "bruno")
    await screen.findByText("Bruno Lima")
  }

  it("a resposta atrasada não traz a sessão de volta", async () => {
    const { chegar } = await renovandoAoFundo()

    await chegar(json({ access: "acesso-2" }))

    expect(lerSessao()).toBeNull()
    expect(endereco()).toBe("/login")
  })

  it.each([
    ["aceita", () => json({ access: "acesso-2" })],
    ["recusada", () => json({ detail: "Token expirado." }, 401)],
  ])("a renovação antiga %s não mexe na sessão de quem entrou depois", async (_, resposta) => {
    const { usuario, chegar } = await renovandoAoFundo()
    await entrarOutraPessoa(usuario)

    await chegar(resposta())

    expect(lerSessao()).toEqual({ access: "acesso-bruno", refresh: "renovacao-bruno" })
    expect(screen.getByText("Bruno Lima")).toBeInTheDocument()
    expect(endereco()).toBe("/dashboard")
  })
})
