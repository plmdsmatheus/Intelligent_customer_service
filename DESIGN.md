---
name: Atendimento Inteligente
description: Linhas de Atendimento, um diagrama de transporte em que cada solicitação percorre uma linha até o departamento responsável.
colors:
  primary: "#1c64c8"
  primary-forte: "#154e9e"
  primary-claro: "#d6e6fb"
  primary-foreground: "#ffffff"
  background: "#ffffff"
  foreground: "#101828"
  muted-foreground: "#475467"
  borda-campo: "#667085"
  trilho: "#d0d5dd"
  destructive: "#b42318"
  superficie: "#f2f4f7"
  linha-comercial: "#b0247f"
  linha-suporte-tecnico: "#1c64c8"
  linha-financeiro: "#0e7c8b"
  linha-ouvidoria: "#7a3fb8"
  linha-atendimento-geral: "#667085"
  linha-neutra: "#101828"
  sinal-urgente: "#b42318"
  sinal-alta: "#f97316"
  sinal-media: "#facc15"
  sinal-baixa: "#15803d"
typography:
  display:
    fontFamily: "Overpass Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 800
    lineHeight: 1.25
  headline:
    fontFamily: "Overpass Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.65rem"
    fontWeight: 800
    lineHeight: 1.25
  detail-title:
    fontFamily: "Overpass Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.25
  title:
    fontFamily: "Overpass Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
    lineHeight: 1.25
  body:
    fontFamily: "Overpass Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  input:
    fontFamily: "Overpass Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
  action:
    fontFamily: "Overpass Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
  label:
    fontFamily: "Overpass Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.5
  caption:
    fontFamily: "Overpass Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
  label-small:
    fontFamily: "Overpass Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
rounded:
  sm: "4px"
  md: "6px"
  full: "9999px"
spacing:
  xs: "6px"
  sm: "12px"
  md: "20px"
  lg: "28px"
  xl: "32px"
  gutter-linha: "56px"
  gutter-historico: "36px"
  row: "12px"
  section: "24px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.action}"
    rounded: "{rounded.md}"
    padding: "12px 20px"
    height: "52px"
    width: "100%"
  button-primary-hover:
    backgroundColor: "{colors.primary-forte}"
  button-primary-busy:
    backgroundColor: "{colors.muted-foreground}"
    textColor: "{colors.primary-foreground}"
  link-action:
    textColor: "{colors.primary}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "10px 4px"
  link-action-hover:
    textColor: "{colors.primary-forte}"
  input-field:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.input}"
    rounded: "{rounded.md}"
    padding: "12px 14px"
    width: "100%"
  header-bar:
    backgroundColor: "{colors.foreground}"
    textColor: "{colors.background}"
    padding: "20px"
  station-done:
    backgroundColor: "{colors.foreground}"
    rounded: "{rounded.full}"
    size: "34px"
  station-current:
    backgroundColor: "{colors.background}"
    rounded: "{rounded.full}"
    size: "34px"
  station-ahead:
    backgroundColor: "{colors.background}"
    rounded: "{rounded.full}"
    size: "34px"
  terminal-plate:
    textColor: "{colors.primary-foreground}"
    typography: "{typography.display}"
    padding: "20px 20px 20px 76px"
  button-primary-inactive:
    backgroundColor: "{colors.background}"
    textColor: "{colors.muted-foreground}"
  button-secondary:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "44px"
  button-secondary-hover:
    textColor: "{colors.primary}"
  button-secondary-inactive:
    textColor: "{colors.muted-foreground}"
  button-exit:
    backgroundColor: "{colors.foreground}"
    textColor: "{colors.background}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "44px"
  button-exit-hover:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
  button-icon:
    textColor: "{colors.primary}"
    rounded: "{rounded.md}"
    size: "44px"
  button-icon-hover:
    backgroundColor: "{colors.primary-claro}"
  button-symbol:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    size: "48px"
  button-symbol-hover:
    textColor: "{colors.primary}"
  tooltip:
    backgroundColor: "{colors.foreground}"
    textColor: "{colors.background}"
    typography: "{typography.label-small}"
    rounded: "{rounded.sm}"
    padding: "4px 10px"
  select-field:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 10px"
    height: "44px"
  priority-urgente:
    backgroundColor: "{colors.sinal-urgente}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.label-small}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  priority-alta:
    backgroundColor: "{colors.sinal-alta}"
    textColor: "{colors.foreground}"
    typography: "{typography.label-small}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  priority-media:
    backgroundColor: "{colors.sinal-media}"
    textColor: "{colors.foreground}"
    typography: "{typography.label-small}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  priority-baixa:
    backgroundColor: "{colors.sinal-baixa}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.label-small}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  priority-resolved:
    backgroundColor: "{colors.background}"
    textColor: "{colors.muted-foreground}"
    typography: "{typography.label-small}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  review-mark:
    textColor: "{colors.foreground}"
    typography: "{typography.label-small}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  list-card:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "12px"
  list-card-open:
    backgroundColor: "rgb(214 230 251 / 0.4)"
  status-station-done:
    backgroundColor: "{colors.foreground}"
    rounded: "{rounded.full}"
    size: "14px"
  status-station-ahead:
    backgroundColor: "{colors.background}"
    rounded: "{rounded.full}"
    size: "14px"
  status-station-resolved:
    backgroundColor: "{colors.borda-campo}"
    rounded: "{rounded.full}"
    size: "14px"
  pending-track:
    backgroundColor: "{colors.superficie}"
    height: "16px"
  pending-bar-open:
    backgroundColor: "{colors.foreground}"
    height: "16px"
  pending-bar-progress:
    backgroundColor: "{colors.borda-campo}"
    height: "16px"
  detail-panel:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "20px"
    width: "26rem"
  history-station:
    backgroundColor: "{colors.background}"
    rounded: "{rounded.full}"
    size: "20px"
