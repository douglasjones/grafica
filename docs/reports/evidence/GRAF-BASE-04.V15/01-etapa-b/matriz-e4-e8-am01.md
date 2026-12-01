# GRAF-BASE-04.V15 — Etapa B: matriz E4–E8 × requisitos AM-01

**Data:** 2026-10-26 (UTC)
**Natureza:** inspeção **somente leitura de código** (modelos, migrations-core, requests, serviços, apresentadores).
**Limite:** o banco de desenvolvimento e o banco de testes estavam **inacessíveis** (falha de I/O do Docker — ver `00-guardas/03-docker-diagnostico-io.txt`). Todo item de natureza *cadastral* está marcado **NÃO FOI POSSÍVEL COMPROVAR**; a coluna “Situação” descreve **capacidade do modelo implementado**, comprovada por leitura de código, não por consulta a dados.

Ferramentas: `codegraph_explore` (`TechnicalSheetCostService`, `TechnicalSheetReadinessService`, `TechnicalSheetVersion`, `UnitVocabulary`, `ProductiveResource`, `ProductiveResourceCostHistory`, `CatalogItem`, `Material`, `ProductiveResourceType`) + leitura direta de `backend/database/migrations-core` e `frontend/.../TechnicalSheetCostPanel.tsx`.

## 1. AM-01 → requisitos técnicos derivados

| # | Requisito derivado do orçamento AM-01 | Módulo | Evidência no código | Situação |
|---|---|---|---|---|
| R1 | Serviço/produto gráfico com unidade de venda em **m²** | E4 | `CatalogItem::UNIT_SQUARE_METER` (`CatalogItem.php:33`), `UNITS` (:58-64) | **SUPORTA** |
| R2 | Serviço de venda em **metro linear** (perfil LED, 11,60 m) | E4 | `CatalogItem::UNIT_LINEAR_METER` (`CatalogItem.php:36`) | **SUPORTA** |
| R3 | Serviço vendido por **unidade** (letreiro, 1 un) | E4 | `CatalogItem::UNIT_UNIT` / `UNIT_THOUSAND` (`CatalogItem.php:29-31`) | **SUPORTA** |
| R4 | Item do catálogo **associado a ficha técnica** | E4→E8 | `technical_sheets.catalog_item_id` FK (`2026_10_21_100000_...:32`); índice `technical_sheets_company_item_index` (:45) **não é único** | **SUPORTA** (permite mais de uma ficha por item) |
| R5 | Material de impressão com **custo de referência positivo**, em m² | E5 | `materials.reference_cost` DECIMAL(15,4) default 0 (`2026_10_20_160100_...:58`); `unit` inclui `square_meter` (:47-58); `Material::UNITS` (`Material.php:96-106`) | **SUPORTA** |
| R6 | Material de **laminação** (filme) como insumo distinto | E5 | `Material::TYPE_FLEXIBLE_SUBSTRATE` (`Material.php:37`); tipos em `materials.type` (:38-46) | **SUPORTA** |
| R7 | Consumo por m² **com perda/sangria** | E8 | `technical_sheet_stage_materials.waste_percent` (`2026_10_21_100400_...:44`); aplicado em `TechnicalSheetCostService::computeMaterial` (`:367-369`) | **SUPORTA** |
| R8 | Consumo proporcional ao lote (`per_unit` / `per_batch`) | E8 | `consumption_mode` (`...100400_...:41`); `CostService:355-357` | **SUPORTA** |
| R9 | **Dois processos** (impressão + laminação) na mesma ficha | E7/E8 | `technical_sheet_stages` N por versão, `sequence` + unique por versão/sequência (`2026_10_21_100200_...:32,48-52`) | **SUPORTA** |
| R10 | Recurso produtivo com **custo/hora** e multiplicidade simultânea | E6/E8 | `productive_resources.hourly_cost` DECIMAL(15,4) (`2026_10_20_170000_...:59`); `technical_sheet_stage_resources.quantity` = multiplicidade (`...100300_...:24-27`); `CostService:281-298` | **SUPORTA** |
| R11 | Recurso de **formato amplo** (impressora de grande formato) | E6 | `ProductiveResource::TYPE_LARGE_FORMAT` (`ProductiveResource.php:82-88`) | **SUPORTA** |
| R12 | **Tempo de execução por unidade-base** e **preparação por lote** na ficha | E7→E8 | `technical_sheet_stages.run_time_minutes`/`setup_time_minutes`/`setup_cost` (`...100200_...:37-39`); `CostService:259-263,301` | **SUPORTA PARCIALMENTE** — tempos da **operação** (`productive_operations`, `...190200_...:42-43`) **não são herdados**: `TechnicalSheetService:1127-1129` grava só o payload da etapa e o editor não pré-preenche (`TechnicalSheetVersionEditor.tsx:172-174`) |
| R13 | **Custo fixo de preparação do recurso** no custo | E6→E8 | `productive_resources.fixed_setup_cost` existe e é historicizado (`2026_10_20_180000_...:56`; `ProductiveResource.php:168,186`), mas **nenhum** ponto do motor o consome: `CostService` usa só `stage.setup_cost` (:301) e `stage.setup_time_minutes` (:262) | **NÃO SUPORTA no E8** (há cadastro, não há uso no cálculo) |
| R14 | Bloqueio D-2 para material/recurso com custo zero | E8 | `CostService::zeroCostBlockers` (`:135-170`); códigos `material.zero_cost` / `stage.resource_zero_cost` (`:37,40`) | **SUPORTA** |
| R15 | Bloqueio D-5 para versão não ativa | E8 | `CostService:86-97` (`version.not_active`) | **SUPORTA** |
| R16 | Precisão decimal sem `float`; arredondamento só na saída | E8 | `BcMath::INTERNAL_SCALE = 12` (`BcMath.php:22`); `MONEY_SCALE = 4`, `UNIT_COST_SCALE = 6` (`CostService:42-46`) | **SUPORTA** |
| R17 | Versionamento (rascunho/ativa/inativa), uma ativa por ficha | E8 | `TechnicalSheetVersion::STATUS_*` (`:27-36`), `active_guard`/`draft_guard` (`...100100_...:36-37`) | **SUPORTA** |
| R18 | Item em m² **com** consumo declarado em metro linear (conversão entre dimensões) | E8 | `UnitVocabulary::sameDimension` (`:125-131`) recusa dimensões distintas; `f_b`/`f_m` só dentro da dimensão (R-05/DA-07) | **NÃO SUPORTA por decisão de projeto** (coerente com DA-07 — não é lacuna a corrigir) |
| R19 | Conjunto **real** de materiais/recursos/processos com custo positivo no ambiente | E4–E7 | — | **NÃO FOI POSSÍVEL COMPROVAR** (Docker indisponível) |
| R20 | Execução do cenário numérico no banco isolado de testes | E8 | `infrastructure/tests/run-suites.sh`, `docker-compose.tests.yml` | **NÃO FOI POSSÍVEL COMPROVAR** (Docker indisponível) |


