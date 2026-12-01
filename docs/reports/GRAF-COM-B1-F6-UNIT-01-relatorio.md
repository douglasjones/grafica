# GRAF-COM-B1-F6-UNIT-01 — DIAGNÓSTICO DO CONTRATO DE UNIDADE, QUANTIDADE E CUSTO

**Produto:** GPROS Gráfica · **Módulo:** Comercial (B1) × Fichas Técnicas (motor L3)
**SPEC de origem:** `GRAF-COM-B1-F6-UNIT-01` — diagnóstico **somente leitura** da cadeia unidade-base → quantidade comercial → fator de conversão → custo consumido por um futuro `PricingService::quote()`
**Contrato aplicável:** `docs/reports/GRAF-COM-B1-ARQ-02.md`, **revisão vigente R6.4** (`ARQ-DEC-01`, 10-nov-2026) e `docs/reports/GRAF-COM-01-B-ARQUITETURA.md` revisão **R1** (§7.2, §7.3, §7.4, §7.6, §7.9)
**Natureza desta entrega:** **diagnóstico** — nenhuma linha de código, migration, dependência, fixture ou dado foi criada, alterada ou removida
**Data:** 11 de novembro de 2026

## 0. Controle do documento

| Campo | Valor |
| --- | --- |
| Documento | `docs/reports/GRAF-COM-B1-F6-UNIT-01-relatorio.md` |
| Objeto | contrato de **unidade**, **quantidade** e **custo** entre o motor L3, o snapshot de custo (F5) e a precificação (F6) |
| Revisão vigente do contrato | **R6.4** — conferida no cabeçalho e no §0 de `GRAF-COM-B1-ARQ-02.md`; **não** há divergência que dispare o STOP da SPEC |
| Branch / HEAD | `main` · `20e2c6b` (11-nov-2026 07:50:11 −0300) |
| Código alterado | **0 arquivos** (`git status --porcelain` = 200 entradas: **199 herdadas** + **este relatório**; nenhuma de produto criada nesta rodada) |
| NÃO executado | nenhum build, suíte, migration, seed, commit, push ou deploy — a tarefa é de leitura |
| Estado | **APTO COM RESSALVAS** — a conversão é representável a partir do dado já congelado; **3** decisões de contrato + **1** errata precisam existir antes da F6 (§7 ACH‑01/ACH‑03, §9 D‑F6‑01…D‑F6‑04) |

## 1. Veredito

| Pergunta | Resposta deste diagnóstico |
| --- | --- |
| A cadeia unidade → quantidade → custo está **inteira** no dado persistido? | **Sim.** O snapshot de F5 grava o envelope completo do motor (`result`), que contém `base_unit`, `base_quantity`, `quantity`, `commercial_unit`, `commercial_unit_factor`, `commercial_quantity`, `setup_batches` e `totals` (§3, §4) |
| Falta coluna, migration ou campo para a F6 converter? | **Não.** Nenhuma migration é necessária para a conversão em si. `commercial_unit_factor` já existe em `technical_sheet_versions` (`decimal(16,6)`) e é **copiado** para o snapshot |
| `unit_cost` do motor é preço por **unidade base**? | **Sim**, e somente por ela: `total / quantity` com `quantity` na unidade base (`TechnicalSheetCostService.php:653`) |
| Preço pode ser derivado escalando `unit_cost` para outra quantidade? | **Não.** O custo fixo de preparação é por **lote inteiro** (`ceil(Q/BQ)`, `:588`) e `unit_cost` é **degrau**, não proporcional (§5) |
| O preço de venda é por unidade base ou por unidade comercial? | Por **unidade base** — §7.3 da ARQUITETURA é literal: “o preço é calculado sobre a **mesma quantidade e unidade** enviadas a C‑03”; `commercial_quantity` é **exibição** |
| Um fator de conversão `f_c ≠ 1` é alcançável? | **Sim**, e é o caso normal quando a unidade do item difere da unidade de saída: R-16 exige o fator (`TechnicalSheetReadinessService.php:87-92`) e a escrita o normaliza (`TechnicalSheetService.php:986-996`) |
| Existe divergência de revisão contratual (STOP)? | **Não** — R6.4 é a revisão vigente e governa esta análise |
| A F6 pode começar? | **Não ainda**: bloqueada por `D-B1-12` (schema da política) e por `DP-A`…`DP-D`/`DP-L`/`DP-M` (nenhum número sem decisão), **e** pelas três decisões de contrato de §9 |

**[FATO]** O que este relatório entrega é a **mecânica** da unidade e da quantidade; nenhum valor de margem, markup, piso, percentual ou arredondamento é sugerido em nenhum ponto — a F6 continua proibida de conter número de negócio (`T-PZ-04`).

## 2. Descoberta (CodeGraph primeiro)

| Consulta `codegraph_explore` | Objetivo | Indicador |
| --- | --- | --- |
| `TechnicalSheetCostService buildResult unit_cost commercial_quantity QuoteItemCostSnapshotService quantityOf CompositionHasher costHash` | contrato público, aritmética, escala do dinheiro e identidade de hash | **34 símbolos / 3 arquivos**, fonte verbatim do disco (“re-read from disk on this call”), **sem** necessidade de `codegraph sync` |
| `TechnicalSheetReadinessService evaluate stageBlockers materialBlockers` | portão R-16 que decide se o fator comercial é exigido | índice atualizado |

