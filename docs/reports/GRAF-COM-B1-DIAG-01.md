# GRAF-COM-B1-DIAG-01 — DIAGNÓSTICO DA INTEGRAÇÃO DE CUSTOS

## 0. Controle do documento

| Campo | Conteúdo |
|---|---|
| **Projeto** | Agiliza — GPROS Gráfica |
| **Documento** | `docs/reports/GRAF-COM-B1-DIAG-01.md` |
| **SPEC de origem** | `GRAF-COM-B1-DIAG-01` — Diagnóstico da integração de custos |
| **Revisão** | **R0** (primeira emissão) |
| **Data** | 3 de novembro de 2026 |
| **Destinatário** | Engenharia / Gerente de Produto |
| **Modalidade** | **Somente leitura** — nenhum código, teste, migration, schema, dependência, configuração ou infraestrutura foi alterado |
| **Base de código** | branch `main`, `HEAD` = `32b0c0b` (26-out-2026) + alterações não commitadas pré-existentes (§8.4) |
| **Idioma** | pt-BR |

### 0.1 CodeGraph (obrigatório — `AGENTS.md`)

Conforme a regra de ordem obrigatória de análise, a **primeira** ação de descoberta deste diagnóstico foi `mcp__codegraph.codegraph_explore`, em duas consultas:

| # | Ferramenta | Consulta | Resultado |
|---|---|---|---|
| 1 | `mcp__codegraph.codegraph_explore` | `TechnicalSheetCostService calculate cost technical sheet version stage resource material` | 52 símbolos em 6 arquivos; blast radius de `TechnicalSheetStageMaterial` (12 chamadores + suíte `TechnicalSheetCostCalculationTest`) |
| 2 | `mcp__codegraph.codegraph_explore` | `CatalogItem CatalogItemAttribute CatalogAttributeOption Material reference_cost ProductiveResource hourly_cost fixed_setup_cost` | 96 símbolos em 6 arquivos; `CatalogItem` com 43 chamadores (backend + frontend) |

**Estado do índice:** `.codegraph/codegraph.db` com `mtime` de **03/11/2026 12:55** (WAL de 12:55) — índice **atualizado**, anterior a esta sessão; **não** foi necessário executar `codegraph sync`. As duas respostas trouxeram fonte verbatim do disco, e as seções truncadas por orçamento de tokens foram complementadas por leitura direta com intervalo de linhas (registrada em §8.1).

### 0.2 Escopo e não-escopo

**No escopo:** determinar **como** integrar as variáveis específicas de cada item do orçamento ao motor de custos existente (`TechnicalSheetCostService`), reutilizando fichas técnicas sem duplicar cálculo.

**Fora do escopo (proibido nesta SPEC):** implementar qualquer funcionalidade; criar ou alterar código, teste, migration, banco, dependência ou configuração; antecipar **B2**; introduzir cálculo tributário; criar outro motor de custos; presumir qualquer fórmula, margem, markup, piso, percentual ou arredondamento.

### 0.3 Classificação das afirmações

| Marca | Significado |
|---|---|
| **[FATO]** | Lido no código-fonte ou em documento do repositório, com caminho e linha |
| **[INFERÊNCIA]** | Conclusão derivada dos fatos, explicitamente marcada como tal |
| **[RECOMENDAÇÃO]** | Proposta técnica desta etapa, sujeita a aprovação |
| **[DECISÃO]** | Depende do Gerente — não é tomada por este diagnóstico |

### 0.4 Base de evidência

Sete repositórios de evidência foram usados, nesta ordem de confiança: (1) código-fonte verbatim; (2) migrations de `migrations-core`; (3) suíte de testes existente; (4) `AGENTS.md`; (5) `docs/reports/GRAF-COM-01-B-ARQUITETURA.md` (R1); (6) `docs/reports/GRAF-COM-01-A-DIAGNOSTICO.md`; (7) relatórios de homologação das fases anteriores. **Nenhum comportamento foi presumido sem linha de código correspondente.** A lista completa está em §8.

---

## 1. Inventário dos componentes relevantes

### 1.1 Motor de custo — L3 (domínio gráfico)

| Artefato | Caminho | Papel | Situação |
|---|---|---|---|
| `TechnicalSheetCostService` | `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetCostService.php` | **O motor.** Serviço puro: não escreve, não persiste, não audita | **EXISTENTE** e homologado |
| `TechnicalSheetReadinessService` | `.../Services/TechnicalSheetReadinessService.php` | Aptidão para cálculo (R-16); pré-condição do motor | **EXISTENTE** |
| `BcMath` | `.../Support/BcMath.php` | Aritmética decimal (sem `float`) | **EXISTENTE** |
| `UnitVocabulary` | `.../Support/UnitVocabulary.php` | Vocabulário dimensional (6 dimensões) | **EXISTENTE** |
| `TechnicalSheetCostRequest` | `.../Requests/TechnicalSheetCostRequest.php` | Validação de `quantity` (4 casas, sem notação científica) | **EXISTENTE** |
| `TechnicalSheetController::versionCost` | `.../Controllers/TechnicalSheetController.php:207–247` | Tradução do envelope em HTTP (409/422/200) | **EXISTENTE** |
| Rota de custo | `.../Routes/api.php:47–50` | `GET /api/v1/technical-sheets/{id}/versions/{versionId}/cost` | **EXISTENTE** |

### 1.2 Modelo de dados do custo (ficha técnica)

| Artefato | Caminho | O que carrega | Situação |
|---|---|---|---|
| `TechnicalSheetVersion` | `.../Models/TechnicalSheetVersion.php` | `base_quantity`, `base_unit`, `commercial_unit_factor`, `status`, `active_guard`/`draft_guard` | **EXISTENTE** |
| `TechnicalSheetStage` | `.../Models/TechnicalSheetStage.php` | `run_time_minutes`, `setup_time_minutes`, `setup_cost`, `setup_cost_mode`, `is_outsourced`, `outsourced_cost`(`_basis`) | **EXISTENTE** |
| `TechnicalSheetStageMaterial` | `.../Models/TechnicalSheetStageMaterial.php` | `material_id`, `consumption_mode` (`per_unit`/`per_batch`), `quantity`, `unit`, `material_unit_factor` (f_m), `base_unit_factor` (f_b), `waste_percent` | **EXISTENTE** |
| `TechnicalSheetStageResource` | `.../Models/TechnicalSheetStageResource.php` | `productive_resource_id`, `quantity` (multiplicidade), `is_primary` | **EXISTENTE** |
| `TechnicalSheetVariable` | `.../Models/TechnicalSheetVariable.php` | Variável **descritiva** da versão (`manual` ou `catalog_attribute`) | **EXISTENTE, porém sem efeito sobre custo** (DA-05) |
| `TechnicalSheet` | `.../Models/TechnicalSheet.php` | Ficha; `catalog_item_id` **não único** (índice, não constraint) | **EXISTENTE** |

### 1.3 Insumos de custo (L3, cadastros técnicos)

| Artefato | Caminho | Relevante para B1 | Situação |
|---|---|---|---|
| `Material` | `backend/app/Modules/Materials/Models/Material.php` | `reference_cost` (`decimal:4`), `unit`, `type` (7 tipos), histórico em `material_cost_history` | **EXISTENTE** — **sem atributo dimensional** (largura/altura/gramatura) |
| `ProductiveResource` | `backend/app/Modules/ProductiveResources/Models/ProductiveResource.php` | `hourly_cost`, `fixed_setup_cost`, `setup_time_minutes`, `nominal_speed`/`speed_unit`, `type` (inclui `finishing`) | **EXISTENTE** |
| `ProductiveOperation` | `backend/app/Modules/ProductiveProcesses/Models/ProductiveOperation.php` | Operação executável; acabamentos são operações, não entidade própria | **EXISTENTE** |
| `MaterialCostHistory` / histórico de recurso | `.../Materials/Models/MaterialCostHistory.php`, `.../ProductiveResources/Models/ProductiveResourceCostHistory.php` | Rastreabilidade de mudança de custo | **EXISTENTE** |

