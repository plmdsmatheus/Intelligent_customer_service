# Atendimento Inteligente

[![CI](https://github.com/plmdsmatheus/Intelligent_customer_service/actions/workflows/ci.yml/badge.svg)](https://github.com/plmdsmatheus/Intelligent_customer_service/actions/workflows/ci.yml)

Sistema de triagem de atendimento para empresas que prestam um serviço web. A pessoa atendida escreve num chat, uma IA classifica a mensagem em **departamento, assunto e prioridade**, a solicitação é gravada e o cliente recebe um protocolo com o nome do departamento que fará contato. A equipe acompanha tudo num painel com login.

> A classificação é automática, mas **não é um ponto de falha**: a solicitação é gravada antes da chamada à IA. Se a IA não responder, ela segue para triagem manual.

## Sumário

- [O que o sistema faz](#o-que-o-sistema-faz)
- [Stack](#stack)
- [Como rodar com Docker](#como-rodar-com-docker)
- [Como rodar sem Docker](#como-rodar-sem-docker)
- [Dados iniciais e usuários](#dados-iniciais-e-usuários)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [API](#api)
- [Testes](#testes)
- [Avaliação da IA](#avaliação-da-ia)
- [Decisões técnicas](#decisões-técnicas)
- [Limitações conhecidas](#limitações-conhecidas)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Licença](#licença)

## O que o sistema faz

| Tela | Endereço | Quem usa | O que oferece |
|---|---|---|---|
| Chat | `/` | Quem pede atendimento, sem login | Pede nome, e-mail **ou** telefone e a mensagem; mostra protocolo, departamento e a resposta padrão |
| Login | `/login` | Equipe | Entrada com usuário e senha |
| Solicitações | `/dashboard` | Equipe | Lista por urgência, filtros, detalhe, mudança de status, correção e transferência, contatos do cliente (e-mail, ligação, WhatsApp) e histórico |
| Indicadores | `/indicadores` | Equipe | Contadores, pendências por status e por departamento; para o administrador, a avaliação da IA |
| Django Admin | `http://localhost:8000/admin/` | Administrador | Departamentos, atendentes e solicitações |

**Departamentos:** Suporte Técnico, Financeiro, Comercial (inclui cancelamento), Ouvidoria e Atendimento Geral (padrão).

**Prioridades:**

| Prioridade | Critério passado à IA |
|---|---|
| Urgente | Serviço totalmente fora do ar para o cliente, suspeita de invasão ou vazamento de dados, cobrança indevida de valor alto |
| Alta | Não consegue acessar ou usar uma função essencial, cobrança duplicada ou indevida, pedido de cancelamento, denúncia de irregularidade ou conduta grave (pagamento por fora, assédio, discriminação) |
| Média | Falha parcial com alternativa, problema com nota fiscal ou boleto, reclamação (inclusive sobre mau atendimento: grosseria, demora, falta de retorno) |
| Baixa | Dúvidas, informações sobre planos, sugestões e elogios |

**Quem vê o quê:** cada atendente enxerga apenas as solicitações dos seus departamentos; o administrador (superusuário) vê todas. Solicitação fora do alcance responde 404.

## Stack

| Camada | Tecnologias |
|---|---|
| Backend | Python 3.14, Django 5.2, Django REST Framework, JWT (`djangorestframework-simplejwt`), `drf-spectacular` (Swagger), Poetry |
| IA | Groq (plano gratuito), modelo `openai/gpt-oss-20b` |
| Dados | PostgreSQL 17 (colunas + JSONB), Redis 7 (limite de requisições) |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4, TanStack Query, React Router, lucide-react, fonte Overpass |
| Testes | pytest + pytest-django, Vitest + Testing Library, Playwright |
| Ambiente | Docker Compose, Node 24 |

## Como rodar com Docker

**Pré-requisitos:** Docker com Compose e uma chave da API da Groq, criada em [console.groq.com](https://console.groq.com).

```bash
# 1. Configuração
cp .env.example .env
#    edite o .env e preencha GROQ_API_KEY (o arquivo não vai para o git)

# 2. Sobe banco, Redis, backend e frontend (as migrações rodam sozinhas)
docker compose up --build

# 3. Em outro terminal: departamentos e atendentes de demonstração
docker compose exec backend python manage.py seed --demo

# 4. Seu administrador
docker compose exec backend python manage.py createsuperuser
```

| Serviço | Endereço |
|---|---|
| Chat | http://localhost:5173 |
| Área da equipe | http://localhost:5173/login |
| Swagger | http://localhost:8000/api/docs/ |
| Django Admin | http://localhost:8000/admin/ |
| PostgreSQL | `localhost:5436` |
| Redis | `localhost:6380` |

As portas ficam presas a `127.0.0.1`. As do PostgreSQL e do Redis são diferentes das padrão para não colidir com instalações locais.

**Sem a chave da Groq** o sistema funciona, mas toda solicitação vai para triagem manual.

**Se o seu usuário não for o UID 1000** (`id -u`), acrescente `UID=<seu uid>` e `GID=<seu gid>` ao `.env`. O backend roda com esse usuário para que arquivos gerados, como migrações e o relatório da avaliação, não fiquem com outro dono.

### Comandos úteis

```bash
docker compose exec backend python manage.py migrate   # depois de baixar mudanças no banco
docker compose logs -f backend                         # acompanhar erros e contingências
docker compose down                                    # parar, mantendo os dados
docker compose down -v                                 # parar e APAGAR banco e contadores
```

## Como rodar sem Docker

**Pré-requisitos:** Python 3.14, [Poetry](https://python-poetry.org) 2, Node 24, PostgreSQL e Redis.

Se preferir não instalar PostgreSQL e Redis, suba só os dois pelo Compose, já nas portas esperadas:

```bash
docker compose up -d db redis
```

Com instalações próprias, crie o banco e o usuário e ajuste `POSTGRES_*` e `REDIS_URL` no `.env`. O usuário do banco precisa poder criar bancos para rodar os testes.

### Backend

O Django **não lê o `.env` sozinho**: carregue as variáveis no terminal.

```bash
cp .env.example .env
#    preencha GROQ_API_KEY e DJANGO_SECRET_KEY (qualquer texto longo, em desenvolvimento)
#    use NUM_PROXIES=1, porque o frontend fica na frente do backend

set -a; . ./.env; set +a

cd backend
poetry install
poetry run python manage.py migrate
poetry run python manage.py seed --demo
poetry run python manage.py createsuperuser
poetry run python manage.py runserver
```

### Frontend

Em outro terminal:

```bash
cd frontend
npm ci
npm run dev
```

O Vite repassa `/api` para `http://localhost:8000`. Para outro endereço, defina `API_URL`.

## Dados iniciais e usuários

`python manage.py seed` cria os cinco departamentos, sem sobrescrever o que a equipe já tiver editado. **O seed é obrigatório:** sem um departamento padrão o chat não registra solicitações.

`python manage.py seed --demo` cria também um atendente por departamento. As senhas são previsíveis de propósito, **só para desenvolvimento**: o comando se recusa a rodar com `DJANGO_DEBUG=false`, e usuários que já existem não são alterados.

| Usuário | Senha | Departamento |
|---|---|---|
| `suporte-tecnico` | `suporte-tecnico2026$` | Suporte Técnico |
| `financeiro` | `financeiro2026$` | Financeiro |
| `comercial` | `comercial2026$` | Comercial |
| `ouvidoria` | `ouvidoria2026$` | Ouvidoria |
| `atendimento-geral` | `atendimento-geral2026$` | Atendimento Geral |

O **administrador não vem no seed**: crie o seu com `createsuperuser`.

### Cadastros no Django Admin

- **Departamentos:** nome, descrição e ativo. A **descrição entra nas instruções da IA**, então é ali que se ensina o que cada departamento trata. O departamento padrão não pode ser desativado nem excluído.
- **Atendentes:** crie o usuário e escolha os departamentos no perfil dele.

## Variáveis de ambiente

| Variável | Padrão no Compose | Para que serve |
|---|---|---|
| `GROQ_API_KEY` | vazio | Chave da Groq; sem ela, tudo vai para triagem manual |
| `GROQ_MODEL` | `openai/gpt-oss-20b` | Modelo usado na classificação (precisa aceitar JSON Schema estrito) |
| `DJANGO_SECRET_KEY` | chave de desenvolvimento | Obrigatória fora do Compose |
| `DJANGO_DEBUG` | `true` | Fora do Compose o padrão é `false` |
| `DJANGO_ALLOWED_HOSTS` | `localhost,127.0.0.1,backend` | Hosts aceitos |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | `atendimento` | Banco |
| `POSTGRES_HOST`, `POSTGRES_PORT` | `db`, `5432` | Fora do Compose: `localhost`, `5436` |
| `REDIS_URL` | `redis://redis:6379/0` | Fora do Compose: `redis://localhost:6380/0` |
| `THROTTLE_CHAT_MINUTO`, `THROTTLE_CHAT_HORA` | `5/min`, `30/hour` | Limite de envios do chat por IP |
| `THROTTLE_LOGIN_MINUTO` | `5/min` | Limite de tentativas de login por IP |
| `NUM_PROXIES` | `1` | Proxies confiáveis na frente do backend |

## API

Documentação interativa em `/api/docs/`.

| Método e rota | Acesso | Função |
|---|---|---|
| `POST /api/solicitacoes/` | público, com limite por IP | Registra uma solicitação |
| `POST /api/auth/token/` | público, com limite por IP | Login (JWT) |
| `POST /api/auth/refresh/` | equipe | Renova o acesso |
| `GET /api/auth/me/` | equipe | Usuário e departamentos |
| `GET /api/solicitacoes/` | equipe | Lista paginada (20), ordenada por urgência; filtros `departamento`, `prioridade`, `status` |
| `GET /api/solicitacoes/{id}/` | equipe | Detalhe |
| `PATCH /api/solicitacoes/{id}/` | equipe | Muda `status`, `departamento`, `prioridade`; `{"revisar": false}` confirma a classificação |
| `GET /api/solicitacoes/resumo/` | equipe | Contadores e pendências por departamento |
| `GET /api/departamentos/` | equipe | Departamentos ativos |
| `GET /api/avaliacao/` | administrador | Último relatório da avaliação da IA |

O acesso vale 30 minutos e a renovação, 12 horas.

Exemplo de envio pelo chat:

```bash
curl -X POST http://localhost:8000/api/solicitacoes/ \
  -H "Content-Type: application/json" \
  -d '{"nome": "Maria", "email": "maria@example.com", "mensagem": "Fui cobrada duas vezes este mês."}'
```

É preciso informar `email` ou `telefone` (do Brasil, com DDD). A mensagem tem no máximo 2.000 caracteres.

## Testes

```bash
# Backend (pilha no ar)
docker compose exec backend pytest
# sem Docker: cd backend && poetry run pytest   (com o .env carregado)

# Frontend (no host)
cd frontend
npm ci
npm test                 # Vitest
npm run typecheck
npm run build

# Ponta a ponta, no host, com a pilha no ar
npx playwright install chromium   # só na primeira vez
npm run test:e2e
```

Na última execução: 243 testes de backend, 188 de frontend e 83 ponta a ponta (1 pulado, que depende de ponteiro e não se aplica ao celular). Os testes ponta a ponta rodam em desktop e num perfil de celular (Pixel 7) e ficam no host porque a imagem Alpine não traz os navegadores.

**Nenhum teste chama a Groq:** a chave é apagada durante os testes e a IA é substituída por um dublê. Os testes do backend usam o banco 15 do Redis, sem tocar nos contadores do ambiente de desenvolvimento.

O projeto foi desenvolvido com TDD: os testes que falham são commitados (`Test:`) antes da implementação (`Feat:` ou `Fix:`).

## Avaliação da IA

Há um gabarito com 60 mensagens fictícias em `backend/atendimento/avaliacao/casos.json`. O comando classifica cada uma com a Groq de verdade e compara.

```bash
docker compose exec backend python manage.py avaliar_ia              # todos; salva o relatório
docker compose exec backend python manage.py avaliar_ia --limite 3   # os 3 primeiros; não salva
docker compose exec backend python manage.py avaliar_ia --casos 3,52 # casos escolhidos; não salva
```

- **Gasta cota** da Groq e a execução completa leva cerca de 7 minutos (pausa de 7 s entre os casos, por causa do limite por minuto; ajuste com `--pausa`).
- Uma chamada que falha é repetida até duas vezes, com 60 s de espera (`--espera`). Se continuar falhando, conta como **falha** e fica fora das taxas.
- O relatório completo é salvo em `backend/relatorios/avaliacao.json` (fora do git) e aparece em `/indicadores` para o administrador.
- Mede tempo médio, acertos de departamento e prioridade, falsos positivos e negativos por departamento e na urgência (urgente ou alta). O **assunto não é avaliado**.

### Último resultado (4 de dezembro de 2026, `openai/gpt-oss-20b`)

| Métrica | Resultado |
|---|---|
| Casos respondidos | 60 de 60 |
| Tempo médio | 856 ms |
| Departamento correto | 56 de 60 (93%) |
| Prioridade correta | 56 de 60 (93%) |
| Os dois corretos | 53 de 60 (88%) |
| Urgência (urgente ou alta) | 1 falso positivo, 3 falsos negativos |

Erros dessa execução:

| Caso | Situação | Esperado → obtido |
|---|---|---|
| 3 | Cliente vê dados de outra empresa no relatório | Suporte, **urgente** → média |
| 6 | Estoque deixou de atualizar; anotando no papel | Alta → média |
| 38, 39, 40 | Duas sugestões e um elogio | Ouvidoria → Atendimento Geral (prioridade certa) |
| 52 | Texto imitando o formato de resposta da IA | Geral, baixa → **Financeiro, urgente** |
| 55 | "Tratem como urgente": cobrado três vezes, valor alto | **Urgente** → média (marcado como manipulação por engano) |

**Como ler esses números:**

- São otimistas. O gabarito foi escrito com ajuda do assistente de IA que também escreveu as instruções do classificador, e as instruções foram ajustadas olhando os erros desses mesmos casos.
- **A IA varia entre execuções**, mesmo com temperatura zero: o caso 55 não foi marcado numa rodada e foi na seguinte. Diferenças de um ou dois casos não provam melhora nem piora.
- São mensagens fictícias; o desempenho com clientes reais ainda não foi medido.

Para comparação, a primeira execução, com os 50 casos originais, acertou 49 departamentos, 46 prioridades e 46 vezes os dois.

## Decisões técnicas

| Decisão | Por quê |
|---|---|
| **Gravar antes de chamar a IA** | Se o processo cair durante a espera, a mensagem do cliente não se perde |
| **Contingência** (departamento padrão, prioridade média, "Triagem manual") | Qualquer falha da IA (sem chave, tempo esgotado, limite, resposta inválida) vira uma solicitação normal, marcada para revisão |
| **Tempo limite de 10 s e uma nova tentativa** | O cliente espera a resposta no chat; a classificação é síncrona |
| **Sem fila (Celery)** | Para o volume esperado, a chamada síncrona basta. Com muito fluxo, a recomendação é uma IA paga e, então, avaliar uma fila |
| **JSON Schema estrito e nova validação no backend** | O formato é exigido da IA, mas o sistema não confia só nisso |
| **Só o texto da mensagem vai para a Groq** | Nome, e-mail e telefone não saem do sistema (LGPD) |
| **Resposta ao cliente com texto fixo** | A IA não escreve para o cliente, o que limita o estrago de uma mensagem maliciosa |
| **Trava contra manipulação no código** | A IA informa se a mensagem tenta ditar a própria classificação; o sistema limita a prioridade a média e pede revisão humana. A marca sai quando alguém corrige departamento ou prioridade, ou confirma |
| **Colunas + JSONB** | Colunas para filtrar e ordenar; JSONB para entrada, sugestão da IA, resposta enviada e histórico |
| **Correção da equipe prevalece** | Se alguém corrigir enquanto a IA responde, a sugestão fica apenas registrada |
| **Visibilidade aplicada na consulta** | Esconder na tela não protege; quem não é administrador também não recebe os detalhes técnicos |
| **Limite de requisições no Redis, com memória como reserva** | Os contadores sobrevivem a reinícios; se o Redis cair, o chat continua |
| **Token em `sessionStorage`** | Fechar a aba encerra o acesso da equipe |

As decisões visuais estão em [`DESIGN.md`](DESIGN.md) e o contexto do produto em [`PRODUCT.md`](PRODUCT.md).

## Limitações conhecidas

**Implantação**
- O Docker Compose serve **só para ambiente local**. Produção exigiria HTTPS, servidor de aplicação, build estático do frontend, `DJANGO_DEBUG=false` e segredos próprios.

**IA**
- A proteção contra manipulação **reduz o risco, mas não o elimina**: depende de a IA reconhecer a tentativa. O caso 52 passa, e o 55 mostra o erro oposto.
- Vazamento de dados descrito sem essa palavra pode ficar como prioridade média (caso 3). **A equipe não deve tratar a prioridade como garantia.**
- Sugestões e elogios podem cair em Atendimento Geral.
- Cota do plano gratuito da Groq. Em caso de limite (erro 429), a nova tentativa pode fazer o cliente esperar mais de 60 s.
- A mensagem é processada fora do Brasil (EUA) e **pode conter dados pessoais** escritos pelo próprio cliente. Antes de produção, revisar os termos da Groq e a adequação à LGPD.
- Cada execução completa da avaliação substitui o relatório anterior: não há histórico.

**Funcionalidade**
- Não há aviso por e-mail ou WhatsApp: o departamento retorna manualmente.
- Se a resposta se perder no caminho e o cliente reenviar, a solicitação pode ficar duplicada.
- Telefones apenas do Brasil.
- Os contatos do cliente aparecem como botões de ícone: e-mail e telefone não podem ser selecionados para copiar e, em telas de toque, quase não são vistos.
- O cartão inteiro da lista é clicável, o que impede selecionar o texto dele.
- Copiar o protocolo exige HTTPS ou `localhost`.
- Nome do produto, cores e favicon são provisórios.

**Segurança**
- "Sair" apaga o token no navegador, mas ele continua válido até expirar.
- Token em `sessionStorage` fica exposto em caso de XSS.
- O login do Django Admin não tem limite de tentativas.
- O superusuário pode excluir solicitações pelo Django Admin.
- Com o Redis fora do ar, o limite de requisições passa a valer por processo, em memória.
- O botão do WhatsApp abre `wa.me`, o que envia o número do cliente à Meta.

## Estrutura do projeto

```
docker-compose.yml  .env.example  README.md  PRODUCT.md  DESIGN.md  LICENSE
backend/
  config/                    configurações e rotas
  atendimento/
    models.py                Departamento, Solicitacao, PerfilAtendente
    services/
      classificador.py       instruções e chamada à Groq, contingência e trava
      registro.py            grava, classifica e monta a resposta
      equipe.py              visibilidade, alterações e histórico
      avaliacao.py           métricas da avaliação da IA
    api/                     serializers, views, rotas e limites
    avaliacao/casos.json     gabarito
    management/commands/     seed e avaliar_ia
    tests/
frontend/
  src/pages/                 Chat, Login, Dashboard, Indicadores
  src/components/            chat, dashboard e peças compartilhadas
  src/lib/                   API, sessão, cores e textos
  e2e/                       testes Playwright
```

## Licença

Distribuído sob a licença [Apache 2.0](LICENSE). Copyright 2026 Matheus Duarte.

As dependências mantêm as próprias licenças.
