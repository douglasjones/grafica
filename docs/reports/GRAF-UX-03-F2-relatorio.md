# GRAF-UX-03 — F2 (DETALHE DA FICHA TÉCNICA: ABA PADRÃO, DEEP LINK, PENDÊNCIAS NAVEGÁVEIS E LEITURA DA VERSÃO ATIVA)

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | GRAF-UX-03 — F2 (UX do detalhe da ficha técnica: DP-02, deep links, checklist navegável, dicas de lote/unidade, versão ativa em leitura, P-2.1/D-06 no cabeçalho e P-2.4 na Visão geral) |
| Escopo | **Somente frontend** (Next.js 14, App Router): `app/(main)/fichas-tecnicas/[id]/page.tsx`, `app/(main)/fichas-tecnicas/nova/page.tsx`, `app/(main)/fichas-tecnicas/TechnicalSheetVersionEditor.tsx`, `app/(main)/fichas-tecnicas/TechnicalSheetBlockerList.tsx`, `app/(main)/fichas-tecnicas/technicalSheetBlockerTargets.ts`. **Nenhum arquivo de backend, nenhum contrato de API e nenhuma regra de cálculo/dimensão foram alterados** |
| Entregável | Este arquivo (`docs/reports/GRAF-UX-03-F2-relatorio.md`) + 12 evidências novas em `docs/reports/evidence/GRAF-UX-03/` (11 capturas `11-…` a `21-…`, 1 JSON de medição `f2-qa.json` e o driver CDP `gpros-ux03-f2-qa.mjs`) |
| Natureza | Roteiro CDP em navegador real (Chrome headless, login real, viewport 1600 × 1000) sobre a interface entregue, mais verificação técnica (`tsc --noEmit`, `next build`) e conferência do banco após o roteiro |
| Resultado | **CONCLUÍDO — pronto para homologação.** 12 verificações aprovadas (DP-02, `?tab=`/`?version=`, checklist navegável por mouse **e teclado**, dicas de unidade e fator comercial por dimensão, versão ativa em somente leitura, alterações não salvas preservadas, resumo do roteiro na Visão geral, faixa do lote por teclado e “Ver pendências” com foco no primeiro item), `consoleErrors = 0`, `apiErrors = 0`, `tsc --noEmit` exit 0, `next build` exit 0 (49 rotas), nenhum dado de teste criado ou persistido |
| Data | 21/10/2026 |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas deste executor — contingência prevista no `AGENTS.md`; as consultas foram feitas pela CLI |
| `codegraph status` (CLI) | Índice com 381 arquivos / 5.362 nós / 11.109 arestas e **1 arquivo pendente de sincronização** |
| `codegraph explore "resolveDefaultVersionId handleShowBlockers resolveBlockerTarget focusBlockerTarget commercialUnitLabel TechnicalSheetBlockerList"` | 34 símbolos em 3 arquivos; *blast radius*: `resolveDefaultVersionId` com 1 chamador **sem teste de cobertura** (função pura, decidida pelo roteiro CDP); `TechnicalSheetReadinessService::blocker` com 3 chamadores |
| `codegraph explore "TechnicalSheetVersionEditor TechnicalSheetBlockerList version-blockers calculation_blockers"` | 12 símbolos em 1 arquivo; `TechnicalSheetVersion` com 40 chamadores (11 arquivos de backend) e `TechnicalSheetVersionPresenter` com 3 chamadores — **nenhum foi tocado**, o que sustenta a afirmação de “sem mudança de contrato” |
| `codegraph sync` (CLI) | `Added: 3, Modified: 5 — 346 nodes in 608ms`; `status` posterior **sem pendências** (384 arquivos / 5.504 nós / 11.485 arestas) |
| Leitura direta / busca convencional | Apenas para complementar o índice: os 5 arquivos de tela citados no escopo, `services/technicalSheetService.ts` e o driver CDP |

### 0.2 Ambiente de homologação

