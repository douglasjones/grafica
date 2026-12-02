# TAREFA 11 — Regra de custo por área e derivação de custo (relatório de entrega)

**Branch:** `feat/comercial-regra-area`
**Base de partida:** `05b2448` (`docs(tarefa-10): relatorio e evidencias do pacote 1B`)
**Escopo:** (A) fechar **`T10-P02`** — `consumption_source = area` passa a **exigir** `value_quantity` no cadastro da regra de custo; (B) provar a correção com testes e controles negativos; (C) **derivação de custo somente leitura** (medida no motor, sem escrita) para o **item 4** (`HML04B-ACM`, ficha **31** / versão **36**) e o **item 5** (`HML04B-LUM`, ficha **32** / versão **37**).
**Não escopo (respeitado):** migrations, schema, dados de DEV (nenhum `INSERT`/`UPDATE`/`DELETE`), motor de custo, `ItemCostEffectApplier`, telas de `frontend/`, criação de regra de área em DEV, `preview`, dependências.

---

## 1. Veredito por item

| # | Item | Veredito |
| --- | --- | --- |
| 1 | `CostRuleValidator`: `area` exige `value_quantity` positivo e na escala da coluna | **ENTREGUE** (§2) |
| 2 | Recusa no envelope de camada 1 (`message` + `errors.value_quantity`, **sem** `code`) | **ENTREGUE** (§2.3) |
| 3 | Ramo `fixed` inalterado (`rule_effect_unsupported`, com `code`) | **ENTREGUE** — travado por `T-RL-26` |
| 4 | Testes: `T-RL-26`, `T-VL-04`, `T-MR-05…08` (fecha também `T10-P03`) | **ENTREGUE** (§3) |
| 5 | Controles negativos independentes + restauração byte a byte | **ENTREGUE** (§3.3) |
| 6 | `php -l`, seleção direcionada e fluxo oficial completo | **ENTREGUE** (§4) |
| 7 | Derivação de custo do **item 4** (ficha 31/v36) e do **item 5** (ficha 32/v37) | **ENTREGUE** (§5) — medida pelo motor, sem escrita |
| 8 | Commit na branch e `push` sem `--force` | **ENTREGUE** (§7) |
| 9 | `npm run lint` | **NÃO SE APLICA** — a tarefa não toca `frontend/` (`T10-P01` segue aberto) |

**Dois defeitos encontrados na própria entrega** (corrigidos antes do commit): um docblock órfão em `QuoteItemMeasureResolverTest` (o corpo de `T-MR-04` havia sido perdido numa edição anterior da tarefa — teste restaurado) e a **colisão de ID** `T-RL-17`, já usado por `ItemCostRulePrecedenceConflictTest`; o teste novo passou a `T-RL-26` e as referências cruzadas foram atualizadas.

**Duas erratas posteriores (TAREFA 12, corrigidas na TAREFA 13)** — de **aritmética do relatório**, não de código: **E-1** o `unit_cost` de `Q = 8,4000` (`309,073107` → **`309,073149`**, §5.3) e **E-2** a tabela de §5.4, que declarou a peça de `1,0800` m² mas resolveu tempo e preparação com a aritmética de `Q = 1` (`56,1167`/`40,0000`/`308,6850`/`308,684967` → **`104,8580`/`80,0000`/`414,4318`/`383,733115`**, 2 lotes). Cada seção traz a nota da errata com a conta refeita; as conclusões de §5.7 (armadilha 2) já estavam corretas e foram a fonte da correção.

---

## 2. Parte A — `value_quantity` obrigatório em `consumption_source = area`

### 2.1 O defeito (`T10-P02`)

| Camada | Comportamento antes |
| --- | --- |
| Cadastro (`POST`/`PUT /api/v1/commercial/cost-rules`) | `CostRuleValidator` **dispensava** `value_quantity` quando `consumption_source = area` (consumo por geometria não declarava quantidade) ⇒ a regra nasce com **`201`** |
| Avaliação (`ItemCostEffectApplier::setMaterialConsumption()`) | **exige** `value_quantity`: sem ela, `422 configuration.rule_effect_unsupported` (“`set_material_consumption` (sem `value_quantity`)”) |

Resultado: a regra entra no banco e **nunca** é calculável — a mesma classe de defeito que o `A-1` fechou para `remove_resource` (aceitação na escrita, recusa na leitura).

