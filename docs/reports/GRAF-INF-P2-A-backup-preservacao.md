# GRAF-INF-P2-A — Backup somente-leitura do `gpros_sanit`, snapshot de infraestrutura e revalidação de consumidores

- **SPEC:** GRAF-INF-P2 — Regularização dos ambientes Docker da Gráfica — **etapa P2-A** (passos **A.1**, **A.3** e **A.5** de §7.1 do diagnóstico `GRAF-INF-P2-diagnostico-ambientes.md`).
- **Natureza:** leitura no Docker + leitura no banco + **escrita apenas em arquivos locais fora do repositório**. Nenhum container, rede ou volume foi criado, iniciado, parado, removido ou reconectado; nenhum `.env`, Compose file ou script foi alterado; nenhuma migration/seeder executada; nenhum dado importado/copiado para dentro de banco; nenhum commit, push ou deploy.
- **Produto/repositório:** GPROS Gráfica — `<repo>`
- **Ambiente:** Mac + Docker local (Engine `29.2.1`, Compose `v5.0.2`), o mesmo de §2 do diagnóstico P2.
- **Data/hora de execução:** 15/10/2026, 13:04–13:09 (-03:00).
- **Branch / HEAD:** `main` / `06ed875a3d2ad824e5d0a12d12842691ff06ae32` — **inalterados**.
- **Estado do Git:** **inalterado por esta etapa** — `git status --porcelain` com **43 entradas** antes e depois (mesmo conjunto: 24 `??` / 6 `D` / 13 `M`), `stash` = **0**; o total vai a **44** exclusivamente por causa deste relatório (25 `??` / 6 `D` / 13 `M`). O **único** arquivo novo no repositório é **este relatório**. O backup e o snapshot ficam **fora do repositório**, em `~/.config/gpros-grafica-core/backups/`.
- **Idioma:** português do Brasil (pt-BR).
- **Tratamento de informação sensível:** nenhum valor de senha, `APP_KEY`, token ou hash de credencial aparece neste documento. São citados apenas **identificadores** (nomes de containers, redes, volumes, schema, usuário de banco) e **nomes de variáveis**. As cópias de `.env` exigidas por A.3 existem, permanecem `0600` e foram verificadas por escopo (§3.4).

## 0. Controle do documento — contingência obrigatória sobre o CodeGraph

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas desta sessão — contingência registrada conforme `AGENTS.md`. Aplicada a **CLI** `codegraph` 1.4.1 (`$(command -v codegraph)`) |
| `codegraph explore 'docker-compose sanit gpros_sanit DB_DATABASE provision-core CoreMigrationPaths' --max-files 6` | **Primeira ação de descoberta.** 30 símbolos em 4 arquivos; *blast radius*: `CoreMigrationPaths` (**9 chamadores**, incl. `CoreMakeMigrationCommand` e `ResolvesCoreMigrationPath`) e `core` (7 chamadores) |
| `codegraph status` | Índice **atualizado**: **296 arquivos / 3.329 nós / 6.070 arestas** (10,65 MB, `node:sqlite` WAL) |
| `codegraph sync` | `Already up to date` — índice reconferido antes de confiar nele |

Ferramentas do CodeGraph utilizadas: **`codegraph_explore` (1 consulta), `codegraph status`, `codegraph sync`** — todas via CLI. Leitura direta foi usada apenas para o que não é indexável (Compose files, scripts do launcher fora do repositório, `docker inspect`).

> **Achado de descoberta (relevante para P2-B/C):** o acoplamento do backend ao `gpros_sanit` é **exclusivamente de configuração/ambiente** (`DB_HOST`/`DB_DATABASE`/`DB_USERNAME` + redes Docker). Nenhum arquivo de `backend/app`, `backend/config`, rotas, migrations ou contratos menciona o nome do schema — confirmando, por instrumento independente, a conclusão de §6.1 do diagnóstico P2.

---

## 1. Objetivo, autorização e limites

### 1.1 O que foi autorizado e o que foi executado

| Passo (SPEC §7.1) | Descrição | Situação nesta execução |
|---|---|---|
| **A.1** | `mysqldump` do schema `gpros_sanit` para arquivo fora do repositório, `0600`, `sha256` registrado | ✅ **EXECUTADO** (§2) |
| **A.3** | Snapshot de configuração: `docker inspect` dos 3 ambientes + `network inspect` + cópia dos `*.env`/scripts do launcher | ✅ **EXECUTADO** (§3) |
| **A.5** | Revalidação dos consumidores do sanit (C1–C4 de §6.5, acrescido de C6) | ✅ **EXECUTADO** (§4) |
| **A.2** | Restauração de verificação em **schema temporário descartável** (`CREATE DATABASE gpros_sanit_restore_check` + import + `COUNT(*)` + `DROP DATABASE`) | ⛔ **NÃO EXECUTADO** — a SPEC exige **autorização específica** para essa escrita em schema temporário, que não foi concedida nesta rodada. Comando pronto em §2.5 |
| **A.4** | Verificação do banco `gpros` (container `gpros_mysql`, do produto vizinho `gpros-crm-base`) | ⛔ **NÃO EXECUTADO** — exige `docker start` de recurso de **outro projeto** (decisão **D-3** em aberto — §10.2 do diagnóstico). §5.2 permanece formalmente marcada como **não verificável nesta etapa** |

> **Nota de escopo (UX/interface):** a etapa P2-A é **100% infraestrutura**. Nenhuma tela, componente, estilo ou navegação interna foi criado, alterado ou avaliado — **não há interface no escopo desta SPEC**. Nenhum arquivo de `frontend/` foi tocado.

### 1.2 Restrições respeitadas (checklist)

| Restrição | Situação |
|---|---|
| Não alterar dados do banco de origem | ✅ somente `mysqldump`, `SELECT` e `SHOW` — **nenhuma** escrita no schema |
| Não alterar configurações de outros projetos | ✅ **nenhuma** intervenção em `gpros-crm-base` nem em qualquer outro produto do host |
| Não parar/iniciar/reiniciar containers | ✅ nenhum `start`/`stop`/`restart`; nenhum container criado ou removido |
| Não criar/remover/reconectar redes e volumes | ✅ apenas `inspect`/`ls` — nenhuma operação de estado |
| Não alterar `docker-compose.sanit.yml`, `docker-compose.tests.yml` ou scripts do launcher | ✅ arquivos intactos (apenas **lidos e copiados** para o snapshot) |
| Não alterar módulos funcionais / código | ✅ nenhum arquivo de `backend/` ou `frontend/` modificado |
| Não commitar/pushar/deployar | ✅ nenhum commit, push ou deploy |
| Não expor segredos | ✅ valores nunca impressos; `inspect` redigido; cópias `0600` fora do repositório |
| Não remover nada | ✅ nenhum `down -v`, `volume rm` ou `prune` |

