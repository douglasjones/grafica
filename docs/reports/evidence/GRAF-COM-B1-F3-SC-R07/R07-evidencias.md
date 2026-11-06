# GRAF-COM-B1-F3-SC-R07 — evidências da re-verificação independente

Data: 5 de novembro de 2026 · branch `main` · HEAD `ab5f40b` (nada commitado nesta rodada)
Artefato de teste: `backend/tests/Feature/PermissionMatrixRevocationTest.php` (560 linhas, 5 testes)

Este arquivo é o **resumo versionado** das evidências. Os `.log` brutos estão nesta mesma
pasta, mas **não são versionados**: a regra `.gitignore:62 (*.log)` os exclui (mesma limitação
registrada em F3-P06). Por isso os números e trechos decisivos estão reproduzidos aqui.

## Ambiente de execução

Todos os comandos rodaram no runner efêmero aprovado pela SPEC GRAF-INF-P1, nunca no host e
nunca contra o banco `dev`:

```
docker run --rm --network gpros_grafica_tests_network \
  --env-file $HOME/.config/gpros-grafica-tests/runner.env -e APP_ENV=testing \
  -v "$PWD/backend":/var/www/html -v "$PWD/frontend":/var/www/frontend:ro \
  -v "$HOME/.config/gpros-grafica-tests/credentials":/run/gpros-creds \
  -w /var/www/html gpros-grafica-runtime:local \
  php vendor/bin/phpunit <seleção> --colors=never
```

Seleção direcionada: `tests/Feature/PermissionMatrixRevocationTest.php`,
`tests/Feature/PermissionRevocationTest.php`, `tests/Feature/PermissionsModuleTest.php`.

## E1 — linha de base (estado corrigido do R06)

`targeted-baseline.log`

```
..........................                                        26 / 26 (100%)
OK (26 tests, 200 assertions)
```

## E2 — controle negativo NC-1 (ramo de revogação neutralizado em `hasPermission`)

Mutação temporária: `if ($this->hasRevokedPermission(...)) { return false; }` comentado.
`NC-1.log`

```
Tests: 26, Assertions: 160, Failures: 8.
```

Falhas — 3 no artefato novo e 5 na suíte de R06 já existente:

```
1) PermissionMatrixRevocationTest::test_matrix_write_revokes_the_scope_and_denies_the_affected_profile
   Expected response status code [403] but received 200.
2) PermissionMatrixRevocationTest::test_matrix_endpoints_do_not_cross_companies_and_preserve_the_revocation
   Failed asserting that true is false.
3) PermissionMatrixRevocationTest::test_revocation_survives_the_ui_round_trip_after_an_api_revocation
   Expected response status code [403] but received 200.
4) PermissionRevocationTest::test_revoked_functionality_does_not_inherit_from_parent_over_http
5) PermissionRevocationTest::test_revoked_commercial_cost_scope_does_not_inherit_from_commercial_module
6) PermissionRevocationTest::test_revocation_is_isolated_by_company
7) PermissionRevocationTest::test_regranting_a_revoked_scope_revives_the_row_and_the_access
8) PermissionRevocationTest::test_permission_matrix_reflects_revocation_instead_of_inheritance
```

Conclusão: o artefato **detecta** o defeito R06 (200 onde se exige 403 e autorização
verdadeira onde se exige negação). A equivalência não é tautológica.

## E3 — controle negativo NC-2 (`restore()` removido de `saveGroupPermissions`)

`NC-2.log`

```
1) PermissionMatrixRevocationTest::test_revocation_survives_the_ui_round_trip_after_an_api_revocation
   Failed asserting that a row in the table [group_module_permissions] matches the attributes {
2) PermissionRevocationTest::test_regranting_a_revoked_scope_revives_the_row_and_the_access
   Failed asserting that a row in the table [group_module_permissions] matches the attributes {
Tests: 26, Assertions: 191, Failures: 2.
```

Conclusão: sem `restore()` a reconcessão continua sendo *no-op* silencioso e o artefato pega a
regressão (T-RV2-05). Nenhum outro teste da seleção cobre essa faceta.

## E4 — controle negativo NC-3 (negação explícita deixa de ser decisiva)

Mutação temporária em `hasPermission`: `if ($specific && $specific->{$column}) { return true; }`
— linha viva com flags em 0 passa a cair na herança do pai (fallback permissivo).
`NC-3.log`

```
1) PermissionMatrixRevocationTest::test_ui_shaped_matrix_payload_denies_the_child_with_an_explicit_row
   Expected response status code [403] but received 200.
2) PermissionMatrixRevocationTest::test_revocation_survives_the_ui_round_trip_after_an_api_revocation
   Expected response status code [403] but received 200.
Tests: 26, Assertions: 189, Failures: 2.
```

Conclusão: o caminho da **tela** (linha viva com flags em 0) tem cobertura própria — T-RV2-04
falha apenas nessa mutação, o que separa os dois caminhos de escrita.

## E5 — restauração byte a byte após cada mutação

`PermissionService.php` antes das mutações:

```
222dd7fe4e9891323a89146ba1dbb745eceba8d055629deb3348747501b8b27d  backend/app/Modules/Permissions/Services/PermissionService.php
```

Depois de cada uma das três restaurações (`cp` do backup + `diff -q`): o mesmo SHA-256 e
`diff` vazio (`RESTAURADO-IDENTICO-NC1`, `-NC2`, `-NC3`). O `git diff --stat` do arquivo
segue em `39 insertions(+), 2 deletions(-)`, exatamente o delta do F3-SC-R06 — nenhum resíduo
das mutações.

## E6 — volta ao verde após as mutações

`targeted-post-nc.log`

```
..........................                                        26 / 26 (100%)
OK (26 tests, 200 assertions)
```

## E7 — suíte oficial (`infrastructure/tests/run-suites.sh suites`)

`suites.log`

```
unit     EXIT=0 DURATION=3s   OK (31 tests, 409 assertions)
feature  EXIT=0 DURATION=17s  OK (285 tests, 4791 assertions)
full     EXIT=0 DURATION=18s  OK (316 tests, 5200 assertions)
steps_failed=0 suite_exit=0 suites_ran=1
```

Comparação com a linha de base do F3-SC-R06 (unit 31/409 · feature 280/4.724 · full 311/5.133):
**+5 testes e +67 asserções em feature e em full**, exatamente o delta do artefato novo; unit
inalterado.