### 2.2 A correção (arquivo único)

`backend/app/Modules/Commercial/Services/CostRuleValidator.php` (+88/−2):

- `assertEffectValues()` — o ramo `area` deixou de ser exceção e passou a ter validação própria (`assertAreaConsumption()`); o `fixed` continua no caminho antigo;
- `assertAreaConsumption()` — exige `value_quantity` **positivo** (`> 0`, não “≥ 0”: `0,0000` m²/m² anularia o custo do material em silêncio) e dentro da escala;
- `fitsScale()` — conta as casas **no texto** (`strpos('.')`), sem `float` (`D-B1-08`);
- duas constantes públicas com a mensagem pt-BR (`AREA_CONSUMPTION_REQUIRED`, `AREA_CONSUMPTION_SCALE`), no padrão das demais do arquivo;
- docblock de classe atualizado com a nova linha da tabela de recusas.

O papel de `value_quantity` por origem ficou documentado no ponto de decisão: em `fixed` é a **quantidade declarada** do vínculo; em `area` é o **consumo por m²**, e a quantidade passa a ser `value_quantity × area_m2` (`ItemCostEffectApplier:405-417`, 4 casas).

### 2.3 Por que a recusa **não** carrega `code`

O efeito é suportado, o vocabulário é conhecido e o que falta é um **valor obrigatório**. Nenhum `configuration.*` de §8.2 descreve isso sem afirmar que o efeito é inválido, e o envelope de códigos é **fechado** (`ItemCostCodes`) — inventar um alargaria §11.1. A recusa sai, então, no **envelope de camada 1** (`message` + `errors.value_quantity`, **sem** `code`), exatamente como a faixa de `precedence` já fazia no mesmo arquivo. Consequência prática: o consumidor distingue “erro de forma” (camada 1) de “erro de domínio” (com código) sem precisar de novo código.

### 2.4 Escala

A coluna é `decimal(12,4)`. A camada 1 (`StoreItemCostRuleRequest`, `DECIMAL_12_4`) já recusa a quinta casa; a checagem no validador existe para quem chama **sem** o `Request` (serviço, seed, teste) e usa a **mesma** âncora `value_quantity`, com `CostRuleVocabulary::MEASURE_SCALE` (4) — a mesma escala com que o motor arredonda `value_quantity × area_m2`, logo cadastro e cálculo não divergem.

---

## 3. Parte B — testes

### 3.1 IDs novos (e a colisão corrigida)

| ID | Arquivo | Classe |
| --- | --- | --- |
| `T-RL-26` | `backend/tests/Feature/ItemCostRuleHttpTest.php` (+124) | HTTP: `POST` real, `201`/`422` |
| `T-VL-04` | `backend/tests/Feature/ItemCostRuleEvaluationTest.php` (+94) | validador chamado **sem** o `Request` |
| `T-MR-05` | `backend/tests/Unit/QuoteItemMeasureResolverTest.php` (+113 no arquivo) | par completo resolve as três medidas |
| `T-MR-06` | idem | sem par ⇒ área `null` e a regra por área recusa |
| `T-MR-07` | idem | par **incompleto** recusa; **zero não é ausência** |
| `T-MR-08` | idem | área arredondada em 4 casas, meio para cima |

O ID `T-RL-17` **já existia** em `ItemCostRulePrecedenceConflictTest` (e era citado no Unit): o teste novo nasceu colidindo e foi renomeado para `T-RL-26` (primeiro ID livre — o maior em uso era `T-RL-25`), com as três referências cruzadas ajustadas.

### 3.2 O que cada teste prova

- **`T-RL-26`** (HTTP, caminho de produto): `value_quantity` **nula, omitida, `0` e negativa** ⇒ `422` com `errors.value_quantity` e **sem** `code`; com o consumo por m² (`1,0000`) ⇒ **`201`** e **prévia calculada** (prova de que a regra aceita é calculável — o defeito era justamente aceitar o incalculável); `consumption_source = fixed` sem quantidade continua `422 rule_effect_unsupported` **com** `code`.
- **`T-VL-04`**: o validador é chamado direto (sem `FormRequest`), então a obrigatoriedade **não** depende da camada 1; cobre também a **escala** (5 casas recusam com a mensagem própria, 4 passam) e o `0,0000`.
- **`T-MR-05…08`**: fecha `T10-P03` — `QuoteItemMeasureResolver` só tinha teste indireto. Par completo, ausência do par, par incompleto, `0` não sendo ausência e o arredondamento **meio para cima** da área — a escala que o applier multiplica.

