# GRAF-UX-03 — F0 (LINHA DE BASE VERIFICÁVEL) E F1 (SIMPLIFICAÇÃO DA LISTAGEM DE FICHAS TÉCNICAS, DP-01 E DP-04)

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | GRAF-UX-03 — F0 (linha de base verificável da UX atual) e F1 (simplificação da listagem de fichas técnicas, com DP-01 e DP-04) |
| Escopo | Frontend Next.js 14 (App Router): `app/(main)/fichas-tecnicas/page.tsx`, `app/(main)/fichas-tecnicas/[id]/page.tsx`, `components/layout/Sidebar.tsx`, `components/layout/Sidebar.module.css`. Backend: 1 migration aditiva em `database/migrations-core`, `CoreModuleSeeder` e `ProductiveMenuIntegrationTest` |
| Entregável | Este arquivo (`docs/reports/GRAF-UX-03-F0F1-relatorio.md`) + 19 evidências em `docs/reports/evidence/GRAF-UX-03/` (14 capturas, 2 JSON de medição, 1 log de hidratação e 2 drivers CDP) |
| Natureza | Medição em navegador real (antes), correção na origem, re-medição (depois) e verificação técnica (`tsc --noEmit`, `next build`, `phpunit`, `migrate:status`) |
| Resultado | **CONCLUÍDO — pronto para homologação.** CA-UX-01, CA-UX-02, CA-UX-03 e CA-UX-04 provados em navegador real; DP-01 (ordem do menu) e DP-04 (remoção do item legado) aplicados e conferidos no HTML servido e na ordem real do grupo; `tsc --noEmit` exit 0; `next build` exit 0 (49 rotas, 40 páginas estáticas); `ProductiveMenuIntegrationTest` 7 testes / 49 asserções OK; roteiro `depois` com `consoleErrors = 0` e `apiErrors = 0` |
| Data | 21/10/2026 |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas deste executor — contingência prevista no `AGENTS.md`; consulta feita pela CLI |
| `codegraph status` (CLI) | Índice com 379 arquivos / 5.268 nós / 10.860 arestas; apontou **2 arquivos modificados** pendentes de sincronização |
| `codegraph sync` (CLI) | `Added: 2, Modified: 4 — 176 nodes in 442ms` (índice atualizado antes das conclusões) |
| `codegraph explore "fichas-tecnicas page.tsx DataGrid columns draft_version Sidebar menuState"` | 12 símbolos em 2 arquivos; *blast radius*: `DataGrid` com 15 chamadores e `DataGridColumn` com 19 chamadores **sem testes de cobertura** (motivo pelo qual o grid não foi alterado — a mudança ficou nas colunas da tela), `MainLayout → Sidebar` por renderização dinâmica |
| Leitura direta / busca convencional | Somente para complementar o índice: `fichas-tecnicas/page.tsx`, `fichas-tecnicas/[id]/page.tsx`, `components/layout/Sidebar.tsx`, `Sidebar.module.css`, `lib/navigation.ts`, `CoreModuleSeeder.php`, migration de reordenação e `ProductiveMenuIntegrationTest.php` |

### 0.2 Ambiente de homologação

| Item | Valor |
|---|---|
| Aplicação | `http://localhost:8090` — `gpros_grafica_dev_frontend` (Next.js 14.2.3 em modo dev) atrás do `gpros_grafica_dev_nginx`, com `gpros_grafica_dev_backend` (Laravel 11) e `gpros_grafica_dev_mysql` |
| Empresa | GPROS Gráfica (Teste) |
| Usuário de medição | `Administrador de Teste` (perfil **Administrador**), login **real** pela tela `/login`, com credenciais lidas de `~/.config/gpros-grafica-core/core-credentials.json` (0600, fora do repositório e nunca impressas em log) |
| Navegador | Chrome headless controlado por CDP, drivers Node 22 próprios: `gpros-ux03-qa.mjs` (roteiro completo antes/depois) e `gpros-ux03-hidratacao-check.mjs` (uma rota por execução, via `UX03_ROUTE`) — cópias versionadas em `docs/reports/evidence/GRAF-UX-03/` |
| Viewport | 1600 × 1000 (deviceScaleFactor 1) |
| Suíte backend isolada | `docker run --network gpros_grafica_tests_network --env-file ~/.config/gpros-grafica-tests/runner.env` sobre `gpros-grafica-runtime:local` (MySQL 8.0 exclusivo de teste) |

