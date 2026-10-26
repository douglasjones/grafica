# GRAF-UI-02.1 — Hierarquia visual, densidade e estados vazios em “Meu Trabalho”

**Produto/repositório:** GPROS Gráfica — `<repo>`
**SPEC:** GRAF-UI-02.1 — refino da página `/meu-trabalho` (hierarquia, densidade e estados vazios), sem novos módulos, sem alteração de backend e sem novas dependências
**Ambiente de validação:** Next.js em `http://127.0.0.1:8090` + Chrome headless controlado por CDP (driver próprio `/tmp/gpros-ui-qa/gpros-ui-021.mjs`, Node 22) · sessão real de `Administrador de Teste` na empresa `GPROS Gráfica (Teste)`
**Data:** 20/10/2026 · **Idioma:** português do Brasil (pt-BR)
**Branch / HEAD:** `main` / `49f17ee` — **inalterados** (nenhum commit, push ou `git add`)
**Natureza das ações:** 2 arquivos da página (`page.tsx`, `page.module.css`) + 2 arquivos compartilhados de feedback (`EmptyState.tsx`, `Feedback.module.css`). Nenhum arquivo de backend, rota, contrato, migration, seeder ou dependência foi alterado.
**Tratamento de informação sensível:** credenciais de teste foram lidas de `~/.config/gpros-grafica-core/core-credentials.json` (fora do repositório) e **não** constam neste documento.

---

## 0. Controle do documento — contingência obrigatória sobre o CodeGraph

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas desta sessão — contingência registrada conforme `AGENTS.md` |
| CLI aplicada | `codegraph` 1.4.1 (Node 22) |
| Sincronização | `codegraph sync` executado antes das consultas: `● Modified: 3 — 57 nodes in 248ms` |
| Consulta realizada | `codegraph explore "MeuTrabalhoPage EmptyState collectMenuShortcuts"` |
| Retorno usado | 28 símbolos em 5 arquivos; raio de impacto: `EmptyState` (1 chamador — `app/(main)/meu-trabalho/page.tsx`), `collectMenuShortcuts` (2 chamadores — mesma página), `MenuItem` (21 chamadores); **nenhum teste de cobertura** encontrado para os símbolos |
| Limite do índice | O CodeGraph não indexa CSS Modules compilados pelo Next. A prova de classes, medidas e alinhamento foi obtida no **DOM/CSSOM do navegador**, não pelo índice |

**Ferramentas do CodeGraph utilizadas:** `codegraph sync` (1 execução) e `codegraph explore` via CLI (1 consulta). Leitura direta, `grep` e comandos de terminal foram usados apenas para complementar CSS, build e medições.

---

## 1. Objetivo, escopo e limites

**Objetivo:** aplicar as 5 melhorias aprovadas de GRAF-UI-02.1 na página `/meu-trabalho`, reduzindo redundância de informação, criando hierarquia entre os blocos (pendências, atividades e processos) e tornando os estados vazios informativos — preservando a identidade visual do produto, a navegação do shell e o comportamento responsivo.

| Restrição | Situação nesta execução |
|---|---|
| Não alterar backend, rotas, contratos ou migrations | ✅ `backend/` intocado |
| Não criar/alterar módulos funcionais | ✅ nenhum módulo criado ou alterado |
| Não alterar dados/seeders | ✅ nenhum seeder executado ou modificado |
| Não adicionar dependências | ✅ `package.json` inalterado (ícones usam `@heroicons/react`, já instalado) |
| Preservar a API do componente compartilhado `EmptyState` | ✅ `title` e `icon` são **opcionais**; sem eles o componente renderiza exatamente como antes |
| Não realizar commit/push | ✅ HEAD permanece `49f17ee` em `main` |
| Não iniciar GRAF-UI-02.2 | ✅ nenhuma tela além de `/meu-trabalho` foi tocada |

**Fora do escopo (registrado em §7):** dados reais de pendências/atividades (não existe fonte na API hoje), unificação de `/dashboard` e revisão do contador de atalhos administrativos.

---

## 2. Ambiente e método