---

# Design System: Atendimento Inteligente

## Overview

**Creative North Star: "Linhas de Atendimento"**

O sistema é um diagrama de linhas de transporte: fundo branco, tinta quase preta, um traço grosso, estações circulares e uma cor por departamento. A pergunta que o visual responde é sempre a mesma: onde a solicitação está, o que já passou e para qual departamento foi.

A linguagem é de sinalização. Texto direto em Overpass com pesos altos, áreas de cor chapada, ícones de traço simples que ajudam a achar a informação, contraste forte e nenhum enfeite. A interface é calma e sem tom festivo: a cor intensa aparece quando indica uma ação, um erro ou um departamento.

O cliente ainda não tem identidade visual. Nome do produto e cores são provisórios e ficam concentrados em poucos arquivos (`frontend/src/style.css`, `frontend/src/lib/departamentos.ts`, `frontend/src/lib/marca.ts`) para troca simples.

O sistema cobre duas áreas. O chat do assinante (`/`) é uma coluna estreita, de controles grandes, que conduz uma solicitação por vez. A área da equipe (`/login`, `/dashboard`, `/indicadores`) usa a mesma paleta, tipografia, formas e codificação por departamento numa composição mais densa, para uso no computador durante o expediente: lista com filtros, painel de detalhe e controles de 44px.

`/indicadores` mostra a volta para a lista, os contadores, as barras do que ainda está pendente e, para o administrador, a avaliação da IA.

**Key Characteristics:**
- Fundo branco plano, com a tinta escura em texto, cabeçalho e trecho percorrido.
- Uma cor fria por departamento, com a tinta como cor de departamento desconhecido.
- Prioridade em cores de sinal, do vermelho ao verde.
- Status desenhado como um trecho de três estações.
- Ícones de traço simples ao lado do texto.
- Linha de 8px e estações circulares como assinatura da marca.
- Uma única família tipográfica, Overpass, com hierarquia por peso e tamanho.
- Sem sombras de elevação.
- Na equipe, a urgência se acha pela cor de sinal, sempre com a palavra escrita.
- Estados ditos em texto, além da cor.

## Colors

Branco e tinta fazem a estrutura; um azul de ação, cinco cores de linha e quatro de sinal carregam o significado.

### Primary
- **Azul de Ação** (`primary`): botão principal, links de ação e de texto, botão de ícone, hover do botão secundário, estação atual, cursor de texto e foco.
- **Azul Profundo** (`primary-forte`): hover do botão e dos links.
- **Azul Névoa** (`primary-claro`): halo da estação atual, contorno de campos e seletores em foco, seleção de texto, card com o painel aberto (a 40%) e hover do botão de ícone solto.

### Secondary: cores de linha
- **Magenta Comercial** (`linha-comercial`)
- **Azul Suporte Técnico** (`linha-suporte-tecnico`): mesmo valor do Azul de Ação.
- **Turquesa Financeiro** (`linha-financeiro`)
- **Roxo Ouvidoria** (`linha-ouvidoria`)
- **Cinza Atendimento Geral** (`linha-atendimento-geral`)
- **Tinta Neutra** (`linha-neutra`): departamentos criados depois no Django Admin.