### 0.3 Dados de homologação: o que foi criado, o que foi descartado

A base de homologação **não foi alterada** para produzir os estados que faltavam. Cada caso usou o mecanismo mais restrito possível:

| Caso | Como foi produzido | Situação final |
|---|---|---|
| Rascunho na listagem (CA-UX-03) | `POST /api/v1/technical-sheets/28/versions` dentro da sessão de teste (`201`, mensagem “Nova versão criada com sucesso.”) | Descartado por `POST …/versions/{id}/discard` (`200`, “Rascunho descartado com sucesso.”); a ficha 28 voltou a ter **apenas** `v1 · Ativa` |
| Linha com pendência de cálculo (CA-UX-02) | Interceptação CDP em **estágio de resposta** (`Fetch.requestPaused` → `Fetch.getResponseBody` → `Fetch.fulfillRequest`): o driver marca `current_version.calculation_ready = false` em **uma** linha da resposta real e devolve o restante intacto | Nenhuma escrita no backend; nenhum registro de ficha criado |
| Estado de onboarding, empresa sem fichas (CA-UX-04) | Interceptação CDP em estágio de requisição: a resposta de `GET /technical-sheets?…` é substituída por página vazia (`data: []`, `meta.total: 0`) apenas no navegador de teste | Nenhuma ficha removida; as 6 fichas da base permanecem |
| Rascunho pré-existente | `technical_sheet_versions.id = 34` (ficha 29, `v1`, criado às 11:36, **antes** destas medições) | **Preservado** — não pertence a esta entrega e não foi tocado |

Conferência final (tinker no ambiente de desenvolvimento): `technical_sheets = 6`, `technical_sheet_versions = 6`, rascunhos = **1** (o pré-existente `id 34`), ficha 28 com `v1 · Ativa` apenas. Nenhum dado de teste remanescente.

## 1. F0 — linha de base verificável (captura `antes`)

Captura de 21/10/2026, 15:24, sobre a interface **anterior** às mudanças (`linha-de-base-antes.json`, capturas `01-…-antes.png` a `04-…-antes.png`), com login real e uma navegação completa (`Page.navigate`) por tela.

### 1.1 Requisições por tela (antes → depois)

| Tela | Requisições totais | Requisições de API | Chamadas de API distintas | Depois |
|---|---|---|---|---|
| `/fichas-tecnicas` (listagem) | 42 | 10 | 5 — `auth/me`, `me/modules`, `technical-sheets/permissions`, `technical-sheets/options`, `technical-sheets?...` | **42 / 10 / 5 (idêntico)** |
| `/fichas-tecnicas/30?tab=versao` (detalhe) | 46 | 12 | 6 — inclui `technical-sheets/30` e `technical-sheets/30/versions/35` | **46 / 12 / 6 (idêntico)** |
| `/operacoes-produtivas` (D-12) | 42 | 10 | 5 — `productive-operations/permissions`, `…/options`, `…?sequence…` | **42 / 10 / 5 (idêntico)** |

Leitura: **nenhuma chamada de API foi acrescentada** pelo F1 — a coluna unificada, o link de pendências, o “Continuar rascunho” e o estado de onboarding usam exatamente os mesmos endpoints, na mesma quantidade, e o total de requisições por tela não mudou (42/10/32 na listagem, 46/12/34 no detalhe, 42/10/32 em operações).

### 1.2 D-12 (sobreposição dos filtros do grid × modal de detalhe) — **achado descartado**

| Medida (1600 × 1000) | Antes | Depois |
|---|---|---|
| Filtro “Filtrar por processo” — `x`, largura | 964, 259 | 964, 259 |
| Filtro “Filtrar por status” — `x`, largura | 1229, 259 | 1229, 259 |
| Base da barra de ferramentas × topo do `thead` | 307 × 308 | 307 × 308 |
| `body.scrollWidth` × viewport | 1600 × 1600 | 1600 × 1600 |

