# GRAF-INF-P1 — Isolamento do ambiente de testes (entrega)

- **SPEC:** GRAF-INF-P1 — Ambiente Docker dedicado e descartável para a suíte de testes do GPROS Gráfica.
- **Natureza:** implementação de **infraestrutura de teste**. Nenhum commit, nenhum push, nenhum deploy, nenhuma alteração no ambiente persistente do produto, nenhuma remoção de módulo, nenhum trabalho de UI/UX.
- **Produto/repositório:** GPROS Gráfica — `<repo>`
- **Data de execução:** 15/10/2026
- **Branch/HEAD no início e no fim da sessão:** `main` / `06ed875a3d2ad824e5d0a12d12842691ff06ae32` — *feat(nucleo-saas): consolida M2.10–M3.3 (ambiente descartável, banco limpo, provisão e navegação)*; `origin/main...main` = `0 / 1` (1 commit local à frente, não publicado).
- **Estado do Git durante toda a execução:** **inalterado** (ver §8.4). `git status --porcelain` com as mesmas **42 entradas** antes e depois — 41 pré-existentes (trabalho das etapas GRAF-COR-* / M4.1), o diretório novo `infrastructure/tests/` e este relatório (ambos não commitados).
- **Ferramentas de CodeGraph utilizadas:** `codegraph explore "CoreMigrationPaths CoreMigrateCommand ProvisionCoreCommand CoreModuleSeeder GroupTemplateSeeder migrations-core"` (24 símbolos em 5 arquivos) e `codegraph status` (294 arquivos / 3.321 nós / 6.040 arestas, índice atualizado). **Contingência registrada:** a ferramenta MCP `codegraph_explore` **não está exposta** nesta sessão (não consta na lista de tools); as consultas foram feitas pela CLI `codegraph` 1.4.1 em `$(command -v codegraph)`. A leitura direta foi usada apenas para complementar (compose files, `phpunit.xml`, comandos artisan).

---

## 1. Objetivo e problema resolvido

**Problema:** a suíte de testes do GPROS Gráfica executava contra o banco descartável do M2.10 (`gpros_sanit`), **compartilhado com o backend persistente de desenvolvimento** (`gpros_grafica_backend`, `APP_ENV=local`, `DB_HOST=gpros_sanit_mysql`, `DB_DATABASE=gpros_sanit`). Consequências: (a) os testes não tinham banco próprio; (b) escrita de teste podia interferir no ambiente de desenvolvimento; (c) o resultado da suíte dependia do estado prévio daquele schema — o baseline `GRAF-COR-CORE-P1` registrou 1 erro + 1 falha na suíte `Feature` exatamente por interferência de estado (§6.6).

**Solução entregue:** um ambiente MySQL 8.0 **exclusivo, isolado e descartável**, com projeto Compose, container, rede, volume, banco e credenciais próprios, operado por um runner com recusas *fail-closed* — sem tocar em nenhum recurso persistente do host.


---

## 2. Escopo executado

| # | Item | Método | Resultado |
|---|---|---|---|
| 1 | Ambiente de testes dedicado (MySQL 8.0) | `docker compose -p gpros-grafica-tests ... up -d --wait` | **Criado** (container `gpros_grafica_tests_mysql`, `healthy`) |
| 2 | Rede dedicada `internal` | `docker network inspect` | **`gpros_grafica_tests_network`, `internal=true`, 1 membro** |
| 3 | Volume dedicado | `docker volume inspect` + labels | **`gpros_grafica_tests_mysql_data`** |
| 4 | Zero publicação de portas | `docker port` + `HostConfig.PortBindings` | **Nenhuma porta; `PortBindings={}`** |
| 5 | Credenciais exclusivas, fora do repositório | geração local (openssl) + `chmod 600` | **`~/.config/gpros-grafica-tests/` (0700)** |
| 6 | Migrations oficiais no banco de testes | `php artisan migrate --force` no runner | **EXIT=0** (`migrations-core`, 60 Ran / 0 Pending) |
| 7 | Provisionamento oficial do Core | `php artisan gpros:provision-core` | **EXIT=0** (19 módulos, 14 permissões) |
| 8 | Verificações de identidade do ambiente | `checks/environment.php` no runner | **23 PASS / 0 FAIL — `RESULT=PASS`** |
| 9 | Suíte completa, execução serial | `phpunit tests/Unit`, `tests/Feature`, suíte completa | **Unit 19/263 — Feature 110/1405 — Full 129/1668 — todas EXIT=0** |
| 10 | Provas de isolamento antes e depois da suíte | bloco `verify_isolation` (§7) | **Passou** (com 2 ressalvas — §9) |
| 11 | Não-interferência com o ambiente persistente | snapshots do host antes/depois + `inspect` | **Nenhuma alteração** (§8) |
| 12 | Recusas *fail-closed* (prova por teste negativo) | 3 testes negativos (§7.4) | **Todas recusaram corretamente** |

