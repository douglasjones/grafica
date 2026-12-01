# GRAF-INF-RETOMADA-20261026 — Retomada do ambiente Docker após reinicialização

**Data:** 26/10/2026 (09:51–10:02, -03:00) · **Branch:** `main` @ `30a1704` · **Host:** MacBook Air M1
**Natureza:** verificação de infraestrutura + `start` dos containers oficiais + backup lógico **somente leitura**.
**Veredito:** **AMBIENTE APTO.** Docker funcional (erro de I/O do V15 **não** se reproduz), volumes preservados, MySQL de desenvolvimento íntegro e acessível, backup lógico realizado e verificado, stack de V15 de pé.

---

## 0. Respostas diretas

| Pergunta | Resposta |
|---|---|
| Docker funcional? | **SIM** — Engine 29.2.1 / Docker Desktop 4.62.0; todas as operações que falhavam por `input/output error` na V15 agora respondem (§1) |
| Volumes preservados? | **SIM** — `gpros_grafica_dev_mysql_data` (220,7 MB) e `gpros_grafica_tests_mysql_data` (218,2 MB); nenhum volume criado/removido/reconectado (§2) |
| MySQL acessível? | **SIM** — `gpros_grafica_dev` com 44 tabelas, **44/44 `CHECK TABLE` = OK**, InnoDB sem recuperação, contagens idênticas ao estado homologado (§4) |
| Backup realizado? | **SIM** — `…/backups/gpros-grafica-retomada-20261026/gpros_grafica_dev_full_20261026_095317.sql` (187.445 B, 0600, SHA-256 registrado, `-- Dump completed`) (§5) |
| Ambiente apto para retomar V15? | **SIM** — 7 serviços de dev + MySQL de testes saudáveis; PHP 8.3.35 com `bcmath`/`pdo_mysql`, Laravel 11.51.0, 95 migrations sem pendência, imagem `gpros-grafica-runtime:local` íntegra (§6). V15 continua dependendo das **decisões do Gerente** já registradas (§8) |

---

## 1. Docker Engine — verificação de I/O

Comparação com o defeito registrado no `GRAF-BASE-04.V15-relatorio-conclusivo.md` §1 (blob do content store ilegível):

| Operação | V15 (26/10 08:26) | Agora |
|---|---|---|
| `docker version` / `docker info` | OK (Engine vivo) | **OK** — Engine 29.2.1, containerd 2.2.1, `overlayfs`, 41 containers / 44 imagens |
| `docker images` | `input/output error` | **OK** — 44 imagens, incl. `gpros-grafica-dev-backend:local`, `gpros-grafica-dev-frontend:local`, `gpros-grafica-runtime:local` |
| `docker system df` | `input/output error` | **OK** — 23,72 GB imagens / 135,3 GB volumes |
| `docker image inspect` | `input/output error` | **OK** — `gpros-grafica-runtime:local` @ `sha256:3686b36b…` |
| `docker logs` | `Error grabbing logs` | **OK** — logs lidos em todos os containers |
| `docker exec` | `input/output error` | **OK** — `php -v`, `php artisan`, `mysql` executando normalmente |

Não houve nenhum erro de I/O nesta rodada. `docker inspect`/`ps` deixaram de ser “estado residual” e passaram a refletir saúde real (healthchecks avaliados de fato: 3 containers `healthy`).

## 2. Volumes

| Volume | Driver | Escopo (labels) | Tamanho | Situação |
|---|---|---|---|---|
| `gpros_grafica_dev_mysql_data` | local | `gpros-grafica-dev` / desenvolvimento-oficial / GRAF-INF-DEF-01 | 220,7 MB | **existente e preservado** |
| `gpros_grafica_tests_mysql_data` | local | `gpros-grafica-tests` / testes-isolados / GRAF-INF-P1 | 218,2 MB | **existente e preservado** |
| `gpros_grafica_dev_backend_vendor` | local | dev-oficial | 55,94 MB | intacto |
| `gpros_grafica_dev_backend_cache` | local | dev-oficial | 21,53 kB | intacto |
| `gpros_grafica_dev_frontend_node_modules` | local | dev-oficial | 517 MB | intacto |
| `gpros_grafica_dev_frontend_next` | local | dev-oficial | 26,86 MB | intacto |