### 3.3 Controles negativos (o teste não é tautológico)

| Controle | Mutação | Resultado |
| --- | --- | --- |
| **NC-1** | validador revertido ao original (a exigência some) | **2 falhas** — `T-RL-26` e `T-VL-04`, com a mensagem antiga do motor (`Efeito de custo não suportado: set_material_consumption (falta value_quantity).`) em vez da nova |
| **NC-2** | exigência mantida, **`fitsScale()` removido** | **1 falha** — `T-VL-04`: “O payload deveria ser recusado em `value_quantity` com «O consumo por m² da regra aceita até 4 casas decimais.»” |
| Restauração | `shasum -a 256` + `diff` contra `/private/tmp/validator.bak` | `021e5534e4d1dcbe6f0d91d3c8e918e4abe3d65450289d36f4da8bfdcce1c6df` **nos dois** · `diff` **vazio** |

---

## 4. Validação executada

| Prova | Comando | Resultado |
| --- | --- | --- |
| Sintaxe | `php -l` nos 4 arquivos | **4/4** `No syntax errors detected` |
| Integridade do diff | `git diff --check` | `CHECK_OK` (sem espaço em branco pendente) |
| Seleção direcionada (6 IDs novos) | `phpunit --filter 'test_t_mr_0[5-8]\|test_t_rl_26\|test_t_vl_04'` | **6/6, 76 asserções** `OK` (`/private/tmp/t11b-targeted6.log`) |
| Regressão das 4 classes afetadas | `phpunit --filter 'ItemCostRuleHttpTest\|ItemCostRuleEvaluationTest\|QuoteItemMeasureResolverTest\|ItemCostRulePrecedenceConflictTest'` | **42/42, 597 asserções** `OK` (`/private/tmp/t11b-targeted4.log`) |
| Fluxo oficial completo (reexecução **no commit**) | `infrastructure/tests/run-suites.sh infra → migrate → provision → suites → teardown` | `unit EXIT=0` **44/529** · `feature EXIT=0` **592/10754** · `full EXIT=0` **636/11283** · `steps_failed=0 suite_exit=0 suites_ran=1` (`/private/tmp/t11b-suites.log`) |
| Ambiente de DEV | `dev-up.sh` após o `teardown` do TESTE | 7 contêineres `Up` (mysql/redis `healthy`), dados intactos (regras `1`, `MAX(updated_at)` `2026-11-18 16:34:17`, versões `13`) |

**Errata medida (não silenciada):** a mensagem do commit de código (`5e1bc15`) cita `feature 592/10768`; a **reexecução sobre o commit** (§4 acima) deu `feature 592/10754`. A conta fecha por este número — `unit 529 + feature 10754 = 11283 = full` —, enquanto `529 + 10768 = 11297 ≠ 11283`, o que mostra que o `10768` era leitura inconsistente de log (o `full` sempre foi `11283`). **Números autoritativos:** `unit 44/529` · `feature 592/10754` · `full 636/11283`. Em todas as rodadas a contagem de **testes** foi idêntica e **zero** falhas; só a contagem de **asserções** oscila entre execuções com banco de teste recriado (há testes que contam asserções sobre dados pré-existentes).


---

## 5. Parte C — derivação de custo (somente leitura, medida no motor)

### 5.1 Como foi medida

Script `/private/tmp/partc2.php` (`php artisan tinker` no contêiner de DEV), usando **só as portas públicas** do motor:

| Passo | Chamada | Papel |
| --- | --- | --- |
| 1 | `TechnicalSheetCostCompositionProjector::project($version)` | projeta a versão **real** (uma rodada de carga, sem N+1) |
| 2 | `TechnicalSheetCostInsumoResolver::fromRelations($version)` | insumos das relações já carregadas — caminho F1, zero consulta extra |
| 3 | `TechnicalSheetCostService::calculateFromComposition($composition, $item, $quantity, $insumos)` | aritmética do motor (bcmath), sem portão de versão e sem escrita |

