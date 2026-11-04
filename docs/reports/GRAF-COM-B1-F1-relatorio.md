# GRAF-COM-B1-F1 — NÚCLEO L3 COMPARTILHADO DE CUSTO — RELATÓRIO

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | **GRAF-COM-B1-F1-01** — F1 do `GRAF-COM-B1-ARQ-02` (R2): núcleo **L3** de custo compartilhado (**CB1-01…CB1-07**) com projeção de composição e resolução de insumos, e `TechnicalSheetCostService::calculate()` / `TechnicalSheetReadinessService::evaluate()` **delegando** ao núcleo |
| Produto | GPROS Gráfica (Laravel `^11.31`, API `api/v1`) |
| Escopo permitido | **Somente** F1: extração **aditiva** do núcleo aritmético em `Modules/TechnicalSheets`. **Nenhum** código comercial (L2/CB1-08/CB1-09), **nenhuma** migration, **nenhuma** dependência, **nenhum** `frontend/`, **nenhum** F2–F7 |
| Resultado | **CONCLUÍDO (F1)** — 7 arquivos novos em `Support/Cost`, 2 serviços refatorados de forma aditiva e 1 arquivo de teste novo com **12 testes / 115 asserções**; contratos públicos congelados (§3.9) **preservados** |
| Suíte oficial | `infrastructure/tests/run-suites.sh suites` → **unit 31 / 409** · **feature 219 / 3.743** · **full 250 / 4.152**, `steps_failed=0`, `suite_exit=0`, exit 0 |
| Regressão direcionada | `TechnicalSheetCostCalculationTest` **19 / 278** · `TechnicalSheetsModuleTest` **13 / 200** — arquivos de teste **não alterados** nesta tarefa (`mtime` de 26/27-out) |
| Controle negativo | Projeção mutada (perda de material forçada a `0`) → **6 de 12** testes falham; revertida e conferida **byte a byte** (`diff` vazio) → volta a verde |
| Sem commit / push / deploy | **Sim** — nada commitado, enviado, publicado ou migrado |
| Veredito | **CONCLUÍDO (F1) com 1 ressalva de rastreabilidade** — incidente operacional de exclusão de arquivo descrito na **§7**; **F2 não iniciado**; aguarda homologação do Gerente |

### 0.1 Ferramentas de análise utilizadas (CodeGraph — `AGENTS.md`)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` | Utilizado como **primeira** ação de descoberta, antes de qualquer `grep`/`find`, para mapear `TechnicalSheetCostService`, `TechnicalSheetReadinessService`, `TechnicalSheetService`, os models de ficha/etapa/vínculo e os consumidores (`TechnicalSheetController`, `TechnicalSheetVersionPresenter`) |
| Índice | Atualizado para os símbolos consultados; `codegraph sync` não foi necessário |
| Complementação convencional | `read_files` (`ValidatesVersionPayload`, `BcMath`, models, migrations das tabelas de etapa/vínculo, `TestCase`, teste de feature de custo), `run_commands` (`php -l`, PHPUnit, `git status`/`diff`, contagens) |
| Escrita | `editor` (7 arquivos novos de `Support/Cost`, 2 serviços, 1 teste e este relatório) |

### 0.2 Fatos que delimitaram a execução

| # | Fato | Consequência |
|---|---|---|
| F1 | As 15 regras de R-16 (§4.6 do 04.B) e o D-2 (§4.13.1 do 04.C1) já eram derivados da versão persistida | A extração precisou projetar **o mesmo dado**, sem criar, relaxar ou reordenar regra |
| F2 | Os números homologados do 04.C1/R13 são conhecidos (materiais `188.1000`, tempo `1030.0000`, preparação `20.0000`, total `1238.1000`, `unit_cost 1.238100`, `setup_batches 1`) | A expectativa pode ser **externa** ao código, escrita à mão — os dois caminhos não podem divergir juntos do contrato |
| F3 | A escrita do 04.B **recusa** material inativo, insumo de outra empresa e reaproveitamento do mesmo recurso/material em etapas de uma versão | Cenários hostis (T-EQ-02/03, T-PR-04) só existem **depois** do save, por mutação direta em `DB::table` |
| F4 | `technical_sheet_versions` tem `active_guard`/`draft_guard` (unicidade de ativa/rascunho por ficha) | A ativação do fixture mantém as duas guardas coerentes (`active_guard = 1`, `draft_guard = null`) |
| F5 | `audit_logs.user_id` é `NOT NULL` (`2026_04_22_160006_...:16`) | O fixture cria **usuário** (e grupo) para que a escrita auditada da ficha não falhe |

