# GRAF-COM-B1-ARQ-FIX-02 — Remoção da dependência L3 → L2 no motor de custo

**Tipo:** correção arquitetural (refatoração sem mudança de contrato; nenhuma migration, nenhum arquivo de `frontend/`, nenhum commit)
**Data:** 10 de novembro de 2026
**Base de código:** `HEAD 7341f0e2a9b3d6eb954a02a8fbd3b9f41c1bf637` (branch `main`)
**Veredito:** **CONCLUÍDO — 7 arquivos alterados (+351/−158) em produção/teste já existente + 1 teste novo; comportamento idêntico ao homologado (83/1.058 direcionados) e 5 testes estruturais verdes; suíte oficial `unit 36/472 · feature 376/6763 · full 412/7235`, `steps_failed=0 suite_exit=0`.**

---

## 0. Controle do relatório

| Item | Valor |
| --- | --- |
| SPEC | GRAF-COM-B1-ARQ-FIX-02 §3 (direção única da dependência L3 ↔ L2) |
| Defeito | L3 (`TechnicalSheetCostService`) importava `ItemCostRuleMatcher` e `ItemCostEffectApplier` de L2 |
| Correção | aplicação de regras movida para `CompositionAssembler` (L2); DTO/hasher neutros movidos para L3 |
| Arquivos de produção alterados | **6** — `git diff --numstat`: **+351/−158** (inclui o teste ajustado) |
| Arquivos de teste | 1 novo (`ArchitectureLayeringTest`, 5 testes / 62 asserções) + 1 ajustado (`ItemCostRuleEvaluationTest`, sem mudança de asserção) |
| Testes direcionados (7 arquivos) | **83 testes / 1.058 asserções** — *idênticos* antes e depois |
| Suíte oficial | `infrastructure/tests/run-suites.sh suites` → **unit 36/472 · feature 376/6763 · full 412/7235**, `steps_failed=0 suite_exit=0` |
| Controles negativos | **2** (NC-1 import proibido em L3 → 2 falhas; NC-2 método de regra em L3 → 1 falha), restauração provada por `sha256` + `cmp` |
| Migrations / schema | **0** |
| `frontend/` | **intocado** (nenhum contrato HTTP mudou) |
| Commit / push / deploy / build | **nenhum** |

Evidências brutas (suíte, direcionados, lint, NC-1/NC-2, hashes, `numstat`): `docs/reports/evidence/GRAF-COM-B1-ARQ-FIX-02/FIX02-evidencias.md`.

---

## 1. O defeito (arquitetural, não funcional)

O motor técnico é a camada **L3** — compartilhada entre fichas técnicas e orçamento, e por isso precisa ser neutra em relação ao negócio. Ele importava duas classes **L2**:

- `App\Modules\Commercial\Support\Cost\ItemCostRuleMatcher` (leitura das regras do item);
- `App\Modules\Commercial\Support\Cost\ItemCostEffectApplier` (aplicação dos efeitos).

Consequência: qualquer evolução do vocabulário comercial (regra, condição, efeito) podia alcançar o cálculo da ficha técnica, que **não conhece orçamento**. O acoplamento também explicava por que o motor carregava dois parâmetros de configuração comercial no construtor — sinal de que a responsabilidade estava na camada errada.

O defeito é **invisível por teste de comportamento**: depois de mover as classes de volta, a conta continua exatamente igual (foi o que aconteceu entre F4 e esta correção). Por isso a correção vem acompanhada de um teste de **estrutura** (§5.3).

---

## 2. Correção aplicada

### 2.1 Direção nova da dependência

```
L2 (Commercial)                          L3 (TechnicalSheets)
CompositionAssembler  ──prepareComposition()──────────►  TechnicalSheetCostService
                      ──applyCostRules()──┐
                      ──evaluateEffectiveComposition()──►  (D-2 + conta)
```

- **L3 não importa L2**, exceto os modelos de catálogo (`CatalogItem`, `CatalogItemAttribute`), que são **dado** consumido pela ficha, não regra.
- **L2 importa L3** — direção permitida e já existente (`QuoteItemCostSnapshotService`, `CompositionAssembler`).
- Os DTOs de execução (`AppliedCostComposition`, `CompositionHasher`) passaram de `Commercial\Support\Cost` para `TechnicalSheets\Support\Cost`: são **neutros** (composição efetiva + duas listas de registro; hash puro de DTOs), e L3 precisa deles para devolver o rastro, logo mantê-los em L2 manteria a dependência.