| Item | Detalhe |
|---|---|
| Aplicação | Next.js (App Router) em `http://127.0.0.1:8090`; API Laravel em `/api/v1` |
| Autenticação | Login **real** pela tela `/login` (`#email` + `#password` + submit), sessão de `Administrador de Teste` na empresa `GPROS Gráfica (Teste)` — sem mock |
| Driver de UI | Chrome headless via **CDP** (`/tmp/gpros-ui-qa/gpros-ui-021.mjs`) — o repositório **não** possui Playwright/Cypress |
| Medições | `getBoundingClientRect()`, `getComputedStyle()`, `elementFromPoint()`, `document.documentElement.scrollWidth/clientWidth`, contagem de nós por seletor de classe |
| Viewports | 1440×900, 1280×800, 1024×800, 768×900, 390×844 |
| Cenário adicional | `GET /api/v1/me/modules` interceptado via **CDP Fetch** retornando `{ "data": [] }` para exercitar “sem funcionalidades” sem alterar dados |
| Evidências | capturas em `/tmp/gpros-ui-qa/g21-*.png` e medições em `/tmp/gpros-ui-qa/g21-out.json` (temporárias, fora do repositório) |


---

## 3. Melhorias implementadas

### M1 — Remoção dos cartões-resumo redundantes
Os três cartões de resumo do topo (`summaryGrid`: identificação da empresa/CNPJ, perfil de acesso e total de funcionalidades liberadas) repetiam dados já visíveis no cabeçalho, no menu lateral e no próprio bloco de Processos. Foram removidos do markup e do CSS, junto com os imports `Card`, `formatCnpj` e `resolveRoleLabel`, que existiam apenas para alimentá-los.

**Efeito:** a página começa no conteúdo operacional; o primeiro elemento após o cabeçalho passa a ser “Pendências”.

### M2 — Empresa ativa explícita no subtítulo
O subtítulo do `PageHeader` passou a informar a empresa ativa, com fallback seguro:

```tsx
const resolveCompanyName = (name?: string | null): string =>
  name && name.trim() ? name.trim() : 'não informada';
```

```tsx
subtitle={`Olá, ${resolveUserName(user)}. Empresa ativa: ${resolveCompanyName(company?.name)}. Este é o seu ponto de partida no GPROS Gráfica.`}
```

**Efeito:** a informação de contexto que estava em um cartão passa a ocupar uma linha de texto, sem custo de layout.

### M3 — Nova composição: Pendências em largura total, Atividades e Processos em duas colunas

```tsx
<section className={styles.section} aria-labelledby="meu-trabalho-pendencias"> … </section>

<div className={styles.columnGrid}>
  <section className={styles.section} aria-labelledby="meu-trabalho-atividades"> … </section>
  <section className={styles.section} aria-labelledby="meu-trabalho-processos"> … </section>
</div>
```

O `columnGrid` usa `grid-template-columns: repeat(2, minmax(0, 1fr))` com `align-items: stretch` e colapsa para uma coluna em `max-width: 1100px`. Os painéis têm `flex: 1 1 auto`, garantindo alturas iguais entre as duas colunas.

### M4 — Estados vazios informativos e legíveis
`EmptyState` ganhou duas props **opcionais** (`title?: string`, `icon?: React.ReactNode`), renderizando ícone decorativo (`aria-hidden`) e título antes da mensagem. Em `Feedback.module.css`, a mensagem passou a ter `max-width: 52ch` e `line-height: 1.5` para evitar linhas longas em painéis largos.

Na página, os estados vazios agora têm ícone e título próprios:

| Bloco | Ícone | Título | Mensagem |
|---|---|---|---|
| Pendências | `ClipboardDocumentCheckIcon` | Nenhuma pendência no momento | As pendências dos módulos operacionais aparecerão aqui quando exigirem ação do seu perfil. |
| Atividades | `ClipboardDocumentListIcon` | Nenhuma atividade atribuída | As atividades designadas ao seu perfil aparecerão aqui quando forem criadas. |
| Processos (sem permissões) | `Squares2X2Icon` | Nenhuma funcionalidade liberada | Para obter acesso, contate o administrador responsável pelas permissões. |
| Processos (403) | `LockClosedIcon` | Acesso não liberado | Seu perfil não tem permissão para carregar as funcionalidades. |

### M5 — Contador condicional e estados dentro de painéis
O rótulo “N funcionalidades” só é renderizado quando existem funcionalidades carregadas:

```tsx
const hasShortcuts = !isLoading && !isError && shortcuts.length > 0;
…
{hasShortcuts ? <span className={styles.sectionHint}>{shortcutCountLabel}</span> : null}
```

Os estados de carregamento, erro, acesso negado e vazio passaram a ser exibidos dentro do mesmo contêiner visual dos atalhos (`panel`), eliminando o antigo `stateBox` e mantendo a altura e a linguagem dos demais blocos. O botão “Tentar novamente” continua disponível no erro recuperável.

