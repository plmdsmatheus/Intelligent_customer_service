import { expect, test, type Locator, type Page } from "@playwright/test"

const D = { id: 1, nome: "Financeiro", slug: "financeiro" }
const FORA = { id: 2, nome: "Ouvidoria", slug: "ouvidoria" }
const VERMELHO = "rgb(180, 35, 24)"
const CINZA_DE_OCUPADO = "rgb(71, 84, 103)"

const ITENS = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  protocolo: `ATD-20261203-A${String(i + 1).padStart(5, "0")}`,
  nome: "Loja Souza",
  departamento: D,
  assunto: `Assunto número ${i + 1}`,
  prioridade: "urgente",
  status: i === 1 ? "resolvida" : "aberta",
  origem: "ia",
  criado_em: "2026-12-03T12:00:00Z",
  atualizado_em: "2026-12-03T12:00:00Z",
}))

const AVALIACAO = {
  gerado_em: "2026-12-04T15:30:00-03:00",
  modelo: "openai/gpt-oss-20b",
  casos: 50,
  respondidos: 49,
  falhas: 1,
  tempo_medio_ms: 912,
  acertos: { departamento: 45, prioridade: 39, ambos: 37 },
  departamentos: ["Suporte Técnico", "Financeiro", "Comercial", "Ouvidoria", "Atendimento Geral"].map(
    (nome, i) => ({ slug: `d${i}`, nome, esperados: 10, acertos: 9, falsos_positivos: 12, falsos_negativos: 10 }),
  ),
  urgencia: { verdadeiros_positivos: 15, verdadeiros_negativos: 29, falsos_positivos: 4, falsos_negativos: 1 },
  erros: [],
  nao_respondidos: [],
}