### 2.2 Portas públicas de L3 (novas)

| Porta | Passos do §4.11 | Papel |
| --- | --- | --- |
| `prepareComposition()` | 1-5 | quantidade (422) → D-5 (`version.not_active`) → item (404) → R-16 → projeção |
| `evaluateEffectiveComposition()` | 8-10 | insumos → D-2 (`material.zero_cost` / `stage.resource_zero_cost`) → `calculateFromComposition()` |
| `calculateFromComposition()` | 10 | núcleo puro: revalida `quantity > 0` e calcula |
| `evaluateWithTrace()` | 1-10 | rastro de L3 para `calculate()`; **sem** regra (nenhuma configuração comercial aqui), `applied` vazio |
| `calculate()` | tudo | envelope congelado `ready/status/blockers/result` — contrato HTTP intacto |

`applyCostRules()` foi **removido** de L3 e passou a `CompositionAssembler` (L2).

### 2.3 Ordem preservada (o ponto sensível)

A regra continua sendo aplicada **antes** do portão D-2 — o veredito de custo zero precisa julgar a **composição efetiva**, não a da ficha, senão uma regra que substitui um material sem preço transformaria um item custeável em `422`. O `trace()` do assembler foi reescrito em **passos explícitos** (em vez de encadear `applyCostRules()` como argumento de `evaluateEffectiveComposition()`), para que a ordem seja legível no código *e* verificável por teste (T-AL-04).


---

## 3. Arquivos alterados

### 3.1 Produção (6)

| Arquivo | Δ | O que mudou |
| --- | --- | --- |
| `TechnicalSheets/Services/TechnicalSheetCostService.php` | +201/−126 | saíram os imports `ItemCostRuleMatcher`/`ItemCostEffectApplier` e os dois parâmetros do construtor; `applyCostRules()` **removido**; entram as portas `prepareComposition()` (passos 1-5), `evaluateEffectiveComposition()` (passos 8-10) e o auxiliar `requireItem()`; `evaluateWithTrace()` passou a delegar às duas portas e devolve `applied` **vazio** (`hasAppliedRules() === false`); `calculateComposition()` deixou de aplicar `always`; `calculate()` segue como envelope puro |
| `Commercial/Services/CompositionAssembler.php` | +108/−10 | recebe `ItemCostRuleMatcher` + `ItemCostEffectApplier` no construtor; `trace()` virou pipeline explícito (`prepareComposition` → `applyCostRules` → `evaluateEffectiveComposition`); `applyCostRules()` movido para cá, corpo idêntico |
| `Commercial/Services/QuoteItemCostSnapshotService.php` | +2/−2 | só imports: `AppliedCostComposition`/`CompositionHasher` no namespace de L3 |
| `Commercial/Support/Cost/ItemCostEffectApplier.php` | +1 | só import de `AppliedCostComposition` (namespace novo) |
| `TechnicalSheets/Support/Cost/AppliedCostComposition.php` | `git mv` +13/−5 | namespace L3 + seção no docblock "por que este DTO é de L3" (§3.3 da SPEC) |
| `TechnicalSheets/Support/Cost/CompositionHasher.php` | `git mv` +9/−10 | namespace L3 + registro de que é função **pura** de DTOs (nenhum vocabulário comercial) |

### 3.2 Testes

| Arquivo | Δ | O que mudou |
| --- | --- | --- |
| `tests/Unit/ArchitectureLayeringTest.php` | **novo** (520 linhas) | 5 testes estruturais (T-AL-01…05) — §5.2 |
| `tests/Feature/ItemCostRuleEvaluationTest.php` | +17/−5 | `applyCostRules()` passou a ser chamado em `$this->assembler()` (3 sítios) e o helper `assembler()` foi criado; imports dos DTOs movidos para o namespace de L3. **Nenhuma asserção mudou** |


---

## 4. O que permaneceu idêntico (prova por medição)

