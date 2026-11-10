# GRAF-COM-B1-ARQ-FIX-02 — Evidências

Coletadas em 10 de novembro de 2026 sobre `main` @ `7341f0e2a9b3d6eb954a02a8fbd3b9f41c1bf637`.
Nenhum arquivo de produto foi alterado depois destas coletas (o `ArchitectureLayeringTest` foi apenas
reordenado — T-AL-01…05 na ordem numérica — e o diretório `tests/Unit` reexecutado: 36/472 OK).

## E1. Suíte oficial (execução única no estado final)

```
$ infrastructure/tests/run-suites.sh suites

== 5/5 suite completa (execucao serial) ==
unit     EXIT=0 DURATION=2s  OK (36 tests, 472 assertions)
feature  EXIT=0 DURATION=21s OK (376 tests, 6763 assertions)
full     EXIT=0 DURATION=21s OK (412 tests, 7235 assertions)
== resultado ==
steps_failed=0 suite_exit=0 suites_ran=1
```

Delta do bloco `unit` medido no mesmo estado:

```
$ ./vendor/bin/phpunit --no-coverage tests/Unit --exclude-filter ArchitectureLayeringTest
OK (31 tests, 410 assertions)

$ ./vendor/bin/phpunit --no-coverage tests/Unit
OK (36 tests, 472 assertions)
```

→ **+5 testes / +62 asserções** (exatamente o `ArchitectureLayeringTest`).

## E2. Testes direcionados (7 arquivos) — antes = depois

| Arquivo | Linha de base | Após a correção |
| --- | --- | --- |
| `ItemCostRuleEvaluationTest` | OK (16 tests, 179 assertions) | OK (16 tests, 179 assertions) |
| `ItemCostPreviewTest` | OK (11 tests, 98 assertions) | OK (11 tests, 98 assertions) |
| `ItemCostSnapshotTest` | OK (8 tests, 140 assertions) | OK (8 tests, 140 assertions) |
| `ItemCostTraceIntegrityTest` | OK (4 tests, 48 assertions) | OK (4 tests, 48 assertions) |
| `TechnicalSheetCostCalculationTest` | OK (19 tests, 278 assertions) | OK (19 tests, 278 assertions) |
| `TechnicalSheetsModuleTest` | OK (13 tests, 200 assertions) | OK (13 tests, 200 assertions) |
| `TechnicalSheetCostCompositionEquivalenceTest` | OK (12 tests, 115 assertions) | OK (12 tests, 115 assertions) |
| **Total** | **83 / 1.058** | **83 / 1.058** |

## E3. Lint

```
$ php -l <cada um dos 8 arquivos PHP tocados>
No syntax errors detected in ...   (8×)
```

## E4. NC-1 — import comercial reintroduzido em L3

```
1) Tests\Unit\ArchitectureLayeringTest::test_t_al_01_technical_sheets_layer_does_not_import_the_commercial_layer
app/Modules/TechnicalSheets/Services/TechnicalSheetCostService.php → App\Modules\Commercial\Support\Cost\ItemCostRuleMatcher

2) Tests\Unit\ArchitectureLayeringTest::test_t_al_02_technical_sheets_layer_does_not_name_commercial_rule_symbols
app/Modules/TechnicalSheets/Services/TechnicalSheetCostService.php → ItemCostRuleMatcher

FAILURES! Tests: 5, Assertions: 62, Failures: 2.
```

Restauração: `cp /tmp/fix02-nc-backup.php` + `cmp` sem diferença + `sha256` idêntico.

## E5. NC-2 — `applyCostRules()` recolocado em L3

```
1) Tests\Unit\ArchitectureLayeringTest::test_t_al_03_rule_application_lives_in_the_commercial_layer
A aplicação de regras não pode voltar para L3.

FAILURES! Tests: 5, Assertions: 62, Failures: 1.
```

Restauração: `cmp` sem diferença.

## E6. Hash do motor após as duas restaurações

```
34af3281bc1f5f34f2fc9406ab510436e84b338531ed4b39509b1cdd605fb455  app/Modules/TechnicalSheets/Services/TechnicalSheetCostService.php
d17ccb2b32cfdd5791f488c8eee33382b6bf33c46b09bd6f5bb54d52b18e0de4  app/Modules/Commercial/Services/CompositionAssembler.php
626249b67bac857ecb9a7abc9ae6acb9f9cf5044f32521f36bd3644566c77805  tests/Unit/ArchitectureLayeringTest.php
```

## E7. Superfície de mudança (`git diff --numstat`)

```
108  10   backend/app/Modules/Commercial/Services/CompositionAssembler.php
  2   2   backend/app/Modules/Commercial/Services/QuoteItemCostSnapshotService.php
  1   0   backend/app/Modules/Commercial/Support/Cost/ItemCostEffectApplier.php
201 126   backend/app/Modules/TechnicalSheets/Services/TechnicalSheetCostService.php
 13   5   backend/app/Modules/TechnicalSheets/Support/Cost/AppliedCostComposition.php
  9  10   backend/app/Modules/TechnicalSheets/Support/Cost/CompositionHasher.php
 17   5   backend/tests/Feature/ItemCostRuleEvaluationTest.php
```

**Total: +351 / −158** em 7 arquivos (+ `tests/Unit/ArchitectureLayeringTest.php`, novo, 520 linhas).
`git diff --cached --stat` mostra **apenas** as duas renomeações (`Commercial => TechnicalSheets`).

## E8. Varreduras de sanidade

```
$ grep -rn 'use App\Modules\Commercial' app/Modules/TechnicalSheets/
.../Models/TechnicalSheet.php:6:            use ...\Commercial\Models\CatalogItem;
.../Models/TechnicalSheetVariable.php:5:    use ...\Commercial\Models\CatalogItemAttribute;
.../Presenters/TechnicalSheetVersionPresenter.php:5: ...CatalogItem;
.../Services/TechnicalSheetCostService.php:5:        ...CatalogItem;
.../Services/TechnicalSheetService.php:5,6:  ...CatalogItem / CatalogItemAttribute;
.../Services/TechnicalSheetReadinessService.php:5: ...CatalogItem;

$ grep -rn 'Commercial\Support\Cost\(AppliedCostComposition\|CompositionHasher)' app tests resources database
(vazio)
```