---

## 4. Alterações por arquivo

| Arquivo | Tipo | Alteração |
|---|---|---|
| `frontend/app/(main)/meu-trabalho/page.tsx` | página | Remoção dos 3 cartões e dos imports `Card`/`formatCnpj`/`resolveRoleLabel`; inclusão de `resolveCompanyName`; novo subtítulo com empresa ativa; nova estrutura (Pendências em largura total + `columnGrid`); estados em painéis; `hasShortcuts` condicionando contador e lista de atalhos |
| `frontend/app/(main)/meu-trabalho/page.module.css` | estilos | Remoção de `.summaryGrid/.summaryCard/.summaryIcon/.summaryText/.summaryLabel/.summaryValue/.summaryHint` e `.stateBox`; inclusão de `.columnGrid`, `.panel`, `.panelBody`, `.panelList`; `.section` com `min-width: 0` e sem `margin-top`; breakpoint de 1 coluna em ≤1100px; `shortcutGrid` em 1 coluna em ≤720px |
| `frontend/components/feedback/EmptyState.tsx` | componente compartilhado | Props opcionais `title?: string` e `icon?: React.ReactNode` (retrocompatíveis); ícone em `span[aria-hidden]` |
| `frontend/components/feedback/Feedback.module.css` | estilos compartilhados | Novos `.emptyIcon`, `.emptyIcon svg`, `.emptyTitle`; `.message` com `max-width: 52ch` e `line-height: 1.5` |

**Estado no Git:** `EmptyState.tsx` e `Feedback.module.css` aparecem como `M` (modificados); o diretório `frontend/app/(main)/meu-trabalho/` segue **não rastreado** (`??`) — condição pré-existente do workspace, não alterada por esta execução. As demais alterações pendentes no `git status` são de backend e anteriores a esta tarefa; nenhuma foi tocada.


---

## 5. Validação

### 5.1 Tipagem

```
$ cd frontend && npx tsc --noEmit
TSC_EXIT=0
```

Nenhum erro de tipo nos 4 arquivos alterados (e em todo o projeto).

### 5.2 Build de produção

```
$ cd frontend && npm run build      # logs: /tmp/gpros-build.log e /tmp/gpros-build-2.log
✓ Compiled successfully
  Linting and checking validity of types ...
├ ○ /meu-trabalho                        4.71 kB         126 kB
+ First Load JS shared by all            87.1 kB
EXIT=0
```

O build foi executado **duas vezes** — a segunda já com todos os arquivos em seu estado final —, ambas com `EXIT=0`; a página `/meu-trabalho` permanece estática (4,71 kB / 126 kB de First Load JS).

### 5.3 QA autenticado responsivo (medições reais — `g21-out.json`)

Sessão real (`Administrador de Teste` · `GPROS Gráfica (Teste)`), navegação partindo de `/login` até `/meu-trabalho`:

| Viewport | Grid Atividades/Processos | Pendências (topo/largura) | Atividades × Processos | Contador | Overflow horizontal |
|---|---|---|---|---|---|
| 1440×900 | `528px 528px` (2 colunas) | y=235 · 1072px | mesma linha (y=478), x=328 / x=872 | “2 funcionalidades” | não (1440/1440) |
| 1280×800 | `448px 448px` (2 colunas) | y=235 · 912px | mesma linha (y=478), x=328 / x=792 | “2 funcionalidades” | não (1280/1280) |
| 1024×800 | `944px` (**1 coluna**) | y=227 · 944px | empilhados: y=470 / y=713 | “2 funcionalidades” | não (1024/1024) |
| 768×900 | `736px` (1 coluna) | y=238 · 736px | empilhados: y=481 / y=724 | “2 funcionalidades” | não (768/768) |
| 390×844 | `358px` (1 coluna) | y=258 · 358px | empilhados: y=522 / y=765 | “2 funcionalidades” | não (390/390) |

Complementos medidos em 1440×900 (`g21-heights.json`, `probe.mjs`):

- `main section > .panel` → **Pendências 194px / Atividades 194px / Processos 194px**, todos com topo em 511px e base em 705px;
- `elementFromPoint(600, 704)` e `elementFromPoint(1100, 704)` → `panel`; em 706 → `MAIN.main`: as duas colunas terminam **exatamente alinhadas**;
- `[class*="summaryCard"]` → **0** ocorrências (cartões-resumo efetivamente removidos);
- subtítulo: `Olá, Administrador de Teste. Empresa ativa: GPROS Gráfica (Teste). Este é o seu ponto de partida no GPROS Gráfica.`