### 1.4 Catálogo comercial — L2 (vocabulário de variáveis)

| Artefato | Caminho | Papel | Situação |
|---|---|---|---|
| `CatalogItem` | `backend/app/Modules/Commercial/Models/CatalogItem.php` | Item vendável; `modality` (`standardized`/`customizable`), `unit` (5 unidades comerciais) | **EXISTENTE** |
| `CatalogItemAttribute` | `.../Models/CatalogItemAttribute.php` | Característica técnica do item: `name`, `is_required`, `value_type` (`text`/`number`/`single_select`/`boolean`), `position` | **EXISTENTE — sem semântica de custo** |
| `CatalogAttributeOption` | `.../Models/CatalogAttributeOption.php` | Opções de `single_select` (`value`, `position`) | **EXISTENTE — sem preço ou efeito** |
| `TechnicalSheetVariable` (fonte `catalog_attribute`) | `.../TechnicalSheets/Models/TechnicalSheetVariable.php` | Vincula variável da ficha a uma característica do item | **PARCIAL** — só documenta; não calcula |

### 1.5 Orçamento / proposta — L2

| Artefato | Situação | Evidência |
|---|---|---|
| Model, service, rota ou tabela de orçamento/proposta | **INEXISTENTE** | Nenhum artefato além de `Customers`, `CatalogCategory` e `CatalogItem` em `backend/app/Modules/Commercial` |
| Tabelas legadas `client_proposals`/`client_proposal_items` | **REMOVIDAS do schema** | `backend/database/migrations-core/2026_10_16_100000_sanitize_graphics_business_domains.php:92–104` (`BUSINESS_TABLES`) e `:375–380` (`dropBusinessTables()`) |
| Configuração do item de orçamento (overrides/variantes) | **INEXISTENTE** | Busca por `override|variant|derived` em `backend/app/Modules/Commercial`: **0 ocorrências** |
| Precificação (`PricingPolicy`, tabela de preço, margem) | **INEXISTENTE** | `GRAF-COM-01-A-DIAGNOSTICO.md` §3.5; busca por `margin|markup|precific` |
| Aprovação (`approvals`) | **INEXISTENTE** | `GRAF-COM-01-B-ARQUITETURA.md` §1.4 |

### 1.6 Isolamento, autorização e auditoria

| Artefato | Caminho | Papel | Situação |
|---|---|---|---|
| Middlewares da rota de custo | `.../TechnicalSheets/Routes/api.php:20` | `token.expiration`, `auth:sanctum`, `company.context`, `password.changed` | **EXISTENTE** |
| Gate da rota de custo | `.../Routes/api.php:50` | `module.permission:productive.technical_sheets,view` | **EXISTENTE** |
| Escopo por empresa no motor | `CostService.php:78–79` → `TechnicalSheetService::find/findVersion` (`:220`, `:253`) | `forCompany($companyId)` + vínculo ficha↔versão; 404 nunca confirma existência | **EXISTENTE** |
| `AuditLogService` | `backend/app/Services/Audit/AuditLogService.php` | Trilha de auditoria; coluna `origin` já existente | **EXISTENTE** (o motor de custo não audita — é leitura derivada) |
| `TracksUserAudit` | `backend/app/Support/Models/TracksUserAudit.php` | `created_by`/`updated_by` | **EXISTENTE** (12 models) |

---

## 2. Fluxo atual de cálculo de custos

### 2.1 Cadeia de chamada (verbatim do código)

```
GET /api/v1/technical-sheets/{id}/versions/{versionId}/cost?quantity=…
  middleware: token.expiration, auth:sanctum, company.context, password.changed
  gate:       module.permission:productive.technical_sheets,view        Routes/api.php:47-50
    → TechnicalSheetController::versionCost(TechnicalSheetCostRequest,…) Controller.php:207
        companyId ← company.context                                      Controller.php:209
        TechnicalSheetCostService::calculate($companyId,$id,$versionId,$quantity)
                                                                         CostService.php:73
          ├─ TechnicalSheetService::find($companyId,$sheetId)             :78  → 404 outra empresa
          ├─ TechnicalSheetService::findVersion($companyId,$sheetId,$vid) :79  → 404 não vinculada
          ├─ BcMath::of($quantity); Q ≤ 0 → ValidationException(422)      :81-87
          ├─ version.status !== active → {ready:false, version.not_active} :89-100
          ├─ $sheet->item === null → abort(404)                           :102-106
          ├─ TechnicalSheetReadinessService::evaluate($version,$item)     :110
          ├─ zeroCostBlockers($version)  ← D-2                            :112-114
          └─ buildResult($version,$item,$amount)                          :125-131
               ├─ batches = ceilDiv(Q, base_quantity)                     :183
               ├─ por etapa → computeStage()                              :199-207
               │     ├─ runMinutes   = run_time_minutes × Q               :269
               │     ├─ setupMinutes = setup_time_minutes × batches       :272
               │     ├─ hours        = (run+setup) / 60                   :273-274
               │     ├─ por material → computeMaterial()                  :279-284
               │     │     ├─ consumedBase     = per_batch ? q×Q/BQ : q×Q :436-438
               │     │     ├─ consumedMaterial = consumedBase / f_m        :442-446
               │     │     ├─ consumedWithWaste= × (1 + waste/100)         :448-450
               │     │     └─ cost = consumedWithWaste × reference_cost    :452-454
               │     ├─ por recurso: timeCost += hours×hourly×mult         :303-308
               │     ├─ resourceSetupPerBatch += fixed_setup × mult        :310-312
               │     ├─ setupCost = parcela(etapa) + parcela(recursos)     :339-345
               │     └─ outsourcedCost = computeOutsourced()               :354, 486-503
               └─ totals{…}, total, unit_cost, stages[], calculated_at     :238-250
    → 409 (version.not_active) | 422 (cost.blocked + calculation_blockers) | 200 {data,message}
                                                                          Controller.php:218-247
```

### 2.2 Portões, na ordem real de execução

| # | Condição | Efeito | Evidência |
|---|---|---|---|
| 1 | Ficha/versão de outra empresa ou inexistente | **404** | `CostService.php:78–79` |
| 2 | `quantity ≤ 0` ou formato inválido | **422** `quantity` | `CostService.php:83–87`; `TechnicalSheetCostRequest.php:25` |
| 3 | Versão não `active` (D-5) | **409** `version.not_active` | `CostService.php:89–100`; `Controller.php:222–230` |
| 4 | Ficha sem item de catálogo | **404** | `CostService.php:102–106` |
| 5 | Inaptidão estrutural (R-16) | **422** `cost.blocked` + `calculation_blockers` | `CostService.php:110`; `Controller.php:235–241` |
| 6 | Material com `reference_cost = 0` ou recurso com `hourly_cost = 0` (D-2) | **422** `material.zero_cost` / `stage.resource_zero_cost` | `CostService.php:112–114`, `:138–173` |
| 7 | Tudo apto | **200** com envelope completo | `CostService.php:125–131` |

**[FATO] Portões 5 e 6 são alternativos, não cumulativos:** `if ($blockers === []) { $blockers = $this->zeroCostBlockers($version); }` (`CostService.php:112–114`). Enquanto houver pendência estrutural, a pendência de custo zero **não** é revelada — comportamento observado na homologação `GRAF-BASE-04.C1.H01` (achado H01-F02).