Para o cenário “com regra de área”, a composição é **remontada em memória** trocando **apenas** a quantidade declarada do vínculo pelo produto que `ItemCostEffectApplier::setMaterialConsumption()` grava (`value_quantity × area_m2`, 4 casas). **Nenhuma regra foi criada e nada foi persistido** — a pendência `T11-P04` registra que o aceite em DEV depende de um `POST /api/v1/commercial/cost-rules` autorizado.

### 5.2 Estado medido das duas fichas (DEV, `company_id = 2`)

| | **Item 4 — Placa ACM** | **Item 5 — Letreiro** |
| --- | --- | --- |
| Item | `HML04B-ACM` — Placa ACM | `HML04B-LUM` — Letreiro |
| Ficha / versão | **31** / **36** (ativa) | **32** / **37** (ativa) |
| Lote base (`BQ`) | `1,0000` **m²** | `1,0000` **un** |
| Etapa | `29` — corte/impressão · execução `2,5000` min/un · preparação `15,0000` min · custo fixo `40,0000` · modo `stage` | `30` — idem · execução `45,0000` min/un · preparação `30,0000` min · custo fixo `60,0000` · modo `stage` |
| Material | `HML04B-ACM` — `m²` · `187,4500`/m² · consumo `1,0500` **m²** · `per_unit` · perda `5,00%` | `HML04B-LUM` — `unit` · `12,7500`/un · consumo `12,0000` **un** · `per_unit` · perda `2,00%` |
| Recurso | Impressora digital HML · `192,4000`/h · custo fixo de preparação `22,7500` (não cobrado: modo `stage`) | idem |

Fórmulas que o motor aplica (nenhuma reimplementada aqui — §5.1):
`consumido = q × Q` · `com perda = consumido × (1 + w/100)` · `custo do material = com perda × preço` ·
`minutos do recurso = run × Q + setup × lotes` · `custo do recurso = minutos ÷ 60 × hora` ·
`lotes = ceil(Q ÷ BQ)` (D-3) · `preparação = setup_cost × lotes` (modo `stage`) ·
`total = material + tempo + preparação` · `unitário = total ÷ Q` (6 casas).

### 5.3 Item 4 (ficha 31 / v36) — o que o motor devolve **hoje**

| Grandeza | `Q = 1,0000` m² | `Q = 8,4000` m² |
| --- | --- | --- |
| Quantidade declarada | `1,0500` m² | `1,0500` m² |
| Consumido (= q × Q) | `1,050000` | `8,820000` |
| Com perda de 5% | `1,102500` | `9,261000` |
| Material (× `187,4500`) | **`206,6636`** (68,26%) | **`1.735,9745`** (66,87%) |
| Tempo do recurso | `17,5` min → **`56,1167`** (18,53%) | `156,0` min¹ → **`500,2400`** (19,27%) |
| Preparação (`40,0000` × lotes) | 1 lote → **`40,0000`** (13,21%) | 9 lotes → **`360,0000`** (13,87%) |
| **Total** | **`302,7803`** | **`2.596,2145`** |
| **Custo unitário** | **`302,780292`** | **`309,073149`** |

¹ `2,5 × 8,4 = 21` min de execução + `9 × 15 = 135` min de preparação = `156` min.

Leitura: a conta **já é correta** para a peça de 1 m² (1,05 m² de chapa com 5% de perda é exatamente o esperado). O `unit_cost` **sobe** de `302,780292` para `309,073149` porque a preparação é por **lote** e o lote base é 1 m² — 8,4 m² compram 9 preparações.

> **Errata E-1 (TAREFA 12).** Este relatório publicou `309,073107` em `Q = 8,4000`. O valor correto é **`309,073149`**: o motor divide o **total exato** (`2596,21445 ÷ 8,4 = 309,0731488`), e não o total já arredondado (`2596,2145 ÷ 8,4 = 309,073155`) — o número publicado não saía de nenhuma das duas contas. Nenhuma fórmula, código ou leitura muda: só o dígito do relatório.

### 5.4 Item 4 — **com** uma regra de área (`value_quantity` = `1,0000` m²/m²)

Peça de `0,90 × 1,20 = 1,0800` m², cotada em `Q = 1,0800` m². A regra substitui a quantidade declarada por `1,0000 × 1,0800 = 1,0800` m² — e o motor **multiplica pela quantidade da peça outra vez** (`consumido = q × Q`), como em qualquer regra:

