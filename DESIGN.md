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
  linha-comercial: "#e8590c"
  linha-suporte-tecnico: "#1c64c8"
  linha-financeiro: "#0f8a5f"
  linha-ouvidoria: "#7a3fb8"
  linha-atendimento-geral: "#667085"
  linha-neutra: "#101828"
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
---

# Design System: Atendimento Inteligente

## Overview

**Creative North Star: "Linhas de Atendimento"**

O sistema é um diagrama de linhas de transporte: fundo branco, tinta quase preta, um traço grosso, estações circulares e uma cor por departamento. A pergunta que o visual responde é sempre a mesma: onde a solicitação está, o que já passou e para qual departamento foi.

A linguagem é de sinalização. Texto direto em Overpass com pesos altos, áreas de cor chapada, contraste forte e nenhum enfeite. A interface é calma e sem tom festivo: a cor intensa aparece quando indica uma ação, um erro ou um departamento.

O cliente ainda não tem identidade visual. Nome do produto e cores são provisórios e ficam concentrados em poucos arquivos (`frontend/src/style.css`, `frontend/src/lib/departamentos.ts`, `frontend/src/lib/marca.ts`) para troca simples.

Este registro foi extraído do chat do assinante (`/`), a única superfície construída. O dashboard da equipe deve herdar paleta, tipografia, formas, controles e a codificação por departamento. Tabelas, filtros, contadores, navegação, cores de prioridade e de status e densidade para uso o dia inteiro ainda não existem no código e não estão definidos aqui.

**Key Characteristics:**
- Fundo branco plano, com a tinta escura em texto, cabeçalho e trecho percorrido.
- Uma cor por departamento, com a tinta como cor de departamento desconhecido.
- Linha de 8px e estações circulares como assinatura da marca.
- Uma única família tipográfica, Overpass, com hierarquia por peso e tamanho.
- Sem sombras de elevação.
- Estados ditos em texto, além da cor.

## Colors

Branco e tinta fazem a estrutura; um azul de ação e cinco cores de linha carregam o significado.

### Primary
- **Azul de Ação** (`primary`): botão principal, links de ação, estação atual, cursor de texto e foco.
- **Azul Profundo** (`primary-forte`): hover do botão e dos links.
- **Azul Névoa** (`primary-claro`): halo da estação atual, contorno do campo em foco e seleção de texto.

### Secondary: cores de linha
- **Laranja Comercial** (`linha-comercial`)
- **Azul Suporte Técnico** (`linha-suporte-tecnico`): mesmo valor do Azul de Ação.
- **Verde Financeiro** (`linha-financeiro`)
- **Roxo Ouvidoria** (`linha-ouvidoria`)
- **Cinza Atendimento Geral** (`linha-atendimento-geral`)
- **Tinta Neutra** (`linha-neutra`): departamentos criados depois no Django Admin.

A cor é escolhida pelo slug do departamento em `lib/departamentos.ts`. No chat, aparece na faixa de cinco cores sob o cabeçalho (sem a neutra), no trecho final da linha e na placa do departamento.

### Neutral
- **Branco** (`background`): fundo de toda a página e miolo das estações.
- **Tinta** (`foreground`): texto, cabeçalho, estações concluídas e trecho percorrido.
- **Cinza Texto** (`muted-foreground`): valores preenchidos, instruções, estações adiante e botão ocupado.
- **Cinza Contorno** (`borda-campo`): borda dos campos.
- **Cinza Trilho** (`trilho`): trecho e estações ainda não alcançados. Contraste baixo sobre o branco, por isso não serve para texto.
- **Vermelho Erro** (`destructive`): texto de erro e borda de campo inválido.

### Named Rules
**A Regra da Cor com Dono.** Uma cor de linha identifica um departamento. Não é reaproveitada como decoração, prioridade ou status.