---

## 1. Escopo executado

| Item | Entrega | Status |
|---|---|---|
| **CB1-01** | `Support/Cost/TechnicalSheetCostComposition` (DTO `readonly`) | **CONCLUÍDO** |
| **CB1-02** | `Support/Cost/CompositionStage` (DTO `readonly`) | **CONCLUÍDO** |
| **CB1-03** | `Support/Cost/CompositionMaterialLink` (DTO `readonly`) | **CONCLUÍDO** |
| **CB1-04** | `Support/Cost/CompositionResourceLink` (DTO `readonly`) | **CONCLUÍDO** |
| **CB1-05** | `Support/Cost/CostInsumoMap` (mapa de insumos resolvidos) | **CONCLUÍDO** |
| **CB1-06** | `TechnicalSheetCostService::calculateFromComposition()` (porta pública nova) | **CONCLUÍDO** |
| **CB1-07** | `Support/Cost/TechnicalSheetCostCompositionProjector` | **CONCLUÍDO** |
| — | `Support/Cost/TechnicalSheetCostInsumoResolver` (duas portas, um mapa) | **CONCLUÍDO** |
| **CB1-08/CB1-09** | Agregado comercial (`QuoteItemConfiguration`/`…Choice`) | **NÃO INICIADO** (escopo de F2+) |
| F2–F7 | Restante da B1 | **NÃO INICIADO** |

---

## 2. Arquivos

### 2.1 Arquivos novos — `backend/app/Modules/TechnicalSheets/Support/Cost/`

| Arquivo | Linhas | Papel | Não faz |
|---|---|---|---|
| `CompositionMaterialLink.php` | 59 | Vínculo material↔etapa declarado (`material_id`, `quantity`, `unit`, `materialUnitFactor`, `baseUnitFactor`, `wastePercent`, `consumptionMode`, `sourceLinkId`) | Não calcula consumo final |
| `CompositionResourceLink.php` | 42 | Vínculo recurso↔etapa (`productiveResourceId`, `multiplicity`, `isPrimary`, `sourceLinkId`) | Não calcula custo/hora |
| `CompositionStage.php` | 124 | Etapa: sequência, operação, tempos, custo/modalidade de preparação, terceirização, vínculos; helpers `hasPrimaryResource()`, `chargesDeclaredSetupCost()`, `chargesResourceSetupCost()`, `resolvedSetupCostMode()` | Não calcula nada |
| `CostInsumoMap.php` | 179 | Mapa `id ⇒ {code, name, unit, status, is_active, reference_cost | hourly_cost, fixed_setup_cost}`; `fromModels()`, `fromRows()`, `empty()`, leitores `material()`, `resource()`, `operation()`, `referenceCost()`, `hourlyCost()`, `fixedSetupCost()`, `isEmpty()` | Não aceita valor vindo de L2; não faz I/O |
| `TechnicalSheetCostComposition.php` | 74 | Raiz: identificação da ficha/versão, `baseQuantity`, `baseUnit`, `commercialUnitFactor`, `versionStatus`, etapas; `toArray()` | Não contém dinheiro, margem nem total |
| `TechnicalSheetCostCompositionProjector.php` | 127 | `project(TechnicalSheetVersion)` → DTO; normaliza `setup_cost_mode` legado pela mesma regra do motor | Não consulta banco, não escreve |
| `TechnicalSheetCostInsumoResolver.php` | 128 | `fromRelations($version)` (zero consulta) e `resolve($companyId, $composition)` (3 consultas em lote, `where company_id`) | Não resolve insumo de outra empresa |

### 2.2 Serviços refatorados (aditivo)