### 2.3 Contrato de entrada e saída

**[FATO] Entrada — a assinatura inteira:** `calculate(int $companyId, int $sheetId, int $versionId, mixed $quantity): array` (`CostService.php:73`).

| Entrada | Natureza | Origem |
|---|---|---|
| `companyId` | Contexto | `company.context` |
| `sheetId`, `versionId` | **Chave persistida** | URL |
| `quantity` | **A única variável de cálculo** | Query string |

**[FATO] Nenhum outro parâmetro entra no motor.** Não existe parâmetro de material, medida, recurso, etapa, acabamento, iluminação, override, fator ou versão alternativa. Todo o restante é lido das relações persistidas dentro de `buildResult`, `computeStage`, `computeMaterial` e `computeOutsourced`.

**[FATO] Saída — envelope** `{ready, status, blockers[], result|null}` (`CostService.php:66–71`, `:89–131`); `result` contém (`:218–250`):

| Bloco | Campos |
|---|---|
| Identificação | `technical_sheet_id`, `technical_sheet_version_id`, `version`, `status`, `status_label` |
| Quantidade | `base_quantity`, `base_unit`, `base_unit_label`, `quantity`, `setup_batches` |
| Unidade comercial | `commercial_unit`, `commercial_unit_label`, `commercial_unit_factor`, `commercial_quantity` |
| Totais | `materials`, `time`, `setup`, `setup_stage`, `setup_resource`, `outsourced`, `total`, `unit_cost` |
| Detalhe | `stages[]`: `materials[]` (declarado, consumido base, consumido no material, com perda, `unit_cost`, `cost`), `resources[]` (`quantity`, `hourly_cost`, `minutes`, `cost`, `fixed_setup_cost`, `setup_per_batch`, `setup_cost`, `setup_cost_charged`), `materials_cost`, `time_cost`, `setup_cost`, `setup_breakdown`, `outsourced_cost`, `total` |
| Carimbo | `calculated_at` (ISO-8601) |

**[FATO] Escalas:** `MONEY_SCALE = 4`, `UNIT_COST_SCALE = 6`, `QUANTITY_SCALE = 6`, `DECLARED_QUANTITY_SCALE = 4`, `MINUTES_SCALE = 4`, `PERCENT_SCALE = 2` (`CostService.php:45–55`). Aritmética em `BcMath`, arredondamento **apenas na saída** (C7).

### 2.4 O que o motor **não** faz

| Não faz | Evidência |
|---|---|
| Não aplica preço, margem, markup, desconto, imposto, frete, comissão ou condição de pagamento | `GRAF-COM-01-A-DIAGNOSTICO.md` §3.3 (busca por `margin|margem|markup|preco_venda|sale_price|precific`: 0 ocorrências) |
| Não persiste nada | Docblock de classe `CostService.php:13–18` (“serviço puro: não escreve, não persiste, não audita”) |
| Não recebe sobrescrita de material, medida ou etapa | Assinatura `CostService.php:73` |
| Não calcula imposição, aproveitamento de formato, sangria ou layout | Busca por `imposic|aproveit|sangria|bleed` em `backend/app`: **0 ocorrências funcionais** |
| Não consulta histórico de custo (usa o valor **vigente** do material/recurso) | `computeMaterial` usa `$material?->reference_cost` (`:453`) |
| Não usa `base_unit_factor` (f_b) na multiplicação | `:440–446` (nota C6) |
| Não aceita versão em rascunho | `:89–100` (D-5) |

### 2.5 Como o motor é exercitado hoje

| Consumidor | Caminho | Observação |
|---|---|---|
| Painel “Custo estimado” do frontend | `frontend/app/(main)/fichas-tecnicas/TechnicalSheetCostPanel.tsx` + `technicalSheetService.ts` | Não recalcula nada na tela; consome o envelope |
| Porta de custo planejada para o Comercial (C-03) | `GRAF-COM-01-B-ARQUITETURA.md` §3.5 (linhas 420–438) | Contrato **apenas planejado** — ver §4/G-08 |
| Suíte de regressão | `backend/tests/Feature/TechnicalSheetCostCalculationTest.php` | 19 métodos de teste, 217 ocorrências de `assert` |

**[FATO] Nenhum consumidor do motor passa configuração por item.** O único parâmetro variável em produção e em teste é `quantity`.

---

## 3. Matriz das variáveis necessárias × capacidades existentes

Níveis usados: **EXISTENTE** (o sistema já modela e calcula), **PARCIAL** (existe estrutura, falta o elo de custo), **INEXISTENTE** (não há artefato).

| # | Variável | Como entra hoje no cálculo | Nível | Onde está | O que falta para “variável por item” |
|---|---|---|---|---|---|
| 1 | **Medidas** (dimensões do item) | Só indiretamente, como `quantity` de material (`per_unit`/`per_batch`) e `base_quantity` da versão | **INEXISTENTE** como entidade | `TechnicalSheetStageMaterial.quantity`/`unit`; `TechnicalSheetVersion.base_quantity`/`base_unit` | Entidade de medida e aritmética de consumo por formato (imposição/aproveitamento) — **não existem no código** |
| 2 | **Materiais** (troca) | `material_id` **fixo** no vínculo; `reference_cost` vigente | **PARCIAL** | `TechnicalSheetStageMaterial.material_id` + `Material.reference_cost` | Substituição por item; hoje trocar material = editar a versão (bloqueado se ativa) |
| 3 | **Quantidades** | **Parâmetro de entrada do motor**; `setup_batches = ceilDiv(Q, BQ)` | **EXISTENTE** | `CostService.php:73`, `:183`, `:436–438` | Nada — já é o único eixo variável |
| 4 | **Acabamentos** | Recurso `finishing`, material `finishing_consumable`, ou etapa `is_outsourced` + `outsourced_cost` | **PARCIAL** | `ProductiveResource::TYPE_FINISHING`; `TechnicalSheetStage.is_outsourced`/`outsourced_cost` | Seleção opcional por item; hoje é etapa fixa da versão |
| 5 | **Estruturas** (embalagem/montagem) | Nenhum conceito de “estrutura”; aproximável por etapa com materiais e recursos | **INEXISTENTE** como entidade | `TechnicalSheetStage` (genérica) | Estrutura opcional por item e efeito sobre o custo |
| 6 | **Iluminação** (LED e afins) | Nenhuma ocorrência de `iluminac|led` em `backend/app` | **INEXISTENTE** | — | Material + recurso + eventual terceirização, selecionáveis por item |

### 3.1 Onde cada variável **consegue** entrar sem alterar o motor

| Ponto de extensão do motor | O que aceita hoje | Serve para |
|---|---|---|
| `quantity` (parâmetro) | Decimal > 0 (até 4 casas) | **Quantidades** |
| Vínculo material (`material_id`, `quantity`, `unit`, `f_m`, `waste_percent`) | Valores persistidos | **Materiais**, **medidas** (como consumo) |
| Vínculo recurso (`quantity` = multiplicidade, `is_primary`) | Inteiro persistido | Multiplicidade de máquina/operador |
| Etapa (`run_time_minutes`, `setup_time_minutes`, `setup_cost_mode`, `outsourced_*`) | Valores persistidos | **Acabamentos**, **estruturas**, **iluminação** (como etapas) |
| Versão (`base_quantity`, `base_unit`, `commercial_unit_factor`) | Valores persistidos | Lote base e unidade comercial |

**[INFERÊNCIA]** As seis variáveis do escopo **cabem** no modelo de dados atual se traduzidas para “quais vínculos/etapas existem e com que valores” — a variação é **estrutural** (composição), não um novo tipo de conta. O que falta é (a) **quem decide** essa composição por item e (b) **como** o motor recebe uma composição que não está persistida como versão ativa.

