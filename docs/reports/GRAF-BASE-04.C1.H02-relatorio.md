# GRAF-BASE-04.C1.H02 — HOMOLOGAÇÃO NUMÉRICA DO MOTOR DE CUSTO DA FICHA TÉCNICA COM DADO REAL E RESTAURAÇÃO VERIFICADA

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | **GRAF-BASE-04.C1.H02** — fechar o encaminhamento **E-01** do H01: exercitar a **aritmética** do motor de custo (SPEC GRAF-BASE-04.C1 §9.5) com **dado real**, em vez de provar apenas os portões de bloqueio |
| Módulo | `productive.technical_sheets` — `GET /api/v1/technical-sheets/{id}/versions/{version}/cost` e o painel **Custo estimado** de `/fichas-tecnicas/30` |
| Produto | GPROS Gráfica (Laravel 11 API + Next.js 14 App Router) |
| Natureza | **Uma única escrita de dado, temporária e revertida**: `materials.reference_cost` do material `#2` (`HML04B-PAPEL`), de `0.0000` para `0.1250` e de volta para `0.0000`, por utilitário **guardado** com *snapshot* e restauração coluna a coluna. **Nenhum arquivo de produto foi alterado**; nenhuma migration, seeder, commit ou deploy |
| Entregável | Este relatório + 3 roteiros, 3 JSONs de resultado e **8 capturas** em `docs/reports/evidence/GRAF-BASE-04.C1.H02/` |
| Resultado | **11/11 verificações e 83/83 asserções aprovadas** em navegador real (Chrome headless + CDP), com a **aritmética idêntica** à reimplementação independente em **3 quantidades** (API e tela) e o **material restaurado** exatamente como estava (`identicalToSnapshot = true`, `remainingDifferences = []`) |
| Veredito | **CONCLUÍDO** — o motor de custo está homologado numericamente com dado real (totais, custo unitário, lotes de preparação e composição por etapa/material/recurso) e o dado de origem foi devolvido ao estado anterior |
| Data | 22/10/2026 |

### 0.1 Ferramentas de análise utilizadas (CodeGraph)

| Item | Resultado |
|---|---|
| `codegraph_explore "TechnicalSheetCostService calculate setup_batches TechnicalSheetCostPanel calculateCost totals unit_cost"` | **31 símbolos em 2 arquivos**. `TechnicalSheetCostService` com **3 chamadores** (todos em `TechnicalSheetController`); `TechnicalSheetCostPanel` com **1 chamador** (`[id]/page.tsx`); `TechnicalSheetCostTotals` com 1 chamador no próprio cliente HTTP |
| Constante revelada pelo índice (decisiva para a conferência de formatação) | `UNIT_COST_SCALE = 6` e `MONEY_SCALE = 4` em `TechnicalSheetCostService` — a **API** publica `unit_cost` com **6 casas** e os demais componentes com **4**; a **tela** aplica `Intl.NumberFormat('pt-BR')` com **2 a 4 casas**. Sem esse dado a comparação “API × tela” acusaria divergência falsa (§7.2) |
| Cadeia de renderização sintetizada | `FichaTecnicaDetalheContent → TechnicalSheetCostPanel → { TechnicalSheetBlockerList, DataGrid }` — confirma que os três grids do painel (§7.1) são todos `DataGrid`, o padrão do produto |
| Indicador de atualização | Índice **atualizado** (resultado devolvido “verbatim, current on-disk source”, sem pendência de `codegraph sync`) |
| Leitura direta (complemento) | `TechnicalSheetCostPanel.tsx` (ids `#cost-estimated`, `#cost-totals`, `#cost-stages`, `#cost-materials`, `#cost-resources`, `#cost-readiness-gate` e formatadores), `frontend/services/technicalSheetService.ts` (tipos `TechnicalSheetCostResult`/`TechnicalSheetCostTotals`) e os três roteiros desta entrega |
| *Blast radius* | Como **nada** foi editado no produto, o raio de impacto é o de leitura: a escrita temporária atinge **1 coluna de 1 linha** em `materials`. Consumidores de `reference_cost` no backend: `TechnicalSheetCostService::calculate` (o único exercitado na rodada), além de `Materials\{MaterialService, MaterialPresenter, Requests}` e `ProductiveProcesses\{ProductiveOperationService, ProductiveOperationPresenter}` — **não acionados**, porque o roteiro só faz `GET …/cost` e nenhuma tela de material ou de operação foi aberta (§8.3) |

### 0.2 Ambiente de homologação

| Item | Valor |
|---|---|
| Frontend | Next.js 14.2.3 em dev, `http://localhost:8090` (nginx `gpros_grafica_dev_nginx` → Next dev) |
| Banco | MySQL `gpros_grafica_dev_mysql`, base `gpros_grafica_dev`, via `docker exec … mysql --default-character-set=utf8mb4 … -N -B` (a credencial vive **no container**, nada é lido do repositório) |
| Empresa / usuário | GPROS Gráfica (Teste) · login **real** pela tela `/login`, token em `localStorage.gpros_token` |
| Navegador | Chrome headless via CDP, viewport **1600 × 1000**, `deviceScaleFactor 1` |
| Suítes de backend | Ambiente **isolado** da SPEC GRAF-INF-P1 (`infrastructure/tests/run-suites.sh`), projeto `gpros-grafica-tests`, schema `gpros_grafica_tests` — **nunca** o banco de desenvolvimento |
| Data da rodada | 22/10/2026 · janela de alteração do dado: `17:08:19` → `17:08:24` UTC (≈ **5 s**) |