---

## 2. A.1 — Backup somente-leitura do `gpros_sanit`

### 2.1 Comando executado

```bash
docker exec gpros_sanit_mysql sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot \
     --single-transaction --skip-lock-tables \
     --routines --triggers --events \
     --hex-blob --default-character-set=utf8mb4 \
     --add-drop-table --complete-insert --order-by-primary \
     gpros_sanit' \
  > "$BACKUPS/gpros_sanit_full_${STAMP}.sql" 2> "$BACKUPS/gpros_sanit_full_${STAMP}.err"
```

Decisões justificadas:

- **Sem pipeline** entre `mysqldump` e o arquivo → o `exit code` real do `mysqldump` é preservado (`DUMP_EXIT=0`); um pipeline mascararia a falha como sucesso do último comando.
- **Credencial resolvida dentro do container** por `MYSQL_PWD` (variável de ambiente já existente no container sanit) — a senha **nunca** aparece na linha de comando do host, no histórico do shell ou em `ps`.
- `--single-transaction --skip-lock-tables` → **snapshot transacional consistente do InnoDB sem travar** o banco em uso.
- `--routines --triggers --events` → exigência explícita de A.1 (na origem: 0 rotinas, 0 triggers, 0 eventos — §2.3).
- `--hex-blob` + `--default-character-set=utf8mb4` → integridade de binários e de acentuação.
- `--add-drop-table --complete-insert --order-by-primary` → dump restaurável e diffs futuros estáveis/legíveis.
- **Sem compressão, de propósito:** permite validar por `grep`/`diff` sem descompactar (auditabilidade).
- **Validação de contagens via arquivo `.sql` + `stdin`** (`docker exec -i … < q-data-counts.sql`): evita o reparse de quoting do shell pelo host e resolve o caso de `` groups `` (palavra reservada no MySQL 8 → sempre com crase).

### 2.2 Artefatos gerados (fora do repositório, modo `0600`)

| Artefato (em `~/.config/gpros-grafica-core/backups/`) | Bytes | Modo | Integridade |
|---|---|---|---|
| `gpros_sanit_full_20261015_130442.sql` | **72.900** | `-rw-------` | `sha256` `ced9e5727978b282d513d3a89c9dc07c451810ae645f137b210ffe7868b32a05` · `md5` `60bab5469f6d15b3b5f0681c88e9accb` |
| `gpros_sanit_full_20261015_130442.sql.sha256` | 163 | `-rw-------` | recibo `sha256sum` com caminho absoluto |
| `gpros_sanit_full_20261015_130442.err` | **0** | `-rw-------` | **stderr vazio** = nenhum warning/erro do `mysqldump` |

### 2.3 Validação de integridade (não destrutiva)

| Critério | Resultado |
|---|---|
| `exit code` do `mysqldump` | **0** (`DUMP_EXIT=0`) |
| `stderr` | **vazio** (0 byte) |
| Cabeçalho do arquivo | `-- MySQL dump 10.13  Distrib 8.0.46, for Linux (aarch64)` + `-- Host: localhost  Database: gpros_sanit` |
| Rodapé | `-- Dump completed on 2026-10-15 16:04:43` |
| DDL do schema | `` CREATE DATABASE /*!32312 IF NOT EXISTS*/ `gpros_sanit` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci */ `` |
| `DROP TABLE` / `CREATE TABLE` no dump | **32 / 32** |
| Inventário `SHOW TABLES` origem × dump | **32 = 32** — `diff` do inventário estrutural **vazio** |
| Motores / collation | originals `InnoDB` 32/32 · `utf8mb4_0900_ai_ci` 32/32 |
| Objetos programáveis na origem | rotinas **0**, triggers **0**, eventos **0**, views **0** |
| `INSERT INTO` no dump | **19 blocos** (19 das 32 tabelas têm dados; `mysqldump` agrupa as linhas de cada tabela em um único `INSERT`) |
| Formato dos `INSERT` | `--complete-insert` (nomes de coluna explícitos) — legível e à prova de reordenação |
| `GROUP BY`/`ORDER BY` primário | presente em todos os `INSERT` (`--order-by-primary`) |

> **Sobre os 19 `INSERT`:** eles cobrem **exatamente** as 19 tabelas com `COUNT(*) > 0`. Prova: comparação por `diff` entre a lista de tabelas com linhas (consulta a `gpros_sanit`, §2.4) e a lista de blocos `INSERT INTO` extraída do dump → **diferença vazia** (`19 = 19`, `IDENTICO_OK`). As **13 tabelas vazias** não geram `INSERT` — o que **não** é falha de dump, e sim ausência de linhas na origem. Total de linhas somadas nas 32 tabelas: **162**.

### 2.4 O que o `gpros_sanit` contém (contagens exatas, leitura direta na origem)

Consulta executada via **arquivo `.sql` + `stdin`** (`q-all-counts.sql`, gerado a partir de `SHOW TABLES`) para evitar reparse de quoting e o problema da palavra reservada `` groups ``. Resultado ordenado por volume:

| Tabela | Linhas | Tabela | Linhas |
|---|---:|---|---:|
| `migrations` | **60** | `clients` | 1 |
| `group_template_permissions` | **20** | `client_occurrences` | 1 |
| `modules` | **19** | `companies` | 1 |
| `sessions` | 15 | `company_module_settings` | 1 |
| `group_module_permissions` | 14 | `groups` | 1 |
| `client_segments` | 11 | `users` | 1 |
| `cache` | 6 | `user_company_access` | 1 |
| `group_templates` | 3 | `cache_locks` | 0 |
| `audit_log` | 2 | `client_addresses` | 0 |
| `commercial_demands` | 2 | `client_contacts` | 0 |
| `plans` | 2 | `client_groups` | 0 |
| `available_services` | 1 | `client_proposals` | 0 |
| | | `client_proposal_items` | 0 |
| | | `company_documents` | 0 |
| | | `failed_jobs` | 0 |
| | | `jobs` | 0 |
| | | `password_reset_tokens` | 0 |
| | | `personal_access_tokens` | 0 |
| | | `roles` | 0 |
| | | `services` | 0 |

