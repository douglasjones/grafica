# GRAF-BASE-04.V15 — Etapa F: regressão oficial completa (EXECUTADA)

> **STATUS: EXECUTADA e VERDE.** O runner oficial `infrastructure/tests/run-suites.sh all`
> rodou o fluxo completo (infra → migrate → provision → checks → suites → verify) contra o MySQL
> exclusivo de testes. **219 testes / 3.727 asserções**, `steps_failed=0`, `suite_exit=0`.

## 1. Comando e ambiente

```bash
cd /Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica
infrastructure/tests/run-suites.sh all
```

| Item | Valor |
|---|---|
| Runner | `infrastructure/tests/run-suites.sh` modo `all` (padrão) |
| Container runtime | `gpros-grafica-runtime:local`, efêmero (`--rm`) |
| Rede | `gpros_grafica_tests_network` (`internal=true`) |
| Banco | `gpros_grafica_tests` em `gpros_grafica_tests_mysql` (sem portas publicadas) |
| Credenciais | `~/.config/gpros-grafica-tests/runner.env` + `APP_ENV=testing` |
| Log completo | `regressao-completa-219.log` |
| Resumo do runner | `summary-oficial.txt` |

## 2. Resultado por etapa do runner

| Etapa | Exit | Resultado |
|---|---|---|
| `migrate` | 0 | migrations-core aplicadas no banco de testes |
| `migrate-status` | 0 | nada pendente |
| `provision` | 0 | `gpros:provision-core` idempotente |
| `checks` | 0 | verificações estruturais |
| `unit` | 0 | **19 testes / 294 asserções** (2 s) |
| `feature` | 0 | **200 testes / 3.433 asserções** (13 s) |
| `full` | 0 | **219 testes / 3.727 asserções** (12 s) |
| `verify` | 0 | provas de isolamento (§5.6/§5.7) |

Saída literal das suítes:

```
unit     EXIT=0 DURATION=2s  OK (19 tests, 294 assertions)
feature  EXIT=0 DURATION=13s OK (200 tests, 3433 assertions)
full     EXIT=0 DURATION=12s OK (219 tests, 3727 assertions)
steps_failed=0 suite_exit=0 suites_ran=1
```

## 3. Provas de isolamento produzidas pelo próprio runner

```
portas publicadas: nenhuma (docker port vazio; PortBindings={})
redes do MySQL de testes: [gpros_grafica_tests_network]
rede gpros_grafica_tests_network: internal=true | membros=[gpros_grafica_tests_mysql]
containers persistentes na rede de testes: nenhum
volume exclusivo: gpros_grafica_tests_mysql_data (label=gpros-grafica-tests)
gpros_grafica_backend: status=ausente | redes=[] (nenhuma alteracao feita)
```

## 4. Contagem de referência

A contagem de **219 testes** é exatamente a linha de base declarada nas entregas anteriores
(04.B: 211 → 04.C1/H01/H02/H03 sem testes novos → 219 após as entregas seguintes). Nenhum teste
foi criado, alterado ou removido nesta rodada: o teste temporário da Etapa C
(`TmpV15Am01CostTest.php`) foi **executado e removido antes** desta regressão, e a única alteração
versionada é a de `docs/` (roteiro C1, §5 do relatório conclusivo). Logo, 219/219 confirma que
**não houve regressão** introduzida pela homologação.

## 5. Banco de desenvolvimento depois da regressão

`dev-fingerprint-pos-regressao.txt` × `05-etapa-c-executado/dev-fingerprint-antes.txt`:
**idênticos** (`DEV IDENTICO AO INICIO`) — 44 tabelas, 6 fichas, 8 versões, checksums das 10 tabelas
do domínio, `MAX(updated_at)` `2026-10-21 16:50:03` / `2026-10-21 10:20:48` / `2026-10-20 16:15:18`,
95 migrations. O runner de testes e a homologação inteira não tocaram o dev.

Os três snapshots (`antes`, `depois` da Etapa C e `pos-regressao`) têm o **mesmo SHA-256**
(`45364a8ae826394a64bb873c0315a3662b8021c53411bc9660b37bb964ecab6f`): são byte a byte idênticos.