/** A API é simulada. Com `gravacao: "pendente"`, o PATCH nunca responde. */
async function abrirDashboard(
  page: Page,
  {
    largura = 1440,
    altura = 800,
    gravacao = "ok",
    rota = "/dashboard",
    cliente = "Loja Souza",
    email = "ana@lojasouza.com.br",
    itens = ITENS,
    admin = false,
  } = {},
) {
  const transferidas = new Set<number>()
  await page.addInitScript(() =>
    sessionStorage.setItem("atendimento:sessao", '{"access":"a","refresh":"r"}'),
  )
  await page.route(/\/api\//, async (pedido) => {
    const caminho = new URL(pedido.request().url()).pathname
    const id = Number(caminho.match(/solicitacoes\/(\d+)\//)?.[1])
    const responder = (json: unknown) => pedido.fulfill({ json })
    if (caminho === "/api/auth/me/") {
      return responder({ usuario: "maria", nome: "Maria", admin, departamentos: [D] })
    }
    if (caminho === "/api/departamentos/") return responder([D, FORA])
    if (caminho === "/api/avaliacao/") return responder(AVALIACAO)
    if (caminho.endsWith("/resumo/")) {
      return responder({
        total: 20,
        contingencia: 0,
        urgentes_pendentes: 19,
        por_status: { aberta: 17, em_andamento: 9 },
        por_prioridade: {},
        por_departamento: [
          { departamento: D, total: 16, abertas: 9, em_andamento: 3 },
          { departamento: FORA, total: 12, abertas: 4, em_andamento: 2 },
        ],
      })
    }
    if (!id) {
      const results = itens
        .filter((item) => !transferidas.has(item.id))
        .map((item) => ({ ...item, nome: cliente }))
      return responder({ count: results.length, results })
    }
    if (pedido.request().method() === "PATCH") {
      if (gravacao === "pendente") return
      transferidas.add(id)
      return responder({ ...ITENS[id - 1], departamento: FORA })
    }
    return responder({
      ...itens[id - 1],
      email,
      telefone: "83999990000",
      mensagem: "Mensagem.",
      dados: {
        resposta: "Olá!",
        historico: [
          {
            usuario: "bruno",
            quando: "2026-12-03T12:30:00Z",
            alteracoes: { prioridade: { de: "media", para: "urgente" } },
          },
        ],
      },
    })
  })
  await page.setViewportSize({ width: largura, height: altura })
  await page.goto(rota)
  await expect(page.getByRole("banner")).toBeVisible()
}

const lista = (page: Page) => page.getByRole("list", { name: "Solicitações" })
const linha = (page: Page, n: number) => lista(page).getByRole("listitem").nth(n - 1)
const assunto = (page: Page, n: number) =>
  lista(page).getByRole("link", { name: `Assunto número ${n}`, exact: true })
const painel = (page: Page) => page.getByRole("region", { name: "Detalhe da solicitação" })
const titulo = (page: Page, n: number) =>
  painel(page).getByRole("heading", { level: 2, name: `Assunto número ${n}` })

for (const largura of [1440, 320]) {
  test(`${largura}px: transferir um item do fim leva à confirmação`, async ({ page }) => {
    await abrirDashboard(page, { largura })
    await assunto(page, 18).click()
    await painel(page).getByRole("combobox", { name: "Departamento" }).selectOption("ouvidoria")

    await painel(page).getByRole("button", { name: "Transferir" }).click()

    const aviso = page.getByText(/transferida para Ouvidoria/)
    await expect(assunto(page, 18)).toHaveCount(0)
    await expect(aviso).toBeFocused({ timeout: 2000 })
    await expect(aviso).toBeInViewport()
  })
}

test("no computador, abrir um item do fim não tira o atendente do lugar", async ({ page }) => {
  await abrirDashboard(page)

  await assunto(page, 18).click()

  await expect(titulo(page, 18)).toBeInViewport()
  await expect(assunto(page, 18)).toBeInViewport()
  await expect(linha(page, 18)).toBeInViewport({ ratio: 0.95 })
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(400)
  // O painel acompanha a rolagem da lista
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(painel(page).getByRole("button", { name: "Fechar" })).toBeInViewport()
})

test("no celular, o detalhe abre no topo e voltar devolve ao item", async ({ page }) => {
  await abrirDashboard(page, { largura: 320, altura: 640 })

  await assunto(page, 18).click()
  await expect(titulo(page, 18)).toBeInViewport()
  await painel(page).getByRole("button", { name: "Voltar à lista", exact: true }).click()

  await expect(assunto(page, 18)).toBeFocused()
  await expect(assunto(page, 18)).toBeInViewport()
})

test("o botão de sair do detalhe se chama Fechar quando ele está ao lado", async ({ page }) => {
  await abrirDashboard(page, { rota: "/dashboard?solicitacao=1" })

  await painel(page).getByRole("button", { name: "Fechar", exact: true }).click({ timeout: 2000 })

  await expect(painel(page)).toHaveCount(0)
})

test("a linha inteira abre o detalhe", async ({ page }) => {
  await abrirDashboard(page)
  const caixa = (await linha(page, 3).boundingBox())!

  await page.mouse.click(caixa.x + caixa.width - 12, caixa.y + caixa.height - 8)

  await expect(titulo(page, 3)).toBeVisible({ timeout: 2000 })
})

test("com o painel aberto, a lista continua compacta", async ({ page }) => {
  await abrirDashboard(page, { rota: "/dashboard?solicitacao=1" })
  await expect(titulo(page, 1)).toBeVisible()

  expect((await linha(page, 3).boundingBox())!.height).toBeLessThanOrEqual(110)
})

test("resolvida não disputa atenção com o que está pendente", async ({ page }) => {
  await abrirDashboard(page)
  const selo = (n: number) => linha(page, n).getByText("Urgente", { exact: true })

  await expect(selo(1)).toHaveCSS("background-color", VERMELHO)
  await expect(selo(2)).not.toHaveCSS("background-color", VERMELHO)
  await expect(selo(2)).not.toHaveCSS("color", VERMELHO)
})

test("Salvar sem mudanças parece inativo, e não ocupado", async ({ page }) => {
  await abrirDashboard(page, { rota: "/dashboard?solicitacao=1", gravacao: "pendente" })
  const salvar = painel(page).getByRole("button", { name: "Salvar", exact: true })

  await expect(salvar).toHaveCSS("cursor", "default")
  await expect(salvar).not.toHaveCSS("background-color", CINZA_DE_OCUPADO)

  await painel(page).getByRole("combobox", { name: "Status" }).selectOption("resolvida")
  await salvar.click()
  const salvando = painel(page).getByRole("button", { name: "Salvando…" })
  await expect(salvando).toHaveCSS("cursor", "wait")
  await expect(salvando).toHaveCSS("background-color", CINZA_DE_OCUPADO)
})

/**
 * Distância entre o desenho do "·" e as letras vizinhas. Mede o traço, e não a caixa do
 * caractere: nesta fonte o ponto fica deslocado dentro do próprio espaço.
 */
function folgas(alvo: Locator) {
  return alvo.evaluate(async (el) => {
    await document.fonts.ready
    const letras: { texto: string; caixa: DOMRect; fonte: string }[] = []
    const nos = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let no = nos.nextNode(); no; no = nos.nextNode()) {
      for (let i = 0; i < no.textContent!.length; i++) {
        const trecho = document.createRange()
        trecho.setStart(no, i)
        trecho.setEnd(no, i + 1)
        const texto = no.textContent![i]
        const estilo = getComputedStyle(no.parentElement!)
        const fonte = `${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`
        if (texto.trim()) letras.push({ texto, caixa: trecho.getBoundingClientRect(), fonte })
      }
    }
    const pincel = document.createElement("canvas").getContext("2d")!
    /** Onde o traço começa e termina na tela. */
    const traco = ({ texto, caixa, fonte }: (typeof letras)[number]) => {
      pincel.font = fonte
      const medida = pincel.measureText(texto)
      return {
        inicio: caixa.left - medida.actualBoundingBoxLeft,
        fim: caixa.left + medida.actualBoundingBoxRight,
      }
    }
    const ponto = letras.findIndex((letra) => letra.texto === "·")
    const [anterior, meio, seguinte] = [ponto - 1, ponto, ponto + 1].map((i) => traco(letras[i]))
    return { antes: meio.inicio - anterior.fim, depois: seguinte.inicio - meio.fim }
  })
}