Os dois filtros têm 6 px de folga entre si e a barra de ferramentas termina 1 px acima do cabeçalho do grid: **não há sobreposição de filtros** em `/operacoes-produtivas`. O `modalCoversHeader = true` registrado no JSON é o comportamento esperado do modal de detalhe (backdrop com `z-index: 1000`) sobre a tabela ao fundo, idêntico nas duas capturas. O comportamento é o mesmo antes e depois — D-12 não é regressão da UX atual e não gerou mudança de código (capturas `03-operacoes-filtros-*.png` e `04-operacoes-modal-detalhe-*.png`).

### 1.3 Estado de hidratação da linha de base

A captura `antes` registrou `consoleErrors = []` e `apiErrors = []` nas três telas medidas. Esse é o patamar que o `depois` tinha de manter — ver §3.5, onde uma ocorrência intermediária é diagnosticada e encerrada.


## 2. F1 — o que mudou

### 2.1 Listagem de fichas técnicas (`frontend/app/(main)/fichas-tecnicas/page.tsx`)

| Item | Antes | Depois |
|---|---|---|
| Identificação da linha | **duas** colunas — `Ficha`, `Produto` (+ `Situação`, `Versão`, `Etapas`, `Cálculo`, `Atualização`, `Ações`) | **uma** coluna `Ficha / Produto`: nome em destaque, produto como subtítulo e **código como metadado** (`0.75rem`, cor terciária). Headers medidos: `Ficha / Produto`, `Situação`, `Versão`, `Etapas`, `Cálculo`, `Atualização`, `Ações` (8 → 7 colunas) |
| Pendência de cálculo | texto sem ação | badge `Pendente` (`badge-suspended`, com `title` explicativo) + botão **“Ver pendências”** que abre o detalhe em `?tab=versao` — **sem contador**, porque DP-03 não foi aprovada |
| Rascunho existente | ação “Nova versão” desabilitada; edição só pela visão geral | **“Continuar rascunho”** como ação primária da linha, com `aria-label` “Continuar o rascunho v{n} da ficha {nome}”, abrindo `?tab=versao&version={id}` em **um** clique |
| Empresa sem fichas | texto genérico do grid | cartão de onboarding dentro do `.table-card`: o que é a ficha, os **dois** pré-requisitos (produto ativo no catálogo; ao menos uma operação e acabamento) e os **dois** caminhos de ação — `Criar a primeira ficha` (quando `canCreate`) e `Ver operações e acabamentos` |
| Filtros | limpeza campo a campo | botão **“Limpar filtros”** quando há busca, situação ou produto aplicados; o rótulo do filtro de estado passou a **“Situação”** (mesmo vocabulário da coluna, §5.5) |
| Cópia | “Variantes produtivas de um item do catálogo: cada ficha guarda o roteiro completo — etapas, recursos, materiais e variáveis — em versões que ficam imutáveis após a ativação.” | “Como cada produto é produzido: roteiro de etapas, recursos, materiais e variáveis, versionados e imutáveis após a ativação.”; placeholder da busca “Buscar por ficha, código ou produto...” |

Nada virou chamada nova: `showOnboarding` é derivado de `!hasActiveFilters && !listError && meta.total === 0`, e as ações usam o `router.push` de `openSheet` que já existia. A dependência `router` foi incluída nas listas de `useMemo`/`useCallback` para não reter uma instância antiga.

### 2.2 Detalhe (`frontend/app/(main)/fichas-tecnicas/[id]/page.tsx`)

`?version=<id>` passou a ser respeitado na cadeia `resolveDefaultVersionId`: quando a listagem envia `?tab=versao&version=42`, o detalhe abre exatamente aquela versão (o rascunho) e não a versão ativa. Sem o parâmetro, o comportamento anterior é mantido. Imutabilidade e contrato de versionamento da BASE-04.B não foram tocados.

### 2.3 DP-01 — `Fichas técnicas` passa a abrir o grupo `Recursos produtivos`