### 5.4 Cenário “sem funcionalidades” (`GET /api/v1/me/modules` → `{ "data": [] }`)

| Verificação | Resultado |
|---|---|
| Contador “N funcionalidades” | **ausente** (`sectionHint = null`) — confirma `hasShortcuts` |
| Atalhos renderizados | 0 |
| Estados vazios | 3, todos com ícone + título: “Nenhuma pendência no momento”, “Nenhuma atividade atribuída”, “Nenhuma funcionalidade liberada” |
| Largura máxima da mensagem | `497.95px` (= `52ch` resolvido) |
| Painéis / overflow | 3 painéis; sem rolagem horizontal (1440/1440) |
| Efeito colateral esperado | A interceptação também esvazia o menu lateral (“Nenhuma funcionalidade liberada para o seu perfil.”) — condição do teste, revertida ao desabilitar o `Fetch` |

### 5.5 Console do navegador

Nenhuma exceção (`Runtime.exceptionThrown`) e nenhum `console.error` durante login, navegação, 5 viewports e cenário vazio: `consoleErrors: []`.

### 5.6 Lint

O projeto **não possui configuração de ESLint** (não há `.eslintrc*` nem `eslint.config.*`), embora `eslint` e `eslint-config-next` estejam em `devDependencies`. `next lint` abre assistente interativo e criaria configuração nova — o que estaria fora do escopo desta entrega. A verificação de tipos e a etapa “Linting and checking validity of types” do `next build` foram executadas com sucesso (§5.1 e §5.2).

---

## 6. Retrocompatibilidade, acessibilidade e responsividade

**Retrocompatibilidade**
- `EmptyState` mantém `message` obrigatória e `action`/`className` como antes; `title` e `icon` são opcionais e, quando ausentes, o DOM é o mesmo de antes (apenas `message`).
- Hoje o componente é consumido somente por `/meu-trabalho` (4 usos), mas a assinatura preserva qualquer consumo futuro/legado.
- Nenhuma classe do `ui-kit.css` foi alterada; a página continua usando apenas tokens (`--gpros-*`) e `PageHeader` como as demais telas.

**Acessibilidade**
- Hierarquia: um `h1` (“Meu Trabalho”) e três `h2` (Pendências, Atividades, Processos), cada seção com `aria-labelledby` apontando para o próprio título.
- Ícones dos estados vazios são decorativos (`aria-hidden="true"` no `span` e no SVG) — não geram ruído para leitores de tela.
- Carregamento em `role="status"` + `aria-live="polite"` dentro do painel de Processos.
- Atalhos continuam como links (`<a>`) com foco visível (`:focus-visible` com `outline`), mantendo navegação por teclado.
- Mensagens limitadas a `52ch` com `line-height: 1.5`, favorecendo leitura em painéis largos.

**Responsividade**
- 2 colunas até 1100px; 1 coluna abaixo disso (validado em 1024, 768 e 390).
- `shortcutGrid` colapsa para 1 coluna em ≤720px; o cabeçalho de seção passa a empilhar título e contador.
- Nenhum overflow horizontal em nenhum viewport testado, incluindo 390px.


---

## 7. Pendências, riscos e propostas

| # | Item | Tipo | Situação / proposta |
|---|---|---|---|
| P1 | Bloco “Pendências” sem fonte de dados | funcional | O painel é um **placeholder intencional** nesta etapa (mensagem descritiva, sem números inventados). Proposta: expor um endpoint de pendências por perfil (aprovações, implantações e títulos em atraso) e substituir o `EmptyState` por lista real com contador no cabeçalho da seção |
| P2 | Bloco “Atividades” sem fonte de dados | funcional | Mesma situação de P1; depende de modelagem de atribuição de tarefas por usuário |
| P3 | Contador “N funcionalidades” inclui atalhos de administração | produto | Com o perfil atual, os atalhos são “Usuários” e “Configurações” (área administrativa). O número está correto em relação a `collectMenuShortcuts`, mas o rótulo pode ser refinado (ex.: “2 atalhos”) |
| P4 | Ausência de testes automatizados de UI | qualidade | O repositório não possui Playwright/Cypress nem testes de componente; a validação é feita por CDP + build. Proposta: incorporar um smoke test de `/meu-trabalho` quando houver pipeline de testes de frontend |
| P5 | ESLint sem configuração versionada | qualidade | `next lint` é interativo e criaria configuração nova. Proposta: adicionar `.eslintrc.json` com `next/core-web-vitals` em tarefa própria |
| P6 | `/dashboard` ainda acessível por URL direta | arquitetura | Fora do escopo de GRAF-UI-02.1; “Meu Trabalho” é a entrada operacional única (`HIDDEN_NAVIGATION_SLUGS`) |

