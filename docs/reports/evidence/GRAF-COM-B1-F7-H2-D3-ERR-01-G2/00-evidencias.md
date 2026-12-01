# G-2 / ERR-01 `DG-01` — índice de evidências

Comando entregue: `php artisan gpros:provision-instance`.
Artefato de teste: `backend/tests/Feature/InstanceProvisioningTest.php` (13 casos).

> Os arquivos `.log` brutos desta pasta são ignorados pelo `.gitignore` do repositório
> (regra `*.log`, linha 62). Este índice transcreve **o que foi medido**, para que a
> evidência sobreviva ao clone. Pendência `G2-P02`.

---

## 1. Testes direcionados (`g2-testes-direcionados.log`)

```
PHPUnit 11.5.55 by Sebastian Bergmann and contributors.
Runtime:       PHP 8.3.33
Configuration: /var/www/html/phpunit.xml

.............                                                     13 / 13 (100%)

Time: 00:02.342, Memory: 40.50 MB

OK (13 tests, 112 assertions)
```

Comando:

```
docker run --rm --network gpros_grafica_tests_network -e APP_ENV=testing \
  --env-file "$HOME/.config/gpros-grafica-tests/runner.env" \
  -v "$PWD/backend":/var/www/html ... gpros-grafica-runtime:local \
  php vendor/bin/phpunit tests/Feature/InstanceProvisioningTest.php --colors=never
```

## 2. Regressão direcionada de provisionamento/permissões (`g2-regressao-direcionada.log`)

```
OK (91 tests, 1540 assertions)
Time: 00:04.963, Memory: 64.50 MB
```

Seleção: `InstanceProvisioningTest`, `CoreProvisioningTest` (`gpros:provision-core`),
`PermissionsModuleTest`, `BusinessDomainLegacyRemovalTest`, `CoreContractStructureTest`
e os testes de auditoria tocados pelo `origin`.

## 3. Suíte oficial (`g2-suite-oficial.log`)

```
== 5/5 suite completa (execucao serial) ==
unit     EXIT=0 DURATION=3s OK (36 tests, 476 assertions)
feature  EXIT=0 DURATION=35s OK (451 tests, 8045 assertions)
full     EXIT=0 DURATION=39s OK (487 tests, 8521 assertions)
== resultado ==
steps_failed=0 suite_exit=0 suites_ran=1
```

Comando: `bash infrastructure/tests/run-suites.sh suites`.

Linha de base medida **antes** da fase: `unit 36/474`, `feature 438/7913`.
Delta observado: **feature +13 testes / +132 asserções** (os 13 casos novos) e
**unit +0 testes / +2 asserções** (atualização do `CoreContractStructureTest` para a
nova porta única `InstanceCatalogSeeder`).

## 4. Controles negativos (mutações temporárias)

Cada mutação foi revertida e o arquivo conferido por `diff -q` + `shasum -a 256`
contra `/tmp/g2/bak/` (backup feito antes da primeira mutação).

| NC | Mutação | Arquivo | Caso que falhou | Assinatura |
| -- | ------- | ------- | --------------- | ---------- |
| NC-1 | reativa `is_active` de plano/módulo/template existente | `CoreModuleSeeder` | `T-PI-03` | `Failed asserting that true is false.` (13/110, 1 falha) |
| NC-2 | restaura concessão revogada na cadeia do `provision-core` | `CoreProvisionSeeder` | `T-PI-04b` | `Failed asserting that null is not null.` (13/112, 1 falha) |
| NC-2b | revive concessão revogada de tenant no provisioner | `InstanceCatalogProvisioner` | `T-PI-04` | `Failed asserting that 1 is identical to 0.` |
| NC-3 | remove o gate de `--force` em produção | `ProvisionInstanceCommand` | `T-NI-02` | `Failed asserting that 0 is identical to 1.` |
| NC-4 | apaga e recria as permissões do template administrativo | `GroupTemplateSeeder` | `T-PI-03` + `T-PI-10` | `Failed asserting that 1 is identical to 0.` (2 falhas) |
| NC-5 | reescreve `name`/`order` de módulo existente | `CoreModuleSeeder` | `T-PI-05` | `Failed asserting that two strings are identical.` |
| NC-6 | provisioner concede módulo a **todos** os grupos | `InstanceCatalogProvisioner` | `T-PI-08` | `Failed asserting that 1 is identical to 0.` |
| NC-7 | acrescenta `--prune` / `--revive-revoked` à assinatura | `ProvisionInstanceCommand` | `T-PI-07` | `Failed asserting that 0 is not identical to 0.` |
| NC-9 | `--dry-run` escreve o catálogo | `ProvisionInstanceCommand` | `T-PI-06` | saída da simulação passa a conter a tabela de execução (1 falha) |

Estado final conferido (nenhuma mutação viva, zero ocorrências de `NC-` no código de produto):

```
OK  app/Console/Commands/ProvisionInstanceCommand.php  83adc71055423489
OK  app/Support/Provisioning/InstanceCatalogProvisioner.php  ebb1684c54104e0c
OK  database/seeders/CoreModuleSeeder.php  b27e8d91d242099e
OK  database/seeders/CoreProvisionSeeder.php  5c07a1000061a67e
OK  database/seeders/GroupTemplateSeeder.php  3333de5feb4463e5
grep -rn 'NC-[0-9]' backend/app backend/database | wc -l  →  0
```

## 5. Descoberta do comando

```
php artisan list --raw | grep gpros:
gpros:create-superadmin
gpros:provision-core
gpros:provision-instance
```

`gpros:provision-instance` aparece sem registro manual em `Kernel`/`bootstrap`
(descoberta automática do Laravel 11).