| Arquivo | Linhas | O que mudou |
|---|---|---|
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetCostService.php` | 664 | Construtor recebe `TechnicalSheetCostCompositionProjector` + `TechnicalSheetCostInsumoResolver`; `calculate()` **passou a projetar a versão e delegar**; novas portas públicas `calculateFromComposition()` e `calculateComposition()`; métodos privados passaram a receber `CompositionStage`/`CompositionMaterialLink`/`CostInsumoMap`; nova constante `CODE_COMPOSITION_SETUP_COST_MODE_INVALID = 'composition.setup_cost_mode_invalid'` |
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetReadinessService.php` | 297 | Construtor recebe `projector` + `insumos`; `evaluate()` delega para `evaluateComposition()` usando as relações **já carregadas**; `stageBlockers()`/`materialBlockers()` leem o `CostInsumoMap` em vez de navegar nos models |

### 2.3 Teste novo

| Arquivo | Linhas | Conteúdo |
|---|---|---|
| `backend/tests/Unit/TechnicalSheetCostCompositionEquivalenceTest.php` | 1.180 | **12 testes / 115 asserções** — T-EQ-01…06 e T-PR-01…06 (§3), com fixtures montadas pelo serviço oficial do 04.B e hostilidade injetada **após** o save |

### 2.4 Arquivos que **não** foram tocados

`frontend/` (nenhum arquivo), `database/migrations*` (nenhuma migration), seeders, `composer.json`/`package.json` (nenhuma dependência), controllers, rotas, requests, presenters, `TechnicalSheetService` (mtime `2026-10-26T12:07`, anterior a esta entrega) e `AuditLogService`.

---

### 2.5 Entradas `M` pré-existentes no mesmo módulo (não são do F1)

O `git status` do módulo mostra outras entradas modificadas — **todas anteriores** a esta tarefa, herdadas das entregas não commitadas de 26/27-out:

| Arquivo | `mtime` |
|---|---|
| `Models/TechnicalSheetStage.php` | 2026-10-26T11:39 |
| `Presenters/TechnicalSheetVersionPresenter.php` | 2026-10-26T11:43 |
| `Services/TechnicalSheetService.php` | 2026-10-26T12:07 |
| `tests/Feature/TechnicalSheetCostCalculationTest.php` | 2026-10-26T11:54 |
| `Requests/Concerns/ValidatesVersionPayload.php` · `Requests/StoreTechnicalSheetRequest.php` · `Requests/UpdateTechnicalSheetVersionRequest.php` | 2026-10-27T09:51 |
| `tests/Feature/TechnicalSheetsModuleTest.php` | 2026-10-27T09:41 |

Os arquivos **desta entrega** têm `mtime` de 4-nov: `Support/Cost/*` **09:21–09:58**, `TechnicalSheetCostService.php` **09:28**, `TechnicalSheetReadinessService.php` **09:30**, teste novo **09:55**. Nenhum arquivo de `frontend/` foi tocado por mim (as entradas `M`/`??` de `frontend/` são das entregas R13-F2/F3).

---


## 3. Contratos preservados (R2 §3.9) e o que é novo

### 3.1 Preservado — nada disso mudou

| Contrato | Situação |
|---|---|
| `calculate(int $companyId, int $sheetId, int $versionId, mixed $quantity): array` | Assinatura e comportamento **idênticos**; continua resolvendo ficha/versão com `company_id` (404), validando `quantity > 0` (422) e devolvendo 409 `version.not_active` |
| Envelope de resposta | Mesmas chaves: `ready`, `status`, `blockers[]` e `result{technical_sheet_id, …, totals{materials, time, setup, setup_stage, setup_resource, outsourced, total, unit_cost}, stages[], calculated_at}` |
| Escalas e arredondamento | `MONEY_SCALE 4`, `UNIT_COST_SCALE 6`, `QUANTITY_SCALE 6`, `DECLARED_QUANTITY_SCALE 4`, `MINUTES_SCALE 4`, `PERCENT_SCALE 2` — constantes **intactas** |
| Fórmulas C1–C6 / D-3 / R-13 | Mesmas contas, mesma ordem, `BcMath`; nenhuma expressão trocada por float |
| R-16 (15 regras) e D-2 | Mesmos `code`, `message`, `path` e **mesma ordem** |
| `evaluate(TechnicalSheetVersion, CatalogItem): array` | Assinatura e resultado iguais; agora delega |
| HTTP | `TechnicalSheetController` e `TechnicalSheetVersionPresenter` não foram alterados |