---

## 1. Objetivo e desenho da prova

O H01 provou **todos** os portões do motor com dado real (404 de ficha descartada, 409 `version.not_active`, 422 de D-2 e 422 de formulário) e **não** pôde provar a aritmética: 100% das versões ativas consumiam material com `reference_cost = 0,0000`. O encaminhamento **E-01** pedia autorização de custo.

O H02 fecha E-01 pelo caminho de **menor exposição possível**, em vez de criar ficha/versão nova (que geraria linhas novas em 5 tabelas e um descarte a limpar):

> alterar **uma coluna** (`reference_cost`) do material **já vinculado** à versão ativa **ficha 30 / v1 (#35)**, medir, e **restaurar** o valor original, provando a restauração contra um *snapshot* da linha inteira.

A prova tem **três camadas independentes**:

| # | Camada | Arquivo | Papel |
|---|---|---|---|
| 1 | **Expectativa** (independente do produto) | `gpros-base04c1h02-independent.mjs` | Reimplementa do zero as regras aprovadas (R-16/04.B §4.6, D-2, C1/C2/C3/C5/C7) fazendo **somente `SELECT`**; recebe o custo de teste por **parâmetro** (`--cost=0.1250`) e grava `h02-expected.json` |
| 2 | **Escrita guardada** | `gpros-base04c1h02-cost.mjs` | Único ponto que escreve no banco: valida o alvo, recusa valores inválidos, fotografa a linha **antes**, aplica, confere que **só** `reference_cost` mudou e restaura a partir do *snapshot* (`h02-cost-change.json`) |
| 3 | **Verificação** | `gpros-base04c1h02-qa.mjs` | Login real, CDP, compara **API** e **tela** com a expectativa nas 3 quantidades, dispara a restauração e prova a integridade (banco, requisições, console) |

**Propriedade anti-circularidade.** A expectativa é gerada **antes** de o banco receber o custo de teste: o valor entra como **parâmetro** da reimplementação, que lê do banco apenas o que é estrutural (etapas, consumo, perda, tempos, custo/hora). Portanto o número esperado **não** é cópia de uma resposta da API — ele nasce da regra. O roteiro de verificação **regenera** a expectativa com `--cost=0.1250` no início da rodada, de modo que expectativa e verificação pertencem à mesma execução.

**Limite de escopo declarado.** A rodada mede **um** material, **uma** etapa e **um** recurso (a versão ativa #35 tem exatamente essa composição). Casos com múltiplas etapas, terceirização com custo, conversão por fator de material/base ou unidade comercial continuam cobertos apenas por teste automatizado (`TechnicalSheetCostCalculationTest`), não por esta rodada.

---

## 2. Alvo real da rodada (fonte: banco)

| Item | Valor |
|---|---|
| Ficha | **#30** · “Impressao digital — cartao de visita 4/4 407447” (código `HML04B-DIG-407447`) · `active` |
| Versão | **#35** · `version = 1` · `status = active` · lote base **1.0000 `thousand`** · **sem** fator comercial (`commercial_unit_factor = null`) |
| Etapa | **#28** “Impressao digital — cartao de visita 4/4” · operação `HML FIX-01` (5, ativa) · execução **0.0500 min** · preparação **20.00 min** · custo fixo **35.0000** · não terceirizada |
| Material | **#2** `HML04B-PAPEL` “Papel couche 300g (04.B)” · unidade `sheet` · vínculo stage material **#35**: **10.0000 Folha** por lote base · `per_unit` · perda **3.00%** · `material_unit_factor = null` |
| Recurso | **#1** `HML-BASE02` “Impressora digital HML” · `hourly_cost` **192.4000** · multiplicidade **1.0000** · principal |
| Aptidão (04.B) | **sem pendência estrutural** — o checklist da tela mostra **exatamente 1** pendência, a de D-2 (`material.zero_cost` do material `#2`) |
| Linha de base | `reference_cost = 0.0000` → API **422** `material.zero_cost` |
| Custo de teste | **0.1250** (4 casas, positivo, diferente do original) |

> Por que `0.1250`: decimal exato em 4 casas que produz produtos com fração não trivial nas três quantidades (1.2875 / 0.6438 / 3.2188), exercitando o arredondamento comercial de saída sem cair em representação binária.

---

## 3. Aritmética reimplementada (o que a expectativa faz)

### 3.1 Regras espelhadas

| Regra | Origem | O que a reimplementação faz |
|---|---|---|
| Portões na ordem do serviço | `TechnicalSheetCostService::calculate` | ficha inexistente/discartada → 404 · versão não ativa → 409 `version.not_active` · aptidão 04.B (15 códigos) → 422 `calculation_blockers` · D-2 (`material.zero_cost`, `stage.resource_zero_cost`) → 422 · quantidade inválida → 422 |
| C1 — quantidade e lotes | §6.4 | `lotes = ceil(Q / lote_base)`; quantidade e lote base em escala **6** |
| C2 — material | §6.4 | consumido = `declarado × (Q / lote_base) × (1 + perda%)`, com `per_unit`; custo = `consumido × reference_cost` |
| C3 — tempo de máquina | §6.4 | minutos = `preparação × lotes + execução × Q`; custo = `minutos / 60 × hourly_cost × multiplicidade` |
| C4 — preparação | §6.4 | custo = `fixed_setup_cost × lotes` (custo fixo **multiplica** pelo número de lotes) |
| C5 — terceirizado | §6.4 | soma dos custos terceirizados declarados (0,0000 nesta versão) |
| C7 — aritmética | R-16 | **BCMath**, escala **12**, truncamento em direção a zero nas operações; arredondamento comercial **apenas na saída** (4 casas para dinheiro, 6 para `unit_cost`); **nenhum `float`** |
| Saída | §9.5 | `totals` (materials/time/setup/outsourced/total/unit_cost), `setup_batches`, `quantity`, `base_unit`, `stages[]` com materiais e recursos |

### 3.2 Derivação das três quantidades (à mão, independente do código)

Quantidades escolhidas: **1** (exatamente o lote base), **0,5** (abaixo do lote — prova que o custo fixo **não** é proporcional) e **2,5** (acima e **não múltiplo** — prova o `ceil` de 3 lotes).

| Grandeza | Q = 1 | Q = 0,5 | Q = 2,5 |
|---|---|---|---|
| Lotes (`ceil(Q/1)`) | **1** | **1** | **3** |
| Material consumido = 10 × Q × 1,03 | 10,3000 | 5,1500 | 25,7500 |
| Custo do material = consumido × 0,125 | 1,28750 → **1,2875** | 0,64375 → **0,6438** | 3,21875 → **3,2188** |
| Minutos = 20 × lotes + 0,05 × Q | 20,0500 | 20,0250 | **60,1250** |
| Custo de máquina = min/60 × 192,40 | 64,29373… → **64,2937** | 64,21350 → **64,2135** | 192,80083… → **192,8008** |
| Preparação = 35 × lotes | **35,0000** | **35,0000** | **105,0000** |
| Terceirizados | 0,0000 | 0,0000 | 0,0000 |
| **Total** | 100,58116… → **100,5812** | 99,85725 → **99,8573** | 301,01958… → **301,0196** |
| **Custo unitário** = total / Q (escala 6) | **100.581167** | **199.714500** | **120.407833** |

> **Leitura de negócio que a rodada comprova:** dobrar de 0,5 para 1 milheiro **reduz** o total (99,8573 → 100,5812 é praticamente o mesmo custo) e **quase divide por dois** o custo unitário (199,7145 → 100,5812); com 2,5 milheiros, o total sobe para 301,0196 mas o unitário cai para 120,4078 porque **3 lotes de preparação** (105,00) são diluídos em mais peças. É exatamente o comportamento que justifica `setup_batches` existir no contrato.

> **Por que 301,0196 e não 301,0197:** o total é arredondado a partir dos componentes **não arredondados** (3,21875 + 192,800833… + 105 = 301,019583…), coerentemente com C7. O mesmo vale para `unit_cost = 120.407833`, que usa `301,019583…/2,5` — e **não** o total já arredondado. Essa escolha é a razão de a tela exibir `R$ 301,0196` e `R$ 120,4078` (§7.2).

---

## 4. A1 — alteração controlada do custo (7/7 asserções)

### 4.1 Desenho do utilitário `gpros-base04c1h02-cost.mjs`

| Aspecto | Implementação |
|---|---|
| Alvo fixo | material **#2**; qualquer argumento que não seja o alvo esperado aborta antes de tocar no banco |
| Ações | `apply <custo>`, `restore` e `show` (leitura); `restore` lê o *snapshot* de `h02-cost-change.json` |
| Guardas de SQL (recusam antes do driver) | leitura só por `SELECT`; escrita só por `UPDATE` em `materials`; `WHERE` obrigatoriamente o material homologado (`id = 2`) |
| Guardas (todas recusam **antes** do `UPDATE`) | sem valor; `0` / `0.0`; valor negativo ou com mais de 4 casas (regex `^\d+(\.\d{1,4})?$`); valor **igual ao original**; alvo já alterado (apply duplicado) / `restore` sem *snapshot* |
| *Snapshot* | linha **inteira** do material (todas as colunas) + `status` (`applied` / `restored`) + `appliedAt` / `restoredAt` + `columnsChangedByApply` + `identicalToSnapshot` + `remainingDifferences` |
| Verificação pós-escrita | relê a linha e compara **coluna a coluna** com o *snapshot*, exigindo **exatamente uma** diferença (`reference_cost`) |
| Restauração | `UPDATE` com os valores originais de **todas** as colunas do *snapshot*, seguido de comparação integral |
| Rede de segurança | O roteiro de verificação tem um `finally` que **relê** `reference_cost` ao final e, se o valor não for o original, dispara `restore` automaticamente antes de fechar o navegador — mesmo que uma asserção falhe no meio |

### 4.2 Resultado das asserções

| Asserção | Esperado | Obtido |
|---|---|---|
| `apply` sem valor recusado | exit ≠ 0 | exit **1** |
| `apply 0` recusado | exit ≠ 0 | exit **1** |
| `apply --cost=-1` (negativo) recusado | exit ≠ 0 | exit **1** |
| `apply --cost=0.1250` concluído | exit 0 | exit **0** — `Custo aplicado: material #2 HML04B-PAPEL reference_cost = 0.1250 (era 0.0000)` |
| Banco passou a ter **exatamente** o custo de teste | `0.1250` | **`0.1250`** (lido por `SELECT` independente) |
| *Snapshot* registra `applied` e **só** `reference_cost` alterado | `status=applied`, 1 coluna | **`applied`**, `[{ "column": "reference_cost", "expected": "0.0000", "found": "0.1250" }]` (1 de 1) |
| Linha anterior guardada tem o custo original | `0.0000` | **`0.0000`** |

São **7** asserções, exatamente as gravadas em `h02-qa.json → checks[a1].assertions = 7`. As demais guardas do utilitário (`--cost=0.0`, mais de 4 casas, valor **igual ao original**, *apply* duplicado, `restore` sem *snapshot*) existem no código (§4.1) mas **não** foram disparadas nesta rodada — são caminhos de recusa, não de escrita; exercitá-las exigiria novas chamadas ao banco sem ganho de prova, e por isso ficam registradas como cobertura de código, não como asserção.

**Janela de exposição:** `appliedAt 2026-10-22T17:08:19.185Z` → `restoredAt 2026-10-22T17:08:24.182Z` = **4,997 s** (≈ 5 s), contendo as **6 chamadas de cálculo** (3 de API + 3 de tela) e as **8 capturas**. O roteiro é o único cliente no intervalo (§8.3).

---

## 5. N1–N3 — aritmética real da **API** (24/24 asserções)

Cada caso tem 8 asserções; todas aprovadas, com `diffs = []` no `compareSubset` da expectativa contra `data` (recursivo, comparando tipos e valores).

### 5.1 Totais

| Caso | Q (contrato) | HTTP | `materials` | `time` | `setup` | `outsourced` | `total` | `unit_cost` | Lotes |
|---|---|---|---|---|---|---|---|---|---|
| N1 · lote base | `1.0000` | **200** | 1.2875 | 64.2937 | 35.0000 | 0.0000 | **100.5812** | **100.581167** | **1** |
| N2 · abaixo do lote | `0.5000` | **200** | 0.6438 | 64.2135 | 35.0000 | 0.0000 | **99.8573** | **199.714500** | **1** |
| N3 · acima, não múltiplo | `2.5000` | **200** | 3.2188 | 192.8008 | 105.0000 | 0.0000 | **301.0196** | **120.407833** | **3** |

Envelope em todos: `message = "Custo estimado calculado."`, `data.technical_sheet_id = 30`, `data.technical_sheet_version_id = 35`, `data.status = "active"`, `data.quantity` ecoando `1.0000` / `0.5000` / `2.5000` e `data.calculated_at` ISO **com deslocamento de fuso explícito** (asserção `/[+-]\d{2}:\d{2}$/`, não apenas “string de data”).

### 5.2 Composição (etapa, material, recurso)

| Caso | Etapa · `total_minutes` | Materiais e recursos da etapa |
|---|---|---|
| N1 | “Impressao digital — cartao de visita 4/4” · **20.0500** | material `HML04B-PAPEL` declarado 10.0000 · consumido **10.300000** · perda 3.00% · unit 0.1250 · custo **1.2875** · recurso `HML-BASE02` qtd 1.0000 · 192.4000/h · **20.0500 min** · **64.2937** |
| N2 | idem · **20.0250** | consumido **5.150000** · custo **0.6438** · recurso **20.0250 min** · **64.2135** |
| N3 | idem · **60.1250** | consumido **25.750000** · custo **3.2188** · recurso **60.1250 min** · **192.8008** |

A soma dos componentes de cada etapa fecha exatamente o `total`: 1.2875 + 64.2937 + 35.0000 = 100.5812; 0.6438 + 64.2135 + 35.0000 = 99.8573; 3.2188 + 192.8008 + 105.0000 = 301.0196.

### 5.3 O que a API **não** alterou

`base_unit = "thousand"`, `base_unit_label = "Milheiro"`, `commercial_unit_factor = null` nas três chamadas — o cálculo **não** inventa fator comercial nem muda a unidade base conforme `Q`, como manda R-05.

---

## 6. Consolidação da verificação (11 verificações · 83 asserções)

| # | Verificação | Asserções | Resultado |
|---|---|---|---|
| E1 | Linha de base: **D-2** bloqueia em **API** e **tela** antes da alteração | 12 | **12/12** |
| A1 | Escrita guardada (guardas, aplicação, *snapshot*) | 7 | **7/7** |
| N1 | API · Q = **1** (lote base) | 8 | **8/8** |
| N2 | API · Q = **0,5** (abaixo do lote) | 8 | **8/8** |
| N3 | API · Q = **2,5** (3 lotes) | 8 | **8/8** |
| U1 | Tela · Q = **1** | 9 | **9/9** |
| U2 | Tela · Q = **0,5** | 9 | **9/9** |
| U3 | Tela · Q = **2,5** | 9 | **9/9** |
| R1 | Restauração integral do material | 4 | **4/4** |
| R2 | **D-2** volta a bloquear (API + tela) após restaurar | 5 | **5/5** |
| R3 | Não-escrita: banco, requisições de escrita e console | 4 | **4/4** |
| | **Total** | **83** | **83/83** |

Nenhuma asserção foi “ajustada” para passar: as correções feitas no roteiro durante a rodada foram **de ferramenta** e estão justificadas em §9 (H02-F02/F03/F04) — em particular a leitura do selo da versão e a separação dos formatadores monetários, ambas conferidas contra o `DOM` real, não contra a expectativa.

---

## 7. U1–U3 — aritmética real na **tela** (27/27 asserções)

O roteiro abre `/fichas-tecnicas/30` com a v1 em foco, **rola até o painel** `#cost-estimated` (`screenshotAt`), digita a quantidade no campo e clica em **Calcular**. Cada caso lê: total, custo unitário, a barra de totais (`#cost-totals`), os três grids (`#cost-stages`, `#cost-materials`, `#cost-resources`) e os selos `#cost-setup-batches` / `#cost-quantity-result`.

### 7.1 Valores lidos da tela

| Campo (id) | U1 · Q = 1 | U2 · Q = 0,5 | U3 · Q = 2,5 |
|---|---|---|---|
| Total | **R$ 100,5812** | **R$ 99,8573** | **R$ 301,0196** |
| Custo unitário | **R$ 100,5812** | **R$ 199,7145** | **R$ 120,4078** |
| Materiais | R$ 1,2875 | R$ 0,6438 | R$ 3,2188 |
| Tempo de máquina | R$ 64,2937 | R$ 64,2135 | R$ 192,8008 |
| Preparação e custo fixo | R$ 35,00 | R$ 35,00 | R$ 105,00 |
| Terceirizados | R$ 0,00 | R$ 0,00 | R$ 0,00 |
| `#cost-setup-batches` | **1** | **1** | **3** |
| `#cost-quantity-result` | **1 Milheiro** | **0,5 Milheiro** | **2,5 Milheiro** |
| Etapa · minutos | “Impressao digital — cartao de visita 4/4” · **20,05** | · **20,025** | · **60,125** |
| Etapa · composição | 1,2875 / 64,2937 / 35,00 → **100,5812** | 0,6438 / 64,2135 / 35,00 → **99,8573** | 3,2188 / 192,8008 / 105,00 → **301,0196** |
| Material (`HML04B-PAPEL`) | 10 Folha → **10,3 Folha (+3%)** · 0,125 · **1,2875** | 10 Folha → **5,15 Folha (+3%)** · **0,6438** | 10 Folha → **25,75 Folha (+3%)** · **3,2188** |
| Recurso (`HML-BASE02`) | 1 · 192,40 · **20,05 min** · **64,2937** | 1 · 192,40 · **20,025 min** · **64,2135** | 1 · 192,40 · **60,125 min** · **192,8008** |

Todos os valores da tabela são **exatamente** os previstos em §3.2 e os devolvidos pela API em §5 — a tela não recalcula, apenas apresenta.

### 7.2 API × tela: por que as casas decimais diferem (e por que isso está correto)

| Grandeza | API | Tela | Motivo |
|---|---|---|---|
| `unit_cost` | `100.581167` / `199.714500` / `120.407833` | `R$ 100,5812` / `R$ 199,7145` / `R$ 120,4078` | `UNIT_COST_SCALE = 6` no contrato; a tela formata com `Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })` |
| `totals.*` | `100.5812` | `R$ 100,5812` | `MONEY_SCALE = 4` (constante confirmada pelo CodeGraph) |
| `setup` / `outsourced` | `35.0000` / `0.0000` | `R$ 35,00` / `R$ 0,00` | mínimo de 2 casas na apresentação |
| minutos | `20.0500`, `20.0250`, `60.1250` | `20,05`, `20,025`, `60,125` | `MINUTES_SCALE = 4`, zeros à direita omitidos |
| perda | `3.00` | `+3%` | rótulo da coluna |
| consumido | `10.300000`, `5.150000`, `25.750000` | `10,3 Folha`, `5,15 Folha`, `25,75 Folha` | unidade concatenada na célula |

O `h02-qa.json` guarda, por caso, **duas visões distintas**: `numeric.ui[i].expected` (strings já formatadas, produzidas pela reimplementação) e `numeric.ui[i].actual` (o que o DOM devolveu: `totals[8]`, `stageRows`, `materialRows`, `resourceRows`). O roteiro aplica **dois formatadores**: `money()` na barra de totais (com `R$` e mínimo de 2 casas) e `cellMoney()` nas células de grid (sem `R$` e sem zeros à direita). Foi exatamente a ausência dessa separação que produziu as primeiras falhas, corrigidas em H02-F03(b).

### 7.3 Evidências visuais (8 arquivos)

| Arquivo | O que mostra |
|---|---|
| `01-baseline-d2-422.png` | painel na linha de base: **422** `cost.blocked` (“A versão não está pronta para o cálculo de custo.”), a pendência de D-2 (“o material ‘Papel couche 300g (04.B)’ está com custo unitário zero”), o cabeçalho “Pendências que impedem a estimativa (1)” e **sem** totais (`hasTotals = false`) |
| `02-ui-lote-base.png` | Q = 1: total **R$ 100,5812**, unitário idêntico, **1** lote |
| `02b-ui-lote-base-tabelas.png` | grids de U1 (material com **10,3 Folha (+3%)** e recurso com **20,05 min**) |
| `03-ui-abaixo-do-lote.png` | Q = 0,5: total **R$ 99,8573**, unitário **R$ 199,7145**, ainda **1** lote |
| `03b-abaixo-do-lote-tabelas.png` | grids de U2 (material com **5,15 Folha** e recurso com **20,025 min**) |
| `04-ui-acima-do-lote-nao-multipla.png` | Q = 2,5: total **R$ 301,0196**, unitário **R$ 120,4078**, **3** lotes |
| `04b-acima-do-lote-nao-multipla-tabelas.png` | os três grids de U3 (etapa com 60,125 min / material com 25,75 Folha / recurso com 60,125 min) |
| `05-restaurado-d2-422.png` | após a restauração: o painel **volta** ao 422 de D-2 |

Todas foram capturadas com o painel **em viewport** (H02-F04), após `scrollIntoView` de `#cost-estimated` / `#cost-materials` e espera de dois quadros.

**Prova extra (restauração visual):** `01-baseline-d2-422.png` e `05-restaurado-d2-422.png` são **byte a byte idênticas** (`SHA-256 5cb1ecd2…3ba2ba` nos dois arquivos). Não é reuso de arquivo — são duas capturas em momentos distintos (antes da alteração e depois da restauração), e o resultado idêntico mostra que a tela voltou **pixel a pixel** ao estado anterior.

---

## 8. Restauração e integridade (13/13 asserções)

### 8.1 R1 — o material voltou a ser **exatamente** o que era (4/4)

| Asserção | Esperado | Obtido |
|---|---|---|
| `restore` concluído sem erro | exit 0 | exit **0** — `Restauração: reference_cost = 0.0000 · linha idêntica ao snapshot = true` |
| Banco de volta em `0.0000` | `0.0000` | **`0.0000`** (`finalCost`) |
| `h02-cost-change.json` registra `restored` + `identicalToSnapshot` | `restored`, `true` | **`restored`**, **`true`** (`restoredAt 2026-10-22T17:08:24.182Z`) |
| Linha do material `#2` idêntica ao *snapshot* em **todas as colunas** | `[]` | **`[]`** (`remainingDifferences` vazio) |

A linha restaurada foi comparada **coluna a coluna**, não apenas no `reference_cost`. Um `UPDATE` que “devolvesse o número” mas mexesse em `updated_at` seria detectado — e **não** foi: o material `#2` continua com `updated_at = 2026-10-21 10:20:48`, anterior a toda a rodada (confirmado por `SELECT` final ao término da execução).

### 8.2 R2 — D-2 volta a bloquear (5/5)

| Verificação | Obtido |
|---|---|
| API após restaurar | **422** com `errors.calculation_blockers[0].code = "material.zero_cost"` |
| Tela após restaurar | mensagem de erro do motor + a mesma pendência, **sem** totais e **sem** grids |
| Nenhum resíduo numérico na tela | `#cost-totals` e os três grids ausentes |
| Captura | `05-restaurado-d2-422.png` |

Ou seja: a rodada **não** deixou o ambiente com uma ficha “calculável” artificialmente. O estado final do produto é **idêntico** ao de entrada, e o comportamento observável (422) também.

### 8.3 R3 — não-escrita (4/4)

| Prova | Antes | Depois |
|---|---|---|
| `technical_sheets` | 6 | **6** |
| `technical_sheet_versions` | 8 | **8** |
| `technical_sheet_stages` | 6 | **6** |
| `technical_sheet_stage_materials` | 8 | **8** |
| `technical_sheet_stage_resources` | 6 | **6** |
| `MAX(technical_sheet_versions.updated_at)` | `2026-10-21 16:50:03` | **`2026-10-21 16:50:03`** |
| Soma de `materials.reference_cost` (5 materiais) | `1.8590` | **`1.8590`** |
| Soma de `productive_resources.hourly_cost` (3 recursos) | `593.4000` | **`593.4000`** |
| `MAX(technical_sheet_stage_materials.updated_at)` | `2026-10-21 16:40:51` | **`2026-10-21 16:40:51`** |

| Prova de tráfego | Resultado |
|---|---|
| Requisições de escrita não seguras registradas (excluindo `/auth/login`, o login real do roteiro) | **0** (`unexpectedWrites = []`) |
| Chamadas `GET …/cost` | **10** — 1 por caso de API (3), 1 por caso de tela (3), mais **2 na linha de base** e **2 na revalidação pós-restauração**, porque o *double mount* do `next dev` (StrictMode) dispara o efeito duas vezes (H02-F02) |
| Erros no console | **4**, todos `Failed to load resource … 422` — os **dois** 422 esperados de D-2 (linha de base e pós-restauração), duplicados pelo duplo *mount* |
| Erros/estados inesperados na API | **0** entre as chamadas que deveriam retornar 200 |

O roteiro mantém uma guarda **`SELECT`-only** no acesso direto ao MySQL: qualquer sentença que não comece por `SELECT` (ou `SHOW`) é abortada antes de chegar ao driver — a única escrita possível na rodada é a do utilitário guardado (§4).

---

## 9. Achados

| ID | Achado | Classificação | Situação |
|---|---|---|---|
| **H02-F01** | A reimplementação independente recebia acentuação corrompida em nomes de material e etapa (“Papel couche 300g” chegava como bytes inválidos), quebrando a comparação de rótulos | **Ferramenta** — o cliente `mysql` do container assume `latin1` no modo `-N -B` | **Corrigido** com `--default-character-set=utf8mb4` nas três ferramentas; nenhum dado foi gravado com encoding errado (a escrita usa literais numéricos) |
| **H02-F02** | O painel dispara **duas** chamadas `/cost` por clique e a linha de base gera **dois** 422 em vez de um | **Ambiente** (`next dev` + React StrictMode duplo *mount*) | **Não é defeito de produto** — em build de produção não há duplo *mount*. O roteiro passou a esperar **pares**, documentando `costCalls = 10` em vez de 8 |
| **H02-F03** | As primeiras execuções falharam por **erro do roteiro**, não da aplicação: (a) o painel de custo **não tem** `<select>` de versão — o roteiro lia um elemento inexistente; (b) as células de grid não usam prefixo `R$`; (c) `case`/`quantity_plain`, chaves auxiliares do roteiro, eram comparadas como campos do contrato | **Ferramenta de verificação** | **Corrigido**: versão lida do selo `v1 · versão em foco`; `cellMoney()` separado de `money()`; chaves auxiliares removidas antes do `compareSubset` |
| **H02-F04** | As capturas iniciais mostravam só o topo da página — o painel de custo fica **abaixo da dobra** em 1600 × 1000 | **Evidência** | **Corrigido** com `screenshotAt(name, selector)` (rolagem + 2 quadros); as 8 capturas finais mostram os números |
| **H02-F05** | Heredocs e saídas longas no terminal integrado do VS Code corrompem/truncam a execução dos roteiros (já registrado no H01 como H01-F05) | **Ferramenta** | **Contornado** executando por arquivo, com `stdout`/`stderr` em `/tmp/*.log` |
| **H02-F06** | `unit_cost` chega com **6 casas** (`199.714500`) e a tela mostra **4** (`199,7145`); `35.0000` vira `R$ 35,00` | **Decisão de contrato** — `UNIT_COST_SCALE = 6` × `MONEY_SCALE = 4` (constantes confirmadas no CodeGraph) | **Não é defeito**; documentado em §7.2. Só vira trabalho se o produto quiser unificar a apresentação (E-03) |
| **H02-F07** | O 422 de D-2 mantém `message` genérico; a causa legível está apenas em `calculation_blockers` | **Herdado do H01** (H01-F02) | **Mantido** — fora do escopo desta rodada; segue em E-02 |
| **H02-F08** | A aptidão do 04.B não considera custo zero (pode exibir “Pronto para cálculo.” acima do bloqueio de D-2) | **Herdado do H01** (A-01, risco de produto) | **Não reavaliado** nesta rodada — no estado restaurado o painel exibiu o erro do motor; decisão de produto segue em E-04 |

> Nenhum achado exige correção de código de produto. Quatro são de ferramenta/evidência (**F01**, **F03**, **F04** corrigidos; **F05** contornado), dois são herdados e registrados (**F07**, **F08**), um é decisão de contrato (**F06**) e um é comportamento de desenvolvimento (**F02**).

---

## 10. Regressão e veredito

### 10.1 Suítes de backend (ambiente isolado GRAF-INF-P1)

| Etapa | Resultado |
|---|---|
| `migrate` / `migrate-status` / `provision` / `checks` | **EXIT=0** (44 tabelas, 22 módulos ativos) |
| `unit` | **OK** — 19 testes, 294 asserções, 1 s |
| `feature` | **OK** — 200 testes, 3.433 asserções, 13 s |
| `full` | **OK** — **219 testes, 3.727 asserções**, 11 s |
| Isolamento | sem portas publicadas, rede `internal`, volume exclusivo `gpros_grafica_tests_mysql_data`; `steps_failed=0`, `suite_exit=0` |

As suítes rodaram **fora** do banco de desenvolvimento, portanto a rodada de homologação **não** interferiu na regressão e vice-versa.

### 10.2 Veredito

**CONCLUÍDO.**

1. A **aritmética** do motor de custo está homologada com **dado real** — não apenas com teste automatizado: `total`, `unit_cost`, `setup_batches` e a composição por etapa/material/recurso coincidem **exatamente** com a reimplementação independente em **três** quantidades, na **API** e na **tela** (83/83 asserções).
2. As três quantidades exercitam o comportamento que dá sentido ao motor: **lote base** (custo unitário = total), **abaixo do lote** (custo fixo não proporcional, unitário quase dobra) e **acima e não múltiplo** (`ceil` → 3 lotes, custo fixo triplicado e diluído).
3. A **restauração** foi provada de forma mais forte que a escrita: linha do material **idêntica coluna a coluna**, `identicalToSnapshot = true`, agregados do banco inalterados, D-2 de volta em API e tela.
4. **Nenhum arquivo de produto foi alterado**, nenhuma migration, seeder, commit ou deploy. As suítes completas seguem verdes (**219 testes / 3.727 asserções**).

### 10.3 Encaminhamentos

| ID | Encaminhamento | Responsável sugerido |
|---|---|---|
| **E-01** | **Fechado por esta entrega** (homologação numérica com dado real e restauração verificada) | — |
| **E-02** | Decidir se o 422 de D-2 deve trazer `message` específico (hoje só `calculation_blockers` explica) | Produto + Engenharia |
| **E-03** | Opcional: alinhar a apresentação de `unit_cost` (6 casas no contrato × 4 na tela) — hoje é decisão consciente, não divergência | Produto |
| **E-04** | Resolver A-01 do H01: aptidão do 04.B não considera custo zero, podendo exibir “Pronto para cálculo.” acima de um bloqueio do motor | Produto |
| **E-05** | Manter um **material com custo declarado** no ambiente de homologação, para que futuras rodadas de custo não dependam de escrita temporária | Engenharia |

---

## 11. Reprodução

```bash
cd docs/reports/evidence/GRAF-BASE-04.C1.H02

# 1) expectativa independente (SOMENTE SELECT) — o custo de teste entra por parâmetro
node gpros-base04c1h02-independent.mjs --cost=0.1250 > /tmp/h02-expected.log 2>&1

# 2) verificação completa (aplica, mede, restaura, prova integridade)
node gpros-base04c1h02-qa.mjs > /tmp/h02-qa.log 2>&1; echo "EXIT=$?"
```

**Pré-condições:** frontend em `localhost:8090`, MySQL `gpros_grafica_dev_mysql` no ar, Chrome disponível para o CDP, e a ficha **30 / v35** com o material **#2** em `reference_cost = 0.0000`. O roteiro falha de forma explícita (sem escrever nada) se o alvo estiver diferente.

**Recuperação em caso de interrupção:** o estado da escrita fica em `h02-cost-change.json`; basta

```bash
node gpros-base04c1h02-cost.mjs restore
```

que restaura a linha a partir do *snapshot* e reconfere coluna a coluna. **Esta rodada terminou com `status = restored`.**

**O que conferir no resultado:** `h02-qa.json` → `totals` (`checks 11`, `passed 11`, `failed 0`, `assertions 83`, `assertionsOk 83`), `numeric.api[]`/`numeric.ui[]` com `diffs` vazios, `snapshotBefore` × `snapshotAfter`, `unexpectedWrites = []`, `consoleErrors` (4 × 422), `costCalls` (**14 registros: 10 `GET` + 4 `RESPONSE`** — o roteiro só grava `RESPONSE` para status ≥ 400, portanto os 4 são os **422 de D-2** duplicados pelo *double mount*) e, em `checks[r3].costCalls`, apenas os **10 `GET`**; e `h02-cost-change.json` → `status = restored`, `identicalToSnapshot = true`, `remainingDifferences = []`.

**Nota operacional (H02-F05):** executar sempre com `stdout`/`stderr` redirecionados para arquivo — heredocs e saídas longas no terminal integrado do VS Code truncam/corrompem a execução.

---

## 12. Anexo — inventário da entrega

| Arquivo | Linhas / tamanho | Papel |
|---|---|---|
| `gpros-base04c1h02-independent.mjs` | 750 linhas | Expectativa independente (`SELECT`-only + guarda anti-escrita), recebe `--cost` |
| `gpros-base04c1h02-cost.mjs` | 228 linhas | Utilitário guardado de `apply`/`restore` com *snapshot* completo |
| `gpros-base04c1h02-qa.mjs` | 1.083 linhas | Roteiro CDP: 11 verificações, 83 asserções, capturas, restauração e integridade |
| `h02-expected.json` | 10,7 KB | Números esperados por caso + linha de base + regras aplicadas |
| `h02-qa.json` | 46,5 KB | Resultado completo (expectativa × API × tela, requisições, console, integridade) |
| `h02-cost-change.json` | 2,6 KB | *Snapshot* da linha do material + `status` + `appliedAt`/`restoredAt` |
| `01-baseline-d2-422.png` … `05-restaurado-d2-422.png` | 8 arquivos, 188.522–194.767 bytes (184–190 KB) | Evidência visual (linha de base, três quantidades, grids, estado restaurado) |
| `docs/reports/GRAF-BASE-04.C1.H02-relatorio.md` | este arquivo | Relatório da entrega |

**Arquivos de produto:** nenhum alterado. Duas provas: (a) **`git status`** não lista nenhuma modificação em `backend/app/Modules/TechnicalSheets/`, `frontend/app/(main)/fichas-tecnicas/` ou `frontend/services/technicalSheetService.ts` — eles aparecem como **não rastreados** (`??`), porque as entregas anteriores do 04.B/04.C1 ainda não foram commitadas; o `H02` contribui apenas com `docs/reports/…`; (b) **`mtime`** — o arquivo de produto mais recente é `TechnicalSheetVersionEditor.tsx`, de **2026-10-22 12:47:26**, anterior ao início da rodada (diretório de evidências criado às **13:56**, capturas às **14:08**). As demais entradas do `git status` (296 no total) são **pré-existentes**: módulo `Clients` (remoções preparadas), `AGENTS.md` e outros relatórios.

**Estado final do ambiente:** material **#2** com `reference_cost = 0.0000` e `updated_at = 2026-10-21 10:20:48` (valor anterior à rodada, confirmando que a restauração não “tocou” a linha), 6 fichas / 8 versões, `MAX(updated_at)` das versões em `2026-10-21 16:50:03`, somas de custo `1.8590` / `593.4000`. A ficha **30** volta a responder **422 `material.zero_cost`**, como antes do H02.
