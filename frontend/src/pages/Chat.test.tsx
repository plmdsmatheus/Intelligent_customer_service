import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, fireEvent, render, screen } from "@testing-library/react"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { Chat } from "@/pages/Chat"

const MENSAGEM = "O módulo de notas fiscais não abre desde as 9h."
const REGISTRADA = {
  protocolo: "ATD-20261203-AB12CD",
  departamento: "Suporte Técnico",
  departamento_slug: "suporte-tecnico",
  resposta:
    "Olá, Ana Souza! Sua solicitação foi registrada sob o protocolo ATD-20261203-AB12CD. " +
    "O departamento Suporte Técnico entrará em contato para resolver sua solicitação.",
}

const servidor = vi.fn<typeof fetch>()

function json(corpo: unknown, status = 201, cabecalhos: Record<string, string> = {}) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json", ...cabecalhos },
  })
}

beforeEach(() => {
  servidor.mockReset()
  servidor.mockImplementation(async () => json(REGISTRADA))
  vi.stubGlobal("fetch", servidor)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  sessionStorage.clear()
  localStorage.clear()
})

function abrir() {
  const cliente = new QueryClient()
  const tela = render(
    <QueryClientProvider client={cliente}>
      <Chat />
    </QueryClientProvider>,
  )
  return { ...tela, usuario: userEvent.setup() }
}

const campo = (nome: string | RegExp) => screen.getByRole("textbox", { name: nome })
const botao = (nome: string | RegExp) => screen.getByRole("button", { name: nome })
const continuar = (usuario: UserEvent) => usuario.click(botao("Continuar"))

async function informarNome(usuario: UserEvent, nome = "Ana Souza") {
  await usuario.type(campo("Seu nome"), nome)
  await continuar(usuario)
}

async function ateARevisao(usuario: UserEvent) {
  await informarNome(usuario)
  await usuario.type(campo("E-mail"), "ana@lojasouza.com.br")
  await continuar(usuario)
  await usuario.type(campo("Sua mensagem"), MENSAGEM)
  await usuario.click(botao("Revisar antes de enviar"))
}

const enviar = (usuario: UserEvent) => usuario.click(botao("Enviar solicitação"))

describe("a linha de etapas", () => {
  it("mostra as cinco estações, com o nome como atual", () => {
    abrir()

    const estacoes = screen.getAllByRole("listitem")
    expect(estacoes).toHaveLength(5)
    expect(estacoes[0]).toHaveAttribute("aria-current", "step")
    expect(campo("Seu nome")).toBeInTheDocument()
    expect(screen.queryByRole("textbox", { name: "Sua mensagem" })).not.toBeInTheDocument()
  })

  it("avança uma estação por vez e leva o foco ao próximo campo", async () => {
    const { usuario } = abrir()

    await informarNome(usuario)

    expect(screen.getAllByRole("listitem")[1]).toHaveAttribute("aria-current", "step")
    expect(campo("E-mail")).toHaveFocus()
    expect(screen.getByText("Ana Souza")).toBeInTheDocument()
  })

  it("avança com Enter", async () => {
    const { usuario } = abrir()

    await usuario.type(campo("Seu nome"), "Ana{Enter}")

    expect(campo("E-mail")).toBeInTheDocument()
  })
})