### 3.2 Novo — só o que o F1 autoriza

| Item | Regra |
|---|---|
| `calculateFromComposition(TechnicalSheetCostComposition, CatalogItem, mixed $quantity, CostInsumoMap): array` | Núcleo puro: **não** valida estado de versão (não há versão), **revalida** `quantity > 0` e recusa modalidade desconhecida |
| `calculateComposition(int $companyId, TechnicalSheetCostComposition, CatalogItem, mixed $quantity): array` | Porta de L2: resolve insumos **sempre** por `company_id` (D-B1-03), aplica D-2 e devolve o mesmo envelope |
| `evaluateComposition(TechnicalSheetCostComposition, TechnicalSheetVersion, CatalogItem, CostInsumoMap): array` | R-16 sobre a composição; `base_unit`/`base_quantity`/fator comercial/`item` continuam vindo do registro real (são condições da versão e do catálogo, não da composição) |
| `composition.setup_cost_mode_invalid` | **Única regra nova**: modalidade fora de `TechnicalSheetStage::SETUP_COST_MODES` numa composição montada à mão ⇒ `InvalidArgumentException` (erro de programação, não 422 do contrato congelado), em vez de cobrar a parcela errada |
| `CostInsumoMap` | Insumo **inativo** continua resolvido (`is_active = false`) e vira blocker R-16; insumo **ausente** (outra empresa/inexistente) não entra no mapa e o D-2 o trata como custo não declarado |

---

## 4. Testes — `TechnicalSheetCostCompositionEquivalenceTest` (12/115)

### 4.1 Equivalência de resultado (T-EQ)

| Teste | Cenário | Verificação |
|---|---|---|
| **T-EQ-01** | Versão ativa do cenário homologado, `Q = 1000` | Envelope **idêntico** entre as duas portas (só `calculated_at` normalizado) **e** totais externos `188.1000 / 1030.0000 / 20.0000 / 1238.1000`, `unit_cost 1.238100`, `setup_batches 1` |
| **T-EQ-02** | Material inativado **após** o save, com preparação sem tempo e sem custo | `evaluate()` **e** `evaluateComposition()` devolvem o **array idêntico** e `calculate()` relata os mesmos 3 bloqueios na mesma ordem — `stage.setup_time_missing`, `stage.setup_cost_missing`, `stage.material_inactive` — com os mesmos `path`; `ready = false` e `result = null` |
| **T-EQ-03** | Material **e** recurso com custo `0` | Mesmos bloqueios de D-2 (`material.zero_cost` **e** `stage.resource_zero_cost`), mesmos `code`/`message`/`path` e mesma ordem; `ready = false` com `result = null` nos dois caminhos |
| **T-EQ-04** | Versão em **rascunho** | `calculate()` devolve D-5 (`version.not_active`, `path = status`); a porta nova devolve o **mesmo** `status` e prova que o bloqueio é de estado, não de conta: a aritmética do rascunho é a mesma da ativa (`1238.1000`) |
| **T-EQ-05** | `Q ∈ {0.0001, 1, 1000, 1000.5}` | Envelope idêntico nas quatro quantidades, com `setup_batches` `{1, 1, 1, 2}` e totais externos `51.1881 / 1238.1000 / 1288.6941` |
| **T-EQ-06** | Modalidades `stage`, `resource`, `stage_plus_resource`, `Q = 1500` (2 lotes) | Mesma parcela nos dois caminhos: `stage` 40,00 / total 1882,15 · `resource` 100,00 (`setup_stage` 0) / 1942,15 · `stage_plus_resource` 140,00 (40 + 100) / 1982,15 |

### 4.2 Projeção e resolução (T-PR)

