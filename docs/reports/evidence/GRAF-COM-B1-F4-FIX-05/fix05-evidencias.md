# GRAF-COM-B1-F4-FIX-05 — índice das evidências

Correção `P04`: a corrida de `precedence` no `POST`/`PUT` de
`/api/v1/commercial/cost-rules` respondia `500` (violação do índice único não
traduzida) e passa a responder `422 configuration.rule_precedence_duplicated`.
Relatório: `docs/reports/GRAF-COM-B1-F4-FIX-05-relatorio.md`.

Execução: container `gpros-grafica-runtime:local`, rede `gpros_grafica_tests_network`,
`--env-file $HOME/.config/gpros-grafica-tests/runner.env`, `APP_ENV=testing`,
backend montado em `/var/www/html`. Nenhum acesso ao banco de `dev`.

| Arquivo | O que prova |
| --- | --- |
| `fix05-red-antes-da-correcao.txt` | **RED**, medido **antes** da correção: `T-RL-17` e `T-RL-18` com `Expected response status code [422] but received 500` (`Tests: 3, Assertions: 15, Failures: 2`), com o `UniqueConstraintViolationException` saindo cru do `->save()` (`ItemCostRuleService.php:130`, numeração anterior ao fix) |
| `fix05-validacao-final.txt` | Estado entregue: `php -l` limpo nos **2** arquivos, artefato direcionado **`OK (3 tests, 37 assertions)`** e combinada `ItemCostRuleHttpTest` + `ItemCostRuleEvaluationTest` + `ItemCostRulePrecedenceConflictTest` **`OK (31 tests, 485 assertions)`**, `EXIT=0` |
| `fix05-nc1-traducao-neutralizada.txt` | **NC-1**: com a tradução neutralizada (`if (true)` no lugar do teste de violação), `T-RL-17` e `T-RL-18` voltam a `500` — o teste não é tautológico |
| `fix05-nc2-sem-nome-do-indice.txt` | **NC-2**: com a checagem só do `SQLSTATE 23000` (sem o nome do índice), `T-RL-19` falha com `422` no lugar de erro de servidor — a tradução larga mascara o `code` |
| `fix05-suites-oficiais.txt` | Suíte oficial **no estado final** (`infrastructure/tests/run-suites.sh suites`): `unit 36/473`, `feature 391/7104`, `full 427/7577`, `steps_failed=0 suite_exit=0` |
| `fix05-suites-antes-do-desarme.txt` | A rodada em que a `full` falhou (`EXIT=1`, `Failures: 1`) por **vazamento do listener** do artefato (`ItemCostSnapshotTest`) — o defeito que o desarme corrigiu (§6 do relatório) |
| `fix05-sha256-servico.txt` | `shasum -a 256` do `ItemCostRuleService.php` antes do `NC-1`, após a 1ª restauração e após a 2ª: as **três** linhas são `145dadc5ba573b2fa21a4f3c155490179282321e1fda6e8ca5bfaebcc2e13923` (`diff` vazio nas duas vezes) |
| `fix05-item-cost-rule-service.patch` | Delta exato da correção (`+94`/`−2`, seis trechos), reconstruído por `diff` contra a versão **anterior** ao fix; aplica limpo (`patch --dry-run`) — é a prova do escopo, já que o arquivo é *untracked* no Git |

Notas:

- Os `*.log` brutos ficam em `/tmp/p04/` (o repositório ignora `*.log`, regra
  `*.log` do `.gitignore`); o que está versionado aqui é `.txt`/`.patch`.
- Os controles negativos foram executados **depois** do estado final do teste
  (com o desarme do listener), restaurando o serviço entre as rodadas.
- Nenhum dado de `dev`, homologação ou produção foi lido ou escrito.
