import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, fireEvent, render, screen, within } from "@testing-library/react"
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

describe("ícones", () => {
  const comIcone = (elemento: Element) =>
    expect(elemento.querySelector("svg")).toHaveAttribute("aria-hidden", "true")

  it("cada estação tem o seu, junto do título", () => {
    abrir()

    const desenhos = screen.getAllByRole("heading", { level: 2 }).map((titulo) => {
      comIcone(titulo)
      return titulo.querySelector("svg")!.innerHTML
    })

    expect(desenhos).toHaveLength(5)
    expect(new Set(desenhos).size).toBe(5)
  })

  it("acompanham os botões do caminho até o envio", async () => {
    const { usuario } = abrir()
    comIcone(botao("Continuar"))
    await informarNome(usuario)
    comIcone(botao("Editar nome"))
    await usuario.type(campo("E-mail"), "ana@lojasouza.com.br")
    await continuar(usuario)
    await usuario.type(campo("Sua mensagem"), MENSAGEM)
    comIcone(botao("Revisar antes de enviar"))
    await usuario.click(botao("Revisar antes de enviar"))

    comIcone(botao("Enviar solicitação"))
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
    await usuario.click(botao("Voltar à revisão"))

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

  it("o botão de nova solicitação é um ícone com o nome numa dica", async () => {
    const { usuario } = abrir()
    await ateARevisao(usuario)
    await enviar(usuario)

    const nova = await screen.findByRole("button", { name: "Nova solicitação" })

    expect(nova.querySelector("svg")).toBeInTheDocument()
    expect(within(nova).getByRole("tooltip", { hidden: true })).toHaveTextContent("Nova solicitação")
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
    expect(botao("Enviando…")).toHaveAttribute("aria-disabled", "true")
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
    ["45", "Aguarde 45 s"],
    ["1800", "Aguarde 30 min 0 s"],
  ])("limite excedido (Retry-After %s) informa a espera", async (espera, contagem) => {
    await enviarComFalha(async () => json({ detail: "x" }, 429, { "Retry-After": espera }))

    const alerta = await screen.findByRole("alert")
    expect(alerta).toHaveTextContent("Muitos envios em pouco tempo.")
    expect(botao(contagem)).toBeInTheDocument()
    expect(screen.getByText(MENSAGEM)).toBeInTheDocument()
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

describe("correções da revisão de design", () => {
  it.each([
    ["", "123", "Telefone com DDD"],
    ["ana@", "", "E-mail"],
    ["", "", "E-mail"],
  ])("erro no contato (%j, %j) foca o campo %s", async (email, telefone, alvo) => {
    const { usuario } = abrir()
    await informarNome(usuario)
    if (email) await usuario.type(campo("E-mail"), email)
    if (telefone) await usuario.type(campo("Telefone com DDD"), telefone)

    await continuar(usuario)

    expect(campo(alvo)).toHaveFocus()
  })

  it("antes de chegar à revisão os botões continuam avançando", async () => {
    const { usuario } = abrir()
    await informarNome(usuario)

    await usuario.click(botao("Editar nome"))

    expect(botao("Continuar")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Voltar à revisão" })).not.toBeInTheDocument()
  })

  it("a região de status já existe antes do envio, para ser anunciada", async () => {
    const { usuario } = abrir()

    await ateARevisao(usuario)

    expect(screen.getByRole("status")).toBeEmptyDOMElement()
  })

  it("o foco fica no botão enquanto envia e depois de uma falha", async () => {
    servidor.mockImplementationOnce(async () => new Response("", { status: 500 }))
    const { usuario } = abrir()
    await ateARevisao(usuario)

    await enviar(usuario)
    await screen.findByRole("alert")

    expect(botao("Enviar solicitação")).toHaveFocus()
    expect(botao("Enviar solicitação")).toBeEnabled()
  })

  it("na chegada, mostra o destino no topo e anuncia protocolo e resposta", async () => {
    const rolar = vi.fn()
    Element.prototype.scrollIntoView = rolar
    const { usuario } = abrir()
    await ateARevisao(usuario)

    await enviar(usuario)
    await screen.findByText(REGISTRADA.protocolo)

    const destino = screen.getAllByRole("listitem")[4]
    expect(rolar).toHaveBeenCalledWith({ block: "start" })
    expect(rolar.mock.contexts).toContain(destino)
    expect(document.activeElement).toHaveTextContent("Suporte Técnico")
    expect(document.activeElement).toHaveAccessibleDescription(
      new RegExp(`${REGISTRADA.protocolo}.*entrará em contato`),
    )
    expect(screen.getAllByRole("listitem")[3]).toHaveTextContent("Enviada")
    Reflect.deleteProperty(Element.prototype, "scrollIntoView")
  })
})

describe("envio depois de recarregar a página", () => {
  it("também leva ao destino", async () => {
    const rolar = vi.fn()
    Element.prototype.scrollIntoView = rolar
    const primeira = abrir()
    await ateARevisao(primeira.usuario)
    primeira.unmount()
    rolar.mockClear()
    const { usuario } = abrir()

    await enviar(usuario)
    await screen.findByText(REGISTRADA.protocolo)

    expect(rolar).toHaveBeenCalledWith({ block: "start" })
    expect(document.activeElement).toHaveTextContent("Suporte Técnico")
    Reflect.deleteProperty(Element.prototype, "scrollIntoView")
  })
})

describe("espera do limite de envios", () => {
  const AVISO = "Muitos envios em pouco tempo. Aguarde a contagem para tentar novamente."

  async function bloquear(cabecalhos: Record<string, string>) {
    servidor.mockImplementationOnce(async () => json({}, 429, cabecalhos))
    const tela = abrir()
    await ateARevisao(tela.usuario)
    vi.useFakeTimers()
    await act(async () => {
      fireEvent.click(botao("Enviar solicitação"))
      await vi.advanceTimersByTimeAsync(10)
    })
    return tela
  }

  const passar = (segundos: number) => act(() => vi.advanceTimersByTimeAsync(segundos * 1000))

  it("faz contagem regressiva e não deixa reenviar antes da hora", async () => {
    await bloquear({ "Retry-After": "45" })

    expect(botao("Aguarde 45 s")).toHaveAttribute("aria-disabled", "true")
    await passar(5)
    fireEvent.click(botao("Aguarde 40 s"))

    expect(servidor).toHaveBeenCalledOnce()
    // O aviso é anunciado uma vez só e não cita tempo, que ficaria velho; quem conta é o botão
    expect(screen.getByRole("alert").textContent).toBe(AVISO)
  })

  it("libera o envio quando a espera acaba", async () => {
    await bloquear({ "Retry-After": "45" })

    await passar(46)

    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent("Você já pode tentar novamente.")
    await act(async () => {
      fireEvent.click(botao("Enviar solicitação"))
      await vi.advanceTimersByTimeAsync(10)
    })
    expect(servidor).toHaveBeenCalledTimes(2)
  })

  it("mostra minutos e segundos nas esperas longas", async () => {
    await bloquear({ "Retry-After": "1800" })

    await passar(61)

    expect(botao("Aguarde 28 min 59 s")).toBeInTheDocument()
  })

  it("a espera continua valendo depois de editar um item", async () => {
    await bloquear({ "Retry-After": "45" })

    await act(async () => {
      fireEvent.click(botao("Editar mensagem"))
    })
    await passar(5)
    await act(async () => {
      fireEvent.click(botao("Voltar à revisão"))
    })

    expect(botao("Aguarde 40 s")).toBeInTheDocument()
    expect(screen.getByRole("alert").textContent).toBe(AVISO)
  })

  it("sem tempo informado pelo servidor, o botão continua disponível", async () => {
    await bloquear({})

    expect(screen.getByRole("alert")).toHaveTextContent("Tente novamente em alguns minutos.")
    expect(botao("Enviar solicitação")).not.toHaveAttribute("aria-disabled", "true")
  })
})

describe("campo recusado pelo servidor", () => {
  async function recusar(corpo: Record<string, string[]>) {
    servidor.mockImplementationOnce(async () => json(corpo, 400))
    const tela = abrir()
    await ateARevisao(tela.usuario)
    await enviar(tela.usuario)
    return tela
  }

  it.each([
    ["nome", "Seu nome"],
    ["email", "E-mail"],
    ["telefone", "Telefone com DDD"],
    ["mensagem", "Sua mensagem"],
  ])("%s: abre a estação, foca o campo e mostra o motivo", async (chave, rotulo) => {
    await recusar({ [chave]: ["Motivo do servidor."] })

    expect(await screen.findByRole("alert")).toHaveTextContent("Motivo do servidor.")
    expect(campo(rotulo)).toHaveFocus()
    expect(campo(rotulo)).toHaveAttribute("aria-invalid", "true")
    expect(campo(rotulo)).toHaveAccessibleDescription(/Motivo do servidor\./)
    expect(botao("Voltar à revisão")).toBeInTheDocument()
  })

  it("com vários campos, começa pelo primeiro da linha", async () => {
    await recusar({ mensagem: ["Mensagem ruim."], email: ["E-mail ruim."] })

    expect(await screen.findByRole("alert")).toHaveTextContent("E-mail ruim.")
    expect(campo("E-mail")).toHaveFocus()
  })

  it("erro geral de contato leva à estação de contato", async () => {
    await recusar({ non_field_errors: ["Informe um e-mail ou um telefone."] })

    expect(await screen.findByRole("alert")).toHaveTextContent("Informe um e-mail ou um telefone.")
    expect(campo("E-mail")).toHaveFocus()
  })

  it("corrigido o campo, volta à revisão e envia", async () => {
    const { usuario } = await recusar({ email: ["E-mail ruim."] })
    await screen.findByRole("alert")

    await usuario.clear(campo("E-mail"))
    await usuario.type(campo("E-mail"), "novo@lojasouza.com.br")
    await usuario.click(botao("Voltar à revisão"))
    await enviar(usuario)

    expect(await screen.findByText(REGISTRADA.protocolo)).toBeInTheDocument()
  })

  it("motivo que não é de um campo fica na revisão", async () => {
    await recusar({ detail: ["Requisição malformada."] })

    expect(await screen.findByRole("alert")).toHaveTextContent("Requisição malformada.")
    expect(botao("Enviar solicitação")).toBeInTheDocument()
  })
})

describe("copiar o protocolo", () => {
  async function registrar(copiar: (texto: string) => Promise<void>) {
    const { usuario } = abrir()
    // Depois do userEvent.setup(), que instala a própria área de transferência
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: copiar },
    })
    await ateARevisao(usuario)
    await enviar(usuario)
    await screen.findByText(REGISTRADA.protocolo)
    return usuario
  }

  it("copia e confirma", async () => {
    const copiar = vi.fn(async () => {})
    const usuario = await registrar(copiar)

    await usuario.click(botao("Copiar protocolo"))

    expect(copiar).toHaveBeenCalledWith(REGISTRADA.protocolo)
    expect(screen.getByRole("status")).toHaveTextContent("Protocolo copiado.")
  })

  it("se o navegador recusar, orienta a copiar à mão", async () => {
    const usuario = await registrar(async () => Promise.reject(new Error("negado")))

    await usuario.click(botao("Copiar protocolo"))

    expect(screen.getByRole("status")).toHaveTextContent(
      "Não foi possível copiar. Selecione o protocolo e copie.",
    )
  })
})
