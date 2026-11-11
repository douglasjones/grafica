# `GRAF-COM-B1-F4-FIX-04` — evidências

**Fase:** correção `A-1` (`remove_resource` sem `value_resource_id`)
(`P-B1-17(a)`/`P-B1-17(b)` de `GRAF-COM-B1-ARQ-02` R6.2)
**Data:** 10 de novembro de 2026
**Relatório:** `docs/reports/GRAF-COM-B1-F4-FIX-04-relatorio.md`

> Os `*.log` desta pasta são **ignorados pelo Git** (`.gitignore:62`). Este
> arquivo guarda, versionado, o comando e o resultado de cada execução; os
> brutos ficam na máquina.

## Ambiente

```
docker run --rm --network gpros_grafica_tests_network \
  -v "$PWD/backend:/var/www/html" -w /var/www/html \
  --env-file "$HOME/.config/gpros-grafica-tests/runner.env" \
  gpros-grafica-runtime:local php vendor/bin/phpunit …
```

PHPUnit 11.5.55 · PHP 8.3.33 · banco de testes `gpros_grafica_tests`.

## Execuções

| # | Comando | Resultado | Log |
| --- | --- | --- | --- |
| 1 | `phpunit --filter '/(test_t_rl_15\|test_t_rl_16)/' tests/Feature/ItemCostRuleHttpTest.php` | `OK (2 tests, 55 assertions)` | `fix04-direcionado-t-rl-15-16.log` |
| 2 | `phpunit tests/Feature/ItemCostRuleHttpTest.php` | `OK (12 tests, 269 assertions)` | `fix04-artefato-completo.log` |
| 3 | `phpunit` (7 arquivos comerciais: `ItemCostRuleHttpTest`, `ItemCostRuleEvaluationTest`, `ItemConfigurationHttpTest`, `ItemConfigurationServiceTest`, `ItemCostPreviewTest`, `ItemCostSnapshotTest`, `ItemCostTraceIntegrityTest`) | `OK (95 tests, 1574 assertions)` | `fix04-regressao-comercial.log` |
| 4 | `infrastructure/tests/run-suites.sh suites` | `unit 36/473 · feature 388/7067 · full 424/7540`, `steps_failed=0 suite_exit=0` | `fix04-suites-oficiais.log` |
| NC-1 | validador com o `case` de `remove_resource` neutralizado → `T-RL-16` | `FAILURES! Tests: 1, Assertions: 2, Failures: 1` — `Expected response status code [422] but received 201` (`ItemCostRuleHttpTest.php:915`) | `fix04-nc1-validador-sem-recusa.log` |
| NC-2 | `ItemCostEffectApplier::removeResource()` com `changed` forçado a `true` → `T-RL-15` | `FAILURES! Tests: 1, Assertions: 26, Failures: 1` — 3º `rule_code` no registro (`ItemCostRuleHttpTest.php:865`) | `fix04-nc2-noop-vira-mudanca.log` |

## Delta contra a `F4-HTTP-02`

| Medida | Antes | Depois | Delta |
| --- | --- | --- | --- |
| `ItemCostRuleHttpTest` | 10 / 214 | 12 / 269 | **+2 / +55** |
| suíte oficial — feature | 386 / 7012 | 388 / 7067 | **+2 / +55** |
| suíte oficial — full | 422 / 7485 | 424 / 7540 | **+2 / +55** |
| suíte oficial — unit | 36 / 473 | 36 / 473 | 0 |

## Restauração das mutações

| Arquivo | `sha256` final |
| --- | --- |
| `backend/app/Modules/Commercial/Services/CostRuleValidator.php` | `538b5631863cd0eea18ae98820484fe6a0ead1357a9d0e9a0d913ddb9f5d1a67` |
| `backend/app/Modules/Commercial/Support/Cost/ItemCostEffectApplier.php` | `1da51bc821c423d597c5f5b06ac36346aea338126ad3c143b4e72a6d363ad5e6` |

`diff` contra `/tmp/fix04/bkp/` vazio nos dois; suíte oficial reexecutada depois
da restauração (linha 4).

## Lint

`php -l` sem erros em `CostRuleValidator.php`, `ItemCostRuleService.php`,
`ItemCostEffectApplier.php` e `ItemCostRuleHttpTest.php`.