| Invariante | Como foi verificado |
| --- | --- |
| Contrato HTTP (`ready/status/blockers/result`) | `envelope()` intocado; `TechnicalSheetCostCalculationTest` 19/278 e `TechnicalSheetsModuleTest` 13/200 — mesmos números de antes |
| Fórmulas, escalas e arredondamento | `TechnicalSheetCostCompositionEquivalenceTest` 12/115 (totais externos do homologado `188.1000 / 1030.0000 / 20.0000 / 1238.1000`, `unit_cost 1.238100`) |
| Hashes de composição e de custo | `ItemCostSnapshotTest` 8/140 e `ItemCostTraceIntegrityTest` 4/48 |
| Regras aplicadas (matcher + applier) | `ItemCostRuleEvaluationTest` 16/179 (aplicação, precedência, substituição, área/medida, não-mutação da composição projetada) |
| Regra **antes** do D-2 | T-AL-04 + `ItemCostRuleEvaluationTest` |
| Caminho F1 sem regra: zero consulta extra | `evaluateEffectiveComposition()` usa `fromRelations()` quando `hasAppliedRules() === false` — T-RL-06 continua verde |
| Leitura de regras em lote (não cresce com o nº de regras) | T-RL-06 via `$this->assembler()->applyCostRules()` |
| Isolamento multiempresa | `ItemCostPreviewTest` 11/98 e `ItemCostSnapshotTest` (404/403 preservados) |

**Contagem dos 7 arquivos direcionados — antes (linha de base) e depois: iguais, teste a teste.**

| Arquivo | Antes | Depois |
| --- | --- | --- |
| `ItemCostRuleEvaluationTest` | 16 / 179 | **16 / 179** |
| `ItemCostPreviewTest` | 11 / 98 | **11 / 98** |
| `ItemCostSnapshotTest` | 8 / 140 | **8 / 140** |
| `ItemCostTraceIntegrityTest` | 4 / 48 | **4 / 48** |
| `TechnicalSheetCostCalculationTest` | 19 / 278 | **19 / 278** |
| `TechnicalSheetsModuleTest` | 13 / 200 | **13 / 200** |
| `TechnicalSheetCostCompositionEquivalenceTest` | 12 / 115 | **12 / 115** |
| **Total** | **83 / 1.058** | **83 / 1.058** |


---

## 5. Verificação

### 5.1 `php -l`

Limpo nos **8** arquivos PHP tocados (6 de produção, 1 de teste ajustado, 1 novo).

### 5.2 `ArchitectureLayeringTest` — 5 testes / 62 asserções

| Caso | Prova |
| --- | --- |
| **T-AL-01** | nenhum arquivo de L3 importa `App\Modules\Commercial\*` fora da allowlist `{CatalogItem, CatalogItemAttribute}`; `use` de grupo (que a varredura não expande) faz o teste falhar em vez de passar em silêncio |
| **T-AL-02** | nenhum **token de código** de L3 cita símbolo comercial de regra/efeito/configuração/orçamento (`ItemCostRuleMatcher`, `ItemCostEffectApplier`, `CostRuleConditionEvaluator`, `CostRuleVocabulary`, `ItemCostCodes`, `ItemConfigurationException`, `QuoteItemConfiguration`, `QuoteItemMeasureResolver`, `QuoteItemCostSnapshot`, `ItemCostEffectRule`); menções em docblock — o histórico da própria correção — são permitidas de propósito |
| **T-AL-03** | reflexão: L3 **não** tem `applyCostRules()` e **não** recebe as duas classes no construtor; L2 **tem** e **recebe**; as portas de L3 são públicas; os DTOs/hasher existem em `TechnicalSheets/Support/Cost` e **não** existem mais em `Commercial/Support/Cost` |
| **T-AL-04** | no fonte do assembler (sem comentários), `prepareComposition(` < `$this->applyCostRules(` < `evaluateEffectiveComposition(` — a ordem do §4.11 está no código, e a definição `public function applyCostRules(` existe (teste não é vazio) |
| **T-AL-05** | o caminho do dinheiro (`TechnicalSheetCostService`, `Support/Cost/*`, `BcMath`) não usa `floatval`, cast `(float)`, `round/ceil/floor` globais, `intdiv`, `number_format`, `fmod`, `fdiv` (chamadas `BcMath::*` são reconhecidas como `::`); e `BcMath::ceilDiv(` segue no motor (D-3) |

### 5.3 Controles negativos (o teste não é tautológico)

| NC | Mutação temporária | Resultado | Restauração |
| --- | --- | --- | --- |
| **NC-1** | `use App\Modules\Commercial\Support\Cost\ItemCostRuleMatcher;` reintroduzido em `TechnicalSheetCostService` | **2 falhas** — T-AL-01 (`…TechnicalSheetCostService.php → App\Modules\Commercial\Support\Cost\ItemCostRuleMatcher`) e T-AL-02 (`… → ItemCostRuleMatcher`) | `cp` do backup + `cmp` vazio + `sha256` `34af3281…b455` idêntico ao de antes |
| **NC-2** | método `applyCostRules()` readicionado em L3 | **1 falha** — T-AL-03 ("a aplicação de regras não pode voltar para L3") | idem: `cmp` vazio + `sha256` `34af3281…b455` |
| Pós-restauração | — | `ArchitectureLayeringTest` **5/62 OK** (nas duas vezes) | — |