| Teste | Verificação |
|---|---|
| **T-PR-01** | `project()` copia ids, sequências, rótulo, tempos, custo/modalidade, terceirização, quantidade/unidade/fatores/perda de cada vínculo — campo a campo, sem inventar valor |
| **T-PR-02** | Modalidades válidas preservadas e legado (`null`/valor antigo) normalizado pela **mesma** regra do motor |
| **T-PR-03** | `resolve()` **nunca** devolve insumo de outra empresa: os ids gravados são trocados pelos da empresa B direto no banco após o save, e o mapa da empresa A vem **vazio** (`material`/`referenceCost`/`resource`/`hourlyCost`/`fixedSetupCost`/`operation` = `null`, `isEmpty()` = `true`); o D-2 bloqueia (`material.zero_cost` + `stage.resource_zero_cost`) em vez de usar o custo alheio. **Controle positivo**: na empresa dona dos insumos a conta fecha em `1238.1000` |
| **T-PR-04** | Exatamente **3 consultas** em lote (`materials`, `productive_resources`, `productive_operations`, na ordem) para 5 insumos em 2 etapas; `fromRelations()` faz **zero** consulta; as duas portas produzem o mesmo mapa |
| **T-PR-05** | Projeção **determinística** (duas chamadas ⇒ `toArray()` idêntico) e **sem efeito colateral** (snapshot de ficha/versão/etapas/vínculos igual antes e depois); `commercial_unit_factor` atravessa a projeção **sem conversão** (`1000.000000`) |
| **T-PR-06** | A porta continua segura isolada: composição montada à mão com modalidade fora do vocabulário ⇒ `InvalidArgumentException` contendo `composition.setup_cost_mode_invalid`; `quantity = 0` ⇒ `ValidationException` com `['A quantidade deve ser maior que zero.']` na chave `quantity` (sem depender do HTTP) |

### 4.3 Por que 12 e não os 10 de §13

A tabela §13 do `GRAF-COM-B1-ARQ-02` prevê **T-EQ-01…05 + T-PR-01…05** (10). Foram acrescentados dois, sem remover nem enfraquecer nenhum:

- **T-EQ-06** — a decomposição de preparação (`setup_stage`/`setup_resource`) entrou no motor no **R13-F1/F2** e o envelope a expõe; sem esse teste, uma regressão de modalidade passaria pela equivalência (os dois caminhos erram juntos);
- **T-PR-06** — `composition.setup_cost_mode_invalid` é a **única** regra nova do F1 e não existe em nenhum caminho HTTP (a escrita sempre normaliza), logo só é observável chamando a porta diretamente.

### 4.4 `CostInsumoMap` não tem `toArray()`

O T-PR-04 compara as duas portas **campo a campo** (`material()`, `referenceCost()`, `resource()`, `hourlyCost()`, `fixedSetupCost()`, `operation()`) em vez de comparar arrays inteiros — o mapa é imutável e expõe só leitores; nenhum método de introspecção foi criado apenas para o teste.

---


## 5. Execução e evidências

### 5.1 Testes direcionados (execução no runtime oficial, rede de testes)

| Arquivo | Resultado |
|---|---|
| `tests/Unit/TechnicalSheetCostCompositionEquivalenceTest.php` | **OK — 12 testes / 115 asserções** |
| `tests/Feature/TechnicalSheetCostCalculationTest.php` | **OK — 19 testes / 278 asserções** (arquivo não alterado nesta tarefa) |
| `tests/Feature/TechnicalSheetsModuleTest.php` | **OK — 13 testes / 200 asserções** (arquivo não alterado nesta tarefa) |
| Os três juntos | **OK — 44 testes / 593 asserções**, exit 0 |

### 5.2 Suíte oficial — `infrastructure/tests/run-suites.sh suites`

| Suite | Resultado | Duração |
|---|---|---|
| unit | **EXIT=0 — 31 testes / 409 asserções** | 13 s |
| feature | **EXIT=0 — 219 testes / 3.743 asserções** | 30 s |
| full | **EXIT=0 — 250 testes / 4.152 asserções** | 20 s |
| Resumo | `steps_failed=0` · `suite_exit=0` · `suites_ran=1` | — |

A suíte rodou sobre o **estado final** do código: a única alteração posterior foi a reversão do controle negativo (§6), provada **byte a byte** (`diff` vazio contra o backup feito antes da mutação) e reconfirmada pela reexecução dos testes direcionados após a reversão.