As linhas ficam só em tons frios: vermelho, laranja, amarelo e verde pertencem ao sinal de prioridade.

A cor é escolhida pelo slug do departamento em `lib/departamentos.ts`. Aparece na faixa de cinco cores sob o cabeçalho de todas as páginas (sem a neutra, e ali decorativa); no chat, no trecho final da linha e na placa do departamento; na equipe, no ponto de 12px antes do nome (na lista e no cabeçalho, onde ganha anel branco de 2px) e na estação do histórico que registra uma transferência.

### Tertiary: sinal de prioridade
- **Vermelho Urgente** (`sinal-urgente`): mesmo valor do Vermelho Erro; texto branco.
- **Laranja Alta** (`sinal-alta`): texto em Tinta.
- **Amarelo Média** (`sinal-media`): texto em Tinta.
- **Verde Baixa** (`sinal-baixa`): texto branco.

Só no selo de prioridade da lista, em fundo cheio. Os contadores e os seletores não usam essas cores.

### Neutral
- **Branco** (`background`): fundo de toda a página e miolo das estações.
- **Tinta** (`foreground`): texto, cabeçalho, estações concluídas, trecho percorrido (também no histórico) e contorno tracejado da marca de revisão.
- **Cinza Texto** (`muted-foreground`): valores preenchidos, instruções, dados secundários da lista e do detalhe, o que está resolvido, controles inativos, estações adiante e fundo do botão ocupado.
- **Cinza Contorno** (`borda-campo`): borda dos campos, seletores, botões secundários e de símbolo, estações de status ainda não alcançadas e o trilho inteiro de uma solicitação resolvida.
- **Cinza Trilho** (`trilho`): trecho e estações ainda não alcançados; divisórias de 2px do formulário de edição; borda dos cards, do painel, da prioridade resolvida e dos botões inativos. Contraste baixo sobre o branco, por isso não serve para texto.
- **Vermelho Erro** (`destructive`): texto de erro e borda de campo inválido.
- **Cinza Superfície** (`superficie`, `--secondary` no código): trilha das barras de pendências, mostrando o tamanho máximo. Não leva texto.

### Named Rules
**A Regra da Cor com Dono.** Cada família de cor responde a uma pergunta. Cor fria de linha diz o departamento; cor de sinal diz a prioridade; o status é desenhado só em tinta e cinza. Nenhuma é reaproveitada como enfeite. A faixa sob o cabeçalho, que mostra o conjunto das linhas, é o único uso de cor de linha sem um departamento específico.

**A Regra do Texto Grande na Placa.** Texto branco sobre cor de linha vai grande e em negrito (a partir de 20px em peso 700). As cinco cores atuais passam de 4,5:1 com branco, mas elas são provisórias: o tamanho garante a leitura se forem trocadas.

**A Regra do Sinal que se Apaga.** Resolvida não disputa atenção: o selo perde a cor e vira contorno cinza, mantendo a palavra, e o trilho de status fica cinza.

**A Regra do Nome Escrito.** Departamento, prioridade e status sempre aparecem por extenso. Cor e desenho reforçam, nunca substituem a palavra.

## Typography

**Display Font:** Overpass Variable (com `ui-sans-serif, system-ui, sans-serif` como reserva)
**Body Font:** Overpass Variable

**Character:** Overpass descende da tipografia de sinalização rodoviária e sustenta o mundo de linhas e placas. Os títulos são extrabold e compactos; o corpo é regular e aberto. A fonte é empacotada via `@fontsource-variable/overpass`.