### 5.4 Suíte oficial (execução única no estado final)

`infrastructure/tests/run-suites.sh suites`

```
unit     EXIT=0  OK (36 tests, 472 assertions)
feature  EXIT=0  OK (376 tests, 6763 assertions)
full     EXIT=0  OK (412 tests, 7235 assertions)
steps_failed=0 suite_exit=0 suites_ran=1
```

Medido no mesmo estado final: `phpunit tests/Unit --exclude-filter ArchitectureLayeringTest` devolve **31 / 410**, contra **36 / 472** com o teste novo — delta exato de **+5 testes / +62 asserções**, nada mais. `feature` e `full` cresceram apenas pelos mesmos 5 testes e 62 asserções.


---

## 6. O que **não** foi tocado

- **Nenhuma migration** criada, alterada ou aplicada; nenhuma mudança de schema ou de seeder.
- **Nenhum** controller, request, rota, presenter ou resource.
- **Nenhum** arquivo de `frontend/` (o contrato HTTP é o mesmo; não havia o que ajustar na tela).
- **Nenhuma** dependência (`composer.json` / `package.json` / lockfiles) e nenhuma configuração de infraestrutura.
- **Nenhum** outro teste do repositório alterado além de `ItemCostRuleEvaluationTest` (só o ponto de chamada).
- **Sem** commit, push, deploy ou build.

---

## 7. Pendências

| ID | Pendência | Observação |
| --- | --- | --- |
| **FIX02-P01** | `calculateComposition()` não aplica mais regra `always` | É a porta de L3 sobre uma composição já montada (usada pelos testes de equivalência). Quem precisar da composição **efetiva** fora da versão persistida deve passar por `CompositionAssembler::applyCostRules()` — o comportamento está documentado no docblock, mas nenhum consumidor de produção usa essa porta hoje |
| **FIX02-P02** | `evaluateWithTrace()` mantida apenas como porta de rastro de L3 | Hoje só `calculate()` a consome; se ninguém mais precisar, pode ser unificada a `prepareComposition()` + `evaluateEffectiveComposition()` numa fase futura (remoção exige mexer em `calculate()`, por isso não foi feita aqui) |
| **FIX02-P03** | T-AL-01 usa allowlist explícita de imports de catálogo | Um novo modelo de catálogo de L2 usado por L3 obriga a atualizar a constante — decisão deliberada (falha ruidosa em vez de permissão silenciosa), mas é manutenção recorrente |
| **FIX02-P04** | Nenhuma rodada de navegador nesta fase | Correção estrutural sem mudança de contrato; a última homologação de tela (Custo estimado) continua válida. Se o Gerente quiser paridade com as fases anteriores, cabe um CDP de fumaça |
| **FIX02-P05** | Árvore de trabalho já estava suja antes desta SPEC | O commit deve ser separado: 2 renomeações (`git mv`, já em *staging*) + 5 modificações + 1 arquivo novo de teste + este relatório |
| **FIX02-P06** | `ArchitectureLayeringTest` é estrutural, não comportamental | Ele não prova que a conta está certa — isso continua sendo dos testes de equivalência/homologação; os dois conjuntos são complementares, não substitutos |

---

## 8. Veredito

**CONCLUÍDO.** O motor de custo (**L3**) deixou de importar L2: a aplicação de regras comerciais vive em `CompositionAssembler`, os DTOs/hasher neutros vivem em `TechnicalSheets/Support/Cost`, e a **ordem** `preparar → aplicar regras → portões de custo` está preservada no código e travada por teste.

- Comportamento: **83 testes / 1.058 asserções direcionadas, idênticas teste a teste** antes e depois (contrato HTTP, fórmulas, escalas, hashes, D-2 e isolamento).
- Estrutura: **5 testes novos / 62 asserções**, com **dois controles negativos** independentes provando que eles falham quando o defeito volta (restauração confirmada por `sha256` + `cmp`).
- Suíte oficial: `steps_failed=0 suite_exit=0`.
- Mudança de superfície: **7 arquivos, +351/−158**, nenhuma migration, nenhum arquivo de `frontend/`, nenhum commit.