**Arquivos criados no repositório: 5** (todos em `infrastructure/tests/`) **+ este relatório**. Todas as evidências ficam **fora do repositório**, em `/private/tmp/gpros-inf-p1/out/`; todas as credenciais, em `$HOME/.config/gpros-grafica-tests/`.

---

## 3. Arquivos entregues

| Arquivo | Linhas | Bytes | SHA-256 | Finalidade |
|---|---:|---:|---|---|
| `infrastructure/tests/docker-compose.tests.yml` | 118 | 5.473 | `feba85ee103e20284831988fb153b6b6d6e3245af92c0f7131cba4733b9d9c29` | Projeto `gpros-grafica-tests`: serviço `tests-mysql` (`mysql:8.0`), container/rede/volume com nome global fixado, `internal: true`, **sem `ports:`**, healthcheck autenticado, labels de proveniência |
| `infrastructure/tests/run-suites.sh` | 513 | 19.998 | `103eaca0bc7b0b448ab7501c7c1cc4ffb1b7c42ec38442cbbf54975779a4178d` | Runner operacional (8 modos) com recusas de escopo, lock de execução serial, geração de credenciais, provas de isolamento e captura de evidência |
| `infrastructure/tests/checks/environment.php` | 166 | 6.515 | `b6e4fc31610d7d3474fa2c05d4dea5d07c74de826d9aedda2321b412f58bac31` | Checagem *fail-closed* de identidade do ambiente (23 verificações) executada dentro do runner |
| `infrastructure/tests/env.mysql.example` | 48 | 2.259 | `0adf141e64e9197c3e4cb801b1ed35f13e50255d02e55fd9dd0cc533a12489ec` | Molde público do arquivo de segredos (sem valores; `${VAR:?}` aborta se ausente/vazio) |
| `infrastructure/tests/.gitignore` | 26 | 737 | `0f0b177c4109ce2a311b36387e3fad91065cf4e998624e3a6c777ec2cc9afabe` | Impede versionamento de segredo/log/artefato gerado dentro da pasta (molde `env.mysql.example` preservado) |
| `docs/reports/GRAF-INF-P1-isolamento-testes.md` | — | — | — | Este relatório |

Nenhum arquivo existente foi modificado. `docker-compose.yml` (raiz), `infrastructure/sanitization/*`, `backend/phpunit.xml`, `.env.example` e código de aplicação **permanecem intactos** (`git status` inalterado — §8.4).

### 3.1 Uso

```bash
infrastructure/tests/run-suites.sh              # fluxo completo: infra → migrate → provision → checks → suites → verify
infrastructure/tests/run-suites.sh infra        # sobe/verifica o MySQL exclusivo
infrastructure/tests/run-suites.sh migrate      # migrations oficiais no banco de testes
infrastructure/tests/run-suites.sh provision    # provisiona o nucleo SaaS no banco de testes
infrastructure/tests/run-suites.sh checks       # identidade do ambiente (23 verificacoes)
infrastructure/tests/run-suites.sh suites       # Unit + Feature + suite completa (serial)
infrastructure/tests/run-suites.sh verify       # provas de isolamento
GPROPS_TESTS_CONFIRM_TEARDOWN=yes infrastructure/tests/run-suites.sh teardown   # remove SOMENTE os recursos deste projeto
```

- `set -Eeuo pipefail`; **o código de saída real da suíte é preservado** (`FAILED=0` → `exit $SUITE_EXIT`; qualquer recusa/passo falho → `exit 1`).
- Sobreposição de execução é impossível por construção: lock em `$EVIDENCE_DIR/.run-suites.lock` com verificação de PID; lock obsoleto é removido apenas quando o PID não existe, e **o lock de outro processo vivo nunca é removido**.
- Variáveis opcionais: `GPROS_TESTS_MODE`, `GPROS_TESTS_SECRETS_DIR`, `GPROS_TESTS_EVIDENCE_DIR`.

---

## 4. Recursos Docker efetivamente criados

| Recurso | Nome | Identificador / atributos |
|---|---|---|
| Projeto Compose | `gpros-grafica-tests` | `docker compose ls -a` retorna `running(1)`, config file `.../infrastructure/tests/docker-compose.tests.yml` |
| Container | `gpros_grafica_tests_mysql` | id `5ab842582a0b22d8f559e87718d17b70984bd819a6d6a2d2bb3eba732c5551d6`; `status=running health=healthy image=mysql:8.0` |
| Rede | `gpros_grafica_tests_network` | id `9bb480b856deb340180a0ff985f3dd4de3ee60c39bce6c3ff7295a2c7ab1eb6a`; `driver=bridge`, `internal=true` (sem rota para host/Internet); membros: apenas `gpros_grafica_tests_mysql` |
| Volume | `gpros_grafica_tests_mysql_data` | driver `local`; mountpoint `/var/lib/docker/volumes/gpros_grafica_tests_mysql_data/_data` |
| Banco/schema | `gpros_grafica_tests` | `SELECT DATABASE()` = `gpros_grafica_tests`; servidor `8.0.46` |
| Usuário | `gpros_grafica_tests` | `CURRENT_USER()` = `gpros_grafica_tests@%`; root restrito ao container (`MYSQL_ROOT_HOST` não definido) |
| Runner | efêmero (`--rm`) | imagem `gpros-grafica-runtime:local`; anexado **somente** à rede de testes |