### Hierarchy
- **Display** (800, 1.875rem, 1.25): nome do departamento na placa de chegada.
- **Headline** (800, 1.65rem, 1.25): título no cabeçalho escuro, com quebra equilibrada. Na equipe, abaixo de 640px, cai para 1.5rem.
- **Detail title** (800, 1.5rem, 1.25): assunto no painel de detalhe.
- **Title** (800, 1.25rem, 1.25): nome de cada estação, resumo acima da lista (abertas e urgentes) e número de cada contador e das barras, e título das seções dos indicadores. Na placa, o rótulo da estação usa 1.125rem em peso 700.
- **Body** (400, 1rem, 1.5): instruções, valores, avisos de andamento, seletores e o texto do detalhe. A resposta final do chat usa entrelinha 1.625. Assunto na lista e títulos de seção do detalhe usam o corpo em peso 800.
- **Input** (400, 1.125rem): texto digitado; o campo de várias linhas usa entrelinha 1.375.
- **Action** (800, 1.125rem): rótulo do botão principal.
- **Label** (700, 1rem): rótulo de campo, links, botão secundário e mensagem de erro.
- **Label small** (700, 0.875rem): rótulo de seletor, marca de revisão, dica, nome do status no trilho e prioridade (os dois últimos em 800).
- **Caption** (400, 0.875rem): nome do produto no cabeçalho, contador de caracteres, solicitante, protocolo e data na lista, data de recebimento, e rótulo dos contadores.

O protocolo no chat é um caso próprio: peso 800, `clamp(0.9375rem, 4.85vw, 1.5rem)`, algarismos tabulares e seleção com um toque. Na equipe segue o texto ao redor: Caption na lista, 700 no detalhe.

### Named Rules
**A Regra do Peso.** A hierarquia vem de 400, 700 e 800 e do tamanho. Caixa normal em todo o texto.

**A Regra dos Algarismos Alinhados.** Protocolos e contagens que mudam usam algarismos tabulares.

**A Regra do Respiro no Separador.** Onde não há ícone separando, como no histórico, dados na mesma linha se separam pelo "·" de `lib/texto.ts` (`SEPARADOR`), com espaço extra dos dois lados, mais largo à direita, porque o ponto da Overpass é desenhado encostado nesse lado. Não se digita " · " à mão.

## Layout

Cada área tem uma coluna central com margem lateral de 20px; o cabeçalho e a faixa de cores ocupam a largura toda, e o conteúdo do cabeçalho segue a largura da página: 576px no chat (`max-w-xl`), 448px no login (`max-w-md`) e 1152px na área da equipe (`max-w-6xl`).

### Chat e login
O `main` tem 32px no topo e 48px na base. O conteúdo do chat se organiza sobre a linha: uma calha de 56px à esquerda guarda traço e estações, e o texto começa sempre no mesmo alinhamento. Estações se separam por 28px; o trecho antes do departamento alcançado se alonga para 80px. Dentro de um formulário do chat, os blocos se separam por 12px (8px na mensagem) e o rótulo fica 6px acima do campo. No login, os blocos se separam por 20px. O chat usa a mesma composição no celular e no computador; só o protocolo escala com a largura da tela.

### Área da equipe
O `main` tem 24px no topo e 48px na base. A página de solicitações empilha, com 24px entre blocos: resumo com o botão dos indicadores à direita, filtros, lista, paginação e "Atualizar" (os dois últimos centrados).

- **A partir de 1024px (`lg`):** com uma solicitação aberta, a grade passa a lista fluida mais painel de 26rem, com 24px de intervalo, alinhados pelo topo. O painel fica fixo a 16px do topo e rola por dentro.
- **Abaixo de 1024px:** o detalhe ocupa o lugar da lista, em tela cheia, sem borda, com "Voltar à lista".
- **A partir de 768px (`md`):** dentro do card, quatro colunas (prioridade 5.5rem, assunto fluido, departamento 11rem, data 7.5rem). Com o painel aberto, duas (5.5rem e fluida), com departamento e data numa linha sob o assunto. Abaixo de 768px tudo se empilha.
- **A partir de 640px (`sm`):** o trilho de status passa para a direita do card, numa coluna de 9rem; abaixo disso fica no rodapé do card, à direita. O cabeçalho ganha mais altura, "Sair" mostra o nome e os filtros assumem a largura natural; abaixo disso eles dividem a linha (mínimo de 160px cada) e a contagem de páginas sobe para uma linha própria, sobre "Anterior" e "Próxima".

Ao abrir o painel, o item escolhido continua à vista; ao fechar, o foco volta a ele. Textos longos quebram dentro da coluna, e mensagens preservam as quebras digitadas.

`/indicadores` empilha, com 32px entre blocos: o botão de voltar no alto à esquerda, os contadores centrados e, em colunas centradas de até 672px alinhadas à esquerda, as pendências e a avaliação da IA (só administrador). A mesma composição vale no celular, onde os contadores quebram em várias linhas.

## Elevation & Depth