### 3.2 Cobertura do vocabulário do catálogo

| Capacidade | `CatalogItemAttribute` / `CatalogAttributeOption` | Situação |
|---|---|---|
| Nomear características (medidas, material, acabamento, iluminação, estrutura) | `name` | **EXISTENTE** |
| Tipar o valor | `value_type` ∈ `text|number|single_select|boolean` | **EXISTENTE** |
| Listar opções de escolha | `CatalogAttributeOption.value` | **EXISTENTE** |
| Obrigatoriedade | `is_required` | **EXISTENTE** |
| Ordenação | `position` | **EXISTENTE** |
| **Efeito da característica/opção sobre o custo** | — | **INEXISTENTE** |
| **Vínculo da escolha com material/recurso/etapa** | — | **INEXISTENTE** |

**[FATO]** `CatalogItemAttribute` é `fillable` apenas com `company_id`, `catalog_item_id`, `name`, `is_required`, `value_type` e `position` (`CatalogItemAttribute.php:50–58`), e `CatalogAttributeOption` apenas com `company_id`, `catalog_item_attribute_id`, `value`, `position` (`CatalogAttributeOption.php:13–18`). Não há coluna monetária nem referência a insumo em nenhuma das duas.

**[INFERÊNCIA]** O catálogo fornece o **vocabulário** das variáveis (o que perguntar), mas **não** o **mapeamento** (o que cada resposta faz com o custo). Esse mapeamento é a peça central que B1 precisa especificar.

---

## 4. Lacunas comprovadas

Cada lacuna tem **evidência** (onde se comprova), **impacto em B1** e **natureza do bloqueio**.

| ID | Lacuna | Evidência | Impacto em B1 | Bloqueia B1? |
|---|---|---|---|---|
| **G-01** | O motor recebe **um único** insumo variável (`quantity`); não há parâmetro para material, medida, etapa ou override | `CostService.php:73` (assinatura completa) | Sem costura, “variável por item” não entra no cálculo | **Sim** (bloqueio estrutural) |
| **G-02** | O motor só calcula a partir de **versão persistida e ativa** | `CostService.php:78–79`, `:89–100` (D-5) | Não existe caminho para calcular uma composição derivada em memória | **Sim** |
| **G-03** | Não existe entidade (tabela/model/serviço) de configuração por item de orçamento | Busca `override|variant|derived` em `Modules/Commercial`: 0; `client_proposals` removida (`sanitize…:92–104`, `:375–380`) | B1 terá de criar o modelo de dados inteiro do zero | **Não** (é o trabalho de B1) |
| **G-04** | `TechnicalSheetVariable` é **descritiva por contrato** e explicitamente não afeta custo | `TechnicalSheetVariable.php:12` (DA-05) | Reaproveitá-la para custo **revogaria decisão aprovada** | **Sim, se** não houver decisão em contrário (**[DECISÃO]**) |
| **G-05** | O catálogo não tem **mapeamento** característica/opção → efeito de custo | `CatalogItemAttribute.php:50–57`; `CatalogAttributeOption.php:83–88` | Toda a ligação “escolha do vendedor → composição” precisa ser criada | **Não** (é o núcleo de B1) |
| **G-06** | `Material` não tem atributos dimensionais; não existe aritmética de imposição/aproveitamento/sangria | `2026_10_20_160100_create_materials_table.php` (colunas de material); busca `imposic|aproveit|sangria|bleed`: 0 funcionais | Cálculo de **medidas** não pode ser derivado do cadastro: ou vira consumo informado, ou exige motor novo (proibido) | **Sim, para** “medidas calculadas” (**[DECISÃO]**) |
| **G-07** | Nada persiste o resultado do cálculo; `calculated_at` é volátil | `CostService.php:13–18` (“não persiste”); nenhuma tabela de snapshot no schema | Rastreabilidade do valor usado por item (decisão 6) precisa de armazenamento próprio em L2 | **Não** (é requisito de B1) |
| **G-08** | A porta C-03 (`forItem`) existe **apenas no documento de arquitetura**; a rota real é por versão e exige `productive.technical_sheets,view` | `GRAF-COM-01-B-ARQUITETURA.md` §3.5 (420–438) × `Routes/api.php:47–50` | Usuário comercial sem essa permissão não consegue ler custo | **Sim, se** o perfil comercial não tiver a permissão (**[DECISÃO]**) |
| **G-09** | D-2 bloqueia o item inteiro quando qualquer material tem custo 0; hoje **todos** os materiais em uso nas fichas ativas têm `reference_cost = 0` | `CostService.php:138–173`; `GRAF-BASE-04.C1.H01-relatorio.md` (achado **E-01**) | Nenhuma configuração por item pode ser **homologada numericamente** no ambiente de dev atual | **Sim** (bloqueia homologação, não o desenho) |
| **G-10** | Docblocks de `waste_percent` afirmam que a perda **não** é aplicada, mas o motor a aplica | `TechnicalSheetStageMaterial.php:17` e `2026_10_21_100400_create_technical_sheet_stage_materials_table.php:17` **×** `CostService.php:448–450` | Quem modelar overrides a partir da documentação pode supor que perda é ignorada | **Não** (defeito documental — corrigir em B1) |
| **G-11** | `catalog_item_id` **não é único**: várias fichas podem apontar para o mesmo item, cada uma com sua versão ativa própria | `2026_10_21_100000_create_technical_sheets_table.php:44–45` (índice, não `unique`); `TechnicalSheetService.php:1807–1825` (unicidade só por nome por item); `…_technical_sheet_versions_table.php:59–61` (`unique(technical_sheet_id, active_guard)`) | Uma estratégia de “ficha por variante” admite **duas versões ativas concorrentes** para o mesmo item, sem regra de precedência | **Sim, para** a alternativa “ficha por variante” |

### 4.1 Quadro de respostas objetivas

As perguntas abaixo traduzem, em forma de resposta curta, o que a investigação precisava determinar (a numeração é a deste relatório).

| # | Pergunta | Resposta | Base |
|---|---|---|---|
| Q1 | O motor atual aceita variáveis por item? | **Não.** Aceita apenas `quantity` | G-01 |
| Q2 | Onde as variáveis poderiam entrar sem tocar a aritmética? | Nos **vínculos e etapas** (composição), nunca na fórmula | §3.1 |
| Q3 | As fichas técnicas podem ser reutilizadas sem duplicar cálculo? | **Sim, conceitualmente** — mas só se o motor receber uma composição derivada, o que hoje não é possível (G-01/G-02) | §3.1, §5 |
| Q4 | É possível calcular sem persistir uma versão? | **Não** hoje; a assinatura exige `sheetId`/`versionId` e o estado `active` | G-02 |
| Q5 | Existe estrutura pronta para “medidas, materiais, quantidades, acabamentos, estruturas, iluminação”? | Quantidades: **sim**. Materiais e acabamentos: **parcial**. Medidas, estruturas e iluminação: **não** | §3 |
| Q6 | O catálogo comercial serve de base para as variáveis? | Serve de **vocabulário**; não serve de **mapeamento de custo** | §3.2, G-05 |
| Q7 | O valor usado fica registrado para rastreabilidade? | **Não.** O cálculo é volátil | G-07 |
| Q8 | O isolamento multiempresa está garantido no caminho do custo? | **Sim** — `forCompany` + vínculo ficha↔versão + 404 | `CostService.php:78–79` |
| Q9 | Há risco de acoplamento de permissão? | **Sim** — a rota exige permissão do módulo gráfico | G-08 |
| Q10 | B1 é viável sem criar outro motor? | **Sim, com condições** — ver §5, §6 e §9 | — |

---

## 5. Alternativas técnicas