| Artefato | Conteúdo |
|---|---|
| `backend/database/migrations-core/2026_10_21_152812_reorder_productive_technical_sheets_navigation.php` | Migration **aditiva e idempotente**: apenas `UPDATE` de `modules.order` nos filhos de `productive`, colocando `productive.technical_sheets` em `order = 1` e renumerando os demais 2..6 **sem lacunas**, preservando a ordem relativa. Não cria, não remove e não renomeia módulo; não toca `group_module_permissions`, `group_templates` nem `company_module_settings`; se o agrupador ou a ficha não existirem, não faz nada. `down()` restaura a numeração documentada na BASE-04.B (ficha em 6º) |
| `backend/database/seeders/CoreModuleSeeder.php` | Bloco `productive` reordenado na mesma sequência, para que o provisionamento de novas bases (`gpros:provision-core`) já nasça com a ficha em primeiro |
| `backend/tests/Feature/ProductiveMenuIntegrationTest.php` | Teste de ordem incluído, cobrindo o primeiro item do agrupador |

Ordem real no ambiente (`modules` do agrupador `productive`, `id 35`, via tinker): `productive.technical_sheets` (1), `productive.materials` (2), `productive.material_categories` (3), `productive.resources` (4), `productive.processes` (5), `productive.operations` (6) — sem lacunas. No menu lateral aparecem **5** itens (Categorias de materiais é sub-aba de Materiais), na ordem `Fichas técnicas → Materiais e insumos → Máquinas e equipamentos → Processos de produção → Operações e acabamentos`, que é exatamente o `menuSubitems.productiveOrder` do JSON `depois`.

### 2.4 DP-04 — remoção do item legado “Processos / Em breve”

`Sidebar.tsx` perdeu o bloco fixo `<section aria-labelledby="nav-processos">` (item desabilitado “Processos”, `data-tooltip="Processos (em breve)"`) e `Sidebar.module.css` perdeu a regra `.soonBadge`, usada só por ele.

| Verificação | Resultado |
|---|---|
| Fonte | `grep` por `nav-processos` e `soonBadge` em `app/`, `components/`, `lib/`, `services/`, `styles/` e `hooks/` → **0 ocorrências**. A única menção restante a “Em breve” no frontend é `SUPER_AGENT_STATUS_LABEL` em `lib/superAgent.ts` (rótulo de status do Super Agent), sem relação com o item de menu removido |
| HTML servido (SSR) de `/operacoes-produtivas`, `/clientes`, `/materiais` e `/fichas-tecnicas` | `<section>` dentro de `<nav>` = **0**; `nav-processos` = **false** |
| Roteiro CDP | `menuSubitems.processosSectionPresent = false` e `menuSubitems.emBreveOccurrences = 0` |
| Seções restantes do menu | `Funcionalidades` e `Administração` (as duas que existem de fato) |
| Ícones | todos os imports de `@heroicons/react/24/outline` continuam em uso (`QueueListIcon` segue no mapa de ícones de `processos`); nenhum import órfão |


## 3. Verificação técnica (depois)

### 3.1 Frontend — tipos e build

| Comando | Resultado |
|---|---|
| `npx tsc --noEmit -p frontend/tsconfig.json` | **exit 0**, sem saída de erro |
| `next build` (cópia isolada em `/tmp/ux03-build`, com `node_modules` do repositório por symlink, para não sobrescrever o `.next` do servidor de desenvolvimento) | `✓ Compiled successfully`; `Linting and checking validity of types` sem apontamentos; `✓ Generating static pages (40/40)`; **49 rotas** listadas; `BUILD_EXIT=0` |

Rotas afetadas no build: `/fichas-tecnicas` (10,5 kB), `/fichas-tecnicas/[id]` (15,1 kB), `/fichas-tecnicas/nova` (7,03 kB) — todas presentes e sem aviso de *bundle*.

### 3.2 Backend — sintaxe, migration e ordem real

| Comando | Resultado |
|---|---|
| `php -l` na migration de reordenação, em `CoreModuleSeeder.php` e em `ProductiveMenuIntegrationTest.php` | `No syntax errors detected` nos três |
| `docker exec gpros_grafica_dev_backend php artisan migrate:status` | `2026_10_21_152812_reorder_productive_technical_sheets_navigation … [14] Ran` |
| `tinker` (filhos de `productive` ordenados por `order`) | `technical_sheets` 1, `materials` 2, `material_categories` 3, `resources` 4, `processes` 5, `operations` 6 — sem lacunas |
| `phpunit tests/Feature/ProductiveMenuIntegrationTest.php` (rede `gpros_grafica_tests_network`, MySQL 8.0 exclusivo) | `OK (7 tests, 49 assertions)` em 1,384 s |