Comparação com a linha de base registrada no `GRAF-COM-B0` (unit 19/294 · feature 219/3.708 · full 238/4.002): unit **+12 testes / +115 asserções** — exatamente o arquivo novo desta entrega — e feature **+35 asserções com os mesmos 219 testes**. Nenhum teste de **feature** foi criado ou editado no F1 (o único arquivo de teste novo está em `tests/Unit`), logo esse delta de asserções **não** é do F1: vem das entregas anteriores ainda não commitadas no working tree.

### 5.3 Sintaxe

`php -l` em **10 arquivos** (7 de `Support/Cost` + 2 serviços + 1 teste): **10 × “No syntax errors detected”**, exit 0.

### 5.4 Evidências versionadas

`docs/reports/evidence/GRAF-COM-B1-F1/`

| Arquivo | Conteúdo |
|---|---|
| `b1f1-targeted-tests.log` | Os três arquivos direcionados (44/593, exit 0) |
| `b1f1-suites.log` + `b1f1-suites-summary.txt` | Resumo da suíte oficial (§5.2) |
| `b1f1-php-lint.log` | `php -l` dos 10 arquivos |
| `b1f1-negative-control-mutant.log` | Execução com a projeção mutada (§6) |
| `b1f1-after-restore.log` | Reexecução após a reversão (§6) |

---

## 6. Controle negativo — os testes não são tautológicos

Uma equivalência pode passar “de graça” se as duas portas compartilham o erro. Para provar que não é o caso, o **projetor** foi mutado de propósito, num único ponto (`TechnicalSheetCostCompositionProjector.php:63`): `wastePercent: BcMath::of($link->waste_percent)` → `BcMath::of("0")`.

| Etapa | Resultado |
|---|---|
| Teste com o mutante | **FALHA — `Tests: 12, Assertions: 89, Failures: 6`**, exit 1 |
| Testes que falharam | **T-EQ-01** (totais homologados), **T-EQ-04** (aritmética do rascunho = ativa), **T-EQ-05** (quatro quantidades), **T-EQ-06** (três modalidades de preparação), **T-PR-01** (projeção copia o declarado), **T-PR-03** (insumo/valor estranho à empresa não entra na conta) |
| Testes que permaneceram verdes | T-EQ-02, T-EQ-03, T-PR-02, T-PR-04, T-PR-05, T-PR-06 — coerente: nenhum deles depende de perda |
| Reversão | `diff /tmp/b1f1-projector-backup.php app/.../TechnicalSheetCostCompositionProjector.php` → **vazio** (`RESTORED_IDENTICAL`), linha 63 restaurada com `$link->waste_percent` |
| Reexecução após a reversão | **OK — 12 testes / 115 asserções**, exit 0 |

Conclusão: os dois caminhos **não** erram juntos — a expectativa externa (totais escritos à mão a partir do homologado do 04.C1) e a projeção são checadas por testes distintos e sensíveis.

---

## 7. Incidente operacional — exclusão de `TechnicalSheetReadinessService.php` (**ressalva**)

| Item | Descrição |
|---|---|
| O que aconteceu | Durante a refatoração, um comando de limpeza removeu `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetReadinessService.php` **com as alterações do F1 ainda não commitadas** |
| O que foi feito | O arquivo foi **reconstruído** a partir do estado anterior ao F1 e a refatoração aditiva foi **reaplicada**: construtor com `projector` + `insumos`, `evaluate()` delegando para `evaluateComposition()`, e `stageBlockers()`/`materialBlockers()` lendo o `CostInsumoMap` (R-16 com as 15 regras, mesmos `code`/`path`) |
| Validação possível | (a) `php -l` limpo; (b) `TechnicalSheetCostCalculationTest` **19/278** e `TechnicalSheetsModuleTest` **13/200** verdes — cobrem D-2 e R-16 pelo HTTP; (c) suíte oficial completa verde (250/4.152), incluindo os testes de R-16 e de pendências de ficha; (d) releitura integral contra a §4.6 do 04.B |
| O que **não** foi possível | **Não existe backup em `/tmp`, `$TMPDIR` ou no Git** (as alterações eram não commitadas): a **identidade byte a byte** do arquivo atual contra o estado anterior à exclusão **não pôde ser provada** |
| Consequência | O comportamento está coberto (todos os testes que exercitam R-16 passam), mas qualquer detalhe **não observável por teste** (comentário, ordem de import, formatação) foi reescrito por mim e não pode ser comparado ao original |
| Encaminhamento | **F1-R02** (§9): o Gerente deve aceitar a reconstrução **ou** pedir a releitura do arquivo (297 linhas) antes do commit. **Não** houve commit, então corrigir é barato |