test("o separador respira dos dois lados", async ({ page }) => {
  await abrirDashboard(page, { rota: "/dashboard?solicitacao=1" })
  await expect(titulo(page, 1)).toBeVisible()

  const { antes, depois } = await folgas(painel(page).getByText(/bruno/))
  expect(depois).toBeGreaterThanOrEqual(4)
  // Um lado não pode parecer colado em comparação com o outro
  expect(Math.min(antes, depois) / Math.max(antes, depois)).toBeGreaterThan(0.6)
})

test("no celular, o cabeçalho é baixo, centralizado e sem sobreposição", async ({ page }) => {
  await abrirDashboard(page, { largura: 320, altura: 640 })
  const cabecalho = page.getByRole("banner")
  const nome = cabecalho.getByText("Solicitações", { exact: true })
  const texto = await nome.evaluate((el) => {
    const trecho = document.createRange()
    trecho.selectNodeContents(el)
    const { left, right, top, bottom } = trecho.getBoundingClientRect()
    return { left, right, top, bottom }
  })
  const sair = (await cabecalho.getByRole("button", { name: "Sair" }).boundingBox())!

  expect((await cabecalho.boundingBox())!.height).toBeLessThanOrEqual(160)
  expect(Math.abs((texto.left + texto.right) / 2 - 160)).toBeLessThan(8)
  const sobrepoe = texto.right > sair.x && texto.top < sair.y + sair.height && texto.bottom > sair.y
  expect(sobrepoe).toBe(false)
})