| Grandeza | Base, `Q = 1,0800` | Com regra de área, `Q = 1,0800` | Δ |
| --- | --- | --- | --- |
| Quantidade declarada (`q`) | `1,0500` | `1,0800` | +`0,0300` m² |
| Consumido (= q × Q) | `1,134000` | `1,166400` | +`0,0324` m² |
| Com perda de 5% | `1,190700` | `1,224720` | +2,86% |
| Material | `223,1967` | **`229,5738`** | +`6,3771` |
| Tempo do recurso | `104,8580` | `104,8580` | — (`Q` e lotes idênticos) |
| Preparação | `80,0000` | `80,0000` | 2 lotes em ambos |
| **Total** | `408,0547` | **`414,4318`** | +`6,3771` (**+1,56%**) |
| **Custo unitário** | `377,828440` | **`383,733115`** | +`5,904824` (**+1,56%**) |

A área declarada na ficha (`1,0500`) e a área real da peça (`1,0800`) divergiam em `0,0300` m², e a regra de área fecha essa diferença **sem editar a ficha** — mas o preço da peça de `1,08 m²` também carrega a área **duas** vezes (`1,0800 × 1,0800 = 1,1664` m² de chapa para uma peça de `1,08` m²), exatamente a armadilha 2 de §5.7. Com o lote base em `m²` (§5.2), a regra de área precisa de `value_quantity` interpretado como “consumo por **unidade** de peça”, não por m² (`T11-P01`/`T11-P02`).

> **Errata E-2 (TAREFA 12).** A primeira versão desta tabela declarou a quantidade da peça (`1,0800`) mas resolveu **tempo e preparação com a aritmética de `Q = 1`**: publicou `56,1167` / `40,0000` (1 lote) / total `308,6850` / unitário `308,684967`, e comparou com uma coluna “Base (hoje)” também em `Q = 1`. Em `Q = 1,0800` são `ceil(1,08 ÷ 1) = **2** lotes`: tempo `2,7 + 30 = 32,7` min ⇒ **`104,8580`**, preparação **`80,0000`**, material (área duas vezes) **`229,5738`**, total **`414,4318`** e unitário **`383,733115`** — valores que já estavam certos na armadilha 2 de §5.7 e que o motor reproduz. Nenhuma fórmula, código ou ficha muda; muda a conta do relatório.


### 5.5 Item 5 (ficha 32 / v37) — o que o motor devolve **hoje**

| Grandeza | `Q = 1,0000` un | `Q = 2,0000` un |
| --- | --- | --- |
| Quantidade declarada | `12,0000` un | `12,0000` un |
| Consumido (= q × Q) | `12,000000` | `24,000000` |
| Com perda de 2% | `12,240000` | `24,480000` |
| Material (× `12,7500`) | **`156,0600`** (34,18%) | **`312,1200`** (34,18%) |
| Tempo do recurso | `75,0` min → **`240,5000`** (52,68%) | `150,0` min → **`481,0000`** (52,68%) |
| Preparação (`60,0000` × lotes) | 1 lote → **`60,0000`** (13,14%) | 2 lotes → **`120,0000`** (13,14%) |
| **Total** | **`456,5600`** | **`913,1200`** |
| **Custo unitário** | **`456,560000`** | **`456,560000`** (idêntico) |

Leitura: com lote base de **1 peça**, o custo é **linear** — 2 letreiros custam exatamente 2× e o unitário não muda (`456,560000`). É a diferença estrutural em relação ao item 4, cujo lote base é 1 m² e portanto **não** é linear (§5.3).

### 5.6 Item 5 — **com** uma regra de área (`value_quantity` = `12,0000` un/m²)

O material é contado em **unidades** mas escala com a **área** do letreiro. Peça de `0,80 × 2,00 = 1,6000` m² ⇒ declarado `12,0000 × 1,6000 = 19,2000` un:

| Grandeza | Base (hoje) | Com regra de área (1,60 m²) | Δ |
| --- | --- | --- | --- |
| Quantidade declarada | `12,0000` | `19,2000` | +`7,2000` un |
| Com perda de 2% | `12,240000` | `19,584000` | +60,00% |
| Material | `156,0600` | **`249,6960`** | +`93,6360` (**+60,00%**) |
| Tempo do recurso | `240,5000` | `240,5000` | — |
| Preparação | `60,0000` | `60,0000` | 1 lote |
| **Total** | `456,5600` | **`550,1960`** | +`93,6360` (**+20,51%**) |
| **Custo unitário** | `456,560000` | **`550,196000`** | +`93,636000` |