describe("validação de cada etapa", () => {
  it("exige o nome", async () => {
    const { usuario } = abrir()

    await usuario.type(campo("Seu nome"), "   ")
    await continuar(usuario)

    expect(campo("Seu nome")).toHaveAttribute("aria-invalid", "true")
    expect(campo("Seu nome")).toHaveAccessibleDescription("Informe seu nome.")
  })

  it.each([
    ["", "", "Informe um e-mail ou um telefone."],
    ["ana@", "", "Informe um e-mail válido."],
    ["", "123", "Informe um telefone válido, com DDD."],
    ["", "ligue 83999990000", "Informe um telefone válido, com DDD."],
  ])("recusa o contato e-mail=%j telefone=%j", async (email, telefone, erro) => {
    const { usuario } = abrir()
    await informarNome(usuario)

    if (email) await usuario.type(campo("E-mail"), email)
    if (telefone) await usuario.type(campo("Telefone com DDD"), telefone)
    await continuar(usuario)

    expect(screen.getByRole("alert")).toHaveTextContent(erro)
    expect(screen.queryByRole("textbox", { name: "Sua mensagem" })).not.toBeInTheDocument()
  })

  it("aceita somente o telefone", async () => {
    const { usuario } = abrir()
    await informarNome(usuario)

    await usuario.type(campo("Telefone com DDD"), "(83) 99999-0000")
    await continuar(usuario)

    expect(campo("Sua mensagem")).toBeInTheDocument()
  })

  it("exige a mensagem e mostra o limite de caracteres", async () => {
    const { usuario } = abrir()
    await informarNome(usuario)
    await usuario.type(campo("E-mail"), "ana@lojasouza.com.br")
    await continuar(usuario)

    await usuario.click(botao("Revisar antes de enviar"))
    expect(screen.getByRole("alert")).toHaveTextContent("Conte o que está acontecendo.")

    await usuario.type(campo("Sua mensagem"), "abc")
    expect(screen.getByText("3 de 2000 caracteres")).toBeInTheDocument()
    expect(campo("Sua mensagem")).toHaveAttribute("maxlength", "2000")
  })
})

describe("revisão", () => {
  it("mostra tudo e não envia antes da confirmação", async () => {
    const { usuario } = abrir()

    await ateARevisao(usuario)

    for (const texto of ["Ana Souza", "ana@lojasouza.com.br", MENSAGEM]) {
      expect(screen.getByText(texto)).toBeInTheDocument()
    }
    expect(botao("Enviar solicitação")).toBeInTheDocument()
    expect(servidor).not.toHaveBeenCalled()
  })

  it.each([
    ["Editar nome", "Seu nome", "Ana Lima"],
    ["Editar contato", "E-mail", "lima@lojasouza.com.br"],
    ["Editar mensagem", "Sua mensagem", "Outra mensagem."],
  ])("%s e volta direto para a revisão", async (acao, nomeDoCampo, novo) => {
    const { usuario } = abrir()
    await ateARevisao(usuario)

    await usuario.click(botao(acao))
    await usuario.clear(campo(nomeDoCampo))
    await usuario.type(campo(nomeDoCampo), novo)
    await usuario.click(botao(/^(Continuar|Revisar antes de enviar)$/))

    expect(screen.getByText(novo)).toBeInTheDocument()
    expect(botao("Enviar solicitação")).toBeInTheDocument()
  })
})