| Item | Valor |
|---|---|
| Aplicação | `http://localhost:8090` — `gpros_grafica_dev_frontend` (Next.js 14.2.3) atrás do `gpros_grafica_dev_nginx`, com `gpros_grafica_dev_backend` (Laravel 11) e `gpros_grafica_dev_mysql` |
| Empresa | GPROS Gráfica (Teste) |
| Usuário de medição | `admin@gpros-grafica.test` (perfil **Administrador**), login **real** pela tela `/login`, com credenciais lidas de `~/.config/gpros-grafica-core/core-credentials.json` (0600, fora do repositório e nunca impressas em log) |
| Navegador | Chrome headless controlado por CDP (`Runtime.evaluate`, `Input.dispatchKeyEvent`, `Page.captureScreenshot`), driver Node 22 próprio: `docs/reports/evidence/GRAF-UX-03/gpros-ux03-f2-qa.mjs` |
| Viewport | 1600 × 1000 (deviceScaleFactor 1) |
| Sessão | `sessionId` de página única; `Network.enable` + `Runtime.consoleAPICalled`/`Runtime.exceptionThrown` ligados do início ao fim para registrar erros de console e respostas HTTP ≥ 400 |

### 0.3 Dados de homologação: o que foi lido, o que foi escrito

O roteiro do F2 **não cria, não ativa e não descarta nada** — os estados necessários já existiam na base de homologação e foram apenas observados:

| Caso | Origem do estado | Como foi provado | Situação final |
|---|---|---|---|
| Ficha com rascunho (DP-02, checklist, “Ver pendências”) | ficha `30` (`HML04B-DIG-407447`), rascunho `44` (v2) criado às 16:50, **antes** deste roteiro | abertura sem `?tab=`, leitura de `#version-selector`, do banner de rascunho e das pendências vindas de `calculation_blockers` | **Intocado** (`updated_at` = `created_at` = 16:50) |
| Versão ativa em somente leitura (CA-UX-10) | ficha `33` (`HML04B-ADE-407447`), versão `38` (`v1 · Ativa`, `is_editable = false`) | `?tab=versao&version=38`, contagem de inputs desabilitados e de ações de gravação | **Intocado** |
| Resumo do roteiro (P-2.4) | mesma versão `38` (1 etapa, 1 recurso, 1 material) | `?tab=visao-geral&version=38`, leitura de `#roteiro-summary` | **Intocado** |
| Alteração não salva | digitação em `#version-notes` **sem salvar** + clique em outra aba + “Cancelar” | diálogo “Alterações não salvas”, valor preservado no campo, nenhuma requisição de gravação | **Descartada no navegador** |

Conferência final no banco (`gpros_grafica_dev`): `technical_sheet_versions` com `notes LIKE '%GRAF-UX-03-F2%'` = **0 linhas**; rascunhos existentes = **3** (`id 34` de 11:36, `id 43` de 16:40, `id 44` de 16:50), todos com `updated_at` igual a `created_at` — nenhum foi tocado pelo roteiro das 17:19–17:20. `discovery.createdDraft = null` (o driver reaproveitou o rascunho existente em vez de criar um novo).

## 1. Escopo entregue: requisito → implementação → prova