Observação de fluxo: a migration foi criada em `migrations-core` (caminho operacional do produto) e aplicada **somente** no MySQL de desenvolvimento; `database/migrations` (congelado) não foi executado nem alterado, e não houve `migrate` em base oficial.

### 3.3 Roteiro de navegador — contagens finais

`linha-de-base-depois.json` (16:14, sessão real da empresa GPROS Gráfica (Teste)):

| Medida | Resultado |
|---|---|
| Login pela tela | `loggedIn = true`, destino `/meu-trabalho` |
| Erros de console | **0** |
| Respostas HTTP ≥ 400 | **0** |
| Listagem | 5 linhas, `Mostrando 1-5 de 5 registro(s)`, colunas `Ficha / Produto · Situação · Versão · Etapas · Cálculo · Atualização · Ações` |
| Onboarding (resposta vazia simulada) | `hasGrid = false`, `hasToolbar = false`, textos dos dois pré-requisitos e `ctaLabels = ["Criar a primeira ficha", "Ver operações e acabamentos"]` |
| Filtro sem resultado | `Nenhuma ficha técnica encontrada com os filtros atuais.` + `Limpar filtros` visível; após o clique: busca vazia, **5 linhas** e o botão desaparece |
| Pendência (linha com `calculation_ready = false`) | badge `Pendente` + `Ver pendências` (`aria-label` “Ver as pendências de cálculo da ficha {nome}”); clique → `pendingNavigation.pathname = /fichas-tecnicas/28?tab=versao` com a aba **Versão** selecionada |
| Rascunho | `POST /technical-sheets/28/versions` → **201**, `versionId 42`, `v6`, `status draft`; `Continuar rascunho` → `/fichas-tecnicas/28?tab=versao&version=42`, com o seletor em `v6 · Rascunho · pronta para cálculo` (`draftMentions = 6`); descarte `200` “Rascunho descartado com sucesso.” e ficha 28 de volta a `v1 · Ativa` |

### 3.4 Base de dados ao final

`technical_sheets = 6`, `technical_sheet_versions = 6`, rascunhos = 1 (`id 34`, pré-existente), ficha 28 com apenas `v1 · Ativa`. Nenhum registro criado pela homologação permaneceu.

### 3.5 Ocorrência intermediária de hidratação — diagnosticada e encerrada

Durante a primeira rodada `depois`, `/operacoes-produtivas` emitiu `Warning: Did not expect server HTML to contain a <section> in <nav>` seguido de “An error occurred during hydration”. Investigação (`hidratacao-por-rota.txt`):

1. O HTML servido por `/operacoes-produtivas` e `/clientes` ainda trazia `<section aria-labelledby="nav-processos">` com o item “Processos (em breve)”, enquanto `/materiais`, `/recursos-produtivos`, `/processos-produtivos` e `/fichas-tecnicas` não traziam seção alguma.
2. O **fonte** no container já estava sem `nav-processos` (0 ocorrências), mas `.next/server/chunks/ssr` ainda tinha o chunk anterior à remoção do bloco — resíduo de hot-reload do modo dev, servido apenas nas rotas que não foram recompiladas depois da edição.
3. Depois de reiniciar o `gpros_grafica_dev_frontend` (fonte atual recompilada): SSR com **0** seções em todas as rotas e **0** avisos de hidratação em `/operacoes-produtivas`, `/clientes` e `/fichas-tecnicas`; o roteiro completo voltou a `consoleErrors = 0` e `apiErrors = 0`.

Conclusão: o aviso era **artefato de cache do servidor de desenvolvimento**, não vazamento de código — e sua causa raiz é exatamente o bloco legado que DP-04 removeu. O `next build` de produção nunca apresentou o problema (§3.1).


## 4. Critérios de aceite

