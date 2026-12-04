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

/** A API é simulada. Com `gravacao: "pendente"`, o PATCH nunca responde. */
async function abrirDashboard(
  page: Page,
  {
    largura = 1440,
    altura = 800,
    gravacao = "ok",
    rota = "/dashboard",
    cliente = "Loja Souza",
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
      return responder({ usuario: "maria", nome: "Maria", admin: false, departamentos: [D] })
    }
    if (caminho === "/api/departamentos/") return responder([D, FORA])
    if (caminho.endsWith("/resumo/")) {
      return responder({
        total: 20,
        contingencia: 0,
        urgentes_pendentes: 19,
        por_status: { aberta: 19 },
        por_prioridade: {},
      })
    }
    if (!id) {
      const results = ITENS.filter((item) => !transferidas.has(item.id)).map((item) => ({
        ...item,
        nome: cliente,
      }))
      return responder({ count: results.length, results })
    }
    if (pedido.request().method() === "PATCH") {
      if (gravacao === "pendente") return
      transferidas.add(id)
      return responder({ ...ITENS[id - 1], departamento: FORA })
    }
    return responder({
      ...ITENS[id - 1],
      email: "ana@lojasouza.com.br",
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

  for (const alvo of [
    page.getByText(/19 urgentes/),
    linha(page, 3).locator("p", { hasText: "ATD-20261203-A00003" }),
    painel(page).getByText(/bruno/),
  ]) {
    const { antes, depois } = await folgas(alvo)
    expect(depois).toBeGreaterThanOrEqual(4)
    // Um lado não pode parecer colado em comparação com o outro
    expect(Math.min(antes, depois) / Math.max(antes, depois)).toBeGreaterThan(0.6)
  }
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
    const trecho = document.createRange()
    trecho.selectNodeContents(el)
    return new Set([...trecho.getClientRects()].map((r) => Math.round(r.top))).size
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