### 5.1 A-1 — Estender o motor com parâmetros de override

**O que é:** adicionar a `calculate()` um parâmetro opcional de composição derivada (ex.: `?array $overrides`), aplicado dentro de `computeStage`/`computeMaterial` sobre os valores persistidos.

| Dimensão | Avaliação |
|---|---|
| Artefatos tocados | `TechnicalSheetCostService` (assinatura + 2–3 métodos privados), `TechnicalSheetController`, `TechnicalSheetCostRequest`, suíte `TechnicalSheetCostCalculationTest` |
| Complexidade | **Média** — a fórmula continua única, mas cada campo passa a ter duas origens (persistida × override) |
| Manutenção | **Alta** — toda nova capacidade (medida, estrutura, iluminação) vira um novo campo de override no motor, com risco de precedência ambígua |
| Duplicação de cálculo | **Nenhuma** (uma só aritmética) |
| Impacto nas decisões | Introduz dependência do motor de L3 sobre conceitos de L2 (item de orçamento) — colide com a fronteira de camadas de `GRAF-COM-01-B` (§2.2) e com a autoridade única de escrita (§3.6) |
| Rastreabilidade | Boa (o motor pode devolver `stages[]` já com os valores efetivos) |
| Risco principal | O motor deixa de ser uma função pura da versão ativa; passa a aceitar **entrada arbitrária**, abrindo caminho para qualquer usuário forjar composição que nunca passou por aptidão (R-16) nem por D-2 |
| Veredito | **Não recomendada** como primeira opção |

### 5.2 A-2 — Resolver a composição em L2 e injetar um modelo derivado no motor

**O que é:** L2 produz uma **composição derivada** a partir da versão ativa + configuração do item (mesmo modelo: etapas, vínculos de material, vínculos de recurso) e o motor executa a **mesma** aritmética sobre ela.

| Dimensão | Avaliação |
|---|---|
| Artefatos tocados | L2: models/services/requests da configuração. L3: **uma** costura de leitura (novo ponto de entrada ou extração do núcleo aritmético), sem alterar fórmula |
| Complexidade | **Média-baixa** — a aritmética permanece intocada; a complexidade está no resolvedor |
| Manutenção | **Baixa** — capacidades novas vivem em L2 (quais vínculos/etapas entram), o motor não muda |
| Duplicação de cálculo | **Nenhuma**, desde que o resolvedor **não** calcule valores — apenas selecione e ajuste **entradas** |
| Impacto nas decisões | Compatível com DA-05 (a variável continua descritiva; a configuração é entidade nova de L2), com “ficha é referência produtiva” e com “configuração não altera a ficha” |
| Rastreabilidade | Boa: L2 persiste a configuração aplicada + o `hash` das entradas resolvidas |
| Risco principal | Precisa de **uma** alteração em L3 (P-01: alteração no motor exige aprovação) e de revalidar aptidão/D-2 sobre a composição derivada |
| Veredito | **Recomendada** (§6) |

### 5.3 A-3 — Ficha técnica por variante (motor 100% intocado)

**O que é:** cada combinação relevante de configuração vira uma **ficha técnica própria** apontando para o mesmo `catalog_item_id`; o item de orçamento apenas referencia a ficha/versão escolhida.

| Dimensão | Avaliação |
|---|---|
| Artefatos tocados | **Zero** em L3; L2 guarda `technical_sheet_version_id` do item |
| Complexidade | **Baixa** de código, **alta** de operação |
| Manutenção | **Alta** — cada variante é curadoria humana no módulo gráfico; explosão combinatória (medidas × materiais × acabamentos × iluminação) |
| Duplicação de cálculo | Nenhuma |
| Impacto nas decisões | Compatível com “não alterar a ficha original” (cria outra ficha) e com “ficha como referência” |
| Rastreabilidade | Boa (versão ativa é imutável) |
| Risco principal | **G-11**: duas fichas do mesmo item podem ter versões ativas concorrentes, sem precedência; e o usuário comercial passa a depender de curadoria e da permissão `productive.technical_sheets` |
| Veredito | **Aceitável como paliativo** para poucas variantes; **não escala** como solução de “configuração por item” |

### 5.4 A-4 — Motor de custo paralelo no Comercial

**O que é:** replicar a aritmética dentro de L2 usando os mesmos cadastros.

| Dimensão | Avaliação |
|---|---|
| Veredito | **PROIBIDA** — decisão explícita da SPEC (“não criar outro motor de custos”) e `GRAF-COM-01-B` §3.3. Registrada aqui apenas para constar que foi considerada e descartada |

### 5.5 Quadro comparativo

| Critério | A-1 override no motor | **A-2 resolvedor + costura** | A-3 ficha por variante | A-4 motor paralelo |
|---|---|---|---|---|
| Altera a aritmética do motor | Sim (indireta) | **Não** | Não | Sim (duplicada) |
| Altera L3 | Sim (motor + controller + request) | **Sim (1 ponto de entrada)** | Não | Não |
| Duplica cálculo | Não | **Não** | Não | Sim (proibido) |
| Escala para N variáveis | Média | **Alta** | Baixa | — |
| Exige decisão do Gerente | Sim (fronteira de camadas) | **Sim (P-01 + G-04/G-06/G-08)** | Não (usa o que existe) | — |
| Rastreabilidade do valor usado | Parcial | **Boa, com snapshot em L2** | Boa | — |
| Risco de composição não validada | **Alto** | Médio (mitigável reusando R-16/D-2) | **Baixo** | Alto |
| Recomendação | Não | **Sim** | Paliativo | Proibida |

---

## 6. Arquitetura mínima recomendada (sem implementação)

**[RECOMENDAÇÃO]** Alternativa **A-2**: L2 resolve a composição; L3 executa a mesma aritmética. Nada abaixo foi implementado.

### 6.1 Princípios não negociáveis

| # | Princípio | Origem |
|---|---|---|
| P1 | **Uma única aritmética.** Nenhuma fórmula, escala, arredondamento ou portão é reescrito fora de L3 | SPEC; `GRAF-COM-01-B` §3.3 |
| P2 | **A ficha técnica é referência produtiva.** A configuração do item **não** altera ficha, versão, etapa, material ou recurso persistidos | Decisão 5 (aprovada) |
| P3 | **A variação é de composição, não de fórmula.** A configuração só seleciona/ajusta **entradas** (quais vínculos e etapas entram e com que valores declarados) | §3.1 |
| P4 | **Aptidão e custo zero são reavaliados na composição derivada**, nunca herdados “de graça” da versão de origem | `CostService.php:110–114` |
| P5 | **O valor usado é preservado** (rastreabilidade) no momento do cálculo do item | Decisão 6 (aprovada) |
| P6 | **Nenhum parâmetro de precificação é presumido** — sem margem, markup, imposto, desconto ou piso | DA-03 (`GRAF-COM-01-B` §1.3) |
| P7 | **Isolamento por empresa em toda leitura nova** (`forCompany`), com 404 para recurso alheio | §1.6; harness `VerifiesCompanyIsolation` |
| P8 | **B1 não implementa B2** (proposta/aprovação/envio) | Decisão 9 |

### 6.2 Componentes propostos (todos em L2, exceto a costura)