describe("envio", () => {
  it("manda os dados sem espaços sobrando e sem autenticação", async () => {
    const { usuario } = abrir()
    await ateARevisao(usuario)

    await enviar(usuario)

    expect(servidor).toHaveBeenCalledOnce()
    const [url, opcoes] = servidor.mock.calls[0]
    expect(url).toBe("/api/solicitacoes/")
    expect(opcoes?.method).toBe("POST")
    expect(new Headers(opcoes?.headers).has("Authorization")).toBe(false)
    expect(JSON.parse(opcoes?.body as string)).toEqual({
      nome: "Ana Souza",
      email: "ana@lojasouza.com.br",
      telefone: "",
      mensagem: MENSAGEM,
    })
  })

  it("chega à estação do departamento com a resposta e o protocolo", async () => {
    const { usuario } = abrir()
    await ateARevisao(usuario)

    await enviar(usuario)

    expect(await screen.findByText(REGISTRADA.resposta)).toBeInTheDocument()
    expect(screen.getByText(REGISTRADA.protocolo)).toBeInTheDocument()
    const destino = screen.getAllByRole("listitem")[4]
    expect(destino).toHaveAttribute("aria-current", "step")
    expect(destino).toHaveAttribute("data-departamento", "suporte-tecnico")
    expect(destino).toHaveTextContent("Suporte Técnico")
    expect(screen.queryByRole("button", { name: /^Editar/ })).not.toBeInTheDocument()
  })

  it("permite começar outra solicitação", async () => {
    const { usuario } = abrir()
    await ateARevisao(usuario)
    await enviar(usuario)

    await usuario.click(await screen.findByRole("button", { name: "Nova solicitação" }))

    expect(campo("Seu nome")).toHaveValue("")
  })

  it("não duplica com cliques repetidos e avisa quando demora", async () => {
    servidor.mockImplementation(() => new Promise<Response>(() => {}))
    const { usuario } = abrir()
    await ateARevisao(usuario)
    vi.useFakeTimers()
    const enviarBotao = botao("Enviar solicitação")

    await act(async () => {
      fireEvent.click(enviarBotao)
      fireEvent.click(enviarBotao)
      await vi.advanceTimersByTimeAsync(0)
    })

    expect(servidor).toHaveBeenCalledOnce()
    expect(botao("Enviando…")).toBeDisabled()
    expect(screen.queryByRole("button", { name: /^Editar/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/demorando/)).not.toBeInTheDocument()

    await act(() => vi.advanceTimersByTimeAsync(8000))

    expect(screen.getByRole("status")).toHaveTextContent(
      "Está demorando mais que o normal. Não feche a página.",
    )
  })
})

describe("quando o envio falha", () => {
  async function enviarComFalha(resposta: () => Promise<Response>) {
    servidor.mockImplementationOnce(resposta)
    const tela = abrir()
    await ateARevisao(tela.usuario)
    await enviar(tela.usuario)
    return tela
  }

  it.each([
    ["sem conexão", async () => Promise.reject(new TypeError("Failed to fetch"))],
    ["erro do servidor", async () => new Response("<h1>500</h1>", { status: 500 })],
  ])("%s: mantém o texto e permite tentar de novo", async (_, falha) => {
    const { usuario } = await enviarComFalha(falha)

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível enviar. Sua mensagem continua aqui; tente novamente.",
    )
    expect(screen.getByText(MENSAGEM)).toBeInTheDocument()

    await enviar(usuario)

    expect(await screen.findByText(REGISTRADA.protocolo)).toBeInTheDocument()
  })

  it.each([
    ["45", "Tente novamente em 45 segundos."],
    ["1800", "Tente novamente em 30 minutos."],
  ])("limite excedido (Retry-After %s) informa a espera", async (espera, texto) => {
    await enviarComFalha(async () => json({ detail: "x" }, 429, { "Retry-After": espera }))

    const alerta = await screen.findByRole("alert")
    expect(alerta).toHaveTextContent("Muitos envios em pouco tempo.")
    expect(alerta).toHaveTextContent(texto)
    expect(screen.getByText(MENSAGEM)).toBeInTheDocument()
  })

  it("mostra o motivo quando o servidor recusa um campo", async () => {
    await enviarComFalha(async () => json({ email: ["Insira um endereço de email válido."] }, 400))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Insira um endereço de email válido.",
    )
    expect(botao("Editar contato")).toBeInTheDocument()
  })
})

describe("rascunho", () => {
  it("sobrevive a recarregar a página, na mesma etapa", async () => {
    const primeira = abrir()
    await informarNome(primeira.usuario)
    await primeira.usuario.type(campo("E-mail"), "ana@")
    primeira.unmount()

    abrir()

    expect(campo("E-mail")).toHaveValue("ana@")
    expect(screen.getByText("Ana Souza")).toBeInTheDocument()
    expect(localStorage.length).toBe(0)
  })

  it("é apagado depois do envio", async () => {
    const primeira = abrir()
    await ateARevisao(primeira.usuario)
    await enviar(primeira.usuario)
    await screen.findByText(REGISTRADA.protocolo)
    primeira.unmount()

    abrir()

    expect(campo("Seu nome")).toHaveValue("")
    expect(sessionStorage.length).toBe(0)
  })

  it.each(["isto não é json", '{"etapa":"inexistente"}', "null"])(
    "ignora um rascunho corrompido: %s",
    async (conteudo) => {
      const primeira = abrir()
      await primeira.usuario.type(campo("Seu nome"), "Ana")
      const chave = sessionStorage.key(0)!
      primeira.unmount()
      sessionStorage.setItem(chave, conteudo)

      abrir()

      expect(campo("Seu nome")).toHaveValue("")
    },
  )
})