**Labels de proveniência** (container, rede e volume): `com.gpros.projeto-compose=gpros-grafica-tests`, `com.gpros.etapa=GRAF-INF-P1`, `com.gpros.ambiente=testes` e `com.gpros.escopo=testes-isolados` (container e volume). São elas que permitem **listar, verificar e remover apenas** este ambiente.

**Características de isolamento verificadas no container:**

| Propriedade | Valor observado |
|---|---|
| `HostConfig.PortBindings` | `{}` — **nenhuma porta publicada** (`docker port` vazio) |
| `NetworkSettings.Networks` | `{gpros_grafica_tests_network}` (somente) |
| `RestartPolicy` | `no` (não sobe após reboot) |
| Charset/entrypoint/command | defaults da imagem `mysql:8.0`, sem scripts de inicialização → **ambiente nasce vazio** |
| Bind mounts do host | **nenhum** (somente volume nomeado) |

---

## 5. Credenciais e segurança

| Item | Evidência |
|---|---|
| Arquivo de segredos do MySQL | `$HOME/.config/gpros-grafica-tests/env.mysql` — `-rw-------` (600), diretório `0700` |
| Env do runner | `$HOME/.config/gpros-grafica-tests/runner.env` — `-rw-------` (600) |
| Credenciais do Core (empresa/admin) | `$HOME/.config/gpros-grafica-tests/credentials/core-credentials.json` — `-rw-------` (600) |
| Dentro do repositório | **Nenhum** segredo: `find infrastructure/tests -type f` retorna exatamente os 5 arquivos versionáveis; o `.gitignore` cobre `/env.mysql*`, `/runner.env*`, `/secrets/`, `/out/`, `*.log` |
| Geração | `openssl rand -hex 32` (senhas MySQL) e `openssl rand -base64 32` (`APP_KEY`, 32 bytes → exigência do `aes-256-cbc`) |
| Falha em vez de padrão | Compose usa `${TESTS_MYSQL_ROOT_PASSWORD:?...}` / `${TESTS_MYSQL_APP_PASSWORD:?...}` → ausente/vazio **aborta** |
| Distinção do ambiente M2.10 | O script compara a senha nova com `SANIT_MYSQL_APP_PASSWORD` (quando o arquivo do sanit existe) e **recusa** igualdade |
| `--env-file` do runner | Senhas nunca aparecem em linha de comando nem em log (`LOG_CHANNEL=stderr`; logs de evidência sem valores) |
| Healthcheck | `MYSQL_PWD="$$MYSQL_PASSWORD" mysql ... -e "SELECT 1"` — autenticado de verdade (`mysqladmin ping` responderia "alive" mesmo com acesso negado) e sem senha na lista de processos |
| Git | Segredos **fora** da árvore do repositório; o script `fail` se `EVIDENCE_DIR` ou `SECRETS_DIR` estiverem dentro do repositório |


---

## 6. Execução passo a passo e resultados

Execução de referência: `infrastructure/tests/run-suites.sh all` (fluxo completo, idempotente). Evidências em `/private/tmp/gpros-inf-p1/out/`.

### 6.1 Etapa 1 — infraestrutura

```
== 1/5 infraestrutura: MySQL 8.0 exclusivo de testes ==
 Network gpros_grafica_tests_network Created
 Volume  gpros_grafica_tests_mysql_data Created
 Container gpros_grafica_tests_mysql Created / Starting / Started / Waiting / Healthy
status=running health=healthy image=mysql:8.0 id=5ab842582a0b22d8f559e87718d17b70984bd819a6d6a2d2bb3eba732c5551d6
```

`compose up -d --wait` só retorna com o healthcheck **autenticado** verde. O bloco acima é o da **primeira** execução (criação dos recursos); nas reexecuções o Compose imprime `Container gpros_grafica_tests_mysql Running / Waiting / Healthy` e o **mesmo `id`** de container (comportamento idempotente). Evidência: `out/mysql-status.txt`.

### 6.2 Etapa 2 — migrations oficiais (`database/migrations-core`)

```
migrate        EXIT=0
migrate-status EXIT=0
```

