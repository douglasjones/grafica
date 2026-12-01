# Evidências — GRAF-COM-B1-F5-FIX-01 (`F5-P07` + `F5-P04`)

Ambiente: MySQL 8.0 exclusivo de testes (`gpros_grafica_tests_mysql`, já migrado e
provisionado), runner efêmero `gpros-grafica-runtime:local` na rede
`gpros_grafica_tests_network`, `APP_ENV=testing`, credenciais por `--env-file`
(nunca em linha de comando). Banco oficial de testes — o banco `dev` não foi
consultado. Nenhuma migration, seeder, dependência, `frontend/` ou configuração
tocada.

Os `*.log` abaixo estão na pasta mas **não** são versionados (`.gitignore:62`),
mesma situação de `F5-P06`; o conteúdo relevante está transcrito aqui.

## 1. Teste direcionado do artefato novo

`php vendor/bin/phpunit --filter=ItemCostTraceIntegrityTest --colors=never`

| Caso | Prova | Estado |
| --- | --- | --- |
| `T-FX-01` | `applied_rules` registra `condition_option_ids` (conjunto de apoio, ordenado) e `condition_observed` (escolha da configuração); `always` ⇒ `[]` + `null` | OK |
| `T-FX-02` | depois de apagar as opções e desativar a regra, o JSON congelado e o `ruleSetHash()` são **idênticos** aos de antes | OK |
| `T-FX-03` | ficha reapontada para outro item (`catalog_item_id`) é recusada em `preview` **e** `snapshot` com `404 'Ficha técnica não encontrada.'` e nada é gravado | OK |
| `T-FX-04` | versão de outra empresa é recusada (ao menos dois caminhos) e o controle legítimo da empresa B segue congelando | OK |

`log`: `tests-direcionados-fx01-a-04.log`

```text
....                                                                4 / 4 (100%)
OK (4 tests, 48 assertions)
```

## 2. Regressão da área (4 arquivos de custo do item)

`ItemCostTraceIntegrityTest` + `ItemCostSnapshotTest` + `ItemCostPreviewTest` +
`ItemCostRuleEvaluationTest` → `OK (39 tests, 465 assertions)`.
`log`: `regressao-item-cost-4-arquivos.log`

## 3. Suítes oficiais (`infrastructure/tests/run-suites.sh suites`)

```text
unit     EXIT=0 OK (31 tests, 410 assertions)
feature  EXIT=0 OK (376 tests, 6763 assertions)
full     EXIT=0 OK (407 tests, 7173 assertions)
steps_failed=0 suite_exit=0
```

`log`: `suites-oficiais.log`

Linha de base medida com o artefato novo excluído
(`phpunit tests/Feature --exclude-filter=ItemCostTraceIntegrityTest`):
`OK (372 tests, 6715 assertions)` ⇒ delta **exato** de **+4 testes / +48
asserções** (nada mais mudou na contagem; `full` = feature + unit).
`log`: `feature-baseline-exclude-filter.log`

## 4. Controles negativos (o artefato não é tautológico)

**NC-A — revalidação de pin neutralizada** (`CompositionAssembler::pinnedVersion()`
com a guarda trocada por `if (false)`):

```text
1) ItemCostTraceIntegrityTest::test_t_fx_03_pinned_version_that_left_the_item_is_refused
O pin inválido foi aceito em preview.
Tests: 4, Assertions: 44, Failures: 1.
```

`log`: `nc-a-revalidacao-de-pin-neutralizada.log`

**NC-B — registro da condição removido** (as duas chaves saem de `ruleDetail()`):

```text
1) ...test_t_fx_01_applied_rule_records_the_evaluated_condition
2) ...test_t_fx_02_frozen_snapshot_does_not_follow_later_rule_edits
ErrorException: Undefined array key "condition_option_ids"
Tests: 4, Assertions: 28, Errors: 2.
```

`log`: `nc-b-registro-de-condicao-removido.log`

Restauração provada nas duas vezes por `shasum -a 256` + `diff` vazio:

```text
dd6950011e18e16ae15875beef31bebe7e1ca1effdb46ede9aa18bd2396896bd  app/Modules/Commercial/Services/CompositionAssembler.php
119301d0f161aa28e163a231f7c9d84db213fc91265354d6ab72bb9191f27f99  app/Modules/Commercial/Support/Cost/ItemCostEffectApplier.php
```

(hashes idênticos aos medidos **antes** das mutações; `diff` vazio nos dois)

## 5. Armadilha registrada nesta rodada

A primeira execução de `T-FX-02` falhou comparando `json_encode()` do objeto
recém-gravado com o array relido: **o MySQL normaliza a ordem das chaves do JSON**
na gravação, então a comparação media formato, não conteúdo. O teste passou a
capturar a referência **depois de `refresh()`** (duas leituras da mesma coluna),
e o comentário no código registra o motivo.