**Blast radius reportado pelo índice** (relevante para a F6): `costHash` tem **1** chamador (`TechnicalSheetCostService`) e o índice assinala **“no covering tests found”**; `compositionHash` tem **4** chamadores e é referenciado por `ItemCostRuleEvaluationTest`; `QuoteItemCostSnapshotService` tem **6** chamadores e testes em `ItemCostSnapshotTest`/`ItemCostTraceIntegrityTest`. **[INFERÊNCIA]** o hash que a F6 vai consumir é o elo de menor cobertura direta da cadeia — motivo pelo qual `T-PZ-03` existe como teste próprio.

**Complementos por leitura direta** (apenas o que o índice não detalha): `TechnicalSheetCostService.php:66-86, 215-320, 585-680`; `TechnicalSheetReadinessService.php:48-100`; `TechnicalSheetStage.php:13`; `TechnicalSheetCostRequest.php:10-25`; `TechnicalSheetService.php:978-1032`; `CompositionHasher.php:40-175, 207-214`; `QuoteItemCostSnapshotService.php:18-66, 208-282, 396-424`; `QuoteItemCostSnapshot.php:34-125`; `TechnicalSheetCostCalculationTest.php:38-122`; `TechnicalSheetCostCompositionEquivalenceTest.php:104, 429, 695, 1013`; `TechnicalSheetCostPanel.tsx:144-219, 775-790`; `technicalSheetService.ts:225-260, 442-451`; `GRAF-COM-B1-ARQ-02.md` §0, §4.12, §5.4, §6, §13.9, §13.10; `GRAF-COM-01-B-ARQUITETURA.md:438-460, 1100-1200, 1279-1300, 1370-1380`.

## 3. Mapa do contrato: campo → dono → escala → consumidor

**[FATO]** Nenhum campo abaixo é novo: todos existem hoje e a coluna “escala” é a do código, não uma proposta.

| Campo | Onde nasce | Escala / tipo | Quem consome hoje | Uso que a F6 pode fazer |
| --- | --- | --- | --- | --- |
| `base_unit` | versão persistida (`TechnicalSheetVersion`) | varchar (`UnitVocabulary`) | R-16, motor, tela | **unidade do preço**; denominador de `unit_cost` |
| `base_quantity` | versão persistida | `decimal(12,4)` (`migrations-core/2026_10_21_100100_…:38`) | `ceilDiv` (`:585-588`) | **lote base** — nunca “1” por suposição |
| `commercial_unit` | `CatalogItem::unit` (`:636`) | varchar | tela, R-16 | rótulo da unidade comercial do item |
| `commercial_unit_factor` | `technical_sheet_versions.commercial_unit_factor` | `decimal(16,6)`, nullable (`migrations-core/…:40`) | R-16 (`:87-92`), motor (`:619-621`), `composition_hash` (`CompositionHasher:105`) | **único** fator base ↔ comercial; `null` ⇒ 1:1 |
| `quantity` (resultado) | entrada do cálculo | `DECLARED_QUANTITY_SCALE = 4` (`:634`, `:84`) | `cost_hash` (`:664-665`), snapshot (`quantityOf`) | **quantidade na unidade base** — base do preço |
| `commercial_quantity` | `Q ÷ f_c` (`:642-644`) | `QUANTITY_SCALE = 6` (`:82`) | tela (“quantidade equivalente”, `TechnicalSheetCostPanel.tsx:786-788`) | **exibição apenas** (§7.3) |
| `setup_batches` | `BcMath::ceilDiv(Q, BQ)` (`:588`) | int | tela/proposta (informativo) | explica o degrau do custo fixo; **não** entra na fórmula |
| `totals.materials`/`time`/`setup`/`setup_stage`/`setup_resource`/`outsourced` | motor (`:645-651`) | `MONEY_SCALE = 4` (`:77`) | tela, snapshot | decomposição para explicar preço alto (§7.2) |
| `totals.total` | soma das parcelas (`:614-617`, `:652`) | 4 casas | snapshot, tela | **custo do lote pedido** |
| `totals.unit_cost` | `total ÷ quantity` (`:653`) | `UNIT_COST_SCALE = 6` (`:79`) | tela, snapshot | **custo por 1 unidade base** |
| `run_time_minutes` | `TechnicalSheetStage` | `decimal:4` (`:96`, `:111`) | motor (tempo de execução) | por **1 unidade base** (`TechnicalSheetStage.php:13`, R-04) ⇒ tempo proporcional a Q |
| `declared_quantity`/`unit`/`material_unit_factor`/`base_unit_factor` | vínculo material↔etapa | 4/varchar/6/6 (`CompositionHasher:133-141`) | motor (`consumed_*`) | **fora** da F6 (§7.2: `stages[]` não entra na precificação) |
| `snapshot.quantity` | `quantityOf()` (`:408-421`) | `decimal:4` (`QuoteItemCostSnapshot.php:67`) | F6 (previsto) | **quantidade base congelada** — ver ACH-01 |
| `snapshot.result` | `persist()` (`:266`) | JSON (`casts(): 'result' => 'array'`) | F6, `drift()` | envelope completo: contém **todos** os campos acima |
| `snapshot.insumos` | `insumoRows()` (`:320-364`) | JSON com `unit`/`unit_cost` | auditoria | prova de qual custo unitário entrou na conta |
| `snapshot.composition_hash`/`cost_hash` | F4, apenas **persistidos** (`:254-256`) | sha256 | F6, auditoria | identidade da execução que a F6 precificou |

**[FATO]** A entrada HTTP do motor repete a mesma semântica, sem ambiguidade: `TechnicalSheetCostRequest.php:10` — “`quantity` é a quantidade a produzir na **unidade-base** da versão (R-05)”, com escala máxima de **4 casas** (`:25`) e normalização de string (`:41-44`). A tela envia nessa unidade e **não calcula** nada (`TechnicalSheetCostPanel.tsx:144`, `:219`).