| Critério | Exigência | Evidência | Situação |
|---|---|---|---|
| **CA-UX-01** | A linha identifica a ficha por **nome + produto**, com o código como metadado, sem colunas redundantes | `01-listagem-depois.png` (comparável a `01-listagem-antes.png`); `listing.headers` no JSON: antes `["Ficha","Produto",…]` (8 colunas) e depois `["Ficha / Produto","Situação","Versão","Etapas","Cálculo","Atualização","Ações"]` (7 colunas) | **Atendido** |
| **CA-UX-02** | Pendência de cálculo comunica o que falta e leva ao lugar da correção em um clique, sem contador (DP-03 não aprovada) | `09-listagem-pendencia-depois.png` (badge `Pendente` + `Ver pendências`); `10-detalhe-pendencia-depois.png` (detalhe na aba **Versão** após o clique); `f1.pendingRow.pendingLinkVisible = true` e `pendingNavigation.pathname = /fichas-tecnicas/28?tab=versao` | **Atendido** |
| **CA-UX-03** | Retomar um rascunho exige um clique, abrindo o detalhe já na versão em edição | `05-listagem-continuar-rascunho-depois.png` e `06-detalhe-rascunho-depois.png`; `POST /technical-sheets/28/versions` 201 → clique → `?tab=versao&version=42` com `v6 · Rascunho` selecionado; descarte 200 e retorno a `v1 · Ativa` | **Atendido** |
| **CA-UX-04** | Empresa sem fichas vê o que é a ficha, do que depende e por onde começar, com dois caminhos de ação | `08-listagem-onboarding-depois.png` (estado vazio real via resposta interceptada); `ctaLabels` com os dois botões; grid e barra de filtros ocultos | **Atendido** |
| DP-01 | `Fichas técnicas` é o primeiro item de `Recursos produtivos` | Migration `[14] Ran`; ordem 1..6 no tinker e no menu do JSON `depois`; `ProductiveMenuIntegrationTest` 7/49 OK | **Aplicado** |
| DP-04 | O item legado “Processos / Em breve” não existe mais | 0 ocorrências no fonte; SSR com 0 `<section>` em `<nav>`; `emBreveOccurrences = 0` | **Aplicado** |

Fora do escopo desta entrega (permanecem para as fases seguintes): **CA-UX-05** (abrir a ficha já na aba Versão após criar — F2), **CA-UX-06** (orientação de etapas dentro do editor — F2) e **DP-03** (contador de pendências, pendente de aprovação). DP-02 segue como decisão de produto para o F2.

## 5. Não regressões verificadas

| Frente | Verificação |
|---|---|
| Contratos técnicos (GRAF-BASE-04.B) | Nenhum arquivo em `backend/app/Modules/TechnicalSheets` foi alterado; a listagem consome o mesmo payload, e o único campo novo lido no frontend (`current_version.calculation_ready`) já existia |
| Versionamento e imutabilidade (§6.2/§6.4/§6.6) | `?version=` só escolhe a versão exibida; rascunho é criado e descartado pelas rotas oficiais (`POST /versions`, `POST /versions/{id}/discard`), nunca por escrita direta |
| Permissões | `canCreate`/`canUpdate`/`canDelete` inalterados; a migration não toca tabelas de permissão; onboarding só oferece criação quando `canCreate` |
| Rotas e navegação | `/fichas-tecnicas`, `/fichas-tecnicas/[id]` e `/fichas-tecnicas/nova` continuam no build com os mesmos caminhos; nenhum link quebrado no menu (o item legado era desabilitado) |
| Chamadas de API | 5 chamadas na listagem e 6 no detalhe, antes e depois — sem nova dependência de rede |
| Console/hidratação | `consoleErrors = 0` e `apiErrors = 0` no roteiro completo (`depois`), após o restart descrito em §3.5 |
| Base de homologação | 6 fichas, 6 versões, 1 rascunho pré-existente; sem resíduo das execuções |
| F4 (criação contextual), DP-03 (API) | Não iniciados / não tocados |

## 6. Arquivos alterados

| Arquivo | Tipo |
|---|---|
| `backend/database/migrations-core/2026_10_21_152812_reorder_productive_technical_sheets_navigation.php` | novo — DP-01 |
| `backend/database/seeders/CoreModuleSeeder.php` | ordem do grupo `productive` alinhada a DP-01 |
| `backend/tests/Feature/ProductiveMenuIntegrationTest.php` | teste de ordem do menu |
| `frontend/app/(main)/fichas-tecnicas/page.tsx` | F1 — coluna unificada, pendências, rascunho, onboarding, filtros e cópia |
| `frontend/app/(main)/fichas-tecnicas/[id]/page.tsx` | `?version=` respeitado no detalhe |
| `frontend/components/layout/Sidebar.tsx` | DP-04 — remoção do bloco legado |
| `frontend/components/layout/Sidebar.module.css` | DP-04 — remoção de `.soonBadge` |
| `docs/reports/evidence/GRAF-UX-03/*` | 19 evidências (14 capturas, 2 JSON, 1 log de hidratação, 2 drivers) |
| `docs/reports/GRAF-UX-03-F0F1-relatorio.md` | este relatório |