**Leitura de negócio (o que este número significa):**

- `migrations` = **60** → o schema sanit está no **mesmo patamar de migrations** do `migrations-core` do repositório (o caminho operacional da SPEC M3.2), e **não** nas 87 históricas de `database/migrations` (congelado). Reforça que o sanit é cópia do produto, não de legado.
- `modules` = **19** (o catálogo funcional completo) e `group_module_permissions` = **14** → **rastro remanescente do ensaio de sanitização M4.1** (bloco 7 de §6.4 do diagnóstico P2), junto de `clients` = 1, `commercial_demands` = 2, `client_segments` = 11, `client_occurrences` = 1, `audit_log` = 2, `sessions` = 15, `cache` = 6.
- **Nenhuma tabela de dados operacionais de cliente está vazia por acaso:** `client_proposals`, `client_proposal_items`, `services`, `company_documents`, `jobs`, `roles`, `client_contacts`, `client_addresses` estão em **0** porque o ensaio M4.1 só exercitou o fluxo de demanda/segmento/ocorrência — **consistente** com §6.4 do diagnóstico (não há sinal de carga real de cliente neste schema).
- **Divergência a registrar (não é erro do backup):** `roles` = 0 com `group_module_permissions` = 14 sugere que o ensaio concedeu permissões por **grupo**, sem passar pelo nível de **papel** — ponto que o P2-B/C deve considerar caso a decisão seja migrar dados do sanit.
- `audit_log` = 2 e `sessions` = 15 são dados de execução (não de negócio) e **não** precisam ser preservados se o sanit for descartado.

`users` = **1** e `companies` = **1** confirmam a massa mínima de teste (1 empresa / 1 usuário em `user_company_access` = 1) descrita em §2.B do diagnóstico.

### 2.5 Ressalva honesta sobre o critério de aceite nº 2 (restauração de verificação)

O critério 2 do P2-A pede **restauração de verificação** do dump. Isso corresponde ao passo **A.2**, que exige **escrita em schema temporário** e, portanto, **autorização específica** — concedida como opcional pela SPEC §7.1 e **não exercida** nesta rodada. Consequência:

- o backup está validado **estruturalmente**: `exit code` 0, `stderr` vazio, marcador de conclusão, inventário estrutural **32 = 32** idêntico, `sha256`/`md5` registrados, equivalência `19 INSERT = 19 tabelas com linhas`;
- o backup **não** está validado por **restauração** — o critério 2 fica **PENDENTE** (§5) e a condição de STOP *"se restar dúvida sobre a integridade do dump, **não** prosseguir para P2-B"* permanece **materialmente ativa** até que A.2 seja autorizado e executado (ou até que o Gerente aceite formalmente a validação estrutural como suficiente);
- **comando pronto, não executado** (§7.2, já com as crases e o isolamento em schema descartável):

```bash
# NÃO EXECUTADO — depende de autorização D-6 (passo A.2)
docker exec -i gpros_sanit_mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot \
  -e "CREATE DATABASE \`gpros_sanit_restore_check\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci"' \
&& sed 's/`gpros_sanit`/`gpros_sanit_restore_check`/g' \
     "$BACKUPS/gpros_sanit_full_${STAMP}.sql" \
   | docker exec -i gpros_sanit_mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot' \
&& docker exec -i gpros_sanit_mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot -N -B \
     -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=(SELECT DATABASE())"' \
     gpros_sanit_restore_check \
&& docker exec -i gpros_sanit_mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot \
     -e "DROP DATABASE \`gpros_sanit_restore_check\`"'
```

> Esse comando **cria e destrói apenas** um schema `*_restore_check` e **nunca** toca `gpros_sanit` — mas ainda assim é **escrita**, logo exige autorização explícita. Como as decisões **D-1 a D-7** já estão numeradas no diagnóstico (§10.2), esta autorização entra como **pendência nova `D-8`** (§8).

---

## 3. A.3 — Snapshot de configuração e cópias de rollback

### 3.1 Localização, forma e verificação

| Item | Valor |
|---|---|
| Diretório | `~/.config/gpros-grafica-core/backups/infra_snapshot_20261015_130442/` — **fora do repositório** |
| Arquivos | **41** (sendo **40** cobertos pelo manifesto; `manifest-sha256.txt` não se auto-lista) |
| Permissões | **41/41** em `-rw-------` (**0** arquivos fora de `0600`) |
| Manifesto `sha256` | `manifest-sha256.txt` com 40 linhas → **`shasum -a 256 -c` = 40 OK / 0 FAILED** |
| Manifesto de modos | `manifest-modos.txt` (`%N modo=%Sp bytes=%z`, ordenado) |
| JSONs do snapshot | **4/4 válidos** (`inspect-sanit.redacted.json`, `inspect-containers.redacted.json`, `inspect-networks.json`, `inspect-volumes.json`) — todos reparseados por *parser* estrito |
| Conteúdo | `docker ps -a` (rodando + parados), `docker images`, `docker network ls`, `docker volume ls`, `docker compose ls -a`, `docker system df -v`, `docker top` do sanit, `docker port` (sanit e backend), `compose ps` dos 3 projetos, inspects, `A5-consumidores.txt`, `resumo-ambientes.txt`, `redaction-check.txt`, `segredos-nao-copiados.txt`, `manifest-*`, `rollback/` |

### 3.2 Inventário do host no momento do snapshot (2026-10-15 13:08 -03:00)

| Grandeza | Valor observado | Observação |
|---|---|---|
| Containers (rodando **e** parados) | **36** — dos quais **5 rodando** | `docker ps -a` |
| Redes Docker | **32** | `docker network ls` |
| Volumes Docker | **64** | `docker volume ls` |
| Projetos Compose registrados | **13** | `docker compose ls -a` |
| Redes nomeadas `gpros*` | 8 (`gpros_grafica_local`, `gpros_sanit_network`, `gpros_grafica_tests_network`, + 5 de outros produtos) | nenhuma rede foi tocada |
| Volumes do produto | `gpros_sanit_mysql_data` (**215,7 MB**, 1 link), `gpros_grafica_tests_mysql_data` (215,4 MB, 1 link) | `docker system df -v` |
| Projetos Compose do GPROS Gráfica | `gpros-grafica-sanit` → `running(1)`; `gpros-grafica-tests` → `running(1)`; **`gpros-grafica` não aparece** | coerente com o diagnóstico: o backend local roda por **script** (`start_backend.sh`), não por Compose |
| Containers parados do produto (legado de outra base) | `gpros_nginx`, `gpros_scheduler`, `gpros_backend`, `gpros_worker`, `gpros_redis`, `gpros_mysql`, `gpros_frontend` — **todos `Exited` há ~4 semanas** | pré-existentes; **não foram tocados** (é o `gpros_mysql` que a decisão D-3/P2-A.4 envolveria) |