## 4. Cadeia L3 → snapshot (F5) → F6, elo por elo

```
[versão] base_unit, base_quantity, commercial_unit_factor        (technical_sheet_versions)
   │  R-16: unidades de mesma dimensão; f_c exigido só quando base_unit ≠ item.unit
   ▼
[entrada] Q (unidade-base, 4 casas, > 0)                        TechnicalSheetCostRequest:10, 25
   ▼
[portões] 404 item · 409 version.not_active · 422 R-16 · 422 D-2   prepareComposition:288-320
   ▼
[motor] batches = ceil(Q / BQ)                                  :588
        material/tempo ∝ Q  ·  preparação e custo fixo × batches   :741, :800, :811-814, :913, :975
        totals.total = materiais + tempo + setup + terceirizado    :614-617
        unit_cost = total / Q  (6 casas)                           :653
        commercial_quantity = Q / f_c (6 casas, só exibição)        :642-644
        composition_hash (estrutura) · cost_hash (Q + totals + insumos)  :663-668
   ▼
[F5] snapshot: quantity = result.quantity (4 casas) · result = envelope INTEIRO · insumos · hashes
                                                QuoteItemCostSnapshotService:251, 264, 266
   ▼
[F6] quote(snapshot, policy, quantity)  →  PriceResult          ARQ-02 §4.12:1069-1078
```

**[FATO]** O snapshot é **append-only** e a verdade do orçamento: “depois de gravado o snapshot é a verdade do orçamento — o motor nunca é reconsultado para ‘atualizar’ o valor” (`QuoteItemCostSnapshotService.php:22-25`). Ele guarda o `result` inteiro (`:266`) e o modelo o expõe como array (`QuoteItemCostSnapshot.php:72`). **[INFERÊNCIA]** por isso a F6 **não precisa** de nova consulta a L3 para converter unidade: o fator e a quantidade base estão no próprio registro.

**[RECOMENDAÇÃO — o que a F6 não pode fazer]** (cada item tem defesa em teste de contrato)

| Proibição | Por que | Evidência |
| --- | --- | --- |
| Recalcular custo a partir da quantidade do orçamento | violaria §6.1 (snapshot é a verdade) e §4.12 (“Sem realimentação”) | `QuoteItemCostSnapshotService:22-25`; `ARQ-02:1088` |
| Escalar `unit_cost` linearmente para outra Q | custo fixo é por lote inteiro; `unit_cost` é degrau (§5) | `:588`, `TechnicalSheetCostCalculationTest:65-84` |
| Usar `commercial_quantity` como base da conta | §7.3: só exibição | `ARQUITETURA:1140` |
| Dividir por `quantity` quando o snapshot está bloqueado | snapshot bloqueado tem `result = null` e `totals` inexistente | `:227-239`, `QuoteItemCostSnapshot.php:121-124` |
| Reaplicar arredondamento em cada etapa | §4.12: arredonda **uma vez**, no fim, no modo/escala da política | `ARQ-02:1086`, `T-PZ-06` |
| Ler `stages[]` para montar preço | §7.2/§3.5: etapas ficam fora da precificação | `ARQUITETURA:1127` |

## 5. Por que `unit_cost` é degrau e nunca proporcional (números do próprio motor)

**[FATO]** As expectativas abaixo são as do teste oficial do motor (`TechnicalSheetCostCalculationTest.php`), não uma recontagem desta rodada. Fixture: 1 etapa, material 0,002 folha/un a R$ 85,50 com 10% de perda, execução 0,5 min/un a R$ 120/h, preparação 15 min + R$ 20 por lote, lote base `BQ = 1000`.

| Q (unidade base) | lotes (`ceil(Q/BQ)`) | materiais | tempo | preparação | `totals.total` | `unit_cost` (÷ Q) | Origem |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 500 | 1 | 94,0500 | 530,0000 | 20,0000 | 644,0500 | **1,288100** | teste `:76-84` |
| 1.000 | 1 | 188,1000 | 1.030,0000 | 20,0000 | 1.238,1000 | **1,238100** | teste `:43-54` |
| 1.500 | 2 | 282,1500 | 1.560,0000 | 40,0000 | 1.882,1500 | **1,254767** | teste `:65-74` |
| 2.500 | 3 | 427,5000 | 5.000,0000 | 60,0000 | 5.502,5000 | **2,201000** | teste `:112-121` |
| 3.000 | 3 | 513,0000 | 6.000,0000 | 60,0000 | 6.603,0000 | **2,201000** | teste `:95-110` |

**[INFERÊNCIA — três consequências para a F6]**

1. **`unit_cost` não é constante**: 1,288100 → 1,238100 → 1,254767 na mesma ficha, só mudando Q. Escalar linearmente a partir de Q = 1.000 subestima **R$ 25,00** tanto em Q = 1.500 (1.857,15 estimado × 1.882,15 real) quanto em Q = 500 (619,05 × 644,05) — o erro é exatamente o custo fixo da preparação que não rateia (D‑3).
2. **`unit_cost` é degrau, não rampa**: Q = 2.500 e Q = 3.000 têm o **mesmo** `unit_cost` (2,201000), porque ambos somam 3 lotes. Duas quantidades diferentes com o mesmo unitário é a assinatura do custo fixo por lote inteiro.
3. **Lote base ≠ 1 é normal**: quando `base_quantity = 1`, `ceil(Q/1) = Q` e a preparação é cobrada Q vezes — o teste cobre esse caso com Q = 18,15 → **19 lotes** (`:308-318`). Nenhuma fórmula da F6 pode presumir “um lote = uma unidade”.