Com `Q = 2,0000` un e a mesma regra (1,60 m² por peça): material `499,3920` · tempo `481,0000` · preparação `120,0000` · **total `1.100,3920`** · **unitário `550,196000`** — idêntico ao de `Q = 1`, ou seja, a regra de área **preserva a linearidade** do item 5; o ganho de material cai inteiro no unitário.

### 5.7 Quatro armadilhas medidas

1. **“Consumo por m²” ≠ “quantidade final”.** Quem declarar `1,0500` na regra de área do item 4 (a quantidade **já** com a área embutida) aplica a área duas vezes. O validador agora exige o número, mas **não** escolhe qual número é — isso é decisão de cadastro (`T11-P02`).
2. **`base_unit = m²` + regra de área = área contada duas vezes.** Com a regra `1,0000` m²/m² e a cota emitida em m² (`Q = 1,0800`), o motor consome `1,0800 × 1,0800 = 1,166400` m² → material `229,5738`, **2 lotes**, total `414,4318` (unitário `383,733115`) para uma peça de 1,08 m². Para usar regra de área, a ficha precisa de lote base em **un** (peça) — `T11-P01`.
3. **Lote base de 1 m² multiplica preparação.** Em `Q = 8,4000` o motor cobra **9** preparações (`360,0000` = 13,87% do total) porque `lotes = ceil(Q ÷ BQ)`. É o `D-3` declarado, não um defeito — mas o número precisa estar visível para quem cotar área (`T11-P03`).
4. **Sem regra, o item 5 cobra o mesmo LED count para qualquer tamanho.** O material é `unit`, então 12 un valem para um letreiro de 0,5 m² ou de 3 m²; a regra de área é o **único** caminho para o insumo acompanhar a peça sem editar a ficha a cada orçamento.

---

## 6. Guardas de base

| Guarda | Medida |
| --- | --- |
| Escrita em DEV | **zero** `INSERT`/`UPDATE`/`DELETE` — a Parte C é leitura + cálculo em memória; nenhuma regra de área foi criada |
| Estado de DEV antes/depois | regras de custo `1` (última atualização `2026-11-18 16:34:17`) · versões de ficha `13` — **idêntico** ao estado anterior à Parte C |
| Nenhuma regra de área inválida ficou para trás | `SELECT count(*) … consumption_source = 'area' AND (value_quantity IS NULL OR value_quantity <= 0)` → **`0`** |
| Schema | nenhuma migration, nenhuma coluna, nenhum índice |
| Motor de custo | `TechnicalSheetCostService`, `TechnicalSheetCostCompositionProjector`, `TechnicalSheetCostInsumoResolver` e `ItemCostEffectApplier`: **0** linha alterada |
| `frontend/` | **0** arquivo tocado |
| Dependências | `composer.json` / `package.json` intactos |
| Banco de teste | fluxo oficial sobre banco próprio, recriado pelo `teardown` do ciclo |

---

## 7. Commits

| Ordem | Hash | Assunto | Arquivos |
| --- | --- | --- | --- |
| 1 | `5e1bc15` | `fix(comercial): exige consumo por m2 na regra de custo por area` | `CostRuleValidator.php`, `ItemCostRuleHttpTest.php`, `ItemCostRuleEvaluationTest.php`, `QuoteItemMeasureResolverTest.php` |
| 2 | `14f3b43` | `docs(tarefa-11): relatorio da regra de area e da derivacao de custo` | `docs/reports/TAREFA-11-regra-area-e-derivacao.md` |
| 3 | *(errata)* | `docs(tarefa-11): corrige os numeros de validacao do relatorio` | mesmo arquivo — substitui `7/89` por `6/76`, fixa `feature 592/10754` (autoritativo) e registra a divergência com a mensagem do commit `5e1bc15` |
| 4 | *(errata E-1/E-2, TAREFA 13)* | `docs(tarefa-11): corrige a aritmetica de Q=8,4 e do cenario com regra de area` | mesmo arquivo — `309,073107` → `309,073149` (§5.3) e a tabela de §5.4 refeita em `Q = 1,0800` (`104,8580`/`80,0000`/`414,4318`/`383,733115`, 2 lotes), com notas de errata em §1/§5.3/§5.4 e §10 |