O sistema é plano. Não há sombras de elevação. A única camada sobre o conteúdo é a dica de um botão de símbolo, chapada em Tinta. A separação vem de blocos de cor chapada (cabeçalho, faixa, placa), de espaço, de divisórias e bordas de 2px e da própria linha. O painel de detalhe fixo se distingue só pela borda. Os anéis são marcadores e não profundidade: o halo de 6px em Azul Névoa na estação atual e o anel branco de 2px nos pontos de departamento sobre o cabeçalho.

### Named Rules
**A Regra da Sinalização Plana.** Destaque se faz com cor chapada, peso e tamanho, não com sombra, degradê ou desfoque.

## Shapes

Três formas. **Círculos** para estações e departamentos: 34px com borda de 8px no chat; no terminal, anel branco de 40px com borda de 12px; no histórico, 20px com borda de 5px; no trilho de status, 14px com borda de 3px; ponto cheio de 12px junto do nome do departamento. **Cantos levemente arredondados**: 6px em botões, campos, seletores, cards da lista e no painel lateral; 4px em selos de prioridade, marca de revisão, dica e no contorno de foco dos links. **Cantos retos** para sinalização: cabeçalho, faixa de cinco cores (10px de altura, partes iguais), placa do departamento e barras de pendências.

A linha tem 8px de largura, centrada nas estações, no chat e no histórico; no trilho de status, que é pequeno e deitado, 4px. Bordas e divisórias têm 2px. O tracejado é reservado à marca de revisão.

## Components

Controles firmes e legíveis: grandes no chat, feitos para o polegar; compactos na equipe, sem descer de 44px nos botões e seletores.

### Buttons
- **Shape:** cantos suaves (6px), largura total da coluna ou do painel, altura mínima de 52px.
- **Primary:** Azul de Ação com texto branco extrabold de 1.125rem, 12px por 20px.
- **Hover / Focus:** fundo passa a Azul Profundo com transição de cor; foco visível com contorno de 3px em Azul de Ação, afastado 3px.
- **Busy:** usa `aria-disabled`, fundo cheio em Cinza Texto e cursor de espera, sem perder o foco do teclado. O rótulo diz o estado ("Enviando…", "Salvando…", "Aguarde 3 s").
- **Inactive:** quando não há o que fazer (nada a salvar), fundo branco, borda de 2px em Cinza Trilho, texto em Cinza Texto e cursor comum. O cinza cheio fica reservado à espera.
- **Secondary:** fundo branco, borda de 2px em Cinza Contorno, texto em Label, altura mínima de 44px, 16px nas laterais, largura do conteúdo. Hover leva borda e texto ao Azul de Ação; foco com contorno de 3px afastado 2px. Inativo ou ocupado: borda em Cinza Trilho e texto em Cinza Texto, com `aria-disabled`. Usado em "Fechar", "Voltar à lista", "Voltar às solicitações" (também quando é um link), "Limpar filtros", paginação, "Atualizar" e "Tentar novamente".
- **Sair:** sobre o cabeçalho escuro, borda de 2px branca, ícone e texto brancos, 44px de altura; abaixo de 640px mostra só o ícone, num quadrado, e o nome continua para leitores de tela. Hover inverte para fundo branco e texto em Tinta; foco com contorno branco.
- **Ícone solto:** quadrado de 44px, sem borda, ícone de 20px com traço 2.5 em Azul de Ação, fundo Azul Névoa no hover. Só em "Copiar protocolo": a prancheta vira um visto depois de copiar, e o resultado é dito em texto abaixo.
- **Símbolo com dica:** quadrado de 48px, fundo branco, borda de 2px em Cinza Contorno, ícone de 24px em Tinta; hover e foco como no secundário. O nome vai em `aria-label` e numa dica chapada em Tinta logo abaixo, visível no ponteiro ou com o botão em foco, sem sair da tela. Usado em "Nova solicitação", "Ver indicadores" e nos contatos (e-mail, ligação e WhatsApp, cuja dica traz o meio e o endereço ou número). Componente `Dica`.

### Ícones
Biblioteca `lucide-react`, traço entre 2 e 2.5, na cor do texto ao lado, sempre `aria-hidden`: o texto continua dizendo a coisa. O símbolo do WhatsApp, que a biblioteca não tem, é desenhado em `IconeWhatsApp` no mesmo traço.
- **Tamanhos:** 16px junto de dados e rótulos; 18px em botões secundários e títulos de seção; 20px no botão principal, no resumo, nas estações e nos contadores; 24px no botão de símbolo.
- **O mesmo sentido, o mesmo símbolo:** pessoa para o solicitante, cerquilha para o protocolo, calendário para datas, prédio para departamento, bandeira para prioridade, círculo com ponto para status, seta para voltar, X para fechar.
- Ícone acompanha, não decora: sem fundo colorido, sem cor própria, sem animação, sem emoji.