**[RECOMENDAÇÃO]** A única leitura correta de `unit_cost` é “custo de **1 unidade base** na quantidade congelada”. Qualquer preço para **outra** quantidade exige **novo** snapshot (nova execução de L3 naquela quantidade) — nunca multiplicação.

## 6. Matriz de seis cenários: o que existe × o que a F6 deve fazer

| # | Cenário | Dado existente hoje | O que o código faz hoje | O que a F6 deve fazer | Suficiente? |
| --- | --- | --- | --- | --- | --- |
| **C1** | unidade comercial **igual** à unidade base (`f_c = null`) | `commercial_unit_factor` normalizado para `null` na escrita (`TechnicalSheetService.php:988-990`), R‑16 não bloqueia (`:80` falso) | `commercial_quantity = null` (`:642-644`); `unit_cost` por unidade base | preço por **unidade base**; exibição idêntica (não há conversão) | **Sim** |
| **C2** | unidades de **mesma dimensão** e **diferentes** (`base_unit = unit`, item `thousand`, `f_c = 1000`) | `decimal(16,6)` na versão; R‑16 **exige** fator (`Readiness:87-92`); escrita rejeita ausência (`TechnicalSheetService:990-996`) | `commercial_quantity = Q ÷ 1000` (6 casas); **nada** é convertido no dinheiro | preço por unidade base; exibição “por milheiro” = preço × `f_c`, arredondada **uma** vez | **Sim** |
| **C3** | dimensões **incompatíveis** (`kg` × `un`) | R‑16 bloqueia (`Readiness:80-86` `version.base_unit_mismatch`); escrita rejeita (`TechnicalSheetService:980-984`) | motor **não** calcula (sem `result`); snapshot recusa (`:227-239`) | `pricing.cost_unavailable` — não existe preço | **Sim** (bloqueio correto) |
| **C4** | Q **igual** ao lote base (`Q = BQ`) | `setup_batches = 1` (`:588`) | preparação cobrada 1× | usa `totals.total`/`unit_cost` congelados | **Sim** |
| **C5** | Q **não múltiplo** do lote base (`Q = 1500` → 2 lotes; `Q = 2500` → 3) | `setup_batches` congelado no `result` | `unit_cost` em degrau (§5) | preço sobre `unit_cost`/`total` **congelados**; proibido escalar | **Sim** |
| **C6** | Q do **orçamento** ≠ Q do snapshot | `quote()` recebe `string $quantity` **livre** (`ARQ‑02:1075`); `snapshot.quantity` é fixo | não existe: F6 não implementada; **não há código de erro** para divergência (§11.1 de ARQ‑02) | recusar com `409/422 pricing.quantity_mismatch` **ou** nova execução de L3 e novo snapshot | **Não** — decisão de contrato (§9, D‑F6‑01) |

**[FATO]** `T-PZ-03` fixa o determinismo em `(snapshot_id, policy_version_id, quantity)` (`ARQ-02:2467`) — a presença de `quantity` **na chave** é o reconhecimento contratual de que a quantidade faz parte da identidade do preço, mesmo estando congelada no snapshot. **[INFERÊNCIA]** isso torna C6 inevitável: ou a quantidade é redundante-verificada, ou é parâmetro novo — e “parâmetro novo” sem snapshot novo é preço errado.

## 7. Achados

| ID | Achado | Severidade | Bloqueia a F6? |
| --- | --- | --- | --- |
| **ACH-01** | dois docblocks chamam `result.quantity` de “quantidade **comercial**”, mas o campo é a quantidade na **unidade base** | **Alta** (leitura equivocada do contrato) | **Sim**, até errata — é o erro de 1.000× |
| **ACH-02** | `composition_hash` hasheia `commercial_unit_factor` com 4 casas e `cost_hash` não inclui o fator | Média | Não; **obriga** `price_hash` a incluir o fator |
| **ACH-03** | `quote()` recebe `quantity` livre e não existe código de erro para divergência de quantidade | **Alta** (decisão de contrato) | **Sim** (§9, D‑F6‑01) |
| **ACH-04** | `PriceResult`/`PriceSuggestion` não declaram a **unidade** do preço | Média | Não, mas o número nasce ambíguo |
| **ACH-05** | snapshot bloqueado tem `result = null` e `quantity` preenchida | Baixa | Não; exige a ordem de portões |
| **ACH-06** | `f_c` não é revalidado no motor: só a escrita o normaliza | Baixa | Não; exige comparar `commercial_unit` × `base_unit` |
| **ACH-07** | escalas 4/6 convivem (quantidade base 4, comercial 6, `unit_cost` 6) | Baixa | Não; exige arredondar uma vez |

### ACH-01 — “comercial” onde o contrato diz unidade base

**[FATO]** `QuoteItemCostSnapshotService.php:408-410`: “Quantidade registrada: a **comercial** do envelope quando houve cálculo (é a que o `cost_hash` cobriu)”. `CompositionHasher.php:69`: “`$quantity` quantidade **comercial** da execução (`result.quantity`)”.

**[FATO]** O campo `result.quantity` é produzido em `TechnicalSheetCostService.php:634` como `BcMath::round($quantity, DECLARED_QUANTITY_SCALE)` — e `$quantity` é a entrada **na unidade base** (`TechnicalSheetCostRequest.php:10`; `run_time_minutes` é por 1 unidade base, `TechnicalSheetStage.php:13`). A grandeza comercial é **outra**: `commercial_quantity = Q ÷ f_c` (`:642-644`), com 6 casas e `null` quando não há fator.