**A Regra do Texto Grande na Placa.** Texto branco sobre cor de linha só em tamanho grande e negrito (a partir de 20px em peso 700). Laranja e verde não atingem 4,5:1 com branco; texto pequeno não vai sobre eles.

**A Regra do Nome Escrito.** O departamento sempre aparece por extenso. A cor reforça, nunca substitui o nome.

## Typography

**Display Font:** Overpass Variable (com `ui-sans-serif, system-ui, sans-serif` como reserva)
**Body Font:** Overpass Variable

**Character:** Overpass descende da tipografia de sinalização rodoviária e sustenta o mundo de linhas e placas. Os títulos são extrabold e compactos; o corpo é regular e aberto. A fonte é empacotada via `@fontsource-variable/overpass`.

### Hierarchy
- **Display** (800, 1.875rem, 1.25): nome do departamento na placa de chegada.
- **Headline** (800, 1.65rem, 1.25): título no cabeçalho escuro, com quebra equilibrada.
- **Title** (800, 1.25rem, 1.25): nome de cada estação. Na placa, o rótulo da estação usa peso 700.
- **Body** (400, 1rem, 1.5): instruções, valores e avisos de andamento. A resposta final usa entrelinha 1.625.
- **Input** (400, 1.125rem): texto digitado; o campo de várias linhas usa entrelinha 1.375.
- **Action** (800, 1.125rem): rótulo do botão principal.
- **Label** (700, 1rem): rótulo de campo, link de edição e mensagem de erro.
- **Caption** (400, 0.875rem): nome do produto no cabeçalho e contador de caracteres.

O protocolo é um caso próprio: peso 800, `clamp(1rem, 5.6vw, 1.5rem)`, algarismos tabulares e seleção com um toque.

### Named Rules
**A Regra do Peso.** A hierarquia vem de 400, 700 e 800 e do tamanho. Caixa normal em todo o texto.

**A Regra dos Algarismos Alinhados.** Protocolos e contagens que mudam usam algarismos tabulares.

## Layout

Uma coluna central de no máximo 576px (`max-w-xl`), com margem lateral de 20px. O cabeçalho e a faixa de cores ocupam a largura toda; o conteúdo deles e o da página seguem a mesma coluna. O `main` tem 32px no topo e 48px na base.

O conteúdo do chat se organiza sobre a linha: uma calha de 56px à esquerda guarda traço e estações, e o texto começa sempre no mesmo alinhamento. Estações se separam por 28px; o trecho antes do departamento alcançado se alonga para 80px. Dentro de um formulário, os blocos se separam por 12px (8px na mensagem) e o rótulo fica 6px acima do campo.

Celular e computador usam a mesma composição, sem pontos de quebra. Só o protocolo escala com a largura da tela. Textos longos quebram dentro da coluna e preservam as quebras de linha digitadas.

A largura de 576px é a do chat. O dashboard, de uso no computador, precisará definir a própria grade.

## Elevation & Depth

O sistema é plano. Não há sombras de elevação nem camadas flutuantes. A separação vem de blocos de cor chapada (cabeçalho, faixa, placa), de espaço e da própria linha. O único efeito em anel é o halo de 6px em Azul Névoa na estação atual, marcador de posição e não de profundidade.

### Named Rules
**A Regra da Sinalização Plana.** Destaque se faz com cor chapada, peso e tamanho, não com sombra, degradê ou desfoque.

## Shapes

Três formas. **Círculos** para estações: 34px com borda de 8px; no terminal, anel branco de 40px com borda de 12px. **Cantos levemente arredondados** para controles: 6px em botões e campos, 4px no contorno dos links de ação. **Cantos retos** para sinalização: cabeçalho, faixa de cinco cores (10px de altura, partes iguais) e placa do departamento.

A linha tem 8px de largura, centrada nas estações. Campos têm borda de 2px.

## Components

Controles grandes, firmes e legíveis, feitos para o polegar.