### Links
- Azul de Ação, negrito, sublinhado afastado 4px, hover em Azul Profundo e foco com contorno de 3px.
- Usado em "Editar", à direita do nome da estação no chat, com lápis antes da palavra e área de toque ampliada por padding vertical de 10px. Na equipe, a navegação e os contatos são botões.

### Inputs / Fields
- **Style:** fundo branco, borda de 2px em Cinza Contorno, cantos de 6px, texto de 1.125rem, rótulo visível em negrito acima.
- **Focus:** borda Azul de Ação e contorno de 3px em Azul Névoa.
- **Error:** borda Vermelho Erro e mensagem em negrito vermelho abaixo, ligada ao campo e anunciada como alerta.
- **Multiline:** começa com 144px de altura mínima, cresce com o texto onde o navegador suporta `field-sizing`, até 60% da altura da tela, e pode ser redimensionado na vertical. Contador à direita.

### Seletores
- Select nativo com rótulo em Label small, 4px acima. Fundo branco, borda de 2px em Cinza Contorno, cantos de 6px, 44px de altura mínima, 10px nas laterais; foco igual ao dos campos.
- **Filtros:** Departamento, Prioridade e Status em linha, quebrando quando falta espaço, com 12px entre eles; a primeira opção é "Todos" ou "Todas". "Limpar filtros" só aparece com algum filtro ativo. O filtro de departamento some para quem não tem o que filtrar.
- **Edição:** Status, Prioridade e Departamento empilhados na largura do painel.

### Cabeçalho
Um só componente (`Cabecalho`) para todas as páginas: barra em Tinta, título branco em Headline, nome do produto abaixo em Caption a 80% de opacidade e, em seguida, a faixa de cinco cores.
- **Chat e login:** alinhado à esquerda, 20px de respiro vertical.
- **Equipe:** centrado, com "Sair" no canto superior direito (a 20px) e, abaixo do título, o nome do atendente em 800 e seus departamentos com ponto colorido (ou "Todos os departamentos"). No celular fica compacto: 12px de respiro vertical, título em 1.5rem, "Sair" a 12px do canto, só com o ícone, e o título com o mesmo recuo dos dois lados para não passar sob ele.

### Navegação
Não há barra de navegação nem menu. Das solicitações aos indicadores vai o botão de símbolo à direita do resumo; a volta é o botão secundário "Voltar às solicitações", com seta, no alto à esquerda. A paginação fica centrada sob a lista: "Anterior", "Página N de M" e "Próxima", com setas, só quando há mais de uma página.

### Lista de solicitações
Cards separados por 10px, borda de 2px em Cinza Trilho, cantos de 6px, 12px de padding, sem sombra.
- **Conteúdo:** selo de prioridade; assunto em 800 com solicitante e protocolo em Caption, cada um com seu ícone; departamento com ponto de 12px e nome; data com calendário; trilho de status.
- **Clique:** o card inteiro é clicável porque o link do assunto se estende sobre ele. No hover, a borda fica azul e o assunto azul e sublinhado; o foco de 3px contorna o assunto.
- **Aberto:** borda Azul de Ação, fundo Azul Névoa a 40% e `aria-current`.
- **Forma compacta:** com o painel aberto, departamento e data dividem uma linha sob o assunto.

### Prioridade
Selo de 4px de canto, 2px por 8px, Label small em 800, sempre com a palavra, em fundo cheio na cor de sinal: Urgente vermelho, Alta laranja, Média amarelo e Baixa verde. **Resolvida:** qualquer prioridade vira contorno de 2px em Cinza Trilho com texto em Cinza Texto.

### Trilho de status
A linha do chat, pequena e deitada: três estações de 14px ligadas por traços de 4px por 20px, com o nome do status centrado embaixo, sem quebrar.
- **Aberta:** a primeira estação cheia em Tinta; as demais brancas com borda em Cinza Contorno e trecho em Cinza Trilho.
- **Em andamento:** duas estações e o primeiro trecho em Tinta.
- **Resolvida:** tudo preenchido em Cinza Contorno, nome em Cinza Texto.