**[INFERÊNCIA — por que isso é o achado mais caro]** Quem escrever a F6 guiado pelo docblock vai tratar `snapshot.quantity` como comercial e multiplicar por `unit_cost`. Com `f_c = 1000`, o preço sai **1.000× menor** — e o erro é silencioso, porque o número é positivo, passa em `is_below_cost = false` e só aparece na fatura. §7.3 da ARQUITETURA já nomeou esse risco (“erro silencioso e caro”, `:1138`).

**[RECOMENDAÇÃO]** Errata documental nos **dois** docblocks (comportamento não muda, o dado está correto): `result.quantity`/`snapshot.quantity` = **quantidade na unidade base**; `result.commercial_quantity` = quantidade comercial (exibição). Enquanto a errata não existir, a F6 deve tratar a coluna `quantity` como base por **fato de código**, não por leitura de comentário.

### ACH-02 — hash da composição com o fator em 4 casas; `cost_hash` sem fator

**[FATO]** `CompositionHasher.php:105` serializa `commercial_unit_factor` com `SCALE = 4` (`:53`), mas a coluna é `decimal(16,6)` e os demais fatores usam `FACTOR_SCALE = 6` (`:56`, aplicado em `:137-138`). `decimal()` devolve `null` para nulo/vazio (`:207-211`), logo `null` continua distinguível de `1.000000`.

**[INFERÊNCIA]** dois fatores que diferem abaixo de 10⁻⁴ (`1.000000` × `1.000049`) produzem **o mesmo** `composition_hash`; e `cost_hash` (`:74-77`, chamado em `:664-668`) cobre apenas `quantity` + `totals` + `unit_cost` dos insumos — ele **não** vê o fator. Para custo isso é correto (o dinheiro independe da unidade de exibição); para **preço** não é: dois orçamentos com o mesmo dinheiro e unidades comerciais diferentes (milheiro × unidade) teriam `cost_hash` idêntico e preços por unidade comercial separados por 1.000×.

**[RECOMENDAÇÃO]** o `price_hash` de F6 inclui `snapshot_id` + `policy_version_id` + `quantity` + **`commercial_unit_factor`** + escala/modo de arredondamento — exatamente o que `T-PZ-03` exige e o que a §4.12 chama de “snapshot de preço” (`:1063`).

### ACH-03 — `quote()` aceita quantidade livre (decisão de contrato)

**[FATO]** O contrato mínimo é `quote(QuoteItemCostSnapshot $snapshot, PricingPolicy $policy, string $quantity)` (`ARQ-02:1069-1078`), e `T-PZ-03` define determinismo em `(snapshot_id, policy_version_id, quantity)` (`:2467`). `snapshot.quantity` já é a quantidade executada. **[FATO]** o catálogo de erros de §11.1 **não** tem código para divergência de quantidade; os de precificação são `pricing.policy_missing`, `pricing.cost_unavailable`, `pricing.invalid_result`, `pricing.policy_incomplete` e `pricing.policy_version_invalid`.

**[INFERÊNCIA]** há dois mundos e o contrato não escolheu: (a) `quantity` é **eco verificável** do snapshot — então qualquer divergência é erro de programação e precisa de código próprio; (b) `quantity` é a **quantidade do orçamento** — então o custo precisa ser outro (novo snapshot), porque `unit_cost` não escala (§5). Tratar (b) com o snapshot de (a) é o cenário C6 da §6.

**[RECOMENDAÇÃO]** (a). `quote()` compara `quantity` com `snapshot->quantity` por comparação decimal (`BcMath::compare`), não por string, e recusa com `pricing.quantity_mismatch` (`409` ou `422`, decisão do Gerente/contrato). Alternativa mais limpa — retirar o parâmetro e ler de `snapshot->quantity`, mantendo `quantity` apenas na chave do `price_hash`: a assinatura da §4.12 é “ilustrativa” por declaração própria (`:1067`).

### ACH-04 — o preço não declara a própria unidade

**[FATO]** `PriceSuggestion` (`ARQUITETURA:447`) carrega `unit_price`, `total_price`, `cost_basis{unit_cost,total}`, `applied_policy`, percentuais, `is_below_cost`, `currency: "BRL"` e `rounding{scale,mode}` — **nenhum** campo de unidade física. **[INFERÊNCIA]** um número “R$ 1,2381” sem unidade é indistinguível de “R$ 1.238,10 por milheiro”; a ambiguidade é a mesma do ACH-01, só que na saída.

**[RECOMENDAÇÃO]** `PriceResult` acrescenta três campos informativos, todos derivados do snapshot (nenhum número novo): `price_unit` (= `result.base_unit`), `price_unit_factor` (= `result.commercial_unit_factor`, `null` quando 1:1) e `price_basis_quantity` (= `snapshot.quantity`). A exibição “por milheiro” é `unit_price × f_c`, arredondada **uma vez** pela política (T-PZ-06).

### ACH-05 — snapshot bloqueado: ordem de portões

**[FATO]** quando o motor devolve bloqueio não há `result`: `persist()` recusa o snapshot sem composição (`:227-239`) e o modelo declara `result`/`cost_hash`/`calculated_at` **nulos em conjunto** (`QuoteItemCostSnapshot.php:22-23`, `hasResult()` em `:121-124`). A coluna `quantity` é preenchida nos dois caminhos (`:251`; fallback `:414-420`).

**[RECOMENDAÇÃO]** `quote()` responde `pricing.cost_unavailable` (`ARQUITETURA:452`, `:1199`) **antes** de qualquer divisão, e nunca monta preço a partir de `blockers`. `snapshot.quantity` existir não significa que exista custo.

### ACH-06 — `commercial_unit_factor` só é normalizado na escrita