---

## 8. Roteiro de QA manual (Gerente)

1. **Login:** acessar `http://127.0.0.1:8090`, autenticar com o usuário de teste e confirmar o destino `/meu-trabalho`.
2. **Topo da página:** confirmar que **não existem mais** os três cartões de resumo e que o subtítulo exibe “Empresa ativa: GPROS Gráfica (Teste)”.
3. **Hierarquia (1440px):** “Pendências” ocupa a largura total; “Atividades” e “Processos” ficam lado a lado, com painéis de **mesma altura** e alinhados na base.
4. **Estados vazios:** cada bloco sem conteúdo mostra ícone circular, título em destaque e mensagem curta (máximo ~52 caracteres por linha lógica), centralizados.
5. **Contador:** com funcionalidades liberadas, “2 funcionalidades” aparece no cabeçalho de “Processos”; sem funcionalidades liberadas (perfil restrito), o rótulo **não** aparece e o painel mostra “Nenhuma funcionalidade liberada”.
6. **Responsivo:** reduzir a janela — em 1024px, 768px e 390px os blocos empilham em uma coluna, sem barra de rolagem horizontal e sem texto cortado.
7. **Erro recuperável:** com a API indisponível, o painel de Processos mostra a mensagem de erro e o botão “Tentar novamente” (que recarrega o menu).
8. **Sem permissão (403):** o painel mostra “Acesso não liberado”, com ícone de cadeado, sem o botão de nova tentativa.

---

## 9. Encerramento

### 9.1 Declaração de conclusão

- **M1 a M5 implementadas e validadas**: cartões-resumo removidos, empresa ativa no subtítulo, composição em blocos com duas colunas, estados vazios com ícone/título e contador condicional.
- **Sem regressões observadas**: hierarquia de títulos, `aria-labelledby`, foco visível nos atalhos, estados de loading/erro/403 e navegação do shell permanecem funcionais.
- **Responsividade comprovada por medição** em 1440, 1280, 1024, 768 e 390, sem overflow horizontal.
- `npx tsc --noEmit` → `EXIT=0`; `npm run build` → `EXIT=0` (`/meu-trabalho` 4,71 kB / 126 kB).
- **Nenhum commit, push ou `git add`** foi realizado; HEAD permanece `49f17ee` em `main`.

**A etapa encerra aqui.** GRAF-UI-02.2 **não** foi iniciada.

### 9.2 Ferramentas do CodeGraph utilizadas

`codegraph sync` (1 execução) e `codegraph explore` via CLI (1 consulta — MCP indisponível, contingência registrada em §0).

---

## 10. Evidências (temporárias, fora do repositório)

| Arquivo | Conteúdo |
|---|---|
| `/tmp/gpros-ui-qa/gpros-ui-021.mjs` | driver CDP: login real, 5 viewports, interceptação de `/me/modules`, medições e capturas |
| `/tmp/gpros-ui-qa/g21-out.json` | resultado consolidado (login, medições por viewport, cenário vazio, erros de console) |
| `/tmp/gpros-ui-qa/g21-1440-meu-trabalho.png` | 1440×900 — Pendências em largura total + 2 colunas |
| `/tmp/gpros-ui-qa/g21-1280-meu-trabalho.png` | 1280×800 — 2 colunas |
| `/tmp/gpros-ui-qa/g21-1024-meu-trabalho.png` | 1024×800 — 1 coluna |
| `/tmp/gpros-ui-qa/g21-768-meu-trabalho.png` | 768×900 — 1 coluna |
| `/tmp/gpros-ui-qa/g21-390-meu-trabalho.png` | 390×844 — empilhado |
| `/tmp/gpros-ui-qa/g21-1440-sem-funcionalidades.png` | cenário sem funcionalidades (3 estados vazios, contador ausente) |
| `/tmp/gpros-ui-qa/g21-heights.json` | alturas/alinhamento dos painéis em 1440×900 |
| `/tmp/gpros-build.log` | log completo do primeiro `npm run build` |
| `/tmp/gpros-build-2.log` | log do `npm run build` final (após todos os ajustes) |