| Requisito | Implementação (arquivo:linha) | Prova no roteiro CDP |
|---|---|---|
| **DP-02** — ficha com rascunho abre na aba da versão | `[id]/page.tsx`: `activeTab` inicial respeita `?tab=` (105-107); efeito de padrão aplicado **uma vez por carga**, sem roubar a aba do usuário (189-199) | `dp02DefaultTab`: `/fichas-tecnicas/30` sem `?tab=` → aba **Versão**, seletor em `44` (rascunho v2) |
| `?tab=` explícito sempre vence (deep link/refresh) | `requestedTabParam` lido em 96 e usado antes do padrão | `explicitTabWins` (`?tab=historico` → Histórico) e `explicitOverviewTab` (`?tab=visao-geral` → Visão geral) |
| `?version=` explícito é respeitado (F1 → F2) | `requestedVersionId` (89-93) validado contra `detail.versions` antes de cair no padrão (153-157) | `deepLinkVersion`: `?tab=versao&version=35` mantém o seletor em `35` (`matchesRequestedVersion: true`) |
| **P-2.1 / P-2.3** — faixa do lote recolhível com resumo em uma linha, operável por teclado | `TechnicalSheetVersionEditor.tsx`: toggle `aria-expanded` (626-707), resumo montado a partir do formulário (606-622), abertura automática quando o alvo do foco está dentro da faixa (384) | `lotKeyboardToggle` (Enter abre **e** fecha, foco permanece no toggle) e resumo “1 Milheiro · sem vigência definida” no `dp02DefaultTab` |
| **D-06 / P-2.1** — unidade comercial por extenso, código como metadado | `[id]/page.tsx`: `commercialUnitLabel()` (350-354) aplicado ao cabeçalho (492-499) e à identificação (621) | `headerSubtitle` “Unidade comercial: **Milheiro** · Código: … · Situação: Ativa”; `identificationUnitLabel = "Milheiro"`; `codeVisibleAsMetadata = true` |
| **CA-UX-08 / P-2.4** — pendências de cálculo como checklist navegável | `TechnicalSheetBlockerList.tsx` (item + “Ir para o campo” com `aria-label`), `technicalSheetBlockerTargets.ts` (`resolveBlockerTarget`/`focusBlockerTarget`), `TechnicalSheetVersionEditor.tsx` (382-388) e `[id]/page.tsx` (235-239) | `checklistEditor` (1 pendência → foco em `#stage-add-stage`) e `checklistOverview` (clique na Visão geral → aba Versão + foco no campo) |
| **CA-UX-09** — ação explícita que leva ao primeiro item do checklist | `[id]/page.tsx`: `handleShowBlockers()` (247-267) + botão `#version-show-blockers` (518-527), exibido só com rascunho **e** pendências | `showBlockersAction`: aba **Versão** + foco dentro de `#version-blockers` (`aria-label` “Ir para o campo Roteiro da versão”) |
| **CA-UX-06** — acessibilidade por teclado no checklist e na faixa do lote | ordem de foco natural (`Tab`/`Shift+Tab`) e ativação por `Enter` | `checklistEditor.keyboardWalk` (4 passos) com `enterActivatesField = true`; `lotKeyboardToggle.opensAndClosesViaKeyboard = true` |
| **CA-UX-10** — versão ativa em somente leitura | `TechnicalSheetVersionEditor.tsx`: `readOnly = !version.is_editable || !canUpdate` (321) aplicado a lote (718-791), notas (898), etapas (1000-1139) e variáveis; ações de gravação ocultas (685, 871, 925) | `readOnlyActiveVersion`: 16/16 inputs de etapa desabilitados, `version-base-quantity`/`version-base-unit`/`version-notes` desabilitados, toggle “Editar lote” oculto, ações de salvar ausentes |
| **R-05 / DA-07** — unidade base só dentro da mesma dimensão; fator comercial só quando as unidades diferem | `TechnicalSheetVersionEditor.tsx`: `baseUnitOptions` filtra por dimensão (391-400) e `#version-commercial-factor` só é renderizado com `form.baseUnit !== itemUnit` (753-780) | `r05CommercialFactor`: `kilogram` **não** oferecido (`sameDimensionOnly: true`), fator ausente com base `thousand`, fator presente com dica “1 Milheiro = ? Unidade (un)” |
| **CA-UX-11 / P-2.4** — resumo do roteiro na Visão geral | `[id]/page.tsx`: `#roteiro-summary` (707-…) listando sequência, rótulo, operação, terceirização e contagem de recursos/materiais — apenas dados já carregados | `roteiroSummary`: cartão presente com 1 linha e “1 etapa(s)”, unidade traduzida |
| Guarda de alterações não salvas (troca de aba/versão) | `[id]/page.tsx`: `isDirty` + `pendingNavigation` (278-284) e diálogo de confirmação | `unsavedChanges`: diálogo abre, permanece na aba Versão, valor digitado preservado e descartado ao cancelar |
| Fluxo de criação desemboca no editor | `nova/page.tsx`: `router.push('/fichas-tecnicas/{id}?tab=versao')` (242) | coberto por `dp02DefaultTab`/`deepLinkVersion` (mesma resolução de aba) |