| ID | Componente | Camada | Responsabilidade | Semelhança no que já existe |
|---|---|---|---|---|
| **CB1-1** | Agregado **`QuoteItemConfiguration`** | L2 | Uma configuração por item: ficha/versão de referência + escolhas (característica → opção/valor) + medidas informadas | Espelha `CatalogItemAttribute`/`CatalogAttributeOption` (vocabulário) + `TechnicalSheetVariable` (vínculo descritivo) |
| **CB1-2** | **`CostEffectRule`** (regra declarativa) | L2 | Liga uma escolha a um **efeito de composição**: substituir material de um vínculo, ajustar valor declarado de consumo/tempo, incluir/omitir etapa, incluir recurso, marcar etapa como terceirizada | Não existe equivalente; usa insumos de L3 **por referência** (`material_id`, `productive_resource_id`, `productive_operation_id`) |
| **CB1-3** | **`QuoteItemCostResolver`** | L2 | Lê versão ativa + configuração + regras e produz a **composição resolvida** + pendências; **não calcula dinheiro** | Análogo estrutural a `TechnicalSheetService::syncStages` (montagem de composição), sem persistir |
| **CB1-4** | **Composição resolvida** (DTO neutro) | L2 → L3 | `base_quantity`, `base_unit`, `commercial_unit_factor`, `stages[]` com materiais (`material_id`, `quantity`, `unit`, `f_m`, `waste_percent`), recursos (`productive_resource_id`, `quantity`), tempos, `setup_*`, `outsourced_*` | **Mesma forma** que o motor já percorre em `buildResult`/`computeStage` |
| **CB1-5** | **`QuoteItemCostService`** | L2 | Orquestra: resolver → costura → snapshot → envelope | Análogo a `TechnicalSheetController::versionCost` |
| **CB1-6** | **Snapshot** (`item_cost_snapshot`) | L2 | Congela versão, `config_hash`, entradas resolvidas, `totals`, `unit_cost`, `quantity`, `calculated_at`, autor | **Não existe** (G-07) |
| **CB1-7** | **Costura em L3** | L3 | Único ponto novo no motor (§6.3) | — |

### 6.3 A costura mínima em L3 (o único ponto que exige aprovação)

**[RECOMENDAÇÃO]** Adicionar **um** método público ao `TechnicalSheetCostService`, de forma **aditiva** (sem tocar `calculate()`, sem tocar a aritmética):

```
calculateFromComposition(
    int $companyId,
    int $sheetId,
    int $versionId,
    TechnicalSheetCostComposition $composition,   // DTO neutro, de L3
    mixed $quantity
): array
```

| # | Regra da costura |
|---|---|
| 1 | Reusa **todas** as guardas: 404 por empresa, `quantity > 0`, versão `active` (D-5), ficha com item |
| 2 | Reusa a aptidão **sobre a composição derivada**, não sobre a versão crua |
| 3 | Reusa `zeroCostBlockers` **sobre a composição derivada** |
| 4 | Reusa `buildResult`/`computeStage`/`computeMaterial`/`computeOutsourced` **sem alterar fórmula** |
| 5 | O DTO é **de L3** (não referencia classes de L2) — evita inverter a dependência de camadas |
| 6 | `calculate()` continua existindo e intocado → zero regressão na suíte atual |

**[DECISÃO] P-01** (`GRAF-COM-01-B`): qualquer alteração no motor de custo exige aprovação do Gerente. **Sem essa aprovação, B1 não pode usar a costura** e restaria apenas A-3.

### 6.4 Sequência de resolução (sem aritmética nova)

| Passo | Ação | Quem faz a conta |
|---|---|---|
| 1 | Validar isolamento e existência da ficha/versão | L2 (`forCompany`) |
| 2 | Ler a **versão ativa** de referência com etapas e vínculos | L2 (leitura) |
| 3 | Validar escolhas contra o vocabulário (`is_required`, `value_type`, opções existentes) | L2 |
| 4 | Aplicar as `CostEffectRule` → selecionar vínculos/etapas e ajustar **valores declarados** | L2 (sem dinheiro) |
| 5 | Montar a composição resolvida (mesma forma da versão) | L2 |
| 6 | Calcular `config_hash` e guardar as entradas resolvidas | L2 |
| 7 | Chamar a costura de L3 com a composição + `quantity` | L3 |
| 8 | Persistir o snapshot do envelope devolvido | L2 |

**[FATO]** Nenhum passo acima inventa fórmula: 4–5 apenas escolhem e transcrevem valores; 7–8 apenas transportam e congelam.

### 6.5 Reaproveitamento obrigatório (não reimplementar)

| Regra existente | Onde | Por que reusar |
|---|---|---|
| Aptidão R-16 | `TechnicalSheetReadinessService::evaluate` | Impedir composição incompleta |
| D-2 custo zero | `zeroCostBlockers` | Impedir item com insumo sem custo |
| D-5 versão ativa | `CostService.php:89–100` | Referência sempre oficial |
| `BcMath` + escalas | `CostService.php:45–55` | Consistência decimal |
| Vocabulário dimensional | `UnitVocabulary` | Impedir conversão entre dimensões |
| Isolamento | `forCompany`, `VerifiesCompanyIsolation` | Multiempresa |
| Auditoria | `AuditLogService::log(..., $origin)` | Registrar cálculo e gravação da configuração |

### 6.6 Contrato de erro proposto (códigos, sem mensagem fechada)

| Situação | Código sugerido | HTTP |
|---|---|---|
| Item sem configuração obrigatória completa | `item.configuration_incomplete` | 422 |
| Escolha não pertence ao vocabulário/opção inexistente | `item.configuration_invalid_choice` | 422 |
| Composição derivada inapta (reusa R-16) | `cost.blocked` + `calculation_blockers` | 422 |
| Insumo da composição com custo zero (reusa D-2) | `material.zero_cost` / `stage.resource_zero_cost` | 422 |
| Versão de referência não ativa (reusa D-5) | `version.not_active` | 409 |
| Configuração/ficha de outra empresa | 404 (nunca 403) | 404 |
| Quantidade inválida (reusa request) | `quantity` | 422 |

### 6.7 Autorização e isolamento

| Requisito | Situação atual | O que B1 precisa |
|---|---|---|
| Permissão de leitura de custo | **Só** `productive.technical_sheets,view` (G-08) | **[DECISÃO]** nova permissão comercial **ou** liberação explícita do gate para o caminho do item |
| Isolamento | `forCompany` + 404 no motor | Replicar em **todas** as leituras novas (configuração, versão, composição) |
| Auditoria da configuração | — | `AuditLogService::log` nas gravações de configuração |
| Autoridade única (não autoelevação) | `GRAF-COM-01-B` §5.5 | Configuração de custo **não** pode ser escrita por agente de IA (**categoria C**) |

### 6.8 O que B1 **não** deve fazer

1. Não reescrever nenhuma fórmula, escala ou arredondamento.
2. Não alterar ficha, versão, etapa ou vínculo persistidos do domínio gráfico.
3. Não usar `TechnicalSheetVariable` como entrada de custo sem decisão explícita (G-04).
4. Não calcular medida por imposição/aproveitamento sem um artefato dimensional próprio (G-06) — medidas entram como **valores declarados**.
5. Não aplicar margem, markup, imposto, desconto ou piso (P6/DA-03).
6. Não implementar proposta, aprovação, envio ou PDF (isso é B2).
7. Não expor `stages[]` ao cliente do Comercial se a arquitetura decidiu não expor (§3.5/C-03) — o **snapshot** é interno; a resposta do item segue o contrato aprovado.

---

## 7. Riscos, dependências e condições de STOP

### 7.1 Riscos técnicos