**[FATO]** a escrita força `f_c = null` quando `base_unit === item.unit` (`TechnicalSheetService.php:988-990`) e recusa fator ausente quando diferem (`:990-996`); `assertVersionFactors` repete a regra (`:1015-1025`). **[FATO]** o motor **não** revalida: lê `composition->commercialUnitFactor` e calcula `commercial_quantity` se não for nulo (`TechnicalSheetCostService.php:619-644`); R-16 só entra no ramo `base_unit !== item.unit` (`Readiness:80`).

**[INFERÊNCIA]** uma linha legada — ou escrita direta no banco — com unidades iguais **e** fator preenchido passaria por todos os portões e exibiria `commercial_quantity = Q ÷ f_c` sem qualquer bloqueio. O caminho de produto está fechado; a defesa residual é a F6 comparar `result.commercial_unit` com `result.base_unit` em vez de confiar em `f_c ≠ null` como prova de unidade distinta.

### ACH-07 — três escalas na mesma cadeia

**[FATO]** `quantity`/`base_quantity` com 4 casas (`DECLARED_QUANTITY_SCALE`, `:84`), `commercial_quantity` com 6 (`QUANTITY_SCALE`, `:82`), dinheiro com 4 (`MONEY_SCALE`, `:77`), `unit_cost` e fatores com 6 (`UNIT_COST_SCALE`, `:79`; `FACTOR_SCALE` no hasher). **[FATO]** a §5.4 de ARQ-02 preserva exatamente essas escalas na resposta (`:1378`).

**[RECOMENDAÇÃO]** a F6 não reconverte unidades por conta própria: ela **usa** `unit_cost` (6 casas) e multiplica pelo fator (6 casas) quando precisar exibir preço comercial, arredondando **uma única vez**, no modo e escala da política (`ARQ-02:1086`). Duplo arredondamento (“arredonda a 4, depois a 2”) é o defeito que `T-PZ-06` existe para pegar.

## 8. Contrato recomendado para `PricingService::quote()` (mecânica, sem número)

**[RECOMENDAÇÃO]** a assinatura da §4.12 é preservada com **uma** mudança de significado explícita: `$quantity` deixa de ser “quantidade livre” e passa a ser **eco verificável** da quantidade congelada.

```php
interface PricingService
{
    public function quote(
        QuoteItemCostSnapshot $snapshot, // custo congelado (F5) — nunca recalculado
        PricingPolicy $policy,           // versão EXPLÍCITA, nunca "a vigente"
        string $quantity                 // eco de snapshot->quantity, na unidade base
    ): PriceResult;
}
```

| Campo de `PriceResult` | Origem | Regra |
| --- | --- | --- |
| `unit_price` | política sobre `cost_basis.unit_cost` | preço de **1 unidade base** |
| `total_price` | política sobre `cost_basis.total` | preço do **lote congelado** |
| `cost_basis.unit_cost` | `result.totals.unit_cost` | **6 casas, intocado** — L2 não arredonda custo |
| `cost_basis.total` | `result.totals.total` | 4 casas, intocado |
| `price_unit` | `result.base_unit` | **declara a unidade do número** (ACH-04) |
| `price_unit_factor` | `result.commercial_unit_factor` | `null` ⇒ 1:1 |
| `price_basis_quantity` | `snapshot.quantity` | base do cálculo |
| `commercial_unit_price` (exibição) | `unit_price × price_unit_factor` | **nunca** base de conta (§7.3) |
| `applied_policy{code, version_id, hash}` | política | rastreia de onde veio o número |
| `is_below_cost` / `requires_approval` | política + custo | **estado**, não alçada (§7.6) |
| `price_hash` | canônico (sha256) | ver I‑6 |

**Invariantes**

| # | Invariante | Defesa |
| --- | --- | --- |
| I‑1 | a **única** fonte de custo é o snapshot; a F6 nunca chama L3 | §4.12 “sem realimentação” (`:1088`); `T-PZ-08` |
| I‑2 | a unidade do preço é a **unidade base** do snapshot | §7.3 (`ARQUITETURA:1140`); teste de conversão com `f_c ≠ 1` |
| I‑3 | `quantity` é eco; divergência **recusa** (não recalcula) | §5; `T-PZ-03` |
| I‑4 | sem `hasResult()` ⇒ `pricing.cost_unavailable`, antes de qualquer divisão | ACH-05 |
| I‑5 | arredondamento **uma** vez, no fim, no modo/escala da política | §4.12 (`:1086`); `T-PZ-06` |
| I‑6 | `price_hash` = sha256 canônico de `snapshot_id` + `policy_version_id` + `quantity` + `commercial_unit_factor` + modo/escala + saída | ACH-02; `T-PZ-03` |
| I‑7 | nenhum literal monetário/percentual no serviço | `T-PZ-04` |
| I‑8 | preço não volta ao custo nem a condição de regra | `T-PZ-08`; proibição 5 de §4.9 |

**Erros** (todos já contratados, exceto o último)

| Código | Situação | Origem |
| --- | --- | --- |
| `pricing.policy_missing` | sem política | `ARQ-02:1083` |
| `pricing.policy_incomplete` | política sem campo obrigatório | `:1084` |
| `pricing.policy_version_invalid` | versão inexistente/inativa | `:1085` |
| `pricing.cost_unavailable` | snapshot bloqueado | `ARQUITETURA:452` |
| `pricing.invalid_result` | preço ≤ 0 | `ARQUITETURA:1178` |
| **`pricing.quantity_mismatch`** | `quantity` ≠ `snapshot->quantity` | **novo** — decisão D‑F6‑01 (§9) |

## 9. Lacunas de decisão antes da F6

