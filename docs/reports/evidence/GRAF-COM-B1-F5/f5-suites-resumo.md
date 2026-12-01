# F5 — suíte oficial completa

Comando: `infrastructure/tests/run-suites.sh suites` (MySQL 8.0 exclusivo em
Docker, rede `internal`, execução serial por lock). Log bruto:
`f5-suites-oficiais.log` (ignorado pelo `.gitignore`).

```
unit     EXIT=0 DURATION=2s OK (31 tests, 410 assertions)
feature  EXIT=0 DURATION=22s OK (372 tests, 6715 assertions)
full     EXIT=0 DURATION=21s OK (403 tests, 7125 assertions)
== resultado ==
steps_failed=0 suite_exit=0 suites_ran=1
```

## Delta exato sobre a fase anterior (`GRAF-COM-B1-F4-P02`)

| Suíte | F4-P02 | F5 | Delta |
| --- | --- | --- | --- |
| unit | 31 / 410 | 31 / 410 | **0 / 0** |
| feature | 353 / 6.457 | 372 / 6.715 | **+19 / +258** |
| full | 384 / 6.867 | 403 / 7.125 | **+19 / +258** |

Os 19 testes novos são `ItemCostPreviewTest` (11) + `ItemCostSnapshotTest` (8) —
nenhum resultado preexistente mudou, e `unit` ficou **inalterado** porque a F5
não toca L3.

> O log dos testes direcionados reporta 238 asserções para os dois artefatos; a
> diferença para +258 vem das asserções de fixture do próprio caminho HTTP
> (`assertOk()` do login real, que só conta dentro da suíte completa). O número
> que vale como prova é o delta da suíte oficial.