| ID | Risco | Probabilidade | Impacto | Mitigação recomendada |
|---|---|---|---|---|
| **R-01** | Duplicação de cálculo por desvio do motor (“só esse caso é diferente”) | Média | **Alto** — duas verdades de custo | Revisão de arquitetura obrigatória em PR + teste que falha se existir aritmética monetária fora de L3 |
| **R-02** | Composição derivada **não** reprovada por R-16/D-2 e item calculado com insumo incompleto | **Alta** se a costura herdar a validação da versão | Alto | Reavaliar aptidão e D-2 **sobre a composição** (P4) |
| **R-03** | Vazamento entre empresas nas tabelas novas (configuração/regra/snapshot) | Média | **Crítico** | `forCompany` em toda leitura + `VerifiesCompanyIsolation` desde o primeiro teste |
| **R-04** | Substituição de material aponta para insumo de outra empresa ou inativo | Média | Alto | Validar `company_id` e `is_active` na gravação **e** na resolução (não só na leitura da versão) |
| **R-05** | Configuração altera `base_unit`/unidade comercial e passa a comparar dimensões diferentes | Média | Alto | Proibir mudança de `base_unit` na configuração; medidas só como consumo declarado (G-06) |
| **R-06** | Explosão combinatória de regras (medidas × materiais × acabamentos × iluminação) | **Alta** | Médio | Regras declarativas por característica/opção (não por combinação), com precedência explícita documentada |
| **R-07** | Precedência ambígua entre duas regras que tocam o mesmo vínculo | Média | Médio | Definir ordem determinística e detectar conflito com erro explícito |
| **R-08** | Snapshot divergir do cálculo (item “congela” um valor que não é o usado) | Média | Alto | Gravar o snapshot **a partir do envelope devolvido pelo motor**, nunca recalculando em L2 |
| **R-09** | Homologação numérica impossível por E-01 (materiais com custo 0) | **Certa** no ambiente atual | Médio | Bloqueio de homologação até autorizar custo de material usado (**[STOP]** §7.3/S-04) |
| **R-10** | Docblock desatualizado de `waste_percent` (G-10) induzir a modelar perda errado | Média | Baixo-médio | Corrigir a documentação **antes** de especificar overrides de perda |
| **R-11** | `stages[]` exposto ao Comercial contrariar a arquitetura (§3.5) e vazar composição produtiva | Média | Médio | Não expor; snapshot interno (§6.8 item 7) |
| **R-12** | Custo do item mudar retroativamente porque material/recurso mudou de preço | **Alta** (inerente) | Médio | Snapshot guarda os valores usados **e** o instante; recálculo é ação explícita, não automática |

### 7.2 Dependências e decisões pendentes

| ID | Dependência | Bloqueia | Quem decide |
|---|---|---|---|
| **P-01** | Alteração no motor de custo exige aprovação (`GRAF-COM-01-B`) | A costura de L3 (§6.3) | Gerente |
| **G-04** | Reusar `TechnicalSheetVariable` para custo revoga DA-05 | Modelo de variáveis | Gerente |
| **G-06** | Medidas calculadas exigem artefato dimensional + imposição (inexistentes) | Escopo de “medidas” | Gerente |
| **G-08** | Permissão de leitura de custo é do módulo gráfico | Acesso do usuário comercial | Gerente |
| **E-01** | Custo de material em uso nas fichas ativas é `0,0000` | Homologação numérica | Gerente (autorizar dado de homologação) |
| **DP-A…DP-M** | Decisões abertas registradas em `GRAF-COM-01-B` §8.3 | Escopo de B2 | Gerente |

### 7.3 Condições de STOP

| ID | Condição | Efeito |
|---|---|---|
| **S-01** | Exigência de reutilizar `TechnicalSheetVariable` como entrada de custo sem decisão explícita | Parar — conflita com DA-05 |
| **S-02** | Exigência de “medida calculada” (imposição/aproveitamento) sem artefato dimensional | Parar — só existiria criando motor novo (proibido) |
| **S-03** | Exigência de margem/markup/imposto/desconto em B1 | Parar — DA-03 e decisão 8 |
| **S-04** | Homologação numérica exigida **antes** de E-01 ser resolvido | Parar — nenhum material em uso tem custo > 0 |
| **S-05** | Recusa de aprovação da costura de L3 (P-01) mantendo a exigência de “configuração por item escalável” | Parar — restaria apenas A-3 (paliativo) |
| **S-06** | Proposta de motor de custo paralelo no Comercial | Parar — decisão 7 |

### 7.4 O que **não** é condição de STOP

- Criar tabelas/models/serviços novos de L2 (configuração, regra, snapshot) — é o escopo natural de B1.
- Criar rotas novas sob `/api/v1/commercial/...` protegidas por permissão comercial **própria**.
- Reusar os cadastros de `Material` e `ProductiveResource` por referência.
- Persistir snapshot — é requisito (P5), não desvio.
- Corrigir o docblock de `waste_percent` (G-10) — correção documental.

---

## 8. Evidências

### 8.1 Arquivos consultados (leitura, nenhuma escrita)