| ID | Lacuna | Quem decide | Efeito se ficar aberta |
| --- | --- | --- | --- |
| **D‑F6‑01** | semântica de `$quantity` em `quote()` **e** criação do código `pricing.quantity_mismatch` (§11.1 de ARQ‑02) | Gerente + contrato (revisão do ARQ‑02) | C6 fica sem resposta: ou preço errado por quantidade, ou erro genérico |
| **D‑F6‑02** | ratificar que o preço é **por unidade base** (mecânica já decidida em §7.3) e que a exibição comercial é derivada | Gerente (ratificação) | número sem unidade declarada (ACH‑04) |
| **D‑F6‑03** | campos exatos do `price_hash` (inclui fator?) | contrato/técnica | hashes colidindo entre unidades comerciais distintas (ACH‑02) |
| **D‑F6‑04** | errata dos dois docblocks que chamam `result.quantity` de “comercial” | técnica (documental) | risco de 1.000× na implementação (ACH‑01) |
| **D‑F6‑05** | modo e escala de arredondamento comercial | **DP‑D** (Gerente) | `T-PZ-06` sem parâmetro; F6 não pode arredondar |
| **D‑B1‑12** | schema mínimo da política + proibição de defaults | **já pendente** (`ARQ-02 §15.2`) | **bloqueia a F6** |
| **DP‑A…DP‑D, DP‑L, DP‑M** | fórmula, base da margem, piso, despesas, condições | Gerente | F6 entrega só bloqueio (`pricing.policy_missing`), nunca número |

## 10. Riscos de implementação (os três modos de falha)

**[INFERÊNCIA]** todos os três derivam de tratar unidade/conversão como detalhe de apresentação quando ela é **fato de custo**. Nenhum deles é detectável por teste que só compare “preço > 0”.

### R‑1 — Dupla contagem de quantidade (o preço dobra ou 1.000×)

| Gatilho | Mecanismo | Sintoma | Defesa |
| --- | --- | --- | --- |
| multiplicar `unit_cost` **e** depois dividir por `commercial_quantity` | duas conversões sobre o mesmo custo | preço por milheiro sai 1.000× | I‑2 + teste C2 com `f_c = 1000` |
| usar `total_price` como se fosse unitário | `totals.total` já é o lote inteiro | preço 1.500× em Q = 1.500 | `price_basis_quantity` explícito |
| “ratear” a preparação de novo na F6 | `totals.setup` já está dentro de `totals.total` (`:614-617`) | custo fixo cobrado 2× | I‑1 (nada de aritmética de custo na F6) |
| aplicar margem sobre `total` **e** sobre `unit_cost` | duas bases | margem composta | `cost_basis` único e declarado |

**[FATO]** o motor já protege contra a variante “por lote em vez de por unidade”: `unit_cost = total ÷ Q` com Q na unidade base (`:653`), e o teste fixa `1.238100` (`TechnicalSheetCostCalculationTest:52`). Qualquer número diferente disso em mesma Q é dupla contagem.

### R‑2 — Conversão errada de grandeza (o fator no lado errado)

| Gatilho | Mecanismo | Sintoma | Defesa |
| --- | --- | --- | --- |
| `Q × f_c` em vez de `Q ÷ f_c` | §3.4: `CQ = Q / f_c` | quantidade comercial invertida | C2 com `f_c = 1000`: 1.500 un → **1,5** milheiro, nunca 1.500.000 |
| tratar `null` como `0` | `null` significa **1:1** | divisão por zero ou quantidade infinita | `:619-621` só converte com fator não nulo |
| converter a unidade **base** do custo | `unit_cost` já é por unidade base | custo 1.000× | I‑2 |
| reconverter `commercial_quantity` (6 casas) para 4 e voltar | perda de precisão | divergência de centavos no total | I‑5 (arredondar uma vez) |

**[FATO]** a ida e a volta não são simétricas: `commercial_quantity` tem 6 casas (`:82`) e `quantity`, 4 (`:84`); `1 ÷ 3` em 6 casas e de volta em 4 casas não retorna o valor original.

### R‑3 — Perda de determinismo (o mesmo orçamento, dois preços)

| Gatilho | Mecanismo | Sintoma | Defesa |
| --- | --- | --- | --- |
| ler “a política vigente” | `policy` passa a variar com o tempo | mesmo snapshot, preço novo | `policy_version_id` explícito (`ARQ-02:1069-1078`) |
| hash sem o fator | ACH‑02 | colisão entre unidades comerciais | I‑6 |
| ordem de iteração de array no hash | sha256 sobre JSON não canônico | hash instável | serialização canônica (`CompositionHasher` já faz: `:196-215`) |
| `float` em qualquer ponto | IEEE‑754 | centavo oscilante | `BcMath` em todo o caminho (7 escalas do motor) |
| recalcular custo “para atualizar” | mata o snapshot (§6.1) | orçamento antigo muda de valor | I‑1; `T-PZ-08` |

**[FATO]** o elo mais fraco hoje é o `costHash`: o CodeGraph não encontrou teste que o cubra diretamente (cobertura existe para `composition_hash` via `CompositionHasher` e para o envelope via `TechnicalSheetCostCalculationTest`, não para o `cost_hash` do snapshot). **[RECOMENDAÇÃO]** `T-PZ-03` deve cobrir `price_hash` **e** provar estabilidade entre duas execuções idênticas.

## 11. Contenção: o que esta rodada **não** fez

**[FATO]** Medido em 11-nov-2026, branch `main`, HEAD `20e2c6b` (`07:50:11 −0300`), árvore com **200** entradas no `git status --porcelain` — **199 herdadas** de entregas anteriores + **1** desta rodada (este relatório). As entradas de `backend` são todas de `ItemCostRule*` (entrega C2/F4-HTTP), com `mtime` **08:20–08:30**, anteriores ao relatório (**11:01**).