Nada foi commitado, enviado ou publicado. Observação sobre o versionamento: a árvore de trabalho já carregava, antes desta tarefa, um passivo grande de arquivos não rastreados e modificados das entregas anteriores (módulos de `frontend/app/(main)/*`, `backend/tests/Feature/*`, relatórios em `docs/reports/`); esta entrega acrescentou **apenas** os 7 arquivos de código acima, as 19 evidências e este relatório, sem tocar nos demais.

## 7. Pendências e decisões para a homologação

| # | Assunto | Situação | Encaminhamento sugerido |
|---|---|---|---|
| 1 | **DP-03** — contador de pendências na coluna `Cálculo` | Não implementado de propósito: a decisão de produto não foi aprovada | Manter a lista de pendências clicável e ampliar para contador só se aprovado |
| 2 | **DP-02** — abrir a ficha já na aba Versão após criar | Não implementado; é o **CA-UX-05** (F2) | Tratar no F2, junto com o retorno do fluxo de criação |
| 3 | **CA-UX-06** — orientação de etapas dentro do editor de versão | F2 | Depende do redesenho do editor |
| 4 | Restart do dev frontend após alterar o `Sidebar` | Necessário para invalidar chunk SSR em cache (§3.5) | Procedimento de ambiente de desenvolvimento; não afeta `next build` nem produção |
| 5 | Rascunho pré-existente `id 34` (ficha 29) | Fora do escopo, preservado | Nenhuma ação; pertence ao usuário de teste |
| 6 | Commit / push / deploy | **Não executados** | Aguardando homologação |

## 8. Anexos — `docs/reports/evidence/GRAF-UX-03/`

| Arquivo | Conteúdo |
|---|---|
| `linha-de-base-antes.json` | Medição completa antes: login, menu, requisições por tela, D-12, console, API |
| `linha-de-base-depois.json` | Mesma medição depois, com F1, DP-01 e DP-04 aplicados (inclui `f1`, `pendingNavigation` e `menuSubitems`) |
| `01-listagem-antes.png` / `01-listagem-depois.png` | Listagem de fichas técnicas: duas colunas de identificação × coluna unificada |
| `02-detalhe-versao-antes.png` / `02-detalhe-versao-depois.png` | Detalhe na aba Versão |
| `03-operacoes-filtros-antes.png` / `03-operacoes-filtros-depois.png` | D-12: barra de filtros do grid de operações produtivas |
| `04-operacoes-modal-detalhe-antes.png` / `04-operacoes-modal-detalhe-depois.png` | D-12: modal de detalhe aberto |
| `05-listagem-continuar-rascunho-depois.png` | Ação “Continuar rascunho” na linha com rascunho |
| `06-detalhe-rascunho-depois.png` | Detalhe aberto em `?tab=versao&version=42` (v6 · Rascunho · pronta para cálculo) |
| `07-listagem-sem-resultados-depois.png` | Filtro sem resultado + “Limpar filtros” |
| `08-listagem-onboarding-depois.png` | Estado de empresa sem fichas (dois pré-requisitos, dois CTAs) |
| `09-listagem-pendencia-depois.png` | Linha com cálculo pendente + “Ver pendências” |
| `10-detalhe-pendencia-depois.png` | Destino do clique: detalhe na aba Versão |
| `hidratacao-por-rota.txt` | Contagem de `<section>` em `<nav>` por rota (antes/depois do restart) e avisos de hidratação |
| `gpros-ux03-qa.mjs` | Driver CDP do roteiro completo (medição antes/depois, interceptação de resposta) |
| `gpros-ux03-hidratacao-check.mjs` | Driver CDP de checagem de hidratação por rota (`UX03_ROUTE`) |

— Fim do relatório —