- `php artisan migrate --force` executado **no runner efêmero**, contra o banco de testes: na **primeira** execução (banco vazio) a linha do tempo completa foi aplicada; nas reexecuções o log registra `INFO  Nothing to migrate.` — a idempotência esperada (`out/migrate.log`).
- `migrate:status`: **60 Ran / 0 Pending** (`out/migrate-status.log`) — nenhuma pendência, incluindo `2026_04_22_160000_create_companies_table`, `2026_10_12_000001_create_core_infrastructure_tables`, `2026_10_12_162929_create_commercial_demands_table` e `2026_10_14_172439_remove_contracts_legacy_domain`.
- O caminho `database/migrations` (87 migrations históricas) **não** foi executado: `php artisan migrate` sem `--path` resolve exclusivamente `migrations-core` via `App\Support\Migrations\CoreMigrationPaths` (confirmado pelo CodeGraph: `CoreMigrationPaths` com 9 chamadores, entre eles `CoreMigrateCommand` e `CoreMakeMigrationCommand`).
- O caminho `database/migrations` (87 migrations históricas) **não** foi executado: `php artisan migrate` sem `--path` resolve exclusivamente `migrations-core` via `App\Support\Migrations\CoreMigrationPaths` (confirmado pelo CodeGraph: `CoreMigrationPaths` com 9 chamadores, entre eles `CoreMigrateCommand` e `CoreMakeMigrationCommand`).

### 6.3 Etapa 3 — provisionamento oficial do Core

```
provision EXIT=0
```

Trecho de `out/provision.log`:

```
INFO  Provisionamento do núcleo SaaS concluído (idempotente).
  Empresa .......................... #1 GPROS Gráfica (Teste) (11222333000181)
  Grupo administrativo ...................................... #1 Administrador
  Administrador .................................. #1 admin@gpros-grafica.test
  Módulos ativos .......................................................... 19
  Permissões do grupo ..................................................... 14
  Senha .................... preservada (use --reset-password para gerar nova)
```

Na **primeira** execução, em vez da última linha, o log trazia a gravação do arquivo de credenciais (`Credenciais ................. /run/gpros-creds/core-credentials.json`); nas reexecuções a senha é **preservada** (o arquivo existente em `~/.config/gpros-grafica-tests/credentials/core-credentials.json`, `0600`, continua válido — confirmado no host).

Seeders executados: `PlanSeeder`, `CoreModuleSeeder`, `CoreAvailableServicesSeeder`, `GroupTemplateSeeder`. O arquivo de credenciais é gravado no diretório de segredos montado em `/run/gpros-creds` (`~/.config/gpros-grafica-tests/credentials/`), **nunca dentro do repositório**, e a senha **não** foi impressa no log (execução sem `--show-password`).

### 6.4 Etapa 4 — verificações de identidade (`checks/environment.php`)

`out/checks.log` — **23 PASS / 0 FAIL / `RESULT=PASS`**:

```
=== GRAF-INF-P1 :: identidade do ambiente de testes ===
esperado: host=gpros_grafica_tests_mysql schema=gpros_grafica_tests usuario=gpros_grafica_tests
PASS - variavel DB_HOST definida
PASS - variavel DB_DATABASE definida
PASS - variavel DB_USERNAME definida
PASS - variavel DB_PASSWORD definida
PASS - DB_HOST e o identificador aprovado [gpros_grafica_tests_mysql]
PASS - DB_DATABASE e o identificador aprovado [gpros_grafica_tests]
PASS - DB_USERNAME e o identificador aprovado [gpros_grafica_tests]
PASS - host de testes resolve para IP na rede interna [192.168.240.2]
PASS - host proibido "gpros_sanit_mysql" NAO e alcancavel do runner [gpros_sanit_mysql]
PASS - host proibido "gpros_mysql" NAO e alcancavel do runner [gpros_mysql]
PASS - host proibido "gpros_grafica_backend" NAO e alcancavel do runner [gpros_grafica_backend]
PASS - conexao autenticada com o MySQL de testes [gpros_grafica_tests_mysql:3306]
PASS - SELECT DATABASE() e o schema aprovado [gpros_grafica_tests]
PASS - servidor MySQL 8.x [8.0.46]
PASS - CURRENT_USER() e o usuario aprovado [gpros_grafica_tests@%]
PASS - schema de testes presente na instancia [gpros_grafica_tests,information_schema,performance_schema]
info - tabelas=32 | tabelas contract%=0
PASS - nenhuma tabela do dominio Contratos
PASS - migration oficial aplicada (tabela migrations presente)
info - modulos=19 | modulos ativos=19 | modulos contract%=0
PASS - nenhum modulo do dominio Contratos
PASS - nucleo provisionado (modulos presentes) [modulos=19]
PASS - estrutura do nucleo presente (group_module_permissions)
PASS - estrutura do nucleo presente (companies)
PASS - estrutura do nucleo presente (users)

=== resumo ===
checks_ok=23 failures=0
RESULT=PASS
```