### 3.3 Os 3 ambientes do GPROS Gráfica no momento do snapshot

| Container | Estado / saúde | Reinícios | Redes (IP) | Portas publicadas | Binds | Projeto / imagem |
|---|---|---|---|---|---|---|
| `gpros_grafica_backend` | `running` / sem healthcheck | **0** | `gpros_grafica_local` (192.168.224.2) + **`gpros_sanit_network`** (192.168.208.3) | `127.0.0.1:8099 → 8000` | `/tmp/m34/backend` e `~/.config/gpros-grafica-core` | `gpros-grafica` / `gpros-grafica-runtime:local` |
| `gpros_sanit_mysql` | `running` / **`healthy`** (5/5 *checks* `ExitCode=0`) | **0** | `gpros_sanit_network` (192.168.208.2) | **NENHUMA** | volume `gpros_sanit_mysql_data` → `/var/lib/mysql` | `gpros-grafica-sanit` / `mysql:8.0` |
| `gpros_grafica_tests_mysql` | `running` / **`healthy`** | **0** | `gpros_grafica_tests_network` (192.168.240.2) | **NENHUMA** | volume `gpros_grafica_tests_mysql_data` → `/var/lib/mysql` | `gpros-grafica-tests` / `mysql:8.0` |

Dados de ciclo de vida (para a prova de "não alteração" de §6): `gpros_grafica_backend` criado em `2026-10-14T15:28:51.948611051Z` e **iniciado** em `2026-10-14T15:28:52.132580343Z`; `gpros_sanit_mysql` criado em `2026-10-12T14:44:19Z` e iniciado em `2026-10-14T13:43:03.740590252Z`; `gpros_grafica_tests_mysql` criado em `2026-10-15T15:22:46.936779054Z` (12:22 no fuso local) e iniciado em `15:22:47.636357221Z`. Os **três** têm `RestartCount = 0` e `RestartPolicy = no`.

> **Nota de cronologia:** o `gpros_grafica_tests_mysql` foi recriado às **12:22:46 (-03:00)**, **antes** do início desta etapa (**12:58**). Não é efeito da P2-A — é o resíduo da execução de testes anterior, já registrado no diagnóstico.

### 3.4 Redação de segredos — cobertura, defeito detectado e correção (Etapa E)

**Escopo do check (por que "zero global" é impossível):** a SPEC A.3 **exige copiar** os `.env` operacionais (`env.mysql`, `backend.env`) para permitir a volta ao estado atual. Esses arquivos **contêm** as credenciais por definição. Logo a verificação foi separada em dois escopos:

| Escopo | Conteúdo | Exigência | Resultado |
|---|---|---|---|
| **A** | artefatos do snapshot **exceto** `rollback/` (`inspect` JSON + inventários) | `escopo_A_sem_rollback = 0` para **chaves de segredo** | ✅ **0** |
| **B** | `rollback/` (cópias deliberadas dos `.env`) | `> 0` — as credenciais **têm** de estar lá para o rollback funcionar | ✅ conforme o esperado |

Chaves de **segredo** verificadas (todas com **0** ocorrências no Escopo A, ou seja, **nenhum valor de senha/`APP_KEY` vaza** nos `inspect`/inventários):

| Arquivo de origem | Chave | Escopo A | Escopo B (rollback/) |
|---|---|---:|---:|
| `env.mysql` | `SANIT_MYSQL_ROOT_PASSWORD` | **0** | 1 |
| `env.mysql` | `SANIT_MYSQL_APP_PASSWORD` | **0** | 2 |
| `backend.env` | `APP_KEY` | **0** | 1 |
| `backend.env` | `DB_PASSWORD` | **0** | 2 |

As demais linhas do `redaction-check.txt` (9 chaves) são **identificadores e parâmetros não sensíveis** — `APP_URL`, `APP_TIMEZONE`, `DB_HOST`, `DB_DATABASE`, `DB_USERNAME`, `CACHE_STORE`, `SESSION_DRIVER`, `QUEUE_CONNECTION`, `LOG_CHANNEL` — e **devem** aparecer no `Config.Env` dos `inspect` e nos inventários, porque são exatamente o que a SPEC A.3 quer registrar (comprovar a qual banco/rede cada ambiente aponta). Nenhuma delas é senha.

**Defeito detectado e corrigido (defeito de fidelidade do meu próprio artefato, não vazamento):**

- **Sintoma:** os dois `inspect-*.redacted.json` estavam **JSON inválido** — `inspect-sanit.redacted.json` falhava em `line 216` e `inspect-containers.redacted.json` em `line 513`.
- **Causa-raiz:** a redação original usava `sed` com o padrão `"(CHAVE_SENSIVEL)=[^"]*"`. No *healthcheck* do MySQL o valor é a **referência** `MYSQL_PWD=\"$MYSQL_PASSWORD\"`: o `[^"]*` parou na **aspa escapada** e a substituição engoliu o `\"`, desbalanceando o JSON.
- **Impacto real:** **apenas estrutural**. O trecho corrompido era referência a variável (`$MYSQL_ROOT_PASSWORD`), **nunca** um valor de segredo — portanto **não houve exposição de credencial** em nenhum momento.
- **Correção (Etapa E):** redação **JSON-aware** (`run-e-fix-inspect.py`) que percorre a árvore do `docker inspect`, mascara **somente o valor literal** de chaves sensíveis e **preserva** referências `$VAR`. Resultado: `inspect-sanit` (1 container) e `inspect-containers` (3 containers) **JSON válidos**; **8 valores mascarados** (`APP_KEY` 1, `DB_PASSWORD` 1, `MYSQL_PASSWORD` 3, `MYSQL_ROOT_PASSWORD` 3) e **3 referências preservadas**; varredura de segurança de 11 ocorrências com **0 valores literais expostos** (`RESULTADO=PASS`).
- **Rastreabilidade:** os arquivos corrompidos foram preservados como evidência em `/private/tmp/gpros-inf-p2a/corrupted-antes-*.json`; a correção está registrada no próprio `redaction-check.txt` (seção *Etapa E*) e os manifestos foram regerados (**40 OK / 0 FAILED** após a correção).