Nenhum volume foi criado, removido, renomeado ou reconectado. Nenhum `prune` foi executado.


## 3. Ativação — preservando containers (sem recriação)

Ativação por **`docker start`** (e não `docker compose up`), justamente para que nenhum container pudesse ser recriado. Prova por identidade:

| Container | ID (antes = depois) | Created (antes = depois) |
|---|---|---|
| `gpros_grafica_dev_mysql` | `7b4482c1e85b` | 2026-10-16T10:51:09Z |
| `gpros_grafica_dev_redis` | `c9f93c7fdb89` | 2026-10-16T10:51:09Z |
| `gpros_grafica_dev_backend` | `3fe80648b5b5` | 2026-10-16T11:01:32Z |
| `gpros_grafica_dev_worker` | `ba1365c7ebcd` | 2026-10-16T11:01:32Z |
| `gpros_grafica_dev_scheduler` | `9d9eca1733b4` | 2026-10-16T11:01:32Z |
| `gpros_grafica_dev_frontend` | `f468adef0dc8` | 2026-10-16T10:58:52Z |
| `gpros_grafica_dev_nginx` | `d8cf223d8399` | 2026-10-16T10:59:20Z |
| `gpros_grafica_tests_mysql` | `8fae69c6be90` | 2026-10-16T20:14:16Z |

Ordem: `mysql` → (aguardado `healthy`, 40 s) → `redis` → (`healthy`) → `backend`, `worker`, `scheduler`, `frontend`, `nginx`. `docker compose -p gpros-grafica-dev … ps` reconhece os **7/7** serviços como `Up`, e `-p gpros-grafica-tests … ps` o `tests_mysql` como `Up (healthy)`.

**Isolamento:** `docker ps` = **8 containers, todos `gpros_grafica_*`**. Containers de outros projetos permanecem exatamente como estavam (`gpros_mysql` `Exited (137) 5 semanas`, `interno_db` `Exited (0) 5 dias`, `lk-mysql`, `G19-SEC-P2`, `vistoriza-*`, `appcrm_*` — todos parados, nenhum iniciado).

## 4. MySQL de desenvolvimento — integridade

- Desligamento anterior: `ExitCode=255` (queda do daemon), **não** corrupção. Subida de 26/10 12:52Z: `InnoDB initialization has ended` → `XA crash recovery finished` → `ready for connections` (`8.0.46`), **sem** mensagem de recuperação de tabela, corrupção ou erro.
- Autenticação real: `SELECT VERSION(), DATABASE(), USER()` → `8.0.46 | gpros_grafica_dev | gpros_grafica_dev@127.0.0.1`; healthcheck por consulta autenticada = `healthy`.
- `CHECK TABLE` em **44/44** tabelas: `status OK`.
- Datadir populado (34 entradas: `#innodb_redo`, `binlog.*`, `mysql.ibd`, schema `gpros_grafica_dev`).
- Contagens (**antes do dump = depois do dump**): `migrations` 95 (batch máx. 14) · `users` 1 · `companies` 1 · `catalog_items` 5 · `materials` 5 · `productive_operations` 8 · `productive_resources` 3 · `technical_sheets` **6** · `technical_sheet_versions` **8** · `MAX(updated_at)` de versões = **2026-10-21 16:50:03** (idêntico ao registrado na H01) → **nenhum dado alterado**.

## 5. Backup lógico de segurança

- Arquivo: `~/.config/gpros-grafica-core/backups/gpros-grafica-retomada-20261026/gpros_grafica_dev_full_20261026_095317.sql` (**fora do repositório**, `chmod 600`, diretório `700`).
- Comando: `mysqldump` **dentro** do container, credencial de root por `MYSQL_PWD` (nunca em linha de comando/argv), `--single-transaction --routines --triggers --events --hex-blob --default-character-set=utf8mb4 --order-by-primary --no-tablespaces`. Nenhuma porta publicada, nenhum cliente instalado no host.
- Verificação: 187.445 B · 1.778 linhas · **44 `CREATE TABLE`** · `-- Dump completed on 2026-10-26 12:53:17` · `stderr` vazio.
- `SHA-256` em `…sql.sha256` (`0600`): `60594d741d0d5d8700b72b3bee191e48e95f752be3224e5debc5a66ca427334f`.
- O original permaneceu intacto: `--single-transaction` (snapshot consistente sem lock) e fingerprint pré/pós idêntico (§4). Nenhuma importação, `CREATE DATABASE`, `DROP` ou escrita.