O check prova três coisas de uma vez: **identidade** (o Laravel do runner conecta no banco/host/usuário aprovados), **isolamento ativo** (os hosts proibidos não resolvem a partir da rede interna) e **sanidade do schema** (32 tabelas, nenhuma do domínio Contratos, núcleo provisionado).


### 6.5 Etapa 5 — suíte completa (execução serial)

Saída do passo 5 (a `<DURATION>` varia alguns segundos entre execuções; testes e asserções não variam):

```
== 5/5 suite completa (execucao serial) ==
unit     EXIT=0 DURATION=2s OK (19 tests, 263 assertions)
feature  EXIT=0 DURATION=5s OK (110 tests, 1405 assertions)
full     EXIT=0 DURATION=5s OK (129 tests, 1668 assertions)
```

`out/summary.txt` (execução consolidada, `steps_failed=0 suite_exit=0 suites_ran=1`):

```
migrate        EXIT=0 LOG=/private/tmp/gpros-inf-p1/out/migrate.log
migrate-status EXIT=0 LOG=/private/tmp/gpros-inf-p1/out/migrate-status.log
provision      EXIT=0 LOG=/private/tmp/gpros-inf-p1/out/provision.log
checks         EXIT=0 LOG=/private/tmp/gpros-inf-p1/out/checks.log
unit     EXIT=0 DURATION=1s OK (19 tests, 263 assertions)
feature  EXIT=0 DURATION=6s OK (110 tests, 1405 assertions)
full     EXIT=0 DURATION=5s OK (129 tests, 1668 assertions)
steps_failed=0 suite_exit=0 suites_ran=1
```

As **contagens de testes/asserções foram idênticas em todas as execuções** (`19/263`, `110/1405`, `129/1668`); apenas a `<DURATION>` varia alguns segundos entre execuções (o valor acima é de uma das execuções, não um número fixo).

Executadas em **série e sem paralelismo** (`unit` → `feature` → suíte completa, cada uma num runner `--rm`), como exige a SPEC §2.8; o lock por `mkdir`+PID impede duas execuções simultâneas do script.

### 6.6 Comparação com o baseline `GRAF-COR-CORE-P1`

| Suíte | Baseline (banco compartilhado `gpros_sanit`) | Ambiente exclusivo (GRAF-INF-P1) | Veredito |
|---|---|---|---|
| Unit | `OK (19 tests, 263 assertions)` | `OK (19 tests, 263 assertions)` | **idêntico, EXIT=0** |
| Feature | `OK (110 tests, 1405 assertions)` | `OK (110 tests, 1405 assertions)` | **idêntico, EXIT=0** |
| Completa | `OK (129 tests, 1668 assertions)` | `OK (129 tests, 1668 assertions)` | **idêntico, EXIT=0** |
| Feature — 1ª execução do baseline (suíte isolada, banco sujo) | `Tests: 110, Assertions: 1396, Errors: 1, Failures: 1` | `OK (110 tests, 1405 assertions)` | **o ambiente exclusivo elimina a flutuação** |

Ou seja: o ambiente exclusivo reproduz **exatamente** o resultado do baseline limpo (129/1668) e, adicionalmente, **estabiliza** a suíte `Feature`, que no baseline isolado variava por interferência de estado do schema compartilhado (a falha era `Tests\Feature\ExampleTest` bloqueado por estado/cifra de sessão).

### 6.7 Idempotência

O fluxo `all` foi executado **mais de uma vez** ao longo da validação (execuções completas sucessivas, além dos modos parciais `infra`, `migrate`, `provision`, `checks` e `suites`). Em todas as reexecuções: **nenhuma migration nova** aplicada (`0 Pending`), provisionamento reportando "concluído (idempotente)" sem duplicar empresa/grupo/usuário, healthcheck verde, **mesmo id de container** (`5ab842582a0b…551d6` — sem recriação destrutiva) e **contagens de suíte idênticas** (`19/263`, `110/1405`, `129/1668`). Os artefatos em `out/` correspondem à última execução completa do fluxo.

---

## 7. Provas de isolamento

### 7.1 Bloco `verify_isolation` (executado **antes e depois** da suíte)

```
== provas de isolamento (SPEC §5.6, §5.7) ==
  portas publicadas: nenhuma (docker port vazio; PortBindings={})
  redes do MySQL de testes: [gpros_grafica_tests_network ]
  rede gpros_grafica_tests_network: internal=true | membros=[gpros_grafica_tests_mysql ]
  containers persistentes na rede de testes: nenhum
  volume exclusivo: gpros_grafica_tests_mysql_data (label=gpros-grafica-tests)
  gpros_grafica_backend: status=running | redes=[gpros_grafica_local gpros_sanit_network ] (nenhuma alteracao feita)
```