### 3.5 Cópias de rollback (19 arquivos) e segredos deliberadamente **não** copiados

Cópias em `rollback/` — todas `0600`, com metadados preservados (`cp -p`), cobrindo a possibilidade de voltar ao estado atual:

| Grupo | Arquivos |
|---|---|
| Launcher local (`~/.config/gpros-grafica-core/local/`) | `start_backend.sh`, `start_local.sh`, `stop_local.sh`, `start_frontend.sh`, `validate.sh`, `show_credentials.sh`, `README-local.md`, `RELATORIO-M3.4.md` |
| Utilitários de verificação | `browser_check.mjs`, `smoke.mjs`, `run_browser_validation.sh` |
| Runtime/imagem | `runtime.Dockerfile`, `docker-compose.root.yml.bak` |
| **Credenciais operacionais (Escopo B — contêm valores)** | `sanit-env.mysql.bak` (cópia de `env.mysql`), `backend.env.bak` (cópia de `/tmp/m34/backend.env`) |
| Exemplos (sem valores) | `env.mysql.example`, `tests-env.mysql.example` |
| Compose do produto | `docker-compose.sanit.yml`, `docker-compose.tests.yml` |

**Segredos preservados no lugar original, de propósito e com `sha256` registrado** (evitar uma terceira cópia de credenciais fora do par `origem` + `rollback/`):

| Arquivo original | Modo / bytes | `mtime` | `sha256` |
|---|---|---|---|
| `~/.config/gpros-grafica-core/core-credentials.json` | `-rw-------` / 567 | Oct 12 15:01:01 2026 | `c339b51eea2777a2669bf2636d3e2cdf9be2d1d66acd849de49d622b34c266cf` |
| `~/.config/gpros-grafica-core/local/app_key.txt` | `-rw-------` / 52 | Oct 12 15:05:45 2026 | `25cfc164dda2c4cb9c26b33b41d1eb27bc801579f3c1f0b1f2718a46ed1e24f0` |

> **Consistência de credencial (sem imprimir valores):** `DB_PASSWORD` do `backend.env` **confere** com `SANIT_MYSQL_APP_PASSWORD` do `env.mysql` (sim); a senha de **root** do sanit é **distinta** da senha de aplicação (`ok`, sem senha compartilhada entre níveis).

---

## 4. A.5 — Revalidação dos consumidores do `gpros_sanit` (C1–C4 e C6)

Revalidação feita **do zero** (não herdada do diagnóstico), com varredura de **todos** os containers do host, da rede do sanit, de **todos** os Compose files do workspace e dos scripts/config operacionais. Evidência bruta em `A5-consumidores.txt` (73 linhas).

| Critério (SPEC §6.5) | O que foi medido | Resultado observado | Veredito |
|---|---|---|---|
| **C1** — todo container aponta para o sanit? | `docker ps -a` → 36 containers; para cada um, contagem de variáveis `*gpros_sanit*` e pertencimento à rede do sanit | **2 de 36** referenciam o sanit: **`gpros_grafica_backend`** (`env` = 3, rede = **SIM**) e **`gpros_sanit_mysql`** (`env` = 2, rede = SIM — é o **próprio**). Os outros **34** têm `env=0` e `rede=nao` (inclusive todos os de terceiros, cada um em sua rede) | ❌ **FALHA** — existe **1 consumidor real e não intencional**: o **backend do produto** roda apontando para o banco descartável |
| **C2** — quem está na rede `gpros_sanit_network`? | `docker network inspect` | `internal=true`; membros = **`gpros_grafica_backend`** (192.168.208.3) + `gpros_sanit_mysql` (192.168.208.2) | ❌ **FALHA** — 2 membros (o esperado para isolamento seria apenas o `gpros_sanit_mysql`) |
| **C3** — algum Compose de terceiro cita o sanit? | varredura de **todos** os `docker-compose*.yml` do workspace | **2 arquivos, ambos do próprio produto**: `infrastructure/sanitization/docker-compose.sanit.yml` e `infrastructure/tests/docker-compose.tests.yml` | ✅ **ATENDE** — nenhum projeto de terceiro depende do sanit; a dependência é **interna** ao GPROS Gráfica |
| **C4** — dependência registrada em scripts/configuração? | varredura dos scripts do launcher, docs e do ambiente do backend | **6 arquivos** citam `gpros_sanit`/`gpros_sanit_mysql`: `start_local.sh` (linha 10), `start_backend.sh` (linhas 6, 68, 70, 71, 82, 117, 129), `stop_local.sh` (linhas 11, 33), `README-local.md` (41, 45, 74, 93), `RELATORIO-M3.4.md` (39, 40) e **`/tmp/m34/backend.env`** (linhas 10, 12, 13) | ❌ **FALHA (agravada)** — a dependência está **documentada e viva** em 5 arquivos versionáveis **mais** um `.env` em `/tmp` (fora de qualquer backup): se `/tmp` for limpo, o backend perde a credencial de conexão |
| **C5** | *(não definido na SPEC)* | — | **N/A** |
| **C6** — artefato de backup existe? | `ls -l` do diretório de backups | `gpros_sanit_full_20261015_130442.sql` (**72.900 B**, `0600`), `.sql.sha256` (163 B), `.err` (**0 B**) | ⚠️ **ATENDE (parcial)** — o artefato existe e é íntegro estruturalmente (§2.3), mas a **restauração de verificação (A.2) não foi executada** (§2.5) |

**Conclusão do A.5:** o sanit **não** é um ambiente isolado de fato. A "rede interna, sem porta publicada" (§3.3) protege o MySQL do **host**, mas **não** impede que o backend do produto o use — e é exatamente o que está acontecendo: `gpros_grafica_backend` está `running` há ~25 h conectado a `gpros_sanit_network` e com `DB_DATABASE=gpros_sanit`. **Qualquer `docker compose down -v` do sanit derruba o backend local** (e, com ele, `127.0.0.1:8099`). Esse é o risco que justifica a P2-B/C — e a razão pela qual este backup **precisava** existir antes de qualquer intervenção.

---

## 5. Critérios de aceite da P2-A e condições de STOP (SPEC §7.1)