| Verificação | Comando | Resultado |
| --- | --- | --- |
| nenhum arquivo de produto tocado nesta rodada | `git status --porcelain backend` | **12** entradas — **todas herdadas** (`ItemCostRuleController`, `ItemCostRulePresenter`, `CatalogItemService`, `ItemCostRuleService`, `ItemCostCodes`, `Routes/api.php` + 2 requests, `mtime` 08:20–08:22) |
| nenhum teste tocado nesta rodada | `git status --porcelain backend/tests` | **4** entradas — **todas herdadas** (`mtime` 08:22–08:30) |
| nenhuma migration criada | `git status --porcelain backend/database` | **0** entradas |
| nenhum arquivo `frontend/` tocado | `git status --porcelain frontend` | **18** entradas — **todas herdadas** (fichas técnicas R13 F2/F3 e super-agent) |
| único artefato novo desta rodada | `git status --porcelain docs/reports \| grep -i F6-UNIT` | `?? docs/reports/GRAF-COM-B1-F6-UNIT-01-relatorio.md` |
| F6 não iniciada | `grep -rn 'PricingService' backend/app \| wc -l` | **0** — nenhuma classe, interface ou arquivo criado |
| catálogo já reserva o namespace | `grep -rn 'pricing\.' backend/app` | **1** ocorrência, **comentário**: `ItemCostCodes.php:24` — “`pricing.*` — pertencem ao F6” |

**[FATO]** Nenhum comando de escrita foi executado nesta rodada: sem `migrate`, sem `artisan`, sem suíte, sem build, sem `git add/commit/push`, sem `docker`. O banco `dev` não foi consultado (nenhum `mysql`/`SELECT` nesta rodada). **[FATO]** O único arquivo criado é o relatório; sua `mtime` (11:01) é posterior a **todas** as demais entradas, o que separa o que esta rodada produziu do que herdou.

## 12. Validação do relatório

| Item | Como | Resultado |
| --- | --- | --- |
| integridade do arquivo | `wc -l` | **354** linhas, sem linha em branco duplicada |
| estrutura | `grep -c '^## '` | **15** seções (`§0`…`§14`), sem lacuna |
| rastreabilidade | toda afirmação marcada **[FATO]** / **[INFERÊNCIA]** / **[RECOMENDAÇÃO]** | conferido seção a seção |
| números de custo | conferidos contra o teste oficial (`500/1.000/1.500/2.500/3.000`) | `1.288100`, `1.238100`, `1.254767`, `2.201000`, `2.201000` — coerentes com `total ÷ Q` |
| nenhum número de negócio introduzido | busca por margem/markup/percentual propostos | **0** — nenhum valor, só referência a `PricingPolicy` (T‑PZ‑04) |
| nenhum código/migration/teste | §11 | confirmado |

**[LIMITAÇÃO]** as referências `ARQUITETURA:nnn` / `ARQ-02:nnnn` são números de linha do estado lido nesta rodada; uma revisão dos documentos desloca as linhas sem invalidar o conteúdo (o identificador estável é o `§` citado ao lado).

## 13. Pendências

| ID | Pendência | Bloqueia |
| --- | --- | --- |
| **F6U‑P01** | errata dos dois docblocks que chamam `result.quantity` de “comercial” (ACH‑01 / D‑F6‑04) | implementação da F6 |
| **F6U‑P02** | decidir semântica de `$quantity` e criar `pricing.quantity_mismatch` (D‑F6‑01) | `T-PZ-03`, cenário C6 |
| **F6U‑P03** | definir campos do `price_hash`, incluindo `commercial_unit_factor` (D‑F6‑03) | determinismo (R‑3) |
| **F6U‑P04** | declarar `price_unit`/`price_unit_factor`/`price_basis_quantity` no `PriceResult` (D‑F6‑02) | exibição comercial correta |
| **F6U‑P05** | `cost_hash`/`price_hash` sem teste dedicado (R‑3) | `T-PZ‑03` como prova |
| **F6U‑P06** | `composition_hash` com fator em 4 casas (ACH‑02) — decidir se corrige ou se documenta | auditoria de composição |
| **F6U‑P07** | **D‑B1‑12** (schema da política) e **DP‑A…DP‑D/DP‑L/DP‑M** seguem abertos | **F6 inteira** |
| **F6U‑P08** | árvore com 199 entradas herdadas não commitadas — separar o commit da entrega C2/F4‑HTTP | higiene do commit |

## 14. Declarações

1. **[FATO]** Esta rodada foi **somente leitura de diagnóstico**: criou um único arquivo (`docs/reports/GRAF-COM-B1-F6-UNIT-01-relatorio.md`) e não alterou código de produto, teste, migration, dependência, configuração ou `frontend/`.
2. **[FATO]** Nenhum commit, push, deploy, build, suíte ou comando `artisan` foi executado; o banco `dev` não foi consultado.
3. **[FATO]** **F6 não foi iniciada**: não existe `PricingService`, nem `PriceResult`, nem `PricingPolicy`, nem migration de precificação.
4. **[INFERÊNCIA]** O contrato de unidade é **suficiente e representável** a partir dos dados congelados pela F5; o que falta é **decisão**, não dado.
5. **[RECOMENDAÇÃO]** Não iniciar a F6 antes de **F6U‑P01**, **F6U‑P02** e **D‑B1‑12**; o custo de começar com o docblock errado de ACH‑01 é um preço 1.000× fora e silencioso.