## 2. Mudanças por arquivo

### 2.1 `frontend/app/(main)/fichas-tecnicas/[id]/page.tsx` (968 linhas)

- **Aba padrão (DP-02)**: `activeTab` nasce de um `?tab=` válido e, quando não há parâmetro, um efeito único (`defaultTabAppliedRef`) troca para `versao` se existir rascunho — sem reaplicar em re-render, para não tirar o usuário da aba que ele escolheu.
- **Deep link de versão**: `?version=` é aceito apenas se a versão pertencer à ficha; caso contrário a resolução padrão (`resolveDefaultVersionId`, 55-64) decide — rascunho primeiro, depois versão vigente, depois a maior versão.
- **`handleShowBlockers()`** (247-267): respeita `isDirty` (mandando para `pendingNavigation` em vez de perder dados), troca para a aba `versao` e, após o render, foca o **primeiro** botão de `#version-blockers`; se a lista estiver vazia, foca o próprio bloco (`focusElementById`).
- **`handleResolveBlockerFromOverview(path)`** (235-239): publica `focusRequest` com `token` incremental, para que clicar duas vezes no mesmo item refoque o campo.
- **Cabeçalho (P-2.1/D-06)** (492-527): `<h1>` passa a ser o **nome** da ficha e o subtítulo vira metadado puro (`Produto … · Unidade comercial … · Código … · Situação …`); novo botão “Ver pendências” (`#version-show-blockers`) aparece apenas com rascunho **e** pendências.
- **`commercialUnitLabel()`** (350-354): traduz `catalog_item_unit` via `options.units`, com o código cru como último recurso (nenhum texto novo vindo da API).
- **`#roteiro-summary`** (707-…): cartão na Visão geral com uma linha por etapa (sequência, rótulo, operação, terceirizada, `n recurso(s) · n material(is)`), alimentado por `version.stages` — **zero requisições novas**; o cartão só é renderizado quando há etapas (versão sem roteiro não ganha bloco vazio).

### 2.2 `frontend/app/(main)/fichas-tecnicas/nova/page.tsx` (597 linhas)

- Após criar a ficha, o `router.push` vai para `/fichas-tecnicas/{id}?tab=versao` (242): o produto recém-criado abre direto no editor, que é o único lugar onde o trabalho continua.

### 2.3 `frontend/app/(main)/fichas-tecnicas/TechnicalSheetBlockerList.tsx` (109 linhas)

- Checklist de pendências: mensagem do backend + `Campo: <rótulo humano>` derivado do `path` + botão “Ir para o campo” com `aria-label` explícito; estado vazio (“Pronto para cálculo.”) preservado.
- Token de borda corrigido para `var(--border)` — `--border-color` não existe no `ui-kit.css` e o item ficava sem contorno.

### 2.4 `frontend/app/(main)/fichas-tecnicas/technicalSheetBlockerTargets.ts` (187 linhas)

- Tradução **path → ids do DOM** (`base_unit` → `version-base-unit`; `commercial_unit_factor` → `version-commercial-factor`; `stages.*` → cartão/linha/campo da etapa, com fallback para `stage-add-stage`, `stages-section` e `version-blockers`).
- `catalog_item_id` é marcado como `external: 'identification'`: a pendência não é editável no editor da versão e a navegação sai para a Visão geral.
- `focusElementById`/`focusBlockerTarget` fazem `scrollIntoView` respeitando `prefers-reduced-motion` e devolvem o foco ao primeiro id existente.

### 2.5 `frontend/app/(main)/fichas-tecnicas/TechnicalSheetVersionEditor.tsx` (1.321 linhas)