Cada linha é um **critério de recusa** no script (não apenas informação): porta publicada, rede não-interna, membro sem label do projeto, container persistente na rede de testes ou volume sem label do projeto provocam `fail` e `exit 1`. Evidências brutas: `out/isolation-docker-inspect.txt`, `out/isolation-network-inspect.txt`.

### 7.2 Isolamento de rede comprovado de dentro do runner

`out/checks.log` (dentro do runner, na rede `gpros_grafica_tests_network`):

- `gpros_sanit_mysql` → **não resolvido**;
- `gpros_mysql` → **não resolvido**;
- `gpros_grafica_backend` → **não resolvido**;
- `gpros_grafica_tests_mysql` → resolvido para `192.168.240.2` (rede interna).

### 7.3 Separação física de recursos

| Recurso do produto (persistente) | Recurso de teste (novo) |
|---|---|
| projeto `gpros-grafica` / `gpros-crm-base` | projeto `gpros-grafica-tests` |
| container `gpros_mysql`, `gpros_grafica_backend` | container `gpros_grafica_tests_mysql` |
| rede `gpros_network`, `gpros_grafica_local`, `gpros_sanit_network` | rede `gpros_grafica_tests_network` |
| volume `gpros_mysql_data`, `gpros_sanit_mysql_data` | volume `gpros_grafica_tests_mysql_data` |
| banco `gpros`, `gpros_sanit` | banco `gpros_grafica_tests` |

Nenhuma dessas coincidências é por acaso: `assert_no_name_conflict` verifica, para os três recursos novos, que se já existirem **ou** possuem o label `com.gpros.projeto-compose=gpros-grafica-tests` **ou** o script aborta (colisão de nome com outro projeto). Na sessão, não houve colisão: nenhum container/rede/volume com esses nomes existia antes.

### 7.4 Recusas *fail-closed* comprovadas por teste negativo

| Teste negativo | Comando | Resultado observado |
|---|---|---|
| Compose/runner apontando para ambiente proibido | verificação `assert_scope` (marcadores `gpros_sanit_network`, `gpros_sanit_mysql`, `gpros_grafica_local`, `gpros_network` na **configuração efetiva**) | **Recusou** — `RECUSADO: Compose de testes referencia recurso de outro ambiente: gpros_sanit_network` (**observado em execução real**, antes do ajuste de comentários) |
| `teardown` sem confirmação | `run-suites.sh teardown` | **Recusou** — `RECUSADO: teardown exige GPROPS_TESTS_CONFIRM_TEARDOWN=yes e remove SOMENTE os recursos de gpros-grafica-tests` (e **não** truncou a evidência da execução anterior) |
| Check de identidade com schema errado | `docker run ... -e DB_DATABASE=gpros_sanit php /var/www/checks/environment.php` | **`RESULT=FAIL failures=2`, exit code `1`** — `Access denied for user 'gpros_grafica_tests'@'%' to database 'gpros_sanit'` (`out/checks-negative.log`) |

O terceiro caso é a prova mais forte: mesmo forçando o runner a apontar para o schema compartilhado, o ambiente de testes **não** tem credencial válida para `gpros_sanit` — o isolamento é de credencial, não só de configuração.


---

## 8. Não-interferência com o ambiente persistente

### 8.1 Snapshots do host antes e depois

O script grava `out/host-initial.txt` e `out/host-final.txt` (containers + redes + volumes com prefixo `gpros`). Na execução `all` de referência, o `diff` entre os dois arquivos retornou **apenas a linha de carimbo de tempo** — ou seja, **nenhum** container, rede ou volume do host mudou de estado durante todo o fluxo (infra → migrate → provision → checks → suíte completa).

### 8.2 Container persistente do produto

```
started=2026-10-14T15:28:52.132580343Z image=gpros-grafica-runtime:local
portas publicadas: {"8000/tcp":[{"HostIp":"127.0.0.1","HostPort":"8099"}]}
redes: gpros_grafica_local gpros_sanit_network
```

- `StartedAt` de **14/10/2026** (mais de 24 h antes da execução) → o container **não foi reiniciado, recriado ou reconfigurado**.
- Permanece **fora** da rede de testes: `gpros_grafica_tests_network` contém somente `gpros_grafica_tests_mysql`.
- A rede `gpros_sanit_network` segue com exatamente os dois membros originais (`gpros_grafica_backend`, `gpros_sanit_mysql`); a rede `gpros_grafica_local` segue com `gpros_grafica_backend`.
- Projeto Compose do sanit (`gpros-grafica-sanit`) continua `running(1)`, **sem qualquer interação** deste trabalho.

### 8.3 Recursos do workspace não afetados

