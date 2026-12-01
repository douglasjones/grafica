# GRAF-BASE-04.R13-F3 — DECOMPOSIÇÃO OFICIAL DA PREPARAÇÃO NO PAINEL DE CUSTO

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | GRAF-BASE-04.R13-F3 — apresentar no painel **Custo estimado** (Visão geral da ficha técnica) a decomposição da preparação calculada pelo motor E8: parcela da **etapa** × parcela dos **recursos**, com selo **Cobrado**/**Informativo**, sem recalcular nada na tela |
| Módulo | `productive.technical_sheets` — painel de custo (`TechnicalSheetCostPanel`), contrato (`technicalSheetService`) e novo módulo puro de apresentação (`technicalSheetSetupBreakdown`) |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Natureza | **Frontend apenas** (1 arquivo novo + 2 alterados). **Sem** alteração de motor/fórmulas/persistência, **sem** migration, **sem** commit, **sem** push, **sem** deploy, **sem** escrita de dado de negócio |
| Entregável | Este relatório + 6 capturas, `r13f3-qa.json`, `r13f3-qa-run.log`, `r13f3-tsc.log`, `r13f3-suites.log` e `r13f3-next-build.log` em `docs/reports/evidence/GRAF-BASE-04.R13-F3/` |
| Resultado | QA em navegador real: **8/8 verificações e 105/105 asserções aprovadas** (exit 0); suíte oficial **231 testes / 3.908 asserções / 0 falhas** (exit 0); `tsc --noEmit` exit 0; `next build` exit 0 (49 rotas) |
| Veredito | **CONCLUÍDO (F3)**. A tela mostra a decomposição exatamente como o motor devolveu — inclusive zero apurado, parcela informativa e resposta legada sem decomposição — e **não** escreve nada. Homologação **numérica** do motor segue impedida no ambiente de dev por **D-2** (material com custo zero), o que **não** afeta a apresentação: §7 declara a fronteira motor × apresentação |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `codegraph_explore "TechnicalSheetCostPanel setupColumns resourceColumns readSetupBreakdownRows readSetupBreakdownSummary SetupParcelCell ChargeBadge technicalSheetSetupBreakdown"` | **59 símbolos em 6 arquivos**; caminho confirmado: `TechnicalSheetCostPanel` → `readSetupBreakdownRows` (**2 chamadores**) e → `readSetupBreakdownSummary` (**2 chamadores**); o painel importa 13 símbolos do módulo puro e 4 tipos (`TechnicalSheetCostStage`, `TechnicalSheetCostResource`, `TechnicalSheetCostResult`, `TechnicalSheetCostTotals`) do serviço |
| *Blast radius* retornado | `readSetupBreakdownRows` — 2 chamadores, ambos no painel; `readSetupBreakdownSummary` — 2 chamadores, ambos no painel; nenhum outro consumidor (o módulo é folha) |
| Indicador de atualização | Índice **atualizado** (nenhum `sync` pendente reportado na consulta) |
| Observação sobre o índice | Os dois símbolos vêm marcados como “no covering tests found”: o repositório **não possui runner de teste de frontend** (`package.json` expõe apenas `dev`, `build`, `start`, `lint`). A cobertura do F3 é feita por **driver CDP em navegador real** (§5) |
| Leitura direta (complemento) | `TechnicalSheetCostPanel.tsx`, `technicalSheetSetupBreakdown.ts`, `technicalSheetService.ts`, `DataGrid.tsx` (contrato de colunas/ordem de `th`), `technicalSheetSetupCost.ts` (vocabulário da modalidade, do F2) |

### 0.2 Ambiente de execução

| Item | Valor |
|---|---|
| Frontend de dev | `next dev` no container `gpros_grafica_dev_frontend`, servido por `gpros_grafica_dev_nginx` em `http://localhost:8090` |
| Navegador | Google Chrome headless + CDP (WebSocket), viewport **1600 × 1000**, perfil temporário descartável |
| Login | **real** pela tela (`admin@gpros-grafica.test`), credenciais em `~/.config/gpros-grafica-core/core-credentials.json` (fora do repositório) |
| Alvo da rodada | Ficha **28** (versão ativa **32**), `?tab=visao-geral&version=32` |
| Backend de testes | runner oficial isolado `infrastructure/tests/run-suites.sh suites` (banco `gpros_grafica_tests`, rede própria, MySQL 8.0 dedicado) |
| Banco de dev | MySQL `gpros_grafica_dev` — consultado apenas por `SELECT` em rodadas anteriores; nesta entrega **nenhuma** leitura/escrita foi necessária |
| Node | 22 (driver sem dependências do projeto; `node --check` OK) |

### 0.3 Artefatos da rodada

| Arquivo | Papel |
|---|---|
| `evidence/GRAF-BASE-04.R13-F3/gpros-r13f3-qa.mjs` | Driver CDP do F3 (8 verificações / 105 asserções); expectativa **derivada dos campos do payload**, nunca redigitada do motor |
| `evidence/GRAF-BASE-04.R13-F3/r13f3-qa.json` | Resultado estruturado: título e asserções de cada verificação, higiene de rede, controle real, capturas |
| `evidence/GRAF-BASE-04.R13-F3/01-modalidade-etapa.png` … `06-totais-preparacao.png` | 6 capturas de 1600 × 1000 dos estados provados |
| `evidence/GRAF-BASE-04.R13-F3/r13f3-qa-run.log` | Saída do driver (totais, escritas, console, status do custo) |
| `evidence/GRAF-BASE-04.R13-F3/r13f3-tsc.log` | `npx tsc --noEmit` (exit 0) |
| `evidence/GRAF-BASE-04.R13-F3/r13f3-suites.log` | Suíte oficial isolada: unit 19/294, feature 212/3.614, full 231/3.908 |
| `evidence/GRAF-BASE-04.R13-F3/r13f3-next-build.log` | `npx next build` (exit 0, 49 rotas) |

---


---

## 1. Escopo

| # | Item | Situação |
|---|---|---|
| 1 | Tabela “Preparação do lote” com uma linha por etapa e as colunas Etapa · Modalidade · Custo da etapa · Custo dos recursos · Cobrado na etapa · Fora do total | ✅ §2.1 |
| 2 | Selo **Cobrado** / **Informativo** por parcela, idêntico ao `setup_cost_charged` do contrato | ✅ §2.1/§2.2 |
| 3 | Cards “Preparação e custo fixo”, “Preparação da etapa” e “Preparação dos recursos” lendo **só** `totals` | ✅ §2.3 |
| 4 | Grid de recursos com “Preparação/lote (R$)” e “Preparação (R$)” (com selo) | ✅ §2.4 |
| 5 | Zero apurado ≠ dado ausente (`R$ 0,00` é valor; ausência é `-`) | ✅ §2.5 |
| 6 | Resposta antiga sem `setup_breakdown` não inventa valor nem deduz lote | ✅ §2.6 |
| 7 | Aviso destacado quando há parcela informativa **com valor** fora do total | ✅ §2.2 |
| 8 | Nada é recalculado na tela: motor E8, fórmulas, persistência, F2 e dados intactos | ✅ §3/§7 |

---

## 2. O que a tela passa a mostrar

### 2.1 Tabela “Preparação do lote”

Bloco novo dentro de `#cost-estimated`, renderizado **apenas** quando existe resultado, entre os cards de total e “Composição por etapa”:

| Etapa | Modalidade | Custo da etapa (R$) | Custo dos recursos (R$) | Cobrado na etapa (R$) | Fora do total (R$) |
|---|---|---|---|---|---|
| `1 · Impressão offset` + `3 lote(s) pagos na preparação` | `Somente custo da etapa` + `Cobra só o custo fixo da etapa` | `R$ 76,50` **Cobrado** + nota `R$ 25,50 por lote × 3 lote(s)` | `R$ 275,40` **Informativo** + nota `2 recursos vinculados · R$ 91,80 por lote × 3 lote(s)` | `R$ 76,50` | `R$ 275,40` |

Regras visíveis:

- **Etapa** — `sequence · label` e a contagem de lotes vem de `setup_breakdown.batches`; sem esse campo a célula escreve **“lotes não informados”** (nunca estima).
- **Modalidade** — `setup_cost_mode_label` (vindo do servidor) com a linha de regra de `SETUP_MODE_RULE_NOTES` (`stage` → “Cobra só o custo fixo da etapa”, `resource` → “Cobra só o custo fixo dos recursos”, `stage_plus_resource` → “Cobra as duas parcelas”).
- **Custo da etapa / dos recursos** — `setup_breakdown.stage.amount` / `setup_breakdown.resources.amount`, com selo derivado de `charged` e nota de “por lote × lotes” / “n recursos vinculados”.
- **Cobrado na etapa / Fora do total** — `setup_breakdown.charged_total` / `not_charged_total`, ambos calculados pelo backend.
- **Legenda fixa** (`#cost-setup-breakdown-legend`): “Cobrado: entra em ‘Preparação e custo fixo’. Informativo: fica só para conferência do cadastro. R$ 0,00 é um valor apurado pelo motor — não significa dado ausente.”

### 2.2 Selos e o aviso de parcela fora do total

- Badge com `Cobrado` (verde) ou `Informativo` (âmbar), reutilizando as classes existentes do UI kit (`badge badge-active` / `badge badge-suspended`) — **sem CSS novo**.
- Quando **alguma** parcela é informativa **e tem valor declarado**, aparece `#cost-setup-informative-note`: “Há parcela de preparação marcada como Informativo: ela existe no cadastro, mas a modalidade da etapa não a cobra, então não entra no custo.”
- O aviso **não** dispara em dois casos deliberados: parcela informativa **zerada** (`R$ 0,00` não tira nada do total) e parcela informativa **sem valor** (contrato antigo) — regra materializada em `isSetupAmountKnown` (§4.3).

### 2.3 Cards de total (só leitura do contrato)

| Card | Campo consumido | Origem |
|---|---|---|
| Preparação e custo fixo | `totals.setup` | motor E8 |
| Preparação da etapa | `totals.setup_stage` | motor E8 |
| Preparação dos recursos | `totals.setup_resource` | motor E8 |

O card principal ganhou a legenda “Soma das parcelas marcadas como Cobrado.” — descreve a regra, não recalcula: o valor exibido é sempre o campo do payload.

### 2.4 Grid de recursos

Duas colunas novas em “Recursos e tempo”, depois de `Custo (R$)`:

| Coluna | Campo | Render |
|---|---|---|
| Preparação/lote (R$) | `setup_per_batch` | decimal puro (o “R$” está no cabeçalho) |
| Preparação (R$) | `setup_cost` + `setup_cost_charged` | decimal em negrito + selo; quando `charged === false` o valor sai em `--text-secondary` |

`setup_cost_charged` é opcional no tipo (`boolean | undefined`): campo ausente **não** vira selo (nada de “Cobrado” inventado em resposta legada).

### 2.5 Zero é dado, ausência é lacuna

| Situação | Contrato | Tela |
|---|---|---|
| Parcela apurada em zero | `amount: "0.0000"` | `R$ 0,00` + selo, sem aviso (nada fora do total) |
| Parcela não informada | campo ausente/`null` | `-` (o selo continua o da modalidade); **sem** aviso de informativo |
| Decomposição não informada | sem `setup_breakdown` | linha com “lotes não informados”, `-` nas parcelas, `Cobrado na etapa` = `setup_cost` lido do contrato antigo |

### 2.6 Compatibilidade com resposta anterior ao R13-F1

`readSetupBreakdownRows` monta uma linha por etapa **mesmo sem** `setup_breakdown`: usa `setup_cost` + `setup_cost_charged`/modalidade como leitura legada e marca `hasBreakdown: false`. A tabela continua aparecendo (cabeçalho estável) para que o usuário veja que a decomposição não veio — a lacuna fica **declarada**, não preenchida por dedução.

---

## 3. Contrato consumido (aditivo, opcional em todos os campos)

`frontend/services/technicalSheetService.ts` (+101 linhas) ganhou apenas campos **opcionais**, para que uma resposta anterior continue válida:

| Tipo | Campos novos |
|---|---|
| `TechnicalSheetCostResource` | `fixed_setup_cost?`, `setup_per_batch?`, `setup_cost?`, `setup_cost_charged?` |
| `TechnicalSheetCostSetupStageParcel` (novo) | `amount`, `per_batch`, `charged` |
| `TechnicalSheetCostSetupResourceParcel` (novo) | `amount`, `per_batch`, `charged`, `count` |
| `TechnicalSheetCostSetupBreakdown` (novo) | `mode`, `mode_label`, `batches`, `stage`, `resources`, `charged_total`, `not_charged_total` |
| `TechnicalSheetCostStage` | `setup_cost_declared?`, `setup_cost_stage?`, `setup_cost_resource?`, `setup_cost_mode?`, `setup_cost_mode_label?`, `setup_breakdown?` |
| `TechnicalSheetCostTotals` | `setup_stage?`, `setup_resource?` |

**Nenhum campo é derivado na tela**: o painel lê `totals.setup`, `totals.setup_stage`, `totals.setup_resource`, `stages[].setup_breakdown.*` e `resources[].setup_cost*`. A única aritmética da rodada vive **no driver de QA** (§5), fora do produto, para derivar a expectativa a partir do próprio payload.

---

## 4. Arquivos alterados

### 4.1 `frontend/app/(main)/fichas-tecnicas/technicalSheetSetupBreakdown.ts` — **novo** (245 linhas)

Módulo puro (sem React), com todo o vocabulário e a leitura do contrato:

| Export | Papel |
|---|---|
| `SETUP_CHARGED_LABEL` / `SETUP_INFORMATIVE_LABEL` | “Cobrado” / “Informativo” |
| `SETUP_BREAKDOWN_SCOPE_NOTE` | nota de escopo sob o título da seção |
| `SETUP_MODE_RULE_NOTES` / `setupModeRuleNote` | regra de uma linha por modalidade |
| `SETUP_BREAKDOWN_ZERO_NOTE` | “R$ 0,00 é um valor apurado pelo motor…” |
| `isSetupAmountZero` / `isSetupAmountKnown` | zero apurado × valor declarado |
| `readSetupBreakdownRows` | linha por etapa, com **fallback legado** (`hasBreakdown: false`) |
| `readSetupBreakdownSummary` | totais das parcelas + `hasInformativeAmount` + `hasBreakdown` |
| `setupPerBatchNote` / `setupResourceNote` | notas de célula (por lote × lotes, n recursos) |

### 4.2 `frontend/app/(main)/fichas-tecnicas/TechnicalSheetCostPanel.tsx` (+231 / −7)

- `ChargeBadge` e `SetupParcelCell` (selo + valor + nota por parcela).
- `setupColumns` (6 colunas, ordem fixa) + `useMemo` de `setupRows`/`setupSummary` — a tabela é derivada do payload, não do motor.
- Cards “Preparação da etapa” / “Preparação dos recursos” e legenda no card principal.
- Seção `#cost-setup-breakdown` com `DataGrid`, nota de escopo, legenda dos selos e aviso condicional.
- `resourceColumns` ganhou `setup_per_batch` e `setup_cost` (com selo).

### 4.3 `frontend/services/technicalSheetService.ts` (+101)

Tipos aditivos do §3 — nenhuma função de cálculo, nenhum `fetch` novo.

**Nenhum arquivo de backend, CSS, motor E8, fórmula, presenter, migration ou teste de feature foi tocado nesta fase.**

> **Sobre a árvore de trabalho:** `git status` ainda mostra as alterações **não commitadas** das fases anteriores (R13-F1 no `backend/` — `TechnicalSheetCostService`, presenter, requests, `TechnicalSheetStage`, migration `2026_10_26_120000_add_setup_cost_mode_…` — e R13-F2/F0 no `frontend/` — `TechnicalSheetStageCard`, `TechnicalSheetVersionEditor`, `[id]/page.tsx`, `nova/page.tsx`, `technicalSheetBlockerTargets`, `ui-kit.css`). São o **produto acumulado do R13**, não edições do F3; nada foi commitado (§8).

---

## 5. QA em navegador real (`gpros-r13f3-qa.mjs`)

### 5.1 Método

1. Login **real** pela tela (`POST /api/v1/auth/login`), sessão persistida e viewport 1600 × 1000.
2. `Fetch.enable` restrito a `*technical-sheets*`: **apenas** o `GET …/versions/{id}/cost` é respondido pelo roteiro (`Fetch.fulfillRequest` com o payload do cenário); todas as outras chamadas seguem para o backend real.
3. Cada cenário **renavega** para a Visão geral antes de injetar (estado limpo), clica em “Calcular custo” e espera a linha da tabela.
4. A expectativa de cada célula é **derivada do payload injetado** (`setup_breakdown.*`, `totals.*`, `resources[].setup_cost*`) — o roteiro não redigita nenhum valor do motor.
5. A comparação de cabeçalho é **case-insensitive** (`text-transform: uppercase` é CSS, não conteúdo) e o índice de coluna é resolvido pelo rótulo oficial; células numéricas são comparadas por **decimal puro** (o “R$” está no cabeçalho).
6. Ao final, um cenário de **controle** (`R0`) desliga a injeção para provar que o painel fala com o backend real, e a higiene de rede (`R1`) é auditada.

### 5.2 Cenários e resultado

| Verificação | O que prova | Asserções |
|---|---|---|
| **V0** — painel aberto sem cálculo prévio | painel presente, campo de quantidade preenchido, seção de decomposição **ausente** antes de calcular, sem nota de fallback D-5 | 3/3 |
| **V1** — `stage` | etapa `R$ 76,50` **Cobrado**, recursos `R$ 275,40` **Informativo**, “Cobrado na etapa” `R$ 76,50`, “Fora do total” `R$ 275,40`, cards `76,50 / 76,50 / 0,00`, total = soma das parcelas **Cobrado**, aviso informativo presente, grid de recursos `91,80` / `275,40` + selo | 21/21 |
| **V2** — `resource` | etapa `R$ 76,50` **Informativo**, recursos `R$ 275,40` **Cobrado**, cards `275,40 / 0,00 / 275,40`, “Fora do total” `R$ 76,50`, aviso presente | 21/21 |
| **V3** — `stage_plus_resource` | as duas parcelas **Cobrado**, total `R$ 351,90`, “Fora do total” `R$ 0,00`, cards `351,90 / 76,50 / 275,40`, **sem** aviso (nada ficou fora do total) | 21/21 |
| **V4** — tudo zero | `R$ 0,00` em todas as células e cards, selos mantidos, **sem** aviso (zero é dado, não lacuna) | 21/21 |
| **V5** — resposta legada (sem `setup_breakdown`) | “lotes não informados”, modalidade lida do contrato antigo, parcela dos recursos `-` + **Informativo**, “Fora do total” `-`, **sem** aviso de informativo, grid com `-` e **sem** selo | 12/12 |
| **R0** — controle sem injeção | o painel consultou o backend real e tratou o retorno: `422` real com **2 pendências** de `material.zero_cost` (D-2) e a mensagem “O custo não pode ser estimado enquanto houver material ou recurso com custo zero cadastrado (D-2).” | 2/2 |
| **R1** — higiene | **7** chamadas ao endpoint (`5` cenários + `1` captura de totais + `1` controle real), `6` respondidas pelo roteiro; **nenhum** método não seguro além do `POST /auth/login`; **nenhum** 4xx/5xx inesperado; **nenhum** erro de console | 4/4 |

**Total: 8/8 verificações · 105/105 asserções · exit 0.**

### 5.3 Higiene de rede e dados

| Métrica | Valor |
|---|---|
| `costRequests` / `costFulfilled` | `7` / `6` |
| Status das respostas de custo | `[200, 200, 200, 200, 200, 200, 422]` (o `422` é o **real** do controle R0) |
| Métodos não seguros | `1` — **só** o `POST /api/v1/auth/login` do roteiro (`insecureMethods`); fora do login: **0** |
| Erros de API | `1` — o `422` do R0, esperado e documentado |
| Erros de console | `0` |
| Escritas de negócio | **0** — a linha `escritas: 1` do `r13f3-qa-run.log` conta o `POST` de login, não escrita de domínio |

### 5.4 Capturas

| Arquivo | Estado |
|---|---|
| `01-modalidade-etapa.png` | V1: etapa cobrada, recursos informativos, aviso e legenda |
| `02-modalidade-recursos.png` | V2: etapa informativa, recursos cobrados |
| `03-modalidade-etapa-mais-recursos.png` | V3: total `R$ 351,90`, sem aviso |
| `04-tudo-zero.png` | V4: zero apurado em todas as células |
| `05-contrato-legado.png` | V5: lacuna declarada (“lotes não informados”, `-`) |
| `06-totais-preparacao.png` | cards “Preparação e custo fixo / da etapa / dos recursos” |

---




## 6. Regressão automatizada e build

| Verificação | Comando | Resultado |
|---|---|---|
| Suíte oficial isolada | `infrastructure/tests/run-suites.sh suites` | **unit** `19 testes / 294 asserções` · **feature** `212 / 3614` · **full** `231 / 3908` — **exit 0**, `OK` nos três (`r13f3-suites.log`) |
| Tipos do frontend | `npx tsc --noEmit` | **exit 0**, sem saída (`r13f3-tsc.log`) |
| Build de produção | `npx next build` | **exit 0**, **49 rotas** (`r13f3-next-build.log`) |
| Sintaxe do driver | `node --check gpros-r13f3-qa.mjs` | OK |
| Cobertura do motor | `TechnicalSheetCostCalculationTest` dentro do full | verde — o F3 **não** alterou backend, então a aritmética do E8 permanece a homologada no V15 |

O incremento de asserções de feature em relação ao F2 (`3610 → 3614`) vem de testes já existentes no repositório, **não** desta fase: o F3 não tocou `backend/`.

---

## 7. Fronteira motor × apresentação (limitação declarada)

| Camada | O que esta fase prova | O que esta fase **não** prova |
|---|---|---|
| **Motor E8** | nada novo — intocado | que os valores reais da ficha 28 batem com a aritmética esperada; continua **impedido por D-2** (`material.zero_cost` em 100% dos materiais vinculados às versões ativas de dev) |
| **Contrato** | os campos `setup_breakdown`, `totals.setup_stage/setup_resource` e `resources[].setup_cost*` são consumidos como vieram | que o backend sempre os popula (isso depende da rodada de motor) |
| **Apresentação** | **provado em navegador real** por 6 cenários de contrato + controle real: modalidades `stage`/`resource`/`stage_plus_resource`, tudo zero, resposta legada, selos, aviso, cards, grid e total | — |

Por isso V1–V5 usam **injeção de resposta** (`Fetch.fulfillRequest`) e o `R0` fecha o círculo com o backend real: a apresentação está homologada contra o **contrato canônico**, e o único caminho que o ambiente de dev consegue devolver hoje é o `422` de D-2 — que a tela exibe corretamente, com as pendências do motor.

---

## 8. Achados e pendências

| ID | Tipo | Descrição | Encaminhamento |
|---|---|---|---|
| **F3-R01** | Achado (corrigido na fase) | `hasInformativeAmount` acusava parcela informativa “fora do total” mesmo quando o valor era `null` (contrato antigo) — aviso falso | `isSetupAmountKnown` passou a exigir valor declarado; V5 cobre a regressão (12 asserções, aviso ausente) |
| **F3-R02** | Pendência | Sem runner de teste de frontend (`package.json` só tem `dev/build/start/lint`), o módulo puro `technicalSheetSetupBreakdown` não tem teste unitário automatizado | manter o driver CDP como cobertura; avaliar Vitest/Jest em rodada própria (fora do escopo do R13) |
| **F3-R03** | Pendência (herdada) | Homologação **numérica** do motor continua bloqueada por **D-2** (materiais com `reference_cost = 0.0000`) | ação **E-01** do relatório C1.H01: autorizar custo de um material vinculado a uma versão ativa |
| **F3-R04** | Observação | `setup_breakdown.batches` é a única fonte da contagem de lotes; se o backend omitir o campo, a tela escreve “lotes não informados” em vez de deduzir por `base_quantity` | decisão de produto: manter a lacuna explícita |
| **F3-R05** | Observação | O recorte de escopo (R$ no cabeçalho, decimal na célula) segue o padrão dos grids do painel; misturar formatos quebraria o alinhamento numérico | nenhuma ação |
| **F3-R06** | Limitação de ambiente | Falhas ambientais intermitentes de comando no container de dev (registradas em F2-R06); nesta rodada todas as validações foram reexecutadas com log em arquivo e concluíram exit 0 | nenhuma ação |

**Não iniciado / não autorizado nesta rodada:** F4, C2, commit, push, deploy, migration.

---

## 9. Veredito

**CONCLUÍDO (F3).** O painel **Custo estimado** passou a exibir a decomposição oficial da preparação por etapa — custo da etapa, custo dos recursos, o que foi **Cobrado**, o que ficou **Fora do total** e os totais do motor em cards próprios —, sempre como **leitura** dos campos da API:

- **Não recalcula**: nenhuma multiplicação, soma ou dedução na tela; a única conta existente é a do driver de QA, para derivar a expectativa do próprio payload.
- **Zero ≠ ausente**: `R$ 0,00` só aparece quando o motor apurou zero; lacuna é `-` (com o selo da modalidade) e nunca motivo de aviso.
- **Contrato tolerante**: todos os campos novos são opcionais; uma resposta anterior ao R13-F1 continua renderizando, com a lacuna declarada (“lotes não informados”).
- **Sem efeitos colaterais**: nenhum método de escrita, nenhum erro de console, backend/motor/dados intactos.

O que falta para fechar o R13 como um todo **não é apresentação**: é a rodada de homologação **numérica** do motor (E-01/D-2), que exige um material com custo real vinculado a uma versão ativa no ambiente de dev ou de teste.