### Buttons
- **Shape:** cantos suaves (6px), largura total da coluna, altura mínima de 52px.
- **Primary:** Azul de Ação com texto branco extrabold de 1.125rem, 12px por 20px.
- **Hover / Focus:** fundo passa a Azul Profundo com transição de cor; foco visível com contorno de 3px em Azul de Ação, afastado 3px.
- **Busy:** usa `aria-disabled`, fundo Cinza Texto e cursor de espera, sem perder o foco do teclado. O rótulo diz o estado ("Enviando…", "Aguarde 3 s").

### Links de ação
- Botões com aparência de link: Azul de Ação, negrito, sublinhado afastado 4px, área de toque ampliada por padding vertical de 10px. Hover em Azul Profundo e foco com contorno de 3px. Usados em "Editar" (à direita do nome da estação) e "Nova solicitação".

### Inputs / Fields
- **Style:** fundo branco, borda de 2px em Cinza Contorno, cantos de 6px, texto de 1.125rem, rótulo visível em negrito acima.
- **Focus:** borda Azul de Ação e contorno de 3px em Azul Névoa.
- **Error:** borda Vermelho Erro e mensagem em negrito vermelho abaixo, ligada ao campo e anunciada como alerta.
- **Multiline:** cinco linhas, redimensionável na vertical, com contador à direita.

### Cabeçalho
- Barra em Tinta com título branco em Headline e o nome do produto abaixo, em Caption a 80% de opacidade, seguida da faixa de cinco cores, que é decorativa. Não há navegação construída.

### Linha e estações
O componente de assinatura. Uma lista ordenada em que cada item tem um nome, uma estação e o trecho até a próxima.
- **Concluída:** círculo cheio em Tinta, trecho em Tinta, valor preenchido em Cinza Texto.
- **Atual:** miolo branco, borda Azul de Ação e halo Azul Névoa; é a única que abre conteúdo interativo e leva `aria-current="step"`.
- **Adiante:** borda e trecho em Cinza Trilho, nome em Cinza Texto.

### Placa do departamento
A estação final alcançada vira uma faixa reta na cor do departamento, que avança 76px para a esquerda e 20px para a direita sobre a coluna, com anel branco sobre o ponto da linha, nome do departamento em Display e o rótulo da estação abaixo, ambos brancos. O contorno de foco dentro dela é branco. Protocolo, resposta e próxima ação ficam abaixo, sobre o branco.

**Movimento de chegada:** o trecho final se preenche de cima para baixo na cor do departamento (600ms, `cubic-bezier(0.16, 1, 0.3, 1)`). Com movimento reduzido, aparece pronto.

### Avisos
Texto, sem caixa nem ícone. Erro em negrito vermelho com `role="alert"`; andamento em Cinza Texto numa região `role="status"` sempre montada.

## Do's and Don'ts

### Do:
- **Do** obter a cor do departamento pelo slug em `lib/departamentos.ts` e usar a Tinta para os desconhecidos.
- **Do** escrever o nome do departamento junto de qualquer marca na cor dele.
- **Do** usar o Azul de Ação para o que é acionável, em foco ou atual.
- **Do** manter foco visível de 3px em todo controle e atender WCAG 2.1 AA.
- **Do** dizer o estado em texto (enviando, demora, espera, erro), além de mudar a cor.
- **Do** manter a linha com 8px e as estações circulares quando representar o percurso de uma solicitação.
- **Do** manter nome do produto e cores nos arquivos centrais, fáceis de trocar.

### Don't:
- **Don't** usar cores de linha para prioridade, status ou enfeite.
- **Don't** colocar texto pequeno em branco sobre as cores de linha.
- **Don't** usar Cinza Trilho em texto ou na borda de campos.
- **Don't** adicionar sombras de elevação, degradês ou desfoque.
- **Don't** usar tom infantil ou festivo, nem animações que atrasem a tarefa.
- **Don't** inventar logo, métricas, depoimentos ou promessa de prazo.