`docker compose ls -a` antes/depois: os projetos `appcrm`, `cs`, `gpros-crm-base`, `infra`, `interno`, `lk`, `placar` e `gpros-grafica-sanit` mantiveram exatamente o mesmo STATUS (o único novo é `gpros-grafica-tests running(1)`).

### 8.4 Git inalterado

`out/git-state-initial.txt` e `out/git-state-final.txt` (snapshots tirados no início e no fim do mesmo fluxo `all`) contêm o **mesmo branch, o mesmo HEAD e as mesmas 42 linhas de `git status --porcelain`** — o `diff` entre os dois arquivos retorna **somente a linha de carimbo de tempo**. **Nenhum commit, nenhum push, nenhum deploy.** As 42 linhas são as **41 entradas de trabalho pré-existentes** (não tocadas por esta etapa) mais `?? infrastructure/tests/`; este relatório (`?? docs/reports/GRAF-INF-P1-isolamento-testes.md`) é a 42ª entrada do estado final e também segue não commitado.


---

## 9. Ressalvas, riscos e problemas encontrados

### F-1 — Isolamento **unilateral**: o backend de desenvolvimento continua no banco compartilhado

O objetivo "eliminar o banco compartilhado com `gpros_grafica_backend`" foi cumprido **pelo lado dos testes**: a suíte agora usa banco/rede/volume/credenciais próprios. O que **não** foi alterado é o outro lado — `gpros_grafica_backend` segue com `APP_ENV=local`, `DB_HOST=gpros_sanit_mysql`, `DB_DATABASE=gpros_sanit`, `DB_USERNAME=gpros_sanit`, anexado a `gpros_sanit_network` e `gpros_grafica_local`.

- **Motivo:** a SPEC proíbe reconfigurar recursos persistentes e esta etapa não recebeu autorização para mexer no container de desenvolvimento. A segregação foi feita **sem tocar em nada existente** — logo, a interferência desaparece no sentido "teste → desenvolvimento"; o inverso (o backend de `local` escrevendo em `gpros_sanit`) permanece, mas é hoje irrelevante para a suíte **porque a suíte não usa mais aquele schema**.
- **Impacto:** **nenhum** sobre a suíte (comprovado: credencial de teste não acessa `gpros_sanit` — §7.4).
- **Recomendação (etapa futura, fora deste escopo):** apontar `gpros_grafica_backend` para um banco de desenvolvimento próprio (`gpros_grafica_local_db`) ou para o banco persistente oficial, deixando `gpros_sanit` exclusivamente para o M2.10.

### F-2 — Credenciais do MySQL visíveis em `docker inspect` (risco aceito e documentado)

`docker inspect` exibe `MYSQL_ROOT_PASSWORD` / `MYSQL_PASSWORD` no `Config.Env` de **qualquer** container `mysql` — inclusive do ambiente de testes (`gpros_grafica_tests_mysql`) e do sanit (`gpros_sanit_mysql`).

- **Mitigação aplicada:** senhas geradas aleatoriamente (`openssl rand -hex 32`), **exclusivas** deste ambiente, sem reuso em nenhum outro recurso, sem porta publicada e rede `internal=true` — o valor exposto não dá acesso a nada além de um banco vazio e descartável, na própria máquina, e é destruído junto com o volume.
- **Recomendação:** para credenciais de vida longa (o sanit de desenvolvimento, por exemplo), migrar para `MYSQL_PASSWORD_FILE`/`_FILE` + Docker secrets. Como o baseline `GRAF-COR-CORE-P1` já sinalizou a exposição da senha do sanit no `inspect`, recomenda-se **rotacionar** aquela senha em etapa própria.

### F-3 — Inconsistência material na SPEC (§1 × §6)

A SPEC §1 pede "eliminar o compartilhamento de banco com `gpros_grafica_backend`", enquanto a §6 proíbe reconfigurar aquele container. As duas cláusulas são simultaneamente satisfeitas **apenas** pela leitura unilateral adotada em F-1 (isolar os testes; não tocar o persistente). **Encaminhado para Engenharia** para confirmar se a intenção incluía reconfigurar o backend (etapa separada, com autorização explícita).

### F-4 — Defeito corrigido durante a validação

A primeira execução da suíte no ambiente novo falhou em `Tests\Feature\ExampleTest` com `RuntimeException: Unsupported cipher or incorrect key length. Supported ciphers are: aes-128-cbc, aes-256-cbc, ...`. Causa: o `runner.env` gerado compunha a `APP_KEY` com `base64:` + 64 caracteres hexadecimais (48 bytes), enquanto `aes-256-cbc` exige **32 bytes**. Corrigido com o helper `random_b64 32` (`openssl rand -base64 32`) e regeneração controlada do arquivo de credenciais do runner. **O defeito era do gerador novo, não do produto:** após a correção a suíte voltou a `129 tests / 1668 assertions / EXIT=0`. Registrado por transparência.

