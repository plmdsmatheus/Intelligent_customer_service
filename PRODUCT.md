# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + TypeScript + Vite, Tailwind CSS, shadcn/ui (Radix), TanStack Query, React Router. Testes com Vitest + Testing Library. Backend próprio em Django REST Framework.

## Users

- **Assinante** de um serviço web: abre o chat numa página própria, principalmente no celular e também no computador, quando tem um problema, dúvida ou pedido. Não faz login.
- **Atendente** de um departamento: usa o dashboard no computador, aberto durante o expediente, para triar e acompanhar as solicitações do seu departamento.
- **Administrador**: vê todos os departamentos; cadastros são feitos no Django Admin.

## Product Purpose

Receber a mensagem do assinante, classificá-la por IA em departamento, assunto e prioridade, registrar a solicitação e informar com protocolo qual departamento fará contato. Sucesso: nenhuma solicitação se perde e cada uma chega ao departamento certo.

## Positioning

A triagem é automática, mas nunca é um ponto de falha: se a IA não responder, a solicitação já está gravada e segue para triagem manual. A equipe pode corrigir a classificação, e o histórico fica registrado.

## Operating Context

- Chat: conversa guiada (nome, contato por e-mail ou telefone, mensagem) que termina com a resposta padrão e o protocolo.
- Dashboard: filtros por departamento, prioridade e status; contadores; detalhe da solicitação; mudança de status, departamento e prioridade.
- O departamento retorna ao assinante por fora do sistema (e-mail ou telefone).

## Capabilities and Constraints

- Prioridades: baixa, média, alta, urgente. Status: aberta, em andamento, resolvida. Origem da classificação: IA, contingência, manual.
- Departamentos iniciais: Suporte Técnico, Financeiro, Comercial, Ouvidoria, Atendimento Geral (padrão). São editáveis.
- Mensagem de até 2.000 caracteres; telefone apenas do Brasil.
- Limite de envios no chat e de tentativas de login por IP.
- A classificação pode levar alguns segundos e, com a cota estourada, mais de um minuto.
- O atendente vê somente os seus departamentos; ao transferir uma solicitação, deixa de vê-la.
- Interface em português do Brasil.

## Brand Commitments

O cliente ainda não tem identidade visual. Nome provisório: "Atendimento Inteligente". Nome e cores devem ser fáceis de trocar.

## Evidence on Hand

Não há logo, depoimentos, métricas ou materiais do cliente. Nada disso deve ser inventado. Não há promessa de prazo de resposta.

## Product Principles

1. O assinante nunca perde o que escreveu.
2. Dizer só o que é verdade: registrado, protocolo e departamento; sem prometer prazo.
3. A decisão da equipe prevalece sobre a da IA, e o que veio de contingência fica evidente.
4. O atendente encontra o que é mais urgente sem procurar.

## Accessibility & Inclusion

WCAG 2.1 AA.