/** Em quantas linhas o texto do elemento foi desenhado. */
function linhasDesenhadas(alvo: Locator) {
  return alvo.evaluate((el) => {
    // Só o texto: um ícone ao lado tem outro topo sem que haja quebra
    const topos = [...el.childNodes]
      .filter((no) => no.nodeType === Node.TEXT_NODE)
      .flatMap((no) => {
        const trecho = document.createRange()
        trecho.selectNodeContents(no)
        return [...trecho.getClientRects()].map((r) => Math.round(r.top))
      })
    return new Set(topos).size
  })
}

// O ponto de quebra depende do tamanho do nome: vários comprimentos cobrem as posições
for (const cliente of [
  "Loja Souza",
  "Loja Souza e Comércio",
  "Loja Souza e Comércio de Materiais",
  "Loja Souza e Comércio de Materiais de Construção Ltda",
]) {
  test(`320px: o protocolo não quebra no meio (${cliente})`, async ({ page }) => {
    await abrirDashboard(page, { largura: 320, altura: 640, cliente })

    const protocolo = linha(page, 3).getByText("ATD-20261203-A00003", { exact: true })

    expect(await linhasDesenhadas(protocolo)).toBe(1)
  })
}

test("320px: um nome de produto maior não passa por baixo do Sair", async ({ page }) => {
  await abrirDashboard(page, { largura: 320, altura: 640 })
  const cabecalho = page.getByRole("banner")
  // O nome é provisório: simula a troca por um mais comprido
  await cabecalho
    .getByText("Atendimento Inteligente", { exact: true })
    .evaluate((el) => (el.textContent = "Atendimento Inteligente da Empresa Exemplo"))
  const sair = (await cabecalho.getByRole("button", { name: "Sair" }).boundingBox())!

  for (const alvo of [
    cabecalho.getByRole("heading", { level: 1 }),
    cabecalho.getByText(/Empresa Exemplo/),
  ]) {
    const invade = await alvo.evaluate((el, botao) => {
      const trecho = document.createRange()
      trecho.selectNodeContents(el)
      return [...trecho.getClientRects()].some(
        (r) => r.right > botao.x && r.top < botao.y + botao.height && r.bottom > botao.y,
      )
    }, sair)
    expect(invade).toBe(false)
  }
  // Continua centralizado
  const caixa = (await cabecalho.getByText(/Empresa Exemplo/).boundingBox())!
  expect(Math.abs(caixa.x + caixa.width / 2 - 160)).toBeLessThan(8)
})

/** Cor como o navegador a pinta, sobre branco: matiz, quanto de cor tem e luminância. */
async function cores(alvo: Locator) {
  return alvo.evaluate((el) => {
    const pincel = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
    const pintar = (cor: string) => {
      pincel.fillStyle = "#fff"
      pincel.fillRect(0, 0, 1, 1)
      pincel.fillStyle = cor
      pincel.fillRect(0, 0, 1, 1)
      const [r, g, b] = [...pincel.getImageData(0, 0, 1, 1).data].map((v) => v / 255)
      const [maior, menor] = [Math.max(r, g, b), Math.min(r, g, b)]
      const croma = maior - menor
      const h = !croma
        ? 0
        : maior === r
          ? (g - b) / croma
          : maior === g
            ? (b - r) / croma + 2
            : (r - g) / croma + 4
      const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      const luz = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
      return { h: (h * 60 + 360) % 360, croma, luz }
    }
    const estilo = getComputedStyle(el)
    const [fundo, texto] = [pintar(estilo.backgroundColor), pintar(estilo.color)]
    const [claro, escuro] = [fundo.luz, texto.luz].sort((a, b) => b - a)
    return { fundo, texto, contraste: (claro + 0.05) / (escuro + 0.05) }
  })
}

const com = (...mudancas: Partial<(typeof ITENS)[number]>[]) =>
  mudancas.map((mudanca, i) => ({ ...ITENS[i], status: "aberta", ...mudanca }))