| # | Critério de aceite | Veredito | Prova |
|---|---|---|---|
| 1 | Backup do `gpros_sanit` gerado, não vazio, com `sha256` registrado e inventário de tabelas coerente | ✅ **PASS** | §2.2 e §2.3 — `DUMP_EXIT=0`, `stderr` 0 B, 72.900 B, `0600`, `sha256`/`md5` registrados, **32 = 32** tabelas (`diff` vazio), `19 INSERT = 19` tabelas com linhas |
| 2 | Restauração de verificação em schema temporário (A.2) | ⚠️ **PENDENTE** | §2.5 — A.2 **não autorizado** nesta rodada; validação é **estrutural**, não por restauração (pendência nova **D-8**) |
| 3 | Snapshot de configuração gerado e verificável (`inspect` + redes + cópia de `.env`/scripts), tudo `0600` | ✅ **PASS** | §3.1 — **41** arquivos, **41/41** `0600`, manifesto **40 OK / 0 FAILED**, 4/4 JSON válidos |
| 4 | §5.2 respondida com prova (A.4) **ou** marcada como "não verificável sem intervir em outro projeto" | ✅ **ATENDE (ramo 2)** | §1.1 — A.4 **não executado** (exigiria `docker start` de container do `gpros-crm-base`); §5.2 fica **formalmente marcada como não verificável nesta etapa**. A decisão **D-3** continua aberta |
| 5 | Relatório `docs/reports/GRAF-INF-P2-A-backup-preservacao.md` com as 8 seções da SPEC §8 | ✅ **PASS** | este documento (§1–§8 + §0 de controle do CodeGraph) |

**Condições de STOP declaradas na SPEC — situação nesta etapa:**

| Condição de STOP | Situação |
|---|---|
| Se o `mysqldump` falhar | **não ocorreu** (`DUMP_EXIT=0`) |
| Se restar dúvida sobre a integridade do dump → **não** prosseguir para P2-B | ⚠️ **ATIVA** — a integridade é **estruturalmente** comprovada (§2.3), mas **não** houve restauração (A.2). Enquanto A.2 não for executado (ou não for dispensado formalmente pelo Gerente), **P2-B não deve iniciar** |
| Se o snapshot exigir alterar configuração | **não ocorreu** — 100% leitura (§1.2) |
| Se for necessário tocar em outro produto | **não ocorreu** — nenhum container de terceiro foi tocado |

---

## 6. Prova de não alteração (auditoria de estado)

### 6.1 Git — código e árvore de trabalho

| Momento | Entradas em `git status --porcelain` | Arquivo |
|---|---:|---|
| 12:58 (início, antes do dump) | **43** = 24 `??` + 6 `D` + 13 `M` (2.228 bytes) | `git-state-initial.txt` |
| 13:08 (após backup + snapshot + fechamento) | **43** = 24 `??` + 6 `D` + 13 `M` (2.228 bytes) | `git-state-pre-report.txt` |
| Pós-relatório (após Etapa E e revisão final) | **44** = 25 `??` + 6 `D` + 13 `M` | `git-state-pos-reparo.txt`, `git-state-final.txt` |

- **`git diff` entre o estado inicial e o estado após backup+snapshot = 0 linhas** — nenhum arquivo do repositório foi criado, alterado ou removido pela execução de A.1/A.3/A.5.
- A única entrada adicional é **este relatório**: `?? docs/reports/GRAF-INF-P2-A-backup-preservacao.md` (a 44ª entrada; o `diff` reporta 2 linhas por incluir o cabeçalho `1c…`).
- `branch = main`, `HEAD = 06ed875a3d2ad824e5d0a12d12842691ff06ae32`, **`stash` = 0** — idênticos antes e depois.
- `AHEAD=1` (1 commit local não enviado ao remoto) é **estado pré-existente**, verificado antes da etapa e inalterado — nenhum commit/push foi feito.
- Referência explícita: os Compose files do produto aparecem **sem** modificação em `git status --porcelain` (não há linha `M` para `docker-compose.yml` nem para `infrastructure/sanitization/`; `infrastructure/tests/` aparece como `??` porque **já era** não rastreado antes desta etapa).

### 6.2 Docker — nenhum container, rede ou volume tocado

| Prova | Antes (diagnóstico P2 / 12:45) | Depois (P2-A / 13:07) | Conclusão |
|---|---|---|---|
| `gpros_grafica_backend` | `Up 24 hours`, criado `2026-10-14T15:28:51Z` | `Up 25 hours`, criado `2026-10-14T15:28:51.948611051Z`, **iniciado `2026-10-14T15:28:52.132580343Z`**, `RestartCount=0` | **mesmo container, mesmo `StartedAt`** — nunca reiniciado |
| `gpros_sanit_mysql` | `Up 26 hours (healthy)`, `restart: "no"` | `Up 26 hours (healthy)`, iniciado `2026-10-14T13:43:03.740590252Z`, `RestartCount=0` | idem |
| `gpros_grafica_tests_mysql` | `Up 23 minutes (healthy)` | `Up 44 minutes (healthy)`, iniciado `2026-10-15T15:22:47.636357221Z`, `RestartCount=0` | *uptime* **monotônico** (não voltou a zero) |
| Inventário | 36 containers / 32 redes / 64 volumes (conjunto do diagnóstico) | **36 / 32 / 64** | nenhum recurso criado ou removido |
| Containers `gpros_*` parados | `Exited …` desde 17/09/2026 | `Exited (0)/(137)` há ~4 semanas — **mesmos 7** | nada foi iniciado |
| Portas publicadas | backend `127.0.0.1:8099→8000`; sanit e tests **nenhuma** | idênticas | nenhum `port`/`publish` alterado |
| Rede `gpros_sanit_network` | `internal=true`, membros backend + sanit | idêntica (`192.168.208.2` / `192.168.208.3`) | nenhum `network connect/disconnect` |
| Volumes do produto | `gpros_sanit_mysql_data` 215,7 MB (1 link), tests 215,4 MB (1 link) | idênticos | nenhum `volume create/rm/prune` |

### 6.3 Arquivos de configuração — conteúdo byte a byte