## 6. Serviços necessários à V15

| Dependência da V15 | Verificação | Situação |
|---|---|---|
| MySQL de dev com dados | `healthy`, 44/44 tabelas OK, 6 fichas / 8 versões | **OK** |
| Backend Laravel (motor E8) | `php 8.3.35`, `bcmath` + `pdo_mysql`, `Laravel 11.51.0`, php-fpm `ready to handle connections` | **OK** |
| Schema em dia (sem aplicar nada) | `php artisan migrate:status` → 95 migrations, **0 `Pending`** | **OK** |
| API via nginx | `GET /api/v1/health` → **200** `{"status":"ok","version":"1.0.0"}`; `GET /up` → **200** | **OK** |
| Frontend Next.js | `Ready in 1229ms`; `GET /login` → **200**; `GET /fichas-tecnicas` → **200** | **OK** |
| MySQL isolado de testes (regressão PHPUnit) | `gpros_grafica_tests_mysql` `healthy`; schema `gpros_grafica_tests` com 44 tabelas; usuário vê **apenas** o próprio schema | **OK** |
| Imagem do runner de suítes | `gpros-grafica-runtime:local` inspecionável (`sha256:3686b36b…`) | **OK** |
| Redis / worker / scheduler | `redis healthy`; worker em execução (fila `database`); scheduler `No scheduled commands are ready to run` | **OK** |

Logs sem erro de aplicação: `backend` registra apenas `200` (nenhum `500`); `nginx` `200/307` esperados; `frontend` compilou a raiz e serviu as rotas.

## 7. Restrições respeitadas

| Restrição | Situação |
|---|---|
| Sem `prune` | ✅ nenhum |
| Sem exclusão de volumes / bancos | ✅ nenhum `down -v`, `volume rm`, `DROP` |
| Sem migrations / seeders | ✅ apenas `migrate:status` (leitura) |
| Sem modificação de dados de dev | ✅ dump somente-leitura + fingerprint pré/pós idêntico |
| Sem interferência em outros projetos | ✅ apenas `gpros_grafica_*` iniciados; demais containers intactos |
| Sem recriação de containers | ✅ `docker start`; IDs e `Created` inalterados |
| Repositório | ✅ `git status`: **0** arquivos rastreados modificados; apenas este relatório é arquivo novo (não rastreado) |

## 8. Pendências de decisão (herdadas da V15 — não são impedimento de ambiente)

1. **Veículo de execução da Etapa C** do V15 (teste de feature temporário × script artisan efêmero) — precisa de autorização.
2. **Correção C1** (asserção obsoleta em `docs/reports/evidence/GRAF-BASE-04.C1/gpros-base04c1-qa.mjs:497`): patch de 1 linha pronto em `03-etapa-e/c1-diff-proposto.diff`; aplicar **junto** com a reexecução do roteiro.
3. **V15-F02** (`fixed_setup_cost` do recurso não consumido pelo E8) — decisão de produto.
4. **V15-F04** (evidências V13/V14 ausentes do repositório) — rastreabilidade.

**Risco residual:** baixo. O datadir subiu sem recuperação e o dump foi concluído; recomenda-se manter o hábito de backup antes de qualquer rodada de escrita no banco de dev.

## 9. Evidências desta rodada

- `/tmp/gpros-retomada-20261026/00-antes.txt` — inventário e `Created` dos 8 containers antes da ativação.
- `…/tabelas.txt` + `…/check.out` — 44 tabelas e `CHECK TABLE` 44/44 `OK`.
- `…/pos.txt` — contagens pós-dump (idênticas às pré-dump).
- `…/10-depois-rodando.txt` — censo `docker ps` (8 containers, todos `gpros_grafica_*`).
- Backup + `sha256` em `~/.config/gpros-grafica-core/backups/gpros-grafica-retomada-20261026/`.

> Ferramentas CodeGraph: **não utilizadas** — esta rodada é de infraestrutura (Docker/MySQL/shell), sem análise de fluxo, dependência ou refatoração de código, portanto fora do gatilho obrigatório do `AGENTS.md`.