test("a prioridade tem cores de sinal, do vermelho ao verde", async ({ page }) => {
  const itens = com(
    { prioridade: "urgente" },
    { prioridade: "alta" },
    { prioridade: "media" },
    { prioridade: "baixa" },
    { prioridade: "urgente", status: "resolvida" },
  )
  await abrirDashboard(page, { itens })
  const selo = (n: number, palavra: string) => linha(page, n).getByText(palavra, { exact: true })

  for (const [n, palavra, de, ate] of [
    [1, "Urgente", -10, 12],
    [2, "Alta", 15, 35],
    [3, "Média", 38, 60],
    [4, "Baixa", 100, 165],
  ] as const) {
    const { fundo, contraste } = await cores(selo(n, palavra))
    const h = fundo.h > 340 ? fundo.h - 360 : fundo.h
    expect(fundo.croma, palavra).toBeGreaterThan(0.35)
    expect(h, palavra).toBeGreaterThanOrEqual(de)
    expect(h, palavra).toBeLessThanOrEqual(ate)
    expect(contraste, palavra).toBeGreaterThanOrEqual(4.5)
  }
  // O que já foi resolvido não acende o sinal
  const resolvida = await cores(selo(5, "Urgente"))
  expect(resolvida.fundo.croma).toBeLessThan(0.2)
  expect(resolvida.texto.croma).toBeLessThan(0.2)
})

for (const [largura, rota] of [
  [1440, "/dashboard"],
  [1440, "/dashboard?solicitacao=1"],
  [320, "/dashboard"],
] as const) {
  test(`${largura}px ${rota}: o status é um trilho de três estações no card`, async ({ page }) => {
    const itens = com({}, { status: "em_andamento" }, { status: "resolvida" })
    await abrirDashboard(page, { largura, rota, itens })
    await expect(lista(page).getByRole("listitem")).toHaveCount(3)

    for (const [n, palavra] of [
      [1, "Aberta"],
      [2, "Em andamento"],
      [3, "Resolvida"],
    ] as const) {
      const card = linha(page, n)
      const trilho = card.locator("[data-status]")
      const estacoes = trilho.locator("[data-estacao]")
      await expect(estacoes).toHaveCount(3, { timeout: 2000 })
      const pontos = await Promise.all([0, 1, 2].map(async (i) => (await estacoes.nth(i).boundingBox())!))
      // Deitado, da esquerda para a direita, com o nome do status embaixo
      expect(Math.abs(pontos[0].y - pontos[2].y)).toBeLessThan(2)
      expect(pontos[1].x).toBeGreaterThan(pontos[0].x + pontos[0].width)
      expect(pontos[2].x).toBeGreaterThan(pontos[1].x + pontos[1].width)
      const nome = trilho.getByText(palavra, { exact: true })
      expect((await nome.boundingBox())!.y).toBeGreaterThanOrEqual(pontos[0].y + pontos[0].height)
      expect(await linhasDesenhadas(nome)).toBe(1)
      // Não é mais um bloco pintado de alto a baixo
      expect(await trilho.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
        "rgba(0, 0, 0, 0)",
      )
      const [c, t] = [(await card.boundingBox())!, (await trilho.boundingBox())!]
      expect(t.height).toBeLessThan(c.height * 0.85)
      if (largura >= 1440) expect(t.x).toBeGreaterThan(c.x + c.width / 2)
      const bordas = await card.evaluate((el) => {
        const e = getComputedStyle(el)
        return [e.borderTopWidth, e.borderRightWidth, e.borderBottomWidth, e.borderLeftWidth]
      })
      expect(bordas.every((borda) => parseFloat(borda) >= 1)).toBe(true)
    }
    const [primeiro, segundo] = [await linha(page, 1).boundingBox(), await linha(page, 2).boundingBox()]
    expect(segundo!.y - (primeiro!.y + primeiro!.height)).toBeGreaterThanOrEqual(8)
    const sobra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(sobra).toBe(0)
  })
}