| Arquivo | `mtime` (inalterado) | `sha256` no repo | `sha256` na cópia do snapshot | Igual? |
|---|---|---|---|---|
| `docker-compose.yml` (raiz) | Oct 12 09:53 | `4a54d3be…208e2` | `4a54d3be…208e2` (`rollback/docker-compose.root.yml.bak`) | ✅ |
| `infrastructure/sanitization/docker-compose.sanit.yml` | Oct 12 11:16 | `fa8e1b0f…1e02` | `fa8e1b0f…1e02` | ✅ |
| `infrastructure/tests/docker-compose.tests.yml` | **Oct 15 12:18** (anterior ao início às **12:58**) | `feba85ee…9c29` | `feba85ee…9c29` | ✅ |

Todos os `mtime` são **anteriores** ao início da etapa — nenhum arquivo de configuração foi escrito.

### 6.4 Comandos executados (o que foi e o que **não** foi usado)

| Usados (somente leitura) | Deliberadamente **não** usados |
|---|---|
| `docker ps -a`, `docker images`, `docker network ls`, `docker network inspect`, `docker volume ls`, `docker volume inspect`, `docker inspect`, `docker port`, `docker top`, `docker compose ls -a`, `docker compose -p … ps`, `docker system df -v` | `docker run`, `docker start`, `docker stop`, `docker restart`, `docker rm`, `docker create`, `docker network create/rm/connect/disconnect`, `docker volume create/rm`, `docker (system) prune`, `docker compose up/down/build` |
| `docker exec … mysql` com **`SELECT`/`SHOW`** e **`mysqldump`** (leitura) | qualquer `INSERT`/`UPDATE`/`DELETE`/`DROP`/`CREATE DATABASE`/migration/seeder |
| `git status`, `git rev-parse`, `git branch`, `git stash list`, `git diff` | `git add/commit/push/checkout/reset` |

### 6.5 Escritas efetivamente realizadas (todas fora do repositório, exceto o relatório)

| Destino | Conteúdo | Natureza |
|---|---|---|
| `~/.config/gpros-grafica-core/backups/gpros_sanit_full_20261015_130442.sql` (+ `.sha256`, `.err`) | dump do schema | **novo**, `0600` |
| `~/.config/gpros-grafica-core/backups/infra_snapshot_20261015_130442/` | 41 arquivos de evidência | **novo**, `0600` |
| `/private/tmp/gpros-inf-p2a/` | scripts e evidências da execução (inclui os JSON corrompidos preservados) | **novo**, fora do repo |
| `docs/reports/GRAF-INF-P2-A-backup-preservacao.md` | este relatório | **novo**, único arquivo no repositório |

**Nenhuma** operação de escrita ocorreu em: containers, redes, volumes, imagens, bancos de dados, arquivos `.env` originais, Compose files, código-fonte, Git ou recursos de outros produtos.

### 6.6 Recontagem final do banco (leitura) — o conteúdo **não** mudou

Recontagem feita **depois** de todo o trabalho, por `SELECT` somente-leitura (§6.4), para provar que a etapa **não** gravou no `gpros_sanit`. Valores conferem com §2.4:

| Consulta | Resultado final | Esperado (§2.4) | Igual? |
|---|---:|---:|---|
| tabelas em `gpros_sanit` | **32** | 32 | ✅ |
| `migrations` | **60** | 60 | ✅ |
| `modules` | **19** | 19 | ✅ |
| `groups` | **1** | 1 | ✅ |
| `clients` | **1** | 1 | ✅ |
| `commercial_demands` | **2** | 2 | ✅ |

`PROBE_EXIT=0`, `stderr` = **0 B** (evidência: `probe-final.txt`, `probe-final.err`, `run-f.log`; script `run-f-prova-final.sh`, consulta `q-final-probe.sql`). As contagens **idênticas** antes/depois demonstram que o banco não recebeu nenhuma escrita durante a P2-A.

---

## 7. Rollback — como voltar ao estado atual

### 7.1 Nada a reverter nesta etapa

A P2-A **não alterou estado algum** (§6). Portanto o "rollback da P2-A" é, literalmente, **não fazer nada**: não existe container, rede, volume, arquivo de configuração, banco ou commit para desfazer. O único elemento novo no repositório é **este relatório** — que pode ser removido (`rm docs/reports/GRAF-INF-P2-A-backup-preservacao.md`) sem qualquer efeito sobre o sistema.

### 7.2 Para que servem os artefatos (rollback de **etapas futuras**)

O valor do backup/snapshot é permitir desfazer a **P2-B/C/D** (que ainda **não** foram executadas):

| Cenário futuro | Procedimento de rollback | Artefato |
|---|---|---|
| Sanit destruído (`down -v` da P2-D) e necessidade de voltar | Recriar o container pelo Compose preservado e reimportar o dump | `rollback/docker-compose.sanit.yml` + `gpros_sanit_full_20261015_130442.sql` |
| Banco sanit corrompido/alterado | `docker exec -i gpros_sanit_mysql … mysql -uroot < gpros_sanit_full_20261015_130442.sql` — o dump contém `CREATE DATABASE` e `--add-drop-table`, logo **recria tabelas e sobrescreve** o conteúdo | dump + `sha256` (conferir **antes** de importar) |
| Restaurar as credenciais/arquivos operacionais originais | `cp -p rollback/sanit-env.mysql.bak ~/.config/gpros-grafica-sanit/env.mysql` e `cp -p rollback/backend.env.bak /tmp/m34/backend.env` | `rollback/*.bak` |
| Restaurar os Compose do produto | `cp -p rollback/docker-compose.tests.yml infrastructure/tests/` (o do sanit é idêntico ao do repo) | `rollback/docker-compose.*.yml` |
| Restaurar o launcher local | Diferenciar/comparar com `rollback/start_*.sh`, `stop_local.sh`, `validate.sh`, `show_credentials.sh` | `rollback/` |
| Recolocar o backend no sanit (estado atual) | `~/.config/gpros-grafica-core/local/start_backend.sh` (roda em 2º plano **sem** tocar no banco) | `rollback/start_backend.sh` |
| Reconferir que nada mudou | `cd infra_snapshot_… && shasum -a 256 -c manifest-sha256.txt` → deve dar **40 OK / 0 FAILED** | `manifest-sha256.txt` |
| Validar o dump antes de confiar nele | `shasum -a 256 -c gpros_sanit_full_20261015_130442.sql.sha256` | `.sha256` |

### 7.3 Contagens de referência para validar uma restauração

