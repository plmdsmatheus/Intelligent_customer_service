---
version: 1
slug: "frontend-src-pages-chat-tsx"
primary_target: "frontend/src/pages/Chat.tsx"
related_targets: []
---

# Chat do assinante (`/`)

## Escopo e modo
Operate. Assinante de um software de gestão, no celular ou no computador, com um problema, dúvida ou pedido. Registrar a solicitação e saber qual departamento fará contato. Construção direto no código (code-led).

## Comportamento confirmado
- Linha vertical com estações Nome, Contato, Mensagem, Revisão e Departamento responsável. Só a atual abre o campo; as concluídas mostram o valor e podem ser editadas.
- Revisão antes do envio. Depois de editar um item a partir dela, volta para ela.
- Estados: enviando (aviso após 8 s), erro com texto preservado, limite excedido com tempo de espera, erros de validação do servidor.
- Rascunho no sessionStorage, apagado após o envio.
- Evitar: formulário frio, tom infantil ou festivo, etapas ou animações que atrasem. Não fingir ser pessoa. Não prometer prazo.

## Direction contract
THESIS: a solicitação percorre uma linha até a estação do departamento que vai cuidar dela; recusa os balões de chat e o formulário empilhado.
OWN-WORLD: diagrama de linhas de transporte. Fundo branco, tinta #101828, linha de 8px, estações circulares, faixa de cinco cores; cor por departamento (laranja #e8590c, azul #1c64c8, verde #0f8a5f, roxo #7a3fb8, cinza #667085); desconhecido usa a tinta. Fonte Overpass.
STORY: o assinante vê onde está, o que falta e, no fim, para onde a solicitação foi, com protocolo.
FIRST VIEWPORT: cabeçalho escuro com o nome do produto e "Sua solicitação a caminho"; faixa de cores; linha com a estação atual aberta (campo grande e botão azul) e as próximas esmaecidas. Referência: .impeccable/mocks/decision/model-pick.html.
FORM: diagrama de linhas, 1º da lista, escolha do Impeccable preferida pelo usuário na rodada; seed:321832f06b63a6f2. Movimento-assinatura: ao registrar, o trecho final da linha se preenche na cor do departamento (instantâneo com movimento reduzido).
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