As estações são decorativas (`aria-hidden`); quem informa é o nome.

### Marca "Revisar classificação"
Aparece sob o solicitante quando a classificação veio da contingência ou quando a mensagem tentou ditá-la: contorno tracejado de 2px em Tinta, cantos de 4px, texto em Label small com triângulo de alerta de 16px (SVG, traço 2.5). Sem cor, para não competir com a prioridade nem com o departamento.

### Painel de detalhe
- **Moldura:** a partir de 1024px, borda de 2px em Cinza Trilho, cantos de 6px, 20px de padding; abaixo, sem moldura. Começa pelo botão secundário "Fechar" (X) ou "Voltar à lista" (seta).
- **Ordem:** assunto em Detail title (recebe o foco), protocolo em 700, nome e data, cada um com ícone; mensagem; contatos como botões de símbolo lado a lado, a 12px; o aviso de revisão, quando houver; formulário de edição entre divisórias de 2px; resposta ao cliente, sugestão da IA, detalhes técnicos (só administrador) e histórico. Blocos a 24px.
- **Seções:** título em 800 no tamanho do corpo, com ícone, 6px acima do conteúdo; pares termo e valor em duas colunas, termo em Cinza Texto.
- **Salvar e transferir:** o botão principal, com ícone, fica inativo sem mudanças, vira "Transferir" quando o atendente vai perder a solicitação de vista, com o aviso em negrito antes dele, e confirma com "Alterações salvas." Depois de uma transferência, a explicação aparece em negrito no topo da lista e recebe o foco.

### Aviso de revisão
No detalhe de uma solicitação marcada: caixa com contorno tracejado de 2px em Tinta, cantos de 6px e 16px de padding, com 12px entre os blocos. Título "Revisar classificação" em 800 com o triângulo de 18px, uma frase que diz o motivo e o limite aplicado à prioridade, e o botão secundário "Confirmar classificação" com um visto. Sem cor, como a marca da lista. Some ao confirmar ou ao corrigir departamento ou prioridade; o histórico registra "Classificação confirmada".

### Linha e estações
O componente de assinatura. Uma lista ordenada em que cada item tem um nome, uma estação e o trecho até a próxima.
- **Concluída:** círculo cheio em Tinta, trecho em Tinta, valor preenchido em Cinza Texto.
- **Atual:** miolo branco, borda Azul de Ação e halo Azul Névoa; é a única que abre conteúdo interativo e leva `aria-current="step"`.
- **Adiante:** borda e trecho em Cinza Trilho, nome em Cinza Texto.

### Histórico como linha
O histórico de alterações é um trecho menor da mesma linha: estações de 20px com borda de 5px e miolo branco, ligadas por traço de 8px em Tinta, com calha de 36px e 16px entre registros. A borda da estação toma a cor do departamento de destino quando o registro é uma transferência; nos demais fica em Tinta. Cada registro traz autor e data em negrito e as mudanças como "Campo: anterior → novo".

### Contadores
Ícone, rótulo (Caption em Cinza Texto) e número (Title, algarismos tabulares) empilhados, sem caixa e sem cor, centrados e agrupados: total, status, prioridade e triagem manual, com 32px entre grupos e 20px dentro deles. Hoje só em `/indicadores`.

### Barras de pendências
Mostram só o que espera alguém: abertas e em andamento. As resolvidas ficam fora das barras e entram apenas no total usado no percentual.
- **Forma:** trilha de 16px em Cinza Superfície, cantos retos, sem eixo, grade nem animação. **Abertas** em Tinta e **Em andamento** em Cinza Contorno, as mesmas tintas do status.
- **Por status:** duas linhas, cada uma com ícone e nome à esquerda, número em Title à direita e a barra abaixo, a 12px uma da outra. A maior ocupa a trilha inteira.
- **Por departamento:** barra dividida em dois segmentos, na mesma escala para todos (o departamento com mais pendências ocupa a trilha). Acima, ponto e nome do departamento, quantidade em Title e o percentual pendente do próprio departamento em Caption, numa coluna de 48px; abaixo, a divisão escrita ("9 abertas, 3 em andamento"). Linhas a 16px, ordenadas por quantidade pendente e depois por nome.
- **Legenda e explicação:** amostras de 20px por 12px com o nome, e uma frase que diz o que são o número e o percentual.
- **Leitura:** a barra é decorativa (`aria-hidden`); todo valor está escrito.
- **Vazio:** sem pendências, as duas seções dão lugar a "Nenhuma pendência no momento."