Se o dump for restaurado, o resultado **esperado** é o de §2.4: **32 tabelas** e, nas tabelas com dados, `migrations` = 60, `group_template_permissions` = 20, `modules` = 19, `sessions` = 15, `group_module_permissions` = 14, `client_segments` = 11, `cache` = 6, `group_templates` = 3, `audit_log` = 2, `commercial_demands` = 2, `plans` = 2, e **1** em `available_services`, `clients`, `client_occurrences`, `companies`, `company_module_settings`, `groups`, `users`, `user_company_access` (**162 linhas** no total). Qualquer divergência indica restauração incompleta.

> ⚠️ **Ressalva honesta:** este procedimento de restauração é **projetado, não comprovado** — ele **nunca foi executado** (A.2 está pendente de autorização, §2.5). Enquanto A.2 não rodar, tratar o rollback como **não ensaiado**.

---

## 8. Conclusão

### 8.1 Resultado da etapa

| Passo | Situação |
|---|---|
| **A.1** — backup do `gpros_sanit` | ✅ **CONCLUÍDO** — 72.900 B, `0600`, `DUMP_EXIT=0`, `stderr` 0 B, **32 = 32** tabelas, `sha256`/`md5` registrados, sem compressão (validável por `grep`/`diff`) |
| **A.3** — snapshot de configuração | ✅ **CONCLUÍDO** — **41** arquivos em `0600`, manifesto **40 OK / 0 FAILED**, 4/4 JSON válidos, cópias de rollback preservadas, segredos redigidos **por escopo** (Escopo A = **0**) |
| **A.5** — consumidores revalidados | ✅ **CONCLUÍDO** — C1 **FALHA** (2 de 36 containers referenciam o sanit, incluindo o backend do produto), C2 **FALHA** (2 membros na rede interna), C3 **ATENDE**, C4 **FALHA agravada** (5 scripts/documentos + `/tmp/m34/backend.env`), C6 **ATENDE parcial** |
| **A.2** — restauração de verificação | ⛔ **NÃO EXECUTADO** (exige autorização — **D-8**) → critério de aceite 2 **PENDENTE** |
| **A.4** — banco `gpros` do `gpros-crm-base` | ⛔ **NÃO EXECUTADO** (decisão **D-3** aberta) → §5.2 formalmente **não verificável nesta etapa** |

**Achado mais importante desta etapa (o que muda o planejamento):** o A.5 **confirmou por medição própria** que `gpros_grafica_backend` está `running` **conectado à rede interna do sanit** e com `DB_DATABASE=gpros_sanit`. Ou seja, o "banco descartável" tem **um consumidor real** — o backend local em `127.0.0.1:8099`. Isso torna a P2-B/P2-C **obrigatórias antes** de qualquer `down` do sanit (senão o ambiente do Gerente cai) e justifica que o backup tenha sido feito primeiro.

### 8.2 Estado final

**Nada foi alterado no sistema.** Prova em §6: Git com delta **0** (só o relatório novo), nenhum container reiniciado (`StartedAt` idêntico, `RestartCount=0`), inventário **36 / 32 / 64** idêntico, Compose files com `sha256` e `mtime` intactos, rede e volumes intactos, bancos intactos (**recontagem final em §6.6**: 32 tabelas, `migrations` = 60, `modules` = 19 — idênticos a antes). **P2-B, P2-C e P2-D não foram iniciados.**

### 8.3 Pendências e próximos passos (ordem recomendada)

| Ordem | Ação | Depende de |
|---|---|---|
| 1 | Autorizar o passo **A.2** (restauração de verificação em schema `*_restore_check` descartável) — **~1 min**, sem tocar no `gpros_sanit` | **D-8 (nova)** — autorização do Gerente |
| 2 | Autorizar ou negar **A.4** (leitura do banco `gpros` do `gpros-crm-base`) — enquanto negado, §5.2 fica "não verificável" | **D-3** |
| 3 | Só então, com o critério 2 fechado, discutir **P2-B/P2-C** | **D-1** (ALT-1 × ALT-2), **D-2** (preservar × descartar o resíduo M4.1), **D-6** (autorizar B/C) |
| 4 | **P2-D** (`down` do sanit, **sem `-v`**) — último passo, após C1–C6 verdes | **D-7** |
| 5 | Padronizações abertas que afetam a P2-B: backend declarativo em `infrastructure/dev/` e porta `127.0.0.1:8099` | **D-4**, **D-5** |

> **STOP — conforme a SPEC:** esta etapa **termina aqui**. Nenhuma ação de P2-B/P2-C/P2-D foi iniciada, nenhum recurso foi criado/alterado/removido, e a execução aguarda: (a) autorização de **A.2 (D-8)** para fechar o critério de aceite 2; (b) decisão sobre **A.4 (D-3)**; (c) decisões **D-1, D-2 e D-6** para seguir ao P2-B.

### 8.4 Rastreabilidade da execução

| Evidência | Caminho |
|---|---|
| Dump + integridade | `~/.config/gpros-grafica-core/backups/gpros_sanit_full_20261015_130442.sql` (+ `.sha256`, `.err`) |
| Snapshot completo | `~/.config/gpros-grafica-core/backups/infra_snapshot_20261015_130442/` (41 arquivos + `rollback/`) |
| Scripts da execução (auditáveis) | `/private/tmp/gpros-inf-p2a/run-p2a-a.sh`, `run-a-fix.sh`, `run-b-snapshot.sh`, `run-c-fechamento.sh`, `run-d-resumo.sh`, `run-e-fix-inspect.py`, `run-e-fechamento.sh`, `run-f-prova-final.sh` |
| Consultas SQL (com crase, via `stdin`) | `q-data-counts.sql`, `q-all-counts.sql`, `q-final-probe.sql` |
| Logs das etapas | `run-a.log`, `run-b.log`, `run-c.log`, `run-d.log`, `run-e.log`, `run-e-fechamento.log`, `run-f.log` |
| Prova final do banco (leitura) | `probe-final.txt`, `probe-final.err` |
| Estado do Git (antes/depois) | `git-state-initial.txt`, `git-state-pre-report.txt`, `git-state-pos-reparo.txt`, `git-state-final.txt` |
| JSON corrompidos (evidência do defeito corrigido) | `corrupted-antes-inspect-sanit.redacted.json`, `corrupted-antes-inspect-containers.redacted.json` |

**Ferramentas do CodeGraph usadas nesta etapa:** `codegraph_explore`, `codegraph status`, `codegraph sync` (CLI 1.4.1 — MCP indisponível), conforme §0.