Nenhum outro arquivo desta entrega passou por exclusão. O projetor foi alterado **de propósito** para o controle negativo e restaurado com `diff` vazio (§6).

---


## 8. O que **não** foi feito

| Item | Situação |
|---|---|
| Migrations / seeders / schema | **Nenhum** — o F1 é só reorganização de código existente |
| Dependências (`composer.json` / `package.json`) | **Nenhuma** adicionada ou removida |
| `frontend/` | **Nenhum** arquivo tocado |
| Controllers, rotas, requests, presenters | **Nenhum** alterado — a API HTTP responde exatamente o mesmo |
| Agregado comercial (**CB1-08/CB1-09**), F2–F7 | **Não iniciados** |
| Commit / push / deploy | **Não executados** |
| Dados | Nenhum dado de produção/homologação lido por escrita; os fixtures vivem em transação (`DatabaseTransactions`) e são revertidos |

### 8.1 Condições de STOP — nenhuma atingida

| Condição | Resultado |
|---|---|
| Mudança de fórmula, escala, arredondamento ou contrato | **Não ocorreu** |
| Divergência T-EQ entre os dois caminhos | **Não ocorreu** (12/12 verdes) |
| Vazamento entre empresas | **Não ocorreu** — o resolvedor filtra por `company_id` e o **T-PR-03** prova que insumo de outra empresa **não** entra no mapa (e que o D-2 bloqueia em vez de usar custo alheio) |
| Necessidade de schema/migration | **Não ocorreu** |

---

## 9. Pendências e observações

| ID | Item | Encaminhamento |
|---|---|---|
| **F1-R01** | A recomendação §13.1 de “varrer todas as versões de todas as empresas” foi **parcialmente** atendida: a equivalência compara as duas portas sobre **fixtures** (empresas isoladas do teste), não sobre o banco de desenvolvimento | Fazer a varredura em **F2** ou numa tarefa de verificação, quando houver um chamador L2 real |
| **F1-R02** | **Identidade byte a byte** de `TechnicalSheetReadinessService.php` não verificável (§7) | Aceite do Gerente **ou** releitura do arquivo (297 linhas) antes do commit |
| **F1-R03** | Dois testes além dos 10 previstos em §13 (**T-EQ-06**, **T-PR-06**), com justificativa na §4.3 | Ratificar a ampliação (nenhum teste previsto foi removido) |
| **F1-R04** | Working tree **já estava sujo** antes desta tarefa (**24 arquivos `M`** + **164 `??`** de entregas anteriores não commitadas) | Não misturar commits: separar o F1 (10 arquivos: 7 novos + 2 serviços + 1 teste) ao commitar |
| **F1-R05** | `CostInsumoMap` não expõe `toArray()`; o teste compara campo a campo | Manter assim — não criar introspecção só para teste |
| **F1-R06** | `composition.setup_cost_mode_invalid` é `InvalidArgumentException` (erro de programação), **não** um `code` do envelope congelado | Se o Gerente quiser bloqueio de contrato, isso muda a §3.9 — decisão dele, não do F1 |

---

## 10. Veredito

**CONCLUÍDO (F1)** — com **1 ressalva de rastreabilidade** (F1-R02, §7).

O núcleo L3 está extraído e é o **único** caminho aritmético: `calculate()` e `evaluate()` delegam, o envelope e as fórmulas continuam idênticos, e as duas portas novas (`calculateComposition()` e `evaluateComposition()`) devolvem o mesmo resultado sobre a mesma composição — provado por 12 testes com expectativa externa e por um controle negativo que derruba 6 deles ao mutar a projeção.

Nada foi commitado, migrado, publicado ou implantado. **F2 não iniciado** — aguardando homologação do Gerente.