| Arquivo | Linhas / trechos relevantes |
|---|---|
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetCostService.php` | **73** (assinatura), **78–79** (isolamento), **81–87** (quantidade), **89–100** (D-5), **102–106** (item), **110–114** (aptidão + D-2), **125–131** (envelope), **138–173** (`zeroCostBlockers`), **183** (`batches`), **199–250** (`buildResult`), **262–419** (`computeStage`), **426–481** (`computeMaterial`), **436–454** (consumo, f_m, perda, custo), **486–503** (`computeOutsourced`), **45–55** (escalas) |
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetReadinessService.php` | **26** (`evaluate`), **38–68** (etapas/unidade/item inativo), **101–114** (tempo/setup), **200–240** (materiais) |
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetService.php` | **90–91** (filtro por item), **148** (seletor), **220**/**253** (`find`/`findVersion` com `forCompany`), **322–334** (criação), **380–425** (troca de item pós-ativação), **1600–1640** (`syncVariables`/característica), **1807–1825** (`assertUniqueName` por item) |
| `backend/app/Modules/TechnicalSheets/Models/TechnicalSheetVariable.php` | **12** (DA-05: variável não altera custo) |
| `backend/app/Modules/TechnicalSheets/Models/TechnicalSheetStageMaterial.php` | **17** (docblock de perda — **desatualizado**), **21–39** (modos de consumo), **41–52** (`fillable`) |
| `backend/app/Modules/TechnicalSheets/Models/TechnicalSheetStage.php` | **27–65** (modos de preparação), **87–103** (`fillable` com `setup_*`, `is_outsourced`, `outsourced_*`) |
| `backend/app/Modules/TechnicalSheets/Models/TechnicalSheetStageResource.php` | **17–32** (`quantity` = multiplicidade, `is_primary`) |
| `backend/app/Modules/TechnicalSheets/Models/TechnicalSheetVersion.php` | **23** (classe), **47–66** (`fillable`), **114–124** (`stages`/`variables`) |
| `backend/app/Modules/TechnicalSheets/Requests/TechnicalSheetCostRequest.php` | **12** (formato decimal), **25** (regra de `quantity`) |
| `backend/app/Modules/TechnicalSheets/Controllers/TechnicalSheetController.php` | **207–247** (`versionCost`: 404/409/422/200) |
| `backend/app/Modules/TechnicalSheets/Routes/api.php` | **20** (middlewares), **47–50** (rota de custo + gate) |
| `backend/app/Modules/Commercial/Models/CatalogItemAttribute.php` | **50–58** (`fillable` sem custo), **83–88** (`options`) |
| `backend/app/Modules/Commercial/Models/CatalogAttributeOption.php` | **13–18** (`fillable`: `company_id`, `catalog_item_attribute_id`, `value`, `position`) |
| `backend/app/Modules/Materials/Models/Material.php` | **131** (`reference_cost` no `fillable`), **142** (`decimal:4`), **17** (histórico de custo) — **sem dimensão** |
| `backend/app/Modules/ProductiveResources/Models/ProductiveResource.php` | **163–167** (`nominal_speed`, `speed_unit`, `setup_time_minutes`, `fixed_setup_cost`, `hourly_cost`), **57** (`TYPE_FINISHING`), **19** (histórico) |
| `backend/database/migrations-core/2026_10_21_100000_create_technical_sheets_table.php` | **44–45** (`unique(company, code)` + índice por `catalog_item_id`) |
| `backend/database/migrations-core/2026_10_21_100100_create_technical_sheet_versions_table.php` | **36–37** (`active_guard`/`draft_guard`), **59–61** (`unique(technical_sheet_id, active_guard)`) |
| `backend/database/migrations-core/2026_10_21_100400_create_technical_sheet_stage_materials_table.php` | **17** (docblock de perda — **desatualizado**), **39** (`waste_percent`) |
| `backend/database/migrations-core/2026_10_16_100000_sanitize_graphics_business_domains.php` | **92–104** (`BUSINESS_TABLES`), **375–380** (`dropBusinessTables`) |
| `backend/tests/Feature/TechnicalSheetCostCalculationTest.php` | 19 métodos de teste; 217 ocorrências de `assert` |
| `backend/tests/Support/VerifiesCompanyIsolation.php` | Harness de isolamento (B0.3) — base para provar R-03 |
| `frontend/app/(main)/fichas-tecnicas/TechnicalSheetCostPanel.tsx` | **410–416** (consumo com perda na tela); consome o envelope sem recalcular |
| `docs/reports/GRAF-COM-01-B-ARQUITETURA.md` (R1) | §1.3 (DA-03), §2.2, §3.3, §3.5 (C-03/C-06, 420–438), §5.5, §5.11, §8.3 (`DP-A…DP-M`), §9.3 |
| `docs/reports/GRAF-COM-01-A-DIAGNOSTICO.md` | §3.3 (ausência de precificação), §3.5 |
| `docs/reports/GRAF-BASE-04.C1.H01-relatorio.md` | Achados **E-01** (materiais com custo 0) e H01-F02 |

### 8.2 Comandos read-only usados

```
git status --porcelain / git branch --show-current / git log -1 --oneline
ls backend/database/migrations-core | grep -i technical_sheet
grep -rn 'catalog_item_id' backend/app/Modules/TechnicalSheets/{Services,Requests}
grep -rn 'override|variant|derived' backend/app/Modules/Commercial
grep -rin 'imposic|aproveit|sangria|bleed' backend/app
grep -rn 'waste' frontend/app/(main)/fichas-tecnicas/*.tsx
grep -rn 'waste_percent' backend/database/migrations-core/*.php
grep -n 'square_meter|linear_meter' .../Support/UnitVocabulary.php
```

**Nenhum** comando de escrita, migration, `artisan`, `npm`, build ou teste foi executado sobre o produto (o diagnóstico é documental).

### 8.3 Documentos de referência cruzada

`GRAF-COM-01-A-DIAGNOSTICO.md` · `GRAF-COM-01-B-ARQUITETURA.md` (R1) · `GRAF-BASE-04.C1-relatorio.md` · `GRAF-BASE-04.C1.H01-relatorio.md` · `GRAF-COM-B0-relatorio.md` · `AGENTS.md`.

### 8.4 Estado do repositório

**[FATO] Medido com `git status --porcelain` no fechamento desta rodada:**

| Situação | Quantidade | Origem |
|---|---|---|
| Arquivos rastreados **modificados** (` M`) | **24** | Entregas anteriores não commitadas (ex.: `TechnicalSheetCostService.php` com mtime **26/out 11:41** e `+83/−2` linhas no `git diff`) |
| Entradas **não rastreadas** (`??`) | **161** | Relatórios de fases anteriores, migration `2026_10_26_120000_add_setup_cost_mode_*`, testes de B0, `tests/Support/`, etc. |
| Artefatos desta SPEC | **1** | `?? docs/reports/GRAF-COM-B1-DIAG-01.md` |

**Esta SPEC adicionou exatamente um arquivo novo** e não alterou nenhum arquivo existente. Os 24 arquivos `M` são pré-existentes (o motor inclusive já vinha modificado desde 26/out, antes desta sessão). Verificação de mtime: `GRAF-COM-B1-DIAG-01.md` = **03/nov 16:41**; `TechnicalSheetCostService.php` = **26/out 11:41**. Detalhe do fechamento em §9.5.

---

## 9. Recomendação objetiva sobre a viabilidade de B1

### 9.1 Veredito

> **B1 É VIÁVEL, COM CONDIÇÕES.** A integração **não** exige um segundo motor de custos: as seis variáveis do escopo são expressáveis como **composição** (quais etapas, vínculos de material e vínculos de recurso entram e com que valores declarados), e o motor atual já percorre exatamente essa estrutura.

O que **não** é viável hoje sem decisão:

1. **Sem uma costura em L3**, não há como o motor calcular composição que não esteja persistida como versão ativa (G-01/G-02, S-05).
2. **Medidas calculadas** (imposição/aproveitamento) não existem e só existiriam com motor novo — proibido (G-06, S-02).
3. **Reaproveitar `TechnicalSheetVariable`** para custo revoga DA-05 (G-04, S-01).
4. **Homologação numérica** está impedida por E-01 no ambiente atual (G-09, S-04).

### 9.2 Escopo mínimo sugerido para B1 (faseado)

| Fase | Conteúdo | Depende de |
|---|---|---|
| **B1-a** | Configuração do item + regras declarativas + resolvedor + composição derivada + snapshot (sem costura: só versão ativa, recusando configuração que mude a composição) | Aprovação de escopo |
| **B1-b** | Costura de L3 (`calculateFromComposition`) + reavaliação de aptidão/D-2 sobre a composição | **P-01** |
| **B1-c** | Permissão comercial de leitura + contrato público do item | **G-08** |
| **B1-d** | Homologação numérica ponta a ponta | **E-01** |

### 9.3 Critérios de aceite recomendados (para a SPEC de B1)

1. Nenhuma aritmética monetária nova fora de `TechnicalSheetCostService` (teste de arquitetura).
2. Configuração de item **não** altera registros do domínio gráfico (provado por snapshot de tabelas antes/depois).
3. Composição derivada passa por R-16 e D-2 **próprios**, com pendências legíveis.
4. Snapshot guarda versão, `config_hash`, entradas resolvidas, `totals`, `unit_cost`, `quantity`, `calculated_at` e autor.
5. Isolamento provado com `VerifiesCompanyIsolation` (404 para outra empresa em configuração, regra e snapshot).
6. Erro determinístico para precedência conflitante de regras (R-07).
7. Nenhuma margem, markup, imposto ou desconto no caminho (P6).

### 9.4 Encerramento — itens exigidos

| Item exigido | Situação |
|---|---|
| Arquivos consultados | §8.1 |
| Conclusões | §4 (lacunas), §5 (alternativas), §9.1 (veredito) |
| Riscos | §7.1 (R-01…R-12) |
| Condições de STOP | §7.3 (S-01…S-06) |
| Estado do repositório | §9.5 |

### 9.5 Estado do repositório e não-alteração

**Nada foi implementado.** Nenhuma migration, model, service, controller, rota, request, teste, dependência, configuração, build ou suíte foi criada ou executada. **B1 e B2 permanecem não iniciados.**

- Único artefato produzido: `docs/reports/GRAF-COM-B1-DIAG-01.md` (`??` no `git status`).
- Os **24** arquivos rastreados modificados são pré-existentes (nenhum teve mtime alterado nesta sessão; ex. `TechnicalSheetCostService.php` = 26/out 11:41).
- Sem commit, sem push, sem deploy, sem `db:seed`, sem `artisan`, sem `npm`, sem build, sem suíte, sem alteração de dados.

Este relatório aguarda **avaliação da Engenharia** e as decisões de §7.2.

