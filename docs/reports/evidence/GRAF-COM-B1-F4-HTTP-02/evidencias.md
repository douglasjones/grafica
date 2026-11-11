# GRAF-COM-B1-F4-HTTP-02 — Evidências

**Fase:** F4 — superfície HTTP de gestão das regras de custo comercial (`CB1-E10`)
**Data:** 10 de novembro de 2026
**HEAD no momento da coleta:** `544200d66d62b0676246916f5d316a5aa66ec861` (`main`)

Os arquivos `*.log` desta pasta respeitam `*.log` do `.gitignore` da raiz — o que
importa fica transcrito abaixo. Todo comando rodou no ambiente **exclusivo** de
testes (`infrastructure/tests/run-suites.sh`, MySQL `gpros_grafica_tests_mysql`,
rede `gpros_grafica_tests_network`), com a mesma imagem `gpros-grafica-runtime:local`
e o mesmo `runner.env` que o runner oficial usa. Nenhum recurso persistente do
host foi tocado; nenhum banco de desenvolvimento foi consultado.

---

## 1. Teste direcionado da fase

| Arquivo | Comando | Resultado |
| --- | --- | --- |
| `f4http-02-targeted.log` | `php vendor/bin/phpunit tests/Feature/ItemCostRuleHttpTest.php` | **OK (10 tests, 214 assertions)** — `EXIT=0` |
| `f4http-02-targeted-after-restore.log` | idem, **depois** dos três controles negativos | **OK (10 tests, 214 assertions)** — `EXIT=0` |

Os 10 testes: envelope de contrato do `POST`, `T-RL-09`, `T-RL-10`, `T-RL-11`
(persistência/substituição + rollback), `T-RL-12`, `T-RL-13`, `T-RL-14`
(referências de valor) + `T-RL-14` (alvo estrutural) e `404` de escopo do item.

## 2. Regressão do módulo

`f4http-02-regression.log` — 11 arquivos do Comercial, do catálogo e das fichas
técnicas (`ItemConfigurationHttpTest`, `ItemConfigurationServiceTest`,
`ItemCostPreviewTest`, `ItemCostRuleEvaluationTest`, `ItemCostSnapshotTest`,
`ItemCostTraceIntegrityTest`, `CatalogModuleTest`,
`TechnicalSheetCostCalculationTest`, `CommercialManagerIdentificationTest`,
`CommercialProvisioningTest`, `CommercialRollbackTest`):
**OK (155 tests, 2097 assertions)** — `EXIT=0`.

## 3. Suíte oficial (`run-suites.sh suites`)

| Arquivo | Suíte | Resultado |
| --- | --- | --- |
| `unit.log` | unit | **OK (36 tests, 473 assertions)** |
| `feature.log` | feature | **OK (386 tests, 7012 assertions)** |
| `full.log` | full | **OK (422 tests, 7485 assertions)** |
| `summary.txt` | — | `steps_failed=0 suite_exit=0 suites_ran=1` |

## 4. Controles negativos (o artefato **não** é tautológico)

Protocolo: cópia de segurança do arquivo mutado em `/tmp`, mutação mínima, coleta
do log **antes** de restaurar (defeito `D-2` da F3), restauração e prova por
`shasum -a 256` + `diff` vazio.

| Controle | Mutação em `ItemCostRuleService` | Falha observada | Log |
| --- | --- | --- | --- |
| `NC-1` | remoção do `->where('company_id', $companyId)` da consulta de **material** em `assertValueReferences()` | `T-RL-14` (referências de valor): **`Expected [404] but received 201`** — material de outra empresa passaria a ser aceito | `f4http-02-nc1.log` |
| `NC-2` | remoção de `$rule->options()->delete()` em `syncOptions()` | `T-RL-11` (substituição): **`Expected [200] but received 500`** — `Duplicate entry … item_cost_effect_rule_options_rule_option_unique` | `f4http-02-nc2.log` |
| `NC-3` | divergência de imutável deixando de recusar em `applyImmutables()` | `T-RL-12`: **`Expected [422] but received 200`** — troca de `code`/escopo passaria silenciosa | `f4http-02-nc3.log` |

SHA-256 de `app/Modules/Commercial/Services/ItemCostRuleService.php` **antes** da
primeira mutação e **depois** de cada restauração:
`2c868decba123090d7e25f6f79662fbdc0be5bc53509450e0ecf48d4d3abbd85`
(`diff` vazio nas três vezes; `php -l` limpo após a última).

## 5. Lint e estado do repositório

| Arquivo | Conteúdo |
| --- | --- |
| `f4http-02-lint.log` | `php -l` em 9 arquivos da fase: **nenhum erro de sintaxe** |
| `f4http-02-git-status.txt` | `git status --porcelain backend` (9 entradas: 3 `M` + 6 `??`) e `git diff --stat backend` (`3 files changed, 60 insertions(+), 9 deletions(-)`) |

## 6. Validação final no estado entregue

| Arquivo | Comando | Resultado |
| --- | --- | --- |
| `f4http-02-final-validation.log` | `phpunit tests/Feature/ItemCostRuleHttpTest.php tests/Feature/ItemConfigurationServiceTest.php` | **OK (34 tests, 814 assertions)** — `EXIT=0` |
| `f4http-02-suites-final.log` | `infrastructure/tests/run-suites.sh suites` (reexecução) | `steps_failed=0 suite_exit=0 suites_ran=1` — `EXIT=0` |
| `unit.log` / `feature.log` / `full.log` / `summary.txt` | idem (logs da reexecução final) | unit **36/473** · feature **386/7012** · full **422/7485** |

A reexecução foi feita **depois** da restauração do `ItemCostRuleService` e da
correção do catálogo (16 → 18), para que nenhuma evidência carregue a janela em
que os controles negativos estavam mutados. Estado do arquivo restaurado:
`shasum -a 256` = `2c868decba123090d7e25f6f79662fbdc0be5bc53509450e0ecf48d4d3abbd85`,
`diff` contra o backup **vazio**.

Nenhum commit, push, deploy ou build nesta fase; `frontend/` intocado.
