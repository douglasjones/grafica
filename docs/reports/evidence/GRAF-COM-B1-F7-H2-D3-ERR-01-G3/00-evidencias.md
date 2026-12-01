# G-3 / ERR-01 `DG-02` — índice de evidências

Comando entregue: `php artisan gpros:create-superadmin`.
Artefatos: `backend/app/Console/Commands/CreateSuperAdminCommand.php`,
`backend/app/Support/Provisioning/SuperAdminCredentials.php` e
`backend/tests/Feature/CreateSuperAdminCommandTest.php` (15 casos).

> Os arquivos `.log` brutos desta pasta são ignorados pelo `.gitignore` do repositório
> (regra `*.log`, linha 62). Este índice transcreve **o que foi medido**, para que a
> evidência sobreviva ao clone. Pendência `G3-P02`.

Ambiente de execução de todas as medições: container `gpros-grafica-runtime:local`,
rede `gpros_grafica_tests_network`, `APP_ENV=testing`, banco de **testes** (nenhuma
escrita no banco `dev`).

---

## 1. Testes direcionados (`g3-testes-direcionados.log`)

```
PHPUnit 11.5.55 by Sebastian Bergmann and contributors.
Runtime:       PHP 8.3.33
Configuration: /var/www/html/phpunit.xml

...............                                                   15 / 15 (100%)

Time: 00:02.062, Memory: 52.50 MB

OK (15 tests, 111 assertions)
```

## 2. Regressão direcionada (`g3-regressao-direcionada.log` + `g3-lista-selecao-regressao.log`)

```
OK (81 tests, 2718 assertions)
Time: 00:03.623, Memory: 62.50 MB
```

Composição da seleção (`--filter`, contagem por classe em `--list-tests`):

| Classe | Casos | Papel |
| ------ | ----- | ----- |
| `CreateSuperAdminCommandTest` | 15 | artefato desta fase |
| `InstanceProvisioningTest` | 13 | **G-2** intacto |
| `CoreSaasBootstrapTest` | 10 | `T-REG-01` |
| `CommercialProvisioningTest` | 15 | `T-REG-02` |
| `CommercialManagerIdentificationTest` | 12 | `T-REG-02` |
| `CommercialRollbackTest` | 6 | `T-REG-02` |
| `BusinessDomainLegacyRemovalTest` | 10 | `T-REG-02` |

## 3. Suíte oficial (`g3-suite-oficial.log`)

```
== 5/5 suite completa (execucao serial) ==
unit     EXIT=0 DURATION=3s OK (36 tests, 476 assertions)
feature  EXIT=0 DURATION=34s OK (466 tests, 8166 assertions)
full     EXIT=0 DURATION=29s OK (502 tests, 8642 assertions)
== resultado ==
steps_failed=0 suite_exit=0 suites_ran=1
```

Comando: `bash infrastructure/tests/run-suites.sh suites`.
Delta da fase: **+15 testes / +111 asserções** (exatamente a classe nova, medida em §1).
Linha de base da árvore sem a fase: `unit 36/476`, `feature 451/8055`, `full 487/8531`.

## 4. `php -l` e SHA-256 do estado final (`g3-lint-e-sha256.log`)

```
No syntax errors detected in app/Console/Commands/CreateSuperAdminCommand.php
No syntax errors detected in app/Support/Provisioning/SuperAdminCredentials.php
No syntax errors detected in tests/Feature/CreateSuperAdminCommandTest.php
b5815e77d198602bfa4d0d063a076c378713313a6859c2bf14901b993e106c5f  .../CreateSuperAdminCommand.php
b659d44acaa271610947598841a9a06ec5631b13dfcfaac0ed10933a23f32641  .../SuperAdminCredentials.php
dab0285d4103302a7fe7a11483143d2976be963c68842f2f2cdb8a02ff22e967  .../CreateSuperAdminCommandTest.php
```

## 5. Comportamento por linha de comando

`g3-cli-dry-run.log` (`APP_ENV=testing`, `--dry-run`, exit **0**, senha não lida):

```
  Ambiente ........................................................... testing
  Modo ................................................. simulação (--dry-run)

   INFO  Simulação: nenhuma escrita foi feita e a senha não foi lida.

  Usuário a criar ............................ qa***@example.test (superadmin)
  Empresa / grupo ............................... nenhum (G-3 não cria tenant)
  Troca de senha no 1º acesso ...... obrigatória (must_change_password = true)
```

`g3-cli-producao-sem-force.log` (`APP_ENV=production`, sem `--force`, exit **1**):

```
  Ambiente ........................................................ production
  Modo .............................................................. execução

   ERROR  Execução bloqueada no ambiente "production" sem --force (I-5). Ambientes liberados sem --force: local, development, testing.
```

## 6. Controles negativos (7 mutações, todas revertidas)

Protocolo: aplicar a mutação → **coletar o log de falha** → restaurar pelo backup →
conferir `shasum -a 256` + `diff -q` vazio.

| NC | Mutação | Falha observada | Log |
| -- | ------- | --------------- | --- |
| **NC-3** | remover o gate de `--force` (`CreateSuperAdminCommand.php:85`) | `T-SA-05` linha 514 — `Failed asserting that 0 is identical to 1` (produção sem `--force` saiu `SUCCESS`) | `g3-nc3-gate-force.log` |
| **NC-4** | `must_change_password` → `false` (linha 151) | `T-SA-01` linha 168 — `1` ≠ `0`, com a mensagem `Verificação pós-escrita falhou … Transação revertida (I-8)` | `g3-nc4-must-change-password.log` |
| **NC-4b** | trocar `DB::transaction(...)` por `value(...)` (sem transação) | `I-8` linha 638 — `I-8: sem estado parcial. Failed asserting that 1 is identical to 0` (usuário **persistiu**) | `g3-nc4b-rollback-transacional.log` |
| **NC-7** | acrescentar `--prune` à assinatura | `G-4` linha 575 — `G-4: opção não pode existir: --prune` | `g3-nc7-prune.log` |
| **NC-8** | remover a checagem de papel do usuário existente (linha 205) | `T-SA-02` linha 255 — `0` ≠ `1` (houve escalada de privilégio) | `g3-nc8-escalada-de-papel.log` |
| **NC-9** | remover a exigência de modo `0600` (`SuperAdminCredentials.php:65`) | `T-SA-03` linha 343 — arquivo `0644` foi aceito (`0` ≠ `1`) | `g3-nc9-modo-0600.log` |
| **NC-10** | imprimir a senha na saída (`$this->line('SENHA=' . $password)`) | `T-SA-03` linha 319 — a saída **contém** a senha | `g3-nc10-senha-na-saida.log` |

Restauração conferida após cada mutação (`g3-lint-e-sha256.log`):
`sha_cmd = b5815e77…6c5f` e `sha_cred = b659d44a…2641` **idênticos antes e depois**,
`diff -q` vazio nos dois arquivos, `grep` por `SENHA=`/`mutacao NC-7` sem resíduo, e a
classe voltou a `OK (15 tests, 111 assertions)`.