## 2. Fórmula efetivamente implementada (E8) — leitura verbatim

`TechnicalSheetCostService::calculate` (`:70-128`), na ordem real dos portões:

1. ficha inexistente/descartada → **404** (`TechnicalSheetService::find`)
2. quantidade `<= 0` → **422** (`quantity`)
3. versão não ativa → `ready=false`, `version.not_active` (**HTTP 409** no controller)
4. aptidão do 04.B (`TechnicalSheetReadinessService::evaluate`, 15 códigos) → **422** `calculation_blockers`
5. **D-2** (`zeroCostBlockers`) → **422**
6. cálculo (`buildResult`)

Composição por etapa (`computeStage`, `:252-338`):

```
lotes            = ceil(Q / BQ)                                 (D-3, BcMath::ceilDiv)
material         = consumo_declarado × (per_unit ? Q : Q/BQ)    (:355-357)
consumo_material = material / f_m                               (:361-365)  [f_b NÃO entra]
consumo_c_perda  = consumo_material × (1 + perda/100)           (:367-369)
custo_material   = consumo_c_perda × reference_cost             (:372-373)
minutos          = preparação × lotes + execução × Q            (:262-263)
custo_tempo      = (minutos / 60) × hourly_cost × multiplicidade(:284)
custo_preparação = stage.setup_cost × lotes                     (:301)
terceirizado     = 0 | custo × Q | custo × (Q/BQ)               (:405-422)
total_etapa      = materiais + tempo + preparação + terceirizado(:304-307)
total            = Σ etapas                                     (:201-204)
unit_cost        = total / Q                                    (:236)  [6 casas]
```

## 3. Conclusões da Etapa B

- O caso **AM-01 “impressão + laminação” é representável** pelo modelo atual: duas etapas com operações distintas, um material em m² por etapa, um recurso por etapa, lote base em m² e item comercial em m² (sem fator comercial). Não há impedimento arquitetural para o cenário V15.
- **Duas lacunas de aderência** registradas (não corrigidas, fora do escopo desta SPEC): (i) tempos/custos da **operação** não são herdados pela etapa (R12); (ii) **`fixed_setup_cost` do recurso não entra no cálculo** (R13) — o custo de preparação cobrado vem exclusivamente de `stage.setup_cost`.
- Nenhuma conclusão desta seção depende de dado existente; a **conferência cadastral** (R19) permanece pendente de ambiente.