test("o trilho enche com tinta o que já foi percorrido, e apaga o resolvido", async ({ page }) => {
  const itens = com({}, { status: "em_andamento" }, { status: "resolvida" })
  await abrirDashboard(page, { itens })
  const estacao = (n: number, i: number) =>
    cores(linha(page, n).locator("[data-status] [data-estacao]").nth(i))
  await expect(linha(page, 1).locator("[data-estacao]")).toHaveCount(3, { timeout: 2000 })

  expect((await estacao(1, 0)).fundo.luz).toBeLessThan(0.1)
  expect((await estacao(1, 1)).fundo.luz).toBeGreaterThan(0.9)
  expect((await estacao(2, 1)).fundo.luz).toBeLessThan(0.1)
  expect((await estacao(2, 2)).fundo.luz).toBeGreaterThan(0.9)
  const resolvida = (await estacao(3, 2)).fundo
  expect(resolvida.luz).toBeGreaterThan(0.1)
  expect(resolvida.luz).toBeLessThan(0.5)
  expect(resolvida.croma).toBeLessThan(0.2)
})

for (const largura of [1440, 320]) {
  test(`${largura}px: nos indicadores, voltar é um botão no alto à esquerda`, async ({ page }) => {
    await abrirDashboard(page, { largura, rota: "/indicadores" })
    const voltar = page.getByRole("link", { name: "Voltar às solicitações" })

    const caixa = (await voltar.boundingBox({ timeout: 2000 }))!

    expect(caixa.height).toBeGreaterThanOrEqual(44)
    expect(await voltar.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("2px")
    const margem = await page.getByRole("main").evaluate((el) => {
      return el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft)
    })
    expect(Math.abs(caixa.x - margem)).toBeLessThan(3)
    const contadores = (await page.getByRole("region", { name: "Contadores" }).boundingBox())!
    expect(caixa.y + caixa.height).toBeLessThanOrEqual(contadores.y)
  })
}

