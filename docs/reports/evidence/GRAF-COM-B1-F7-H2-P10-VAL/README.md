# Evidência — GRAF-COM-B1-F7 / H2-P02 / P10-VAL

Validação do **FIX-01** (M-A deixa de abortar `php artisan migrate` em base vazia e cria a
raiz `commercial` **uma única vez**) rodando o fluxo real de migrations em um **schema
descartável isolado**.

## Como rodar

```bash
cd docs/reports/evidence/GRAF-COM-B1-F7-H2-P10-VAL
bash p10-val.sh          # ~25 s; cria e destrói o schema ao final
```

Pré-requisitos: container `gpros_grafica_tests_mysql` saudável na rede
`gpros_grafica_tests_network`, imagem `gpros-grafica-runtime:local` e segredos em
`~/.config/gpros-grafica-tests`. O script **não** usa `gpros_grafica_tests` nem
`gpros_grafica_f7h2` como alvo (só `SELECT`) e **não** roda `gpros:provision-core`.

## Arquivos

| Arquivo | Papel |
| --- | --- |
| `p10-val.sh` | harness principal: guardas de isolamento, 3 execuções, probe R6, inventário, limpeza, veredito |
| `p10-inventory.php` | inventário independente (SQL puro + `information_schema` + fingerprint SHA-256), roda dentro do runtime |
| `out/summary.txt` | **veredito oficial**: 82 checks, 0 falhas, `VEREDITO=P10_APROVADO` |
| `out/run-saida.txt` | log completo da execução (cópia versionável de `run.log`) |
| `out/e1-migrate-saida.txt` | execução 1 — `php artisan migrate` em base vazia (108 migrations) |
| `out/e1-inventory.txt` | inventário após a execução 1 (catálogo comercial, integridade, fingerprint) |
| `out/e2-migrate-saida.txt` | execução 2 — idempotência (`Nothing to migrate`) |
| `out/e2-inventory.txt` | inventário após a execução 2 (fingerprint idêntico) |
| `out/e3-prepare-saida.txt` | probe R6 — preparação (3 escopos desativados + 3 registros de `migrations` removidos) |
| `out/e3-migrate-saida.txt` | probe R6 — reaplicação das 3 migrations de provisionamento |
| `out/e3-inventory.txt` | probe R6 — escopos continuam `is_active = 0`, sem duplicação |
| `out/provision-witnesses-saida.txt` | extrato das linhas `gpros.provision.commercial_navigation` |
| `out/bancos-compartilhados-antes.txt` / `-depois.txt` | prova de não interferência (somente `SELECT`) |
| `out/git-status-antes.txt` / `-depois.txt` | prova de que nenhum arquivo de produto foi tocado |
| `out/git-antes-filtrado.txt` / `-depois-filtrado.txt` / `out/git-head.txt` | comparação normalizada do `git status` (pasta da SPEC filtrada) e o `HEAD` sob o qual a fase rodou |
| `out/migrations-core-files.txt` | inventário oficial dos 108 arquivos de `migrations-core` |
| `out/cleanup-saida.txt` | prova de que schema e usuário descartáveis foram removidos |

Os `*.log` brutos permanecem na pasta, mas `*.log` é ignorado pelo `.gitignore` do
repositório — por isso cada um tem uma cópia `*-saida.txt` versionável.