- `readOnly` (321) propaga-se a todos os controles e esconde as ações de gravação; a faixa do lote fica sempre visível, porém sem o toggle “Editar lote”.
- `baseUnitOptions` (391-400) restringe a unidade base à **mesma dimensão** do item do catálogo (R-05/DA-07); `dimensionOf`/`sameDimension` (192-210) decidem quando `material_unit_factor` e `base_unit_factor` viajam (dimensões diferentes → `null`).
- `unitLabelOf` (592-598) traduz códigos (`thousand` → `Milheiro`) e `lotSummary` (606-622) monta o resumo de uma linha do lote, com o fator comercial apenas quando as unidades diferem.
- Recebe `focusRequest` da Visão geral, abre a faixa do lote quando o alvo está nela e aplica o foco no campo correspondente.
- Token de borda corrigido para `var(--border)`.

## 3. Roteiro CDP — 12 verificações em navegador real

Execução de 21/10/2026, 17:19–17:20 (local), `f2-qa.json` (`generatedAt 2026-10-21T20:19:05Z`), login real, 11 capturas `11-…` a `21-…`. Todos os valores abaixo são **lidos do DOM** após a interface estabilizar (espera por seletor + `settle`), não de asserções textuais do código-fonte.

### 3.1 Abertura, abas e deep links

| # | Verificação | Resultado observado |
|---|---|---|
| 1 | `dp02DefaultTab` — `/fichas-tecnicas/30` **sem** `?tab=` | aba ativa **Versão**; `#version-selector` = `44` (rascunho v2); banner “Existe um rascunho em edição (v2)…”; lote “1 Milheiro · sem vigência definida”; `hasShowBlockersButton = true`; cabeçalho “Impressao digital — cartao de visita 4/4 407447” + subtítulo de metadados |
| 2 | `explicitTabWins` — `?tab=historico` | aba **Histórico**, `search = "?tab=historico"` (o parâmetro sobrevive ao refresh) |
| 3 | `explicitOverviewTab` — `?tab=visao-geral` | aba **Visão geral** |
| 4 | `deepLinkVersion` — `?tab=versao&version=35` | aba **Versão**, seletor `35`, `matchesRequestedVersion = true`; faixa do lote expandida e travada (`baseUnitDisabled = true`); “Nenhuma pendência de cálculo nesta versão.”; 1 cartão de etapa; `hasShowBlockersButton = false` |

### 3.2 Pendências, unidades e foco

| # | Verificação | Resultado observado |
|---|---|---|
| 5 | `checklistEditor` — checklist da aba Versão (rascunho `44`) | backend devolve 1 pendência (`version.no_stages` / `path: stages`); 1 item renderizado (“Ir para o campo Roteiro da versão”); clique leva o foco a `#stage-add-stage`; caminho por teclado (4 passos): foco na pendência → `Tab` → “Adicionar etapa” → `Shift+Tab` volta → `Enter` aciona (`enterActivatesField = true`) |
| 6 | `r05CommercialFactor` — R-05/DA-07 nas opções de unidade base | item `thousand` (dimensão `count`); oferecidas apenas `unit`, `thousand`, `sheet`, `ream` — todas `count` (`sameDimensionOnly = true`); `kilogram` (massa) **não** oferecido; com base `un` aparece `#version-commercial-factor` com a dica “1 Milheiro = ? Unidade (un). O fator é declarado, nunca inferido.”; com base `thousand` o campo de fator **não existe** |
| 7 | `checklistOverview` — pendência na Visão geral | 1 pendência navegável; clique → aba **Versão** + foco em `#stage-add-stage`; no mesmo estado: `<h1>` = nome da ficha, subtítulo com “Unidade comercial: Milheiro · Código: … · Situação: Ativa” (`codeVisibleAsMetadata = true`), identificação com “Milheiro” traduzido |
| 8 | `showBlockersAction` — `#version-show-blockers` no cabeçalho | clique → aba **Versão**; foco no **primeiro** item do checklist (`aria-label` “Ir para o campo Roteiro da versão”, `insideBlockers = true`, bloco visível) → `focusesFirstBlockerItem = true` |
| 9 | `lotKeyboardToggle` — faixa do lote por teclado | foco no toggle (`aria-expanded = false`, rótulo “Editar lote”) → `Enter` abre (`aria-expanded = true`, rótulo “Recolher lote”, `#version-base-unit` presente, foco mantido no toggle) → `Enter` fecha (`... = false`, campo sai do DOM) → `opensAndClosesViaKeyboard = true` |