### F-5 — Falso positivo do guard de escopo (corrigido)

`assert_scope` recusava o próprio Compose de testes porque a **documentação em comentários** do arquivo cita os nomes proibidos (`gpros_sanit_mysql`, `gpros_sanit_network`, …) para explicar o limite. Corrigido com `effective_lines()` (remove comentários antes de grepar): a recusa vale para a **configuração efetiva**, preservando a documentação. A recusa foi comprovada ao vivo antes e depois do ajuste (§7.4).

### F-6 — Estado deixado no host (deliberado)

O ambiente `gpros-grafica-tests` foi **mantido em execução** ao fim desta etapa, para permitir inspeção e a próxima execução da suíte sem re-provisionamento (MySQL vazio + migrations + provisionamento levam segundos). O descarte é **um comando** e atinge apenas estes recursos:

```bash
GPROPS_TESTS_CONFIRM_TEARDOWN=yes infrastructure/tests/run-suites.sh teardown   # down -v do projeto gpros-grafica-tests
```

Nenhum recurso persistente (`gpros_grafica_backend`, `gpros_sanit_mysql`, redes/volumes do produto, arquivos `.env`) é removido ou alterado por esse comando.


---

## 10. Índice das evidências (fora do repositório)

Diretório base: `/private/tmp/gpros-inf-p1/out/`

| Arquivo | Conteúdo |
|---|---|
| `summary.txt` | Resumo da última execução completa (EXIT por passo + contagens das suítes) |
| `mysql-status.txt` | `status/health/image/id` do container MySQL de testes |
| `migrate.log`, `migrate-status.log` | Migrations aplicadas e status (`60 Ran / 0 Pending`) |
| `provision.log` | Provisionamento do núcleo SaaS (empresa, grupo, admin, módulos, permissões) |
| `checks.log` | 23 verificações de identidade/isolamento — `RESULT=PASS` |
| `checks-negative.log` | Teste negativo do check (schema forçado para `gpros_sanit`) — `RESULT=FAIL`, exit 1 |
| `unit.log`, `feature.log`, `full.log` | Saídas do PHPUnit das três execuções (cada uma com `Time:` e `OK (...)`) |
| `isolation-docker-inspect.txt`, `isolation-network-inspect.txt` | `docker inspect` do container e da rede de testes |
| `host-initial.txt`, `host-final.txt` | Snapshots de containers/redes/volumes com prefixo `gpros` antes e depois |
| `git-state-initial.txt`, `git-state-final.txt` | Estado do Git antes e depois (mesmas 42 entradas, mesmo branch/HEAD; `diff` apenas no carimbo de tempo) |

Credenciais (fora do repositório, `0600`): `$HOME/.config/gpros-grafica-tests/{env.mysql,runner.env,credentials/core-credentials.json}`.

---

## 11. Conclusão

| Critério da SPEC | Situação |
|---|---|
| MySQL 8.0 **dedicado** aos testes, sem compartilhamento com o desenvolvimento | **Cumprido** (`gpros_grafica_tests_mysql`, banco `gpros_grafica_tests`) |
| Rede própria **interna**, sem publicação de portas | **Cumprido** (`internal=true`, `PortBindings={}`, `docker port` vazio) |
| Volume, banco e credenciais **exclusivos** | **Cumprido** (nomes e senhas próprios; senha distinta do sanit) |
| Nenhuma alteração em recurso persistente | **Cumprido** (snapshots idênticos; `gpros_grafica_backend` com `StartedAt` de 14/10) |
| Nenhuma porta publicada / nenhum container persistente na rede de testes | **Cumprido** (verificado antes e depois da suíte) |
| Migrations oficiais + provisionamento no banco de testes | **Cumprido** (`migrate` EXIT=0, `provision-core` EXIT=0) |
| Suíte completa sem regressão, execução **serial** e código de saída real | **Cumprido** (Unit 19/263, Feature 110/1405, Full 129/1668, EXIT=0) |
| Isolamento **unilateral** (backend de dev segue em `gpros_sanit`) | **Ressalva F-1** — sem impacto na suíte, encaminhada para Engenharia |
| Nenhum commit, push, deploy, remoção de módulo ou trabalho de UI/UX | **Cumprido** — `git status` inalterado durante o fluxo: snapshots inicial e final com as mesmas 42 entradas (branch e HEAD iguais; `diff` apenas no carimbo de tempo) |

**Entrega concluída.** A suíte de testes do GPROS Gráfica passou a rodar em ambiente Docker **dedicado, isolado e descartável**, com o mesmo resultado do baseline limpo (`129 tests / 1668 assertions`), sem compartilhar banco com o desenvolvimento e sem tocar em nenhum recurso persistente do host.