`push` de `feat/comercial-regra-area` **sem** `--force`.

---

## 8. Pendências

| ID | Pendência | Bloqueia? |
| --- | --- | --- |
| **T11-P01** | `base_unit = m²` + regra de área conta a área duas vezes (§5.7-2): decidir se ficha com regra de área exige lote base em `un`, ou se o preview trata `Q` como peças | Sim, para usar regra de área em ficha medida em m² |
| **T11-P02** | `value_quantity` em `area` significa “consumo por m²”, mas o cadastro não valida a **unidade do material** contra a origem `area` (aceita `1,0500` já multiplicado) — a regra de domínio está só documentada no docblock | Não; sim para o aceite |
| **T11-P03** | `lotes = ceil(Q ÷ BQ)` com `BQ = 1 m²` faz 8,4 m² pagarem 9 preparações (`D-3`): revisar para fichas medidas em área | Não — decisão de produto |
| **T11-P04** | Nenhuma regra de área existe em DEV; a derivação §5.4/§5.6 é **simulação em memória**. O aceite ponta a ponta exige `POST /api/v1/commercial/cost-rules` autorizado (escrita) | Sim, para o aceite |
| **T11-P05** | `npm run lint` não foi executado — a tarefa não toca `frontend/`; `T10-P01` (lint do frontend) continua aberto | Não |
| **T11-P06** | Colisão de IDs de teste é **pré-existente** e não foi eliminada: `T-RL-01`, `T-RL-07`, `T-RL-09`, `T-RL-10` e `T-RL-11` aparecem em duas ou mais classes. O ID novo (`T-RL-26`) não agrava, mas “ID único” não é garantido por nada | Não |
| **T11-P07** | `T10-P04` (telas comerciais consumindo as regras) segue aberto; a contagem de asserções varia entre execuções completas conforme o estado do banco de teste (§4, observação) | Não |

**Fechadas nesta tarefa:** `T10-P02` (`value_quantity` obrigatório em `area`) e `T10-P03` (teste do `QuoteItemMeasureResolver`).

---

## 9. Ferramentas CodeGraph

`mcp__codegraph.codegraph_explore` foi a **primeira** consulta de descoberta, com os símbolos `CostRuleValidator assertEffectValues ItemCostEffectApplier setMaterialConsumption`, `TechnicalSheetCostService calculate calculateFromComposition TechnicalSheetCostCompositionProjector TechnicalSheetCostInsumoResolver`, `CompositionMaterialLink CompositionStage TechnicalSheetCostComposition` e `QuoteItemMeasureResolver resolve area geometry`. Complementos por leitura direta (`TechnicalSheetCostService:159-240`, `CompositionMaterialLink`, `CompositionStage`, `TechnicalSheetCostComposition`, `TechnicalSheetCostCompositionProjector:30-70`) e por busca convencional para nomes de classe/relação (`CatalogItem`, `TechnicalSheet::item`, `TechnicalSheetVersion::stages`).

---

## 10. Declaração final

`T10-P02` está **fechado**: uma regra `consumption_source = area` sem `value_quantity` positivo **não entra mais** no sistema, e a recusa sai no envelope de camada 1 sem inventar código. Os testes (`T-RL-26`, `T-VL-04`, `T-MR-05…08`) provam a exigência pela rota HTTP e pelo serviço, e dois controles negativos mostram que eles falham quando a correção sai. A derivação de custo dos itens 4 e 5 foi **medida no motor real** e mostra contas coerentes com as fichas (ACM: `302,7803` em `Q = 1` e `414,4318` em `Q = 1,08` com regra de área — contra `408,0547` sem ela; letreiro `456,5600` → `550,1960`), com **quatro** armadilhas registradas — a mais séria sendo a dupla contagem de área quando o lote base já está em m² (`T11-P01`). Nada foi escrito em DEV, no schema ou no `frontend/`. Os números de `Q = 8,4` e de `Q = 1,08` deste documento foram **corrigidos pela errata E-1/E-2** (§1, §5.3 e §5.4).