/** Botão só com o símbolo: quadrado de toque, com borda e sem texto à vista. */
async function ehBotaoDeIcone(alvo: Locator) {
  const caixa = (await alvo.boundingBox({ timeout: 2000 }))!
  expect(caixa.width).toBeGreaterThanOrEqual(44)
  expect(caixa.width).toBeLessThanOrEqual(56)
  expect(caixa.height).toBeGreaterThanOrEqual(44)
  expect((await alvo.innerText()).trim()).toBe("")
  expect(await alvo.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("2px")
}

const botoesDeIcone = (page: Page) => [
  page.getByRole("link", { name: "Ver indicadores" }),
  painel(page).getByRole("link", { name: /^E-mail: / }),
  painel(page).getByRole("link", { name: /^Ligar: / }),
  painel(page).getByRole("link", { name: /^WhatsApp: / }),
]

test("os botões de ícone mostram o nome no foco do teclado", async ({ page }) => {
  await abrirDashboard(page, { rota: "/dashboard?solicitacao=1" })
  await expect(titulo(page, 1)).toBeVisible()

  for (const botao of botoesDeIcone(page)) {
    await ehBotaoDeIcone(botao)
    const dica = botao.getByRole("tooltip", { includeHidden: true })
    await expect(dica).toBeHidden()
    await botao.focus()
    await expect(dica).toBeVisible()
    await botao.blur()
  }
})

test("os botões de ícone mostram o nome sob o ponteiro", async ({ page, isMobile }) => {
  test.skip(isMobile, "tela de toque não tem ponteiro")
  await abrirDashboard(page, { rota: "/dashboard?solicitacao=1" })
  await expect(titulo(page, 1)).toBeVisible()

  for (const botao of botoesDeIcone(page)) {
    const dica = botao.getByRole("tooltip", { includeHidden: true })
    await botao.hover({ timeout: 2000 })
    await expect(dica).toBeVisible()
    await page.mouse.move(0, 0)
    await expect(dica).toBeHidden()
  }
})

for (const rota of ["/dashboard", "/dashboard?solicitacao=1"]) {
  test(`320px ${rota}: as dicas não saem da tela`, async ({ page }) => {
    const email = "maria.aparecida.dos.santos@lojasouzaecomercio.com.br"
    await abrirDashboard(page, { largura: 320, altura: 700, rota, email })
    const botoes = rota.includes("?") ? botoesDeIcone(page).slice(1) : botoesDeIcone(page).slice(0, 1)

    for (const botao of botoes) {
      await botao.focus({ timeout: 2000 })
      const dica = botao.getByRole("tooltip")
      await expect(dica).toBeVisible()
      const caixa = (await dica.boundingBox())!
      expect(caixa.x).toBeGreaterThanOrEqual(0)
      expect(caixa.x + caixa.width).toBeLessThanOrEqual(320)
      await botao.blur()
    }
    const sobra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(sobra).toBe(0)
  })
}

const regiao = (page: Page, nome: string) => page.getByRole("region", { name: nome })
const largura = async (alvo: Locator) => (await alvo.boundingBox({ timeout: 2000 }))!.width

for (const tela of [1440, 320]) {
  test(`${tela}px: as barras têm o tamanho das quantidades`, async ({ page }) => {
    await abrirDashboard(page, { largura: tela, rota: "/indicadores" })
    const status = regiao(page, "Pendências por status")

    const abertas = await largura(status.locator('[data-barra="aberta"]'))
    const andamento = await largura(status.locator('[data-barra="em_andamento"]'))
    expect(abertas).toBeGreaterThan(100)
    expect(andamento / abertas).toBeCloseTo(9 / 17, 1)

    const linhas = regiao(page, "Pendências por departamento").getByRole("listitem")
    const trecho = (linha: number, status: string) =>
      largura(linhas.nth(linha).locator(`[data-segmento="${status}"]`))
    const [a1, e1] = [await trecho(0, "aberta"), await trecho(0, "em_andamento")]
    const [a2, e2] = [await trecho(1, "aberta"), await trecho(1, "em_andamento")]
    expect(a1 / e1).toBeCloseTo(3, 0)
    // O departamento com o dobro de pendências tem a barra com o dobro do tamanho
    expect((a1 + e1) / (a2 + e2)).toBeCloseTo(2, 0)
    const sobra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(sobra).toBe(0)
  })
}

test("as barras usam tinta e cinza, as mesmas do status", async ({ page }) => {
  await abrirDashboard(page, { rota: "/indicadores" })
  const linha = regiao(page, "Pendências por departamento").getByRole("listitem").first()
  const aberta = linha.locator('[data-segmento="aberta"]')
  await expect(aberta).toBeVisible({ timeout: 2000 })

  const [a, e] = [await cores(aberta), await cores(linha.locator('[data-segmento="em_andamento"]'))]

  expect(a.fundo.luz).toBeLessThan(0.1)
  expect(e.fundo.luz).toBeGreaterThan(0.1)
  expect(e.fundo.luz).toBeLessThan(0.5)
  expect(e.fundo.croma).toBeLessThan(0.2)
})

for (const tela of [1440, 320]) {
  test(`${tela}px: a avaliação da IA cabe na tela, com a tabela inteira`, async ({ page }) => {
    await abrirDashboard(page, { largura: tela, rota: "/indicadores", admin: true })
    const tabela = regiao(page, "Avaliação da IA").getByRole("table")

    await expect(tabela).toBeVisible({ timeout: 2000 })

    const caixa = (await tabela.boundingBox())!
    expect(caixa.x).toBeGreaterThanOrEqual(0)
    expect(caixa.x + caixa.width).toBeLessThanOrEqual(tela)
    // Nenhuma coluna fica escondida atrás de uma rolagem lateral
    expect(await tabela.evaluate((el) => el.parentElement!.scrollWidth - el.parentElement!.clientWidth)).toBe(0)
    const sobra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(sobra).toBe(0)
  })
}