Cada seção tem título em Title com ícone. Componente `dashboard/Pendencias`.

### Avaliação da IA
Seção dos indicadores, só para o administrador, com o mesmo título com ícone das pendências (`dashboard/Secao`). Componente `dashboard/AvaliacaoDaIA`.
- **Cabeçalho:** data e modelo, e a contagem de casos, respondidos e falhas, em Caption em Cinza Texto.
- **Métricas:** ícone e rótulo em 700 pequeno, número em 1.5rem 800 com algarismos tabulares e a fração em Cinza Texto, sem caixa e sem cor. Tempo médio e as três taxas em quatro colunas a partir de 640px, duas abaixo. Urgência em duas colunas (uma no celular), cada número com a frase que explica o falso positivo e o falso negativo.
- **Tabela por departamento:** título como legenda da tabela, linhas divididas por 2px em Cinza Trilho, ponto de 12px e nome, números alinhados à direita. Abaixo de 640px o texto cai para 0.8125rem e os cabeçalhos quebram em duas linhas, sem rolagem lateral. Uma frase abaixo explica as duas colunas de erro.
- **Estados:** sem relatório, "Nenhuma avaliação ainda." e o comando num bloco em Cinza Superfície; carregando em Cinza Texto; falha com aviso e "Tentar novamente".

### Placa do departamento
A estação final alcançada vira uma faixa reta na cor do departamento, que avança 76px para a esquerda e 20px para a direita sobre a coluna, com anel branco sobre o ponto da linha, nome do departamento em Display e o rótulo da estação abaixo, ambos brancos. O contorno de foco dentro dela é branco. Protocolo, resposta e próxima ação ficam abaixo, sobre o branco.

**Movimento de chegada:** o trecho final se preenche de cima para baixo na cor do departamento (600ms, `cubic-bezier(0.16, 1, 0.3, 1)`). Com movimento reduzido, aparece pronto.

### Avisos
Texto, sem caixa nem ícone. Erro em negrito vermelho com `role="alert"`; andamento, carregamento e lista vazia em Cinza Texto; confirmações da equipe em negrito. Mudanças são anunciadas por regiões `role="status"`. Quando a atualização falha e há dados anteriores, eles permanecem na tela com o aviso; quando não há, o aviso vem com "Tentar novamente".

## Do's and Don'ts

### Do:
- **Do** obter a cor do departamento pelo slug em `lib/departamentos.ts` e usar a Tinta para os desconhecidos.
- **Do** escrever o nome do departamento junto de qualquer marca na cor dele.
- **Do** usar o Azul de Ação para ações principais, links, hover, foco e o que é atual.
- **Do** manter foco visível de 3px em todo controle e atender WCAG 2.1 AA.
- **Do** dizer o estado em texto (enviando, demora, espera, erro), além de mudar a cor.
- **Do** manter a linha com 8px e as estações circulares quando representar o percurso de uma solicitação.
- **Do** manter nome do produto e cores nos arquivos centrais, fáceis de trocar.
- **Do** escrever a prioridade e o status por extenso; cor e desenho só ajudam a achar.
- **Do** acompanhar texto com ícone de traço na mesma cor, e dar nome acessível e dica a todo botão só com símbolo.
- **Do** distinguir botão inativo (contorno claro) de ocupado (cinza cheio) no botão principal.
- **Do** separar dados em linha com ícones ou, onde não houver, com o `SEPARADOR` de `lib/texto.ts`.
- **Do** manter botões e seletores da equipe com pelo menos 44px de altura.

### Don't:
- **Don't** usar cores de linha para prioridade, status ou enfeite, nem vermelho, laranja, amarelo ou verde para departamento.
- **Don't** manter a cor de sinal numa solicitação resolvida.
- **Don't** pintar o status: ele é desenho e palavra, em tinta e cinza.
- **Don't** desenhar quantidade só pela barra, nem usar nela as cores de linha ou de sinal.
- **Don't** colocar texto pequeno em branco sobre as cores de linha.
- **Don't** usar Cinza Trilho em texto ou na borda de campos e controles ativos.
- **Don't** adicionar sombras de elevação, degradês ou desfoque.
- **Don't** usar tom infantil ou festivo, emoji, ícone ilustrado ou colorido, nem animações que atrasem a tarefa.
- **Don't** inventar logo, métricas, depoimentos ou promessa de prazo.