### 3.3 Versão ativa, alterações não salvas e resumo do roteiro

| # | Verificação | Resultado observado |
|---|---|---|
| 10 | `readOnlyActiveVersion` — versão `38` (`v1 · Ativa`, `is_editable = false`) | banner “Versão 1 · Ativa — somente leitura. Para alterar, crie uma nova versão. Nova versão”; **16/16** inputs de etapa desabilitados; `version-base-quantity`, `version-base-unit` e `version-notes` desabilitados; toggle “Editar lote” oculto (`lotToggleHidden = true`) com os dados do lote visíveis (“1 Unidade (un) · vigência a partir de 21/10/2026 · Pronto para cálculo”); nenhuma ação de gravação renderizada (`saveActionsHidden = true`) |
| 11 | `unsavedChanges` — digitar em `#version-notes` **sem salvar** e clicar em “Visão geral” | diálogo “Alterações não salvas … Cancelar / Descartar alterações e continuar”; enquanto aberto, a aba continua **Versão** e o texto digitado permanece no campo; “Cancelar” fecha o diálogo, mantém a aba Versão e **preserva o texto não salvo** (nada foi enviado ao backend) |
| 12 | `roteiroSummary` — Visão geral da versão `38` (`?tab=visao-geral&version=38`) | cartão `#roteiro-summary` presente, cabeçalho “Resumo do roteiro … 1 etapa(s)”, 1 linha: “1 · Adesivacao veicular completa · HMLF01-N-OP1494329 · HML FIX-01 Operacao criada 494329 · 1 recurso(s) · 1 material(is)”; unidade comercial traduzida também neste estado |

**Ausência de erros**: `consoleErrors = []` e `apiErrors = []` no JSON final (o driver registra `Runtime.exceptionThrown`, `console.error` e **toda** resposta HTTP ≥ 400 de `/api/**` do início ao fim da sessão). `cleanup.created = false` — nada foi criado nem descartado.

Observação registrada pelo próprio roteiro: no estado do **rascunho** (ficha 30, versão sem etapas) `#roteiro-summary` não existe (`roteiroSummary: null`) porque o cartão é renderizado apenas com `version.stages.length > 0`. É comportamento pretendido (não exibir resumo vazio), e a prova de conteúdo é feita na versão com roteiro declarado (item 12).

## 4. Evidências

Diretório `docs/reports/evidence/GRAF-UX-03/`:

| Arquivo | Conteúdo |
|---|---|
| `f2-qa.json` (15.746 bytes) | Resultado completo do roteiro: login, descoberta das fichas-alvo, as 12 verificações, capturas, `consoleErrors`, `apiErrors` e `cleanup` |
| `gpros-ux03-f2-qa.mjs` (39.383 bytes) | Driver CDP reproduzível (Chrome headless via WebSocket, sem dependências além do Node 22) |
| `11-f2-detalhe-abre-na-versao-rascunho.png` | DP-02: ficha com rascunho abrindo na aba Versão |
| `12-f2-deep-link-versao-existente.png` | `?tab=versao&version=35` respeitado |
| `13-f2-pendencias-checklist-editor-versao.png` | Checklist de pendências no editor da versão |
| `14-f2-r05-fator-comercial-mesma-dimensao.png` | Fator comercial com unidades de dimensões diferentes |
| `15-f2-r05-fator-oculto-unidades-iguais.png` | Fator comercial ausente quando as unidades são iguais |
| `16-f2-pendencia-visao-geral-checklist.png` | Pendências na Visão geral |
| `17-f2-pendencia-visao-geral-leva-ao-campo.png` | Clique na pendência → aba Versão com o campo em foco |
| `18-f2-versao-ativa-somente-leitura.png` | Versão ativa em somente leitura |
| `19-f2-alteracoes-nao-salvas-preservadas.png` | Diálogo de alterações não salvas com o texto preservado |
| `20-f2-visao-geral-resumo-roteiro.png` | Resumo do roteiro na Visão geral |
| `21-f2-ver-pendencias-foco-primeiro-item.png` | “Ver pendências” → aba Versão com foco no primeiro item |

As capturas `01-…` a `10-…` e os JSON de linha de base pertencem ao F0/F1 e permanecem como estão (`docs/reports/GRAF-UX-03-F0F1-relatorio.md`).

## 5. Verificação técnica

| Comando | Resultado |
|---|---|
| `npx tsc --noEmit` (`frontend/`) | **exit 0** — nenhum erro de tipo |
| `npx next build` (`frontend/`) | **exit 0** — “✓ Compiled successfully”, *Linting and checking validity of types* concluído, **49 rotas** geradas (mesma contagem do F0/F1) |
| `phpunit` (backend) | **não aplicável nesta etapa**: o F2 é uma entrega exclusivamente de frontend — os 5 arquivos alterados estão listados na seção 2 e todos vivem em `frontend/app/(main)/fichas-tecnicas/`; nenhuma migration, request, presenter ou serviço de backend faz parte do escopo |
| Banco de homologação após o roteiro | `select count(*) from technical_sheet_versions where notes like '%GRAF-UX-03-F2%'` = **0**; rascunhos = 3 (todos pré-existentes, `updated_at = created_at`) |
| `codegraph status` pós-`sync` | Índice limpo: 384 arquivos / 5.504 nós / 11.485 arestas, sem arquivos pendentes |

## 6. Limitações, decisões e pendências

1. **Nenhuma regra de negócio foi tocada.** Aptidão para cálculo, pendências (`calculation_blockers`), fatores e dimensões continuam vindo do backend; o frontend apenas escolhe **onde colocar o foco**. A dimensão usada nas opções de unidade é a que já vem em `options.units[].dimension`.
2. **`#roteiro-summary` só aparece com roteiro declarado.** Em versão sem etapas o cartão é omitido (evita bloco vazio); por isso `checklistOverview.overviewState.roteiroSummary` é `null` e a prova de conteúdo é feita no item 12.
3. **“Ver pendências” não exibe contador** — o contador de pendências (DP-03) segue pendente de decisão de produto, como registrado no relatório do F1.
4. **`?tab=` inválido cai na Visão geral** (comportamento herdado e mantido): apenas `visao-geral`, `versao` e `historico` são aceitos; `?version=` de outra ficha é ignorado em favor da resolução padrão.
5. **Roteiro CDP é somente leitura.** Nenhuma ficha, versão, etapa ou variável foi criada/alterada/descartada; a alteração não salva do item 11 é descartada ao cancelar o diálogo.
6. **Não há configuração de ESLint no repositório** (`eslint`/`eslint-config-next` constam em `frontend/package.json`, mas nenhum `.eslintrc*`/`eslint.config.*` existe em `frontend/` nem na raiz); a checagem estática efetiva é `tsc --noEmit` + a etapa *Linting and checking validity of types* do `next build`, ambas verdes.

## 7. Classificação

**CONCLUÍDO — pronto para homologação.** F2 entrega a aba padrão com rascunho (DP-02), deep links de aba e versão, checklist de pendências navegável por mouse e teclado (CA-UX-06/CA-UX-08/CA-UX-09), dicas de unidade e fator comercial coerentes com R-05/DA-07, versão ativa em somente leitura (CA-UX-10), resumo do roteiro na Visão geral (CA-UX-11/P-2.4) e cabeçalho com unidade por extenso e código como metadado (D-06/P-2.1) — tudo provado em navegador real, com `tsc` e `next build` verdes e base de homologação intacta.

Sem commit: a entrega aguarda homologação, conforme o fluxo adotado no F0/F1.

