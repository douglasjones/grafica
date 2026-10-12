# M2.10-F — Identificação e auditoria do banco legado

**Projeto:** GPROS Gráfica — **Raiz:** `/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica`
**Projeto de origem auditado (somente leitura):** `/Volumes/MACWORK/gpros-workspace/02-products/gpros-crm-base` — HEAD `a08c2a652592d97995bf6f917619d699072de7b7` (`main`, 2026-09-16), **não modificado**.
**Natureza:** **auditoria exclusivamente de leitura** — nenhum container iniciado/parado/reiniciado, nenhuma conexão a banco, nenhum dump gerado, nenhum arquivo de outro projeto alterado.
**Base documental:** `docs/m2_10_b_preparacao_ambiente.md` (pendências **D-B1/D-B2/D-B3/D-B5**), `docs/m2_10_c_ambiente_descartavel.md`, `docs/m2_10_d_verificacao_docker.md`, `docs/m2_10_e_criacao_mysql_descartavel.md`.
**Baseline Git do GPROS Gráfica:** `f2af7b1` (`chore: baseline inicial do GPROS Grafica`) — **intocado**; nenhum `git add`, `commit` ou `push` nesta etapa.
**Ambiente descartável (M2.10-E):** `gpros_sanit_mysql` — **preservado e intacto** (detectado em execução, `healthy`, `RestartCount=0`, 0 portas publicadas, rede `internal`).
**Veredito:** ✅ origem e instância identificadas com evidência; ✅ as quatro fontes de dados foram distinguidas; ⚠️ **o conteúdo do banco legado não é auditável sem iniciar o serviço** → auditoria estrutural **estática**, com STOP registrado (§13) e decisão solicitada (§12).

---

## 1. Objetivo, escopo e natureza

**Objetivo (SPEC §1):** identificar, com evidências verificáveis, a origem dos dados utilizados pelo projeto `gpros-crm-base` e determinar se existe base apropriada para o futuro saneamento do GPROS Gráfica — mantendo intacto o ambiente descartável da M2.10-E.

**Dentro do escopo:** inventário da origem (F1); identificação do banco efetivo (F2); auditoria estrutural (F3); avaliação da possibilidade de backup (F4); documento único de evidências.

**Fora do escopo (proibido nesta etapa):** iniciar/parar/reiniciar containers; alterar redes, volumes ou configurações; `docker compose up/down`; `docker exec` em container parado; montar volumes em containers auxiliares; `mysqldump`/`mysqlpump`/exportações; copiar dados reais para o ambiente descartável; migrations ou seeders; alterar código funcional; `git add`/`commit`/`push`; acessar produção/VPS.

**Consequência metodológica declarada:** como o banco de origem está **parado** e iniciá-lo é proibido (§3 da SPEC), **toda a auditoria estrutural foi estática** (arquivos, configurações, metadados Docker e o dump histórico em disco). Nenhuma consulta a `information_schema` de instância legada foi executada — ver §8 e §9.

---

## 2. Conformidade metodológica — contingência CodeGraph (AGENTS.md)

Ordem obrigatória seguida: a primeira ação de descoberta foi a consulta ao CodeGraph.

| Projeto | Índice CodeGraph | Ação executada |
|---|---|---|
| `gpros-grafica` (raiz de trabalho) | ⚠️ **não inicializado** (`codegraph v1.4.1`: `⚠ Not initialized`, "no `.codegraph/` index exists") | contingência registrada; **indexação não executada** (decisão do proprietário) |
| `gpros-crm-base` (origem auditada) | ✅ **inicializado** — 388 arquivos, 5.233 nós, 12.021 arestas, 19,32 MB (`node:sqlite`) | `mcp__codegraph.codegraph_explore` **não exposta** nesta sessão → contingência em CLI: `codegraph explore "DatabaseSeeder migration bootstrap database gpros"` executado **no diretório da origem** |

**Ferramentas CodeGraph utilizadas:** CLI `codegraph status` (nos dois projetos) e `codegraph explore` (em `gpros-crm-base`). **`codegraph sync` não foi executado** (altera o índice de outro projeto).

O `explore` retornou majoritariamente símbolos de frontend (`AuthContext`, *flash keys*) para a consulta de bootstrap de banco — **índice inútil para a auditoria física de banco** (o índice cobre código, não volumes/dumps). A descoberta prosseguiu com leitura direta e inspeção Docker, conforme previsto para lacunas.

---

## 3. Política de tratamento de credenciais

- **Nenhuma credencial foi usada, exibida, testada ou copiada.** Nenhuma conexão MySQL foi aberta (nem para o legado, nem para o descartável).
- Variáveis de conexão foram inspecionadas **por nome e por parâmetros não sensíveis** (host, porta, base, driver). Chaves casando `*PASSWORD*`, `*PASS*`, `*SECRET*`, `*TOKEN*`, `*KEY*` foram **redigidas na coleta** e **não constam deste documento nem do histórico de auditoria** (valores substituídos por `<REDACTED>`).
- Nomes de **base** e de **usuário** foram mantidos: são parâmetros de configuração exigidos pela SPEC §F2 ("nome do banco"), não segredos de autenticação.
- O relatório **registra a existência** de senhas em texto claro em arquivos da origem, **sem reproduzir os valores** (§7.3, R-F4).

---

## 4. Fontes inspecionadas (F1)

| # | Artefato inspecionado (somente leitura) | Tipo | O que forneceu |
|---|---|---|---|
| 1 | `gpros-crm-base/docker-compose.yml` (2.233 B) | configuração | serviço MySQL, imagem, volume, porta, rede, chaves de ambiente |
| 2 | `gpros-crm-base/backend/.env` (1.101 B) | configuração | conexão efetiva do backend (host/porta/base/usuário; senhas redigidas) |
| 3 | `gpros-crm-base/backend/config/{database,session}.php` | código | *fallbacks* do Laravel (SQLite; sessão em `database`) |
| 4 | `docker inspect gpros_mysql` | estado Docker | imagem, datas, estado, montagem, rede, variáveis (nomes), *labels* |
| 5 | `docker volume inspect` ×2 + `docker system df -v` | estado Docker | identidade, data de criação, rótulos e **tamanho** dos volumes |
| 6 | `docker ps -a --filter label=com.docker.compose.project=gpros-crm-base` | estado Docker | estado dos 7 containers do *stack* de origem |
| 7 | `gpros-crm-base/database/crm_db_dump_20260603_121142.sql` (188.444 B) | dado histórico | cabeçalho *mysqldump*, banco, versão do servidor, 47 tabelas, 67 migrations, contagens |
| 8 | `gpros-crm-base/scripts/{dump_database,implantar_no_mac_m1,preparar_para_hd}.sh` | scripts | procedência do dump, serviço/container/volume da revisão antiga, defeitos |
| 9 | `gpros-crm-base/backend/database/{migrations,seeders,seeds}` | código | 87 migrations; 18 seeders; `backfill_company_id.sql` |
| 10 | `gpros-crm-base/.gitignore` + `git ls-files` | metadado Git | o dump **está versionado** no repositório da origem |
| 11 | `gpros-crm-base/docs/reports/T1_*.md` e `T3_*.md` (trechos) | documentação | achados prévios já formalizados (segredos em claro, orquestração) |
| 12 | `docs/m2_10_{a,b,c,d,e}_*.md` (GPROS Gráfica) | documentação | decisões, riscos e pendências herdadas (D-B1/D-B2/D-B3/D-B5) |
| 13 | Varredura `find` por `*.sql`/`*.dump`/`*.gz` em `02-products` e `05-data` | inventário | dumps existentes e de quem são |

**Não inspecionado (e por quê):** sistemas de produção/VPS (proibido); registros comerciais/pessoais/financeiros; o interior do volume InnoDB do legado (tecnicamente inacessível — §9.2); o banco do ambiente descartável como fonte (vazio por construção, §5.6).

---

## 5. Banco configurado × banco efetivamente identificado (F2)

A SPEC exige distinguir **quatro** fontes, sem tratá-las como equivalentes. A auditoria confirmou que elas **coexistem** e são **distintas**:

| Fonte | Identificação | Existe? | Conteúdo observável |
|---|---|---|---|
| **S1** Banco **configurado no código** | base `gpros`, serviço `mysql`, container `gpros_mysql`, MySQL 8.0 | ✅ | nomes e parâmetros |
| **S2** Banco **persistido no volume Docker** | volume `gpros-crm-base_gpros_mysql_data` (231,9 MB) montado em `/var/lib/mysql` | ✅ | **não observável** (InnoDB opaco) |
| **S3** **Dumps históricos** | `crm_db_dump_20260603_121142.sql` (03/06/2026) | ✅ | **estrutura observável** (§7) |
| **S4** Banco **efetivamente utilizado na última execução** | container `gpros_mysql` (14–17/09/2026) → monta **S2** | ✅ | depende de S2 (não observável) |
| **S5** (extra) Volume **órfão** `gpros-crm-base_db_data` (215,1 MB) | sem container associado | ✅ | **não observável**; procedência inferível (§5.5) |

### 5.1 S1 — Banco configurado no código

| Origem | Configuração |
|---|---|
| `docker-compose.yml` → serviço `mysql` | `image: mysql:8.0`; `container_name: gpros_mysql`; `MYSQL_DATABASE: gpros`; `MYSQL_USER: gpros`; `MYSQL_ROOT_PASSWORD`/`MYSQL_PASSWORD` (valores redigidos); `ports: "3306:3306"`; `volumes: gpros_mysql_data:/var/lib/mysql`; `networks: gpros_network` (`bridge`); **sem `healthcheck`** |
| `backend/.env` | `DB_CONNECTION=mysql`; `DB_HOST=mysql`; `DB_PORT=3306`; `DB_DATABASE=gpros`; `DB_USERNAME=gpros`; `DB_PASSWORD=<REDACTED>`; `SESSION_DRIVER=database`; `CACHE_STORE=database`; `QUEUE_CONNECTION=redis` |
| `backend/config/database.php` | `default => env('DB_CONNECTION', 'sqlite')` → com o `.env` presente, **MySQL** |
| `backend/config/session.php` | `driver => env('SESSION_DRIVER', 'database')`; `table => env('SESSION_TABLE','sessions')` |

> **Convergência S1:** código, Compose e ambiente apontam para a **mesma** base lógica `gpros`, no serviço `mysql`, imagem `mysql:8.0`. Não há divergência entre "banco configurado no Docker" e "banco configurado no backend".

### 5.2 S2 — Banco persistido no volume Docker

- Volume **`gpros-crm-base_gpros_mysql_data`** — `Driver=local`; **`CreatedAt=2026-04-18T21:07:06Z`**; `Mountpoint=/var/lib/docker/volumes/gpros-crm-base_gpros_mysql_data/_data`; rótulos `com.docker.compose.project=gpros-crm-base`, `com.docker.compose.volume=gpros_mysql_data`.
- **É o volume efetivamente montado** pelo container da origem (`docker inspect`: `volume|gpros-crm-base_gpros_mysql_data|/var/lib/mysql|rw=true`) → **fecha a pendência D-B1** da M2.10-B.
- Tamanho medido: **231,9 MB** (`docker system df -v`). ⚠️ **O tamanho não é evidência de volume de dados** — ver R-F8.
- **Não é auditável estaticamente pelo host** (mountpoint reside dentro da VM do Docker Desktop) — §9.2.

### 5.3 S3 — Dumps históricos

Detalhado no inventário completo em §7.

### 5.4 S4 — Banco efetivamente utilizado na última execução conhecida

| Evidência | Valor |
|---|---|
| Container | **`gpros_mysql`** (rótulos `com.docker.compose.project=gpros-crm-base`, `service=mysql`, `version=5.0.2`) |
| Criado | `2026-09-11T16:45:25Z` |
| Última execução | `StartedAt=2026-09-14T19:17:22Z` → `FinishedAt=2026-09-17T12:58:33Z` |
| Estado atual | **`exited`**, `ExitCode=137` (encerramento forçado do daemon), `OOMKilled=false`, `Error` vazio |
| Volume montado | `gpros-crm-base_gpros_mysql_data:/var/lib/mysql` → **S4 = S2** |
| Arquivo de configuração | `com.docker.compose.project.config_files=/Volumes/…/gpros-crm-base/docker-compose.yml` |
| Imagem | `mysql:8.0` → `sha256:7dcddc01f13bab2f15cde676d44d01f61fc9f99fe7785e86196dfc07d358ae2b` (**idêntica** à imagem usada pelo ambiente descartável) |
| Porta publicada | `"3306:3306"` (bind `0.0.0.0:3306`) — **só afeta o host quando o container sobe** |
| Política de reinício | `unless-stopped` (ver R-F2) |
| `healthcheck` | **AUSENTE** (confirma D-B5: o `dump_database.sh` da origem espera `State.Health.Status == healthy`) |

**Conclusão:** a instância usada na última execução foi **S2/S4** (volume `gpros-crm-base_gpros_mysql_data` no container `gpros_mysql`, base `gpros`). O dump **S3 é anterior em ≈3,5 meses** a essa execução (03/06 × 14–17/09) → **S3 ≠ S4**: o volume pode conter schema/estado **mais recentes** que o dump. **Não há evidência de que o dump represente o estado final do banco.**

### 5.5 S5 — Volume órfão `gpros-crm-base_db_data` (achado novo desta etapa)

| Item | Valor |
|---|---|
| Nome | `gpros-crm-base_db_data` |
| Tamanho | **215,1 MB** (`docker system df -v`) |
| `LINKS` | **0** — nenhum container o utiliza (`docker ps -a --filter volume=…` → vazio) |
| Criado em | **2026-03-06T07:35:34Z** (anterior ao volume em uso, de 18/04) |
| Rótulos | `com.docker.compose.project=gpros-crm-base`; `com.docker.compose.volume=**db_data**`; `com.docker.compose.version=5.0.2` |

**Procedência (hipótese sustentada por evidência documental):** o Compose da origem evoluiu — a revisão antiga usava serviço **`db`**, container **`crm-db`** e volume **`db_data`**. Confirmação: os scripts legados preservados (`scripts/implantar_no_mac_m1.sh`: `docker compose up -d db`, `docker inspect … crm-db`, `docker compose exec -T db mysql …` a partir de `.env` na raiz; `scripts/preparar_para_hd.sh` idem) e a análise já registrada na M2.10-B (defeito DV-4). O rótulo `com.docker.compose.volume=db_data` comprova que **um Compose do projeto `gpros-crm-base` declarou esse volume**. A revisão atual usa `mysql`/`gpros_mysql`/`gpros_mysql_data` e **não referencia `db_data`** (varredura `grep` em `*.yml`, `*.env*`, `*.sh`, `*.md` da origem: nenhuma ocorrência).

> ⚠️ **Ambiguidade residual (decisão da Gerência — D-F3):** o volume `db_data` **não pode ser tratado como irrelevante**. É anterior, está órfão e seu conteúdo é inauditável sem operação proibida. **Não deve ser removido** — `docker volume prune` é risco **R-D1** herdado da M2.10-E.

### 5.6 Ambiente descartável (GPROS Gráfica) — explicitamente **não** é fonte

O banco `gpros_sanit` no container `gpros_sanit_mysql` **não é origem de dado algum**: foi criado no bootstrap puro do MySQL 8 na M2.10-E, com **0 tabelas** (§14.5). Permanece intacto e fora de qualquer fluxo desta auditoria, exceto como **destino futuro** de restauração (F4, §11).

---

## 6. Container, volume e estado (F1/F2)

### 6.1 Estado do *stack* de origem (`com.docker.compose.project=gpros-crm-base`)

| Container | Imagem | Estado observado |
|---|---|---|
| `gpros_mysql` | `mysql:8.0` | `Exited (137)` há ~3 semanas |
| `gpros_backend` | `gpros-crm-base-backend` | `Exited (0)` há ~3 semanas |
| `gpros_worker` | `gpros-crm-base-worker` | `Exited (0)` há ~3 semanas |
| `gpros_scheduler` | `gpros-crm-base-scheduler` | `Exited (137)` há ~3 semanas |
| `gpros_nginx` | `nginx:alpine` | `Exited (0)` há ~3 semanas |
| `gpros_redis` | `redis:7-alpine` | `Exited (0)` há ~3 semanas |
| `gpros_frontend` | `gpros-crm-base-frontend` | `Exited (137)` há ~3 semanas |

**O *stack* de origem está integralmente parado. Nenhum container foi iniciado, parado ou reiniciado nesta etapa.**

### 6.2 Volumes relevantes (`docker system df -v`)

| Volume | `LINKS` | Tamanho | Criado em | Vínculo |
|---|---|---|---|---|
| **`gpros-crm-base_gpros_mysql_data`** | **1** | **231,9 MB** | 2026-04-18 | **Dados do MySQL legado** — montado em `/var/lib/mysql` por `gpros_mysql` |
| `gpros-crm-base_db_data` | 0 | 215,1 MB | 2026-03-06 | **Órfão** (Compose antigo, serviço `db`) — S5 |
| `gpros-crm-base_gpros_frontend_node_modules` | 1 | 517,0 MB | — | `node_modules` do frontend (não é dado) |
| `gpros-crm-base_gpros_frontend_next` | 1 | 315,7 MB | — | artefatos `.next` (não é dado) |
| `gpros_sanit_mysql_data` | 1 | 210,3 MB | 2026-10-12 | **Ambiente descartável (M2.10-E)** — preservado |

> **Comparativo metodológico:** a instância MySQL 8 **recém-criada e vazia** do ambiente descartável ocupa **210,3 MB**. Logo, a diferença de ~21,6 MB entre ela e o volume legado **não autoriza** nenhuma conclusão sobre quantidade de dados: o consumo inclui `ibdata`, `redo`, `undo`, dicionário e *binlogs*. Ver R-F8.

### 6.3 Rede

| Item | Origem (`gpros-crm-base_gpros_network`) | Descartável (`gpros_sanit_network`) |
|---|---|---|
| Driver | `bridge` | `bridge` |
| `Internal` | **`false`** (padrão) | **`true`** |
| Containers | 0 em execução | 1 (o MySQL sanit) |

**Nenhum compartilhamento de rede** entre a origem e o ambiente descartável, e o ambiente descartável **não publica portas** → não há caminho de comunicação entre eles (R-F9).

---

## 7. Inventário dos dumps históricos (F1) e metadados

### 7.1 Dump do projeto de origem — o único existente

| Metadado | Valor |
|---|---|
| Caminho | `gpros-crm-base/database/crm_db_dump_20260603_121142.sql` |
| Tamanho | **188.444 bytes** (≈184 KB) |
| Linhas | **1.971** |
| Modificação (`mtime`) | **2026-06-03 12:11** (local) |
| Cabeçalho (`mysqldump`) | `-- MySQL dump 10.13  Distrib 8.0.46, for Linux (aarch64)` |
| Origem declarada | `-- Host: localhost    Database: **gpros**` |
| Versão do servidor | `-- Server version **8.0.46**` |
| Rodapé | `-- Dump completed on **2026-06-03 15:11:43**` (UTC) |
| Tabelas (`CREATE TABLE`) | **47** |
| Comandos `INSERT INTO` | **27**, distribuídos em **25** tabelas distintas |
| Estimativa de tuplas | **≈1.046** (27 comandos + 1.019 separadores de tupla) — **aproximada** |
| Migrations registradas | **67** — de `2026_04_22_160000_create_companies_table` a **`2026_05_25_171800_create_scale_types_table`** |
| Versionado no Git? | **SIM** — `git ls-files database/` retorna o arquivo; o `.gitignore` da origem **não** ignora `/database/` (R-F3) |
| Ferramenta geradora | `scripts/dump_database.sh` → `docker compose exec -T mysql mysqldump --add-drop-database --add-drop-table --comments --complete-insert --routines --triggers --events --hex-blob --single-transaction --order-by-primary --default-character-set=utf8mb4` |

> **Fidelidade:** o dump foi gerado **de dentro do container `gpros_mysql`** (script), foi criado no mesmo minuto do `mtime` do arquivo (12:11) e concluído às 15:11:43 UTC (12:11 local, UTC−3) — coerência temporal total. **O dump é, com alta confiança, um snapshot do banco `gpros` do volume `gpros-crm-base_gpros_mysql_data` em 03/06/2026.**

### 7.2 Outros dumps encontrados no workspace — **fora do escopo**

| Arquivo | Tamanho | Data | Banco/servidor | Pertence a |
|---|---|---|---|---|
| `05-data/db-backups/mysql/comercial/RC/rc_wwgepr_crm_antigo.sql` | 15.794.256 B | 2026-03-19 | `wwgepr_crm_antigo` / MySQL **5.7.44** (x86_64) | outro produto/cliente (`rc`) |
| `gpros-validador_mailing/dump-gproscom_interno-202604131704.sql` | 31.235.965 B | 2026-04-13 | `gproscom_interno` | outro produto |
| `gpros-webserver/gpros_hub_api/dumps/*.sql(.gz)` | 7.265 B / 1.679 B | 2026-06-17 | `gpros_hub_api` | outro produto |

**Nenhum desses é dump do `gpros-crm-base`** e **nenhum foi aberto além do cabeçalho estritamente necessário à identificação** (nos casos em que foi comparado). Ficam registrados apenas para demonstrar que a varredura foi exaustiva dentro de `02-products` e `05-data`.

---

## 8. Estruturas identificadas e limitações da auditoria (F3)

### 8.1 O que **foi** auditado (estrutura do dump, sem registro comercial)

As **47 tabelas** do snapshot de 03/06/2026, agrupadas por domínio inferido do nome (nenhum registro foi lido):

| Domínio | Tabelas |
|---|---|
| Identidade/autorização | `users`, `user_company_access`, `companies`, `company_module_settings`, `company_documents`, `roles`, `groups`, `group_module_permissions`, `group_template_permissions`, `group_templates`, `modules`, `personal_access_tokens`, `audit_log` |
| Comercial / cadastro | `clients`, `client_addresses`, `client_contacts`, `client_groups`, `client_segments`, `plans`, `available_services`, `services` |
| Comercial / proposta | `client_proposals`, `client_proposal_items`, `contracts`, `contract_services` |
| Facilities / operacional (legado, em remoção no GPROS Gráfica) | `work_sites`, `work_scales`, `work_scale_allocations`, `schedules`, `schedule_entries`, `schedule_assignments`, `site_shifts`, `site_base_journeys`, `shift_types`, `scale_types`, `employees`, `employee_assignments`, `occurrences`, `occurrence_actions`, `implantations`, `posts`, `post_supervisors`, `supervisors`, `time_events` |
| Plataforma Laravel | `migrations`, `cache`, `cache_locks` |

**Tabelas ausentes no snapshot e presentes no código atual (após 03/06):** `client_occurrences` (07/2026), `operational_implantations` + `implantation_areas` + `implantation_tasks` + `implantation_history` (09/2026) e eventuais alterações estruturais de `contracts`/`contract_services` (08–09/2026).

**Tabelas de framework ausentes:** `sessions`, `jobs`, `failed_jobs`, `password_reset_tokens` (confirmado por varredura: `CREATE TABLE` = 0 para cada).

### 8.2 Defasagem entre o dump e o código atual (evidência objetiva)

| Métrica | Valor |
|---|---|
| Migrations no repositório da origem (`backend/database/migrations`) | **87** |
| Migrations no repositório do GPROS Gráfica | **87** (mesmo conjunto) |
| Migrations **aplicadas** no snapshot (registro da tabela `migrations` no dump) | **67** |
| Migrations do repositório **posteriores** ao snapshot (`> 2026_05_25`) | **20** |

**As 20 migrations não contempladas pelo dump:**

`2026_06_08_185558_add_parent_and_status_to_client_proposals` · `2026_07_10_160000_rename_contracts_module_to_proposals` · `2026_07_10_170000_add_closed_at_to_client_proposals` · `2026_07_10_182000_add_client_links_to_contracts_table` · `2026_07_10_193000_expand_contract_services_for_client_contracts` · `2026_07_10_194000_add_contract_category_and_linked_company_to_contracts` · `2026_07_15_000001_align_clients_commercial_flow` · `2026_07_15_000002_create_client_occurrences_table` · `2026_08_10_000001_add_work_site_id_to_client_occurrences_table` · `2026_08_14_120000_expand_contracts_for_work_site_contracts` · `2026_08_14_120100_expand_contract_services_for_work_site_contracts` · `2026_08_14_130000_make_role_id_nullable_on_contract_services` · `2026_08_14_131000_make_unit_and_total_value_nullable_on_contract_services` · `2026_09_04_120000_normalize_contract_status_case` · `2026_09_04_130000_add_closing_fields_to_contracts_table` · `2026_09_15_090000_add_company_id_id_unique_to_contracts_table` · `2026_09_15_090100_create_operational_implantations_table` · `2026_09_15_090200_create_implantation_areas_table` · `2026_09_15_090300_create_implantation_tasks_table` · `2026_09_15_090400_create_implantation_history_table`

> **Consequência prática:** uma restauração **só** do dump produzirá schema **defasado em 20 migrations** em relação ao código atual — condição já mapeada como risco **R-12** na M2.10-B ("falsa sensação de *schema* correto").

### 8.3 Observação técnica (não bloqueante) — `SESSION_DRIVER=database` sem tabela `sessions`

O `backend/.env` define `SESSION_DRIVER=database` e `config/session.php` usa `table => 'sessions'`, mas **nenhuma migration do repositório cria a tabela `sessions`** (0 correspondências em `backend/database/migrations/`) e ela **não existe** no snapshot. Interpretação provável (**hipótese**, não confirmada): a aplicação é API com tokens (Sanctum, via `personal_access_tokens`, presente) e o `log`/`cache` em banco; sessão PHP pode nunca ser exercitada. **Recomendação:** validar na futura restauração se há erro `Base table or view not found: sessions` em qualquer fluxo — registro em D-F5.

### 8.4 O que **não** pôde ser auditado (limitação estrutural)

- `SELECT @@version`, `SHOW DATABASES`, `SHOW TABLES`, `information_schema.{tables,columns,key_column_usage}` **da instância legada** — exigiriam o serviço **em execução**; iniciá-lo é **proibido** (§3 da SPEC) → **STOP §6.1 acionado** (§13).
- **Contagens reais de linhas**, índices, *constraints*, `AUTO_INCREMENT`, rotinas/triggers/eventos e *charset* por tabela **do estado atual** do volume — inacessíveis (§9.2).
- Qualquer verificação do **volume órfão `db_data`** — inacessível.

**Limitação declarada, conforme SPEC §5 ("origem identificada ou incerteza explicitamente documentada"):** a **identidade da instância** está determinada com evidência forte (S1/S2/S4 convergentes). A **auditoria estrutural do estado corrente** está **incompleta por impedimento legal** da SPEC — não por falha de execução. A estrutura auditada (S3) é um snapshot **documentado e datado**, não o estado final.

---

## 9. Limitações técnicas da auditoria

### 9.1 Por que o estado corrente não é verificável sem operação proibida

Para ler tabelas/versão do legado seria necessário **um destes caminhos — todos proibidos** pela SPEC §3:

| Caminho | Status |
|---|---|
| Iniciar `gpros_mysql` (ou o serviço `mysql` do Compose de origem) | ❌ proibido (iniciar containers) |
| `docker exec` no container parado | ❌ proibido |
| Montar o volume em container auxiliar (`alpine`/`mysql`) | ❌ proibido (montar volumes em containers auxiliares) |
| `mysqldump`/`mysqlpump`/exportação | ❌ proibido |
| Rodar servidor MySQL alternativo apontando para o volume | ❌ proibido (equivalente a montar volume) |

### 9.2 O volume InnoDB é opaco ao host macOS (verificação executada)

```
$ ls -ld /var/lib/docker/volumes/gpros-crm-base_gpros_mysql_data/_data
ls: /var/lib/docker/volumes/gpros-crm-base_gpros_mysql_data/_data: No such file or directory
```

O `Mountpoint` reportado pelo Docker (`/var/lib/docker/volumes/…`) existe **dentro da VM Linux do Docker Desktop**, não no sistema de arquivos do macOS. Portanto **não há** caminho de auditoria a nível de arquivo (`.ibd`, `ibdata1`) pelo host — o que reforça que a auditoria estática é limitada ao **dump** (§7.1) e aos **metadados** (§6).

### 9.3 Consequência para o critério de aceite

| Critério (SPEC §5) | Situação |
|---|---|
| Origem do banco identificada **ou** incerteza explicitamente documentada | ✅ **Ambos**: instância identificada (S1=S2=S4) **e** incertezas residuais documentadas (conteúdo do volume, volume órfão `db_data`) |
| Evidências suficientes para distinguir configuração, volume e dumps | ✅ §5 e §7 |
| Nenhum dado comercial consultado | ✅ §3, §14.7 |
| Nenhum banco ou container alterado | ✅ §15 |
| Ambiente descartável preservado | ✅ §14.5 |
| Procedimento futuro de backup documentado | ✅ §11 |
| Nenhum commit ou push realizado | ✅ §15.3 |

---

## 10. Riscos de perda ou inconsistência de dados

| # | Risco | Prob. | Impacto | Mitigação / Observação |
|---|---|---|---|---|
| **R-F1** | **Não existe backup verificado do estado final do banco.** O único dump é de **03/06/2026**; o banco rodou até **17/09/2026**. Dados/estado de jun–set podem existir **apenas** no volume `gpros-crm-base_gpros_mysql_data` | Alta | **Crítico** | Prioridade máxima de decisão (**D-F1**): autorizar backup do volume **antes** de qualquer saneamento. Fecha a pendência **D-B3** |
| **R-F2** | Política `restart: unless-stopped` no serviço `mysql` da origem: um reinício do daemon Docker pode **reativar o MySQL legado** e publicar a porta `3306` sem autorização explícita | Baixa | **Alto** | Confirmar `docker ps` **antes** de qualquer etapa futura; se o container subir por acidente, **não** executar `down -v`; parar apenas com `docker stop gpros_mysql` (sem remover volume) e registrar |
| **R-F3** | **Dump com dados versionado no Git** da origem (`database/crm_db_dump_20260603_121142.sql`; `.gitignore` não ignora `/database/`) | Alta | **Alto** | O GPROS Gráfica **já mitiga** (`.gitignore` linha 80: `/database/`). Para a origem: decisão da Gerência (**D-F4**) — remover do versionamento em tarefa própria |
| **R-F4** | **Senhas em texto claro** em `docker-compose.yml` e `scripts/dump_database.sh` da origem (já registrado na T1 §"Segredos em claro") | Alta | **Alto** | **Não executar** os scripts legados; saneamento de credenciais da origem é tarefa própria, fora do escopo desta SPEC |
| **R-F5** | **Dois volumes MySQL do mesmo projeto lógico** (`db_data` órfão × `gpros_mysql_data` em uso) → risco de inspecionar/backupear o **volume errado** | Média | **Alto** | Backup **somente** do volume `gpros-crm-base_gpros_mysql_data`, validado por rótulo `com.docker.compose.volume=gpros_mysql_data` (**D-F2/D-F3**) |
| **R-F6** | Volume InnoDB **não auditável** pelo host (VM do Docker Desktop) — §9.2 | Certa | Médio | Auditoria estática por dump + metadados; estado corrente só após autorização (D-F1) |
| **R-F7** | **Defasagem de 20 migrations** entre dump (67) e código (87) → restaurar só o dump gera schema divergente | Alta | Médio | Recompor com `php artisan migrate` **na cópia descartável**, após autorização — e não no original (R-12) |
| **R-F8** | Interpretar **tamanho de volume** como volume de dados (231,9 MB vs. instância vazia de 210,3 MB) | Média | Médio | Só contagens reais (após autorização) comprovam conteúdo; tamanho inclui `ibdata`/`redo`/`undo`/*binlogs* |
| **R-F9** | **Colisão de instâncias/porta 3306** (risco **R-1** herdado): origem publica `3306:3306`; o ambiente descartável não publica nada | Baixa hoje | Alto se a origem subir | Não coexistir: o sanit tem nomes próprios (`gpros_sanit_*`) e rede `internal`; nunca executar Compose do GPROS Gráfica na raiz da origem |
| **R-F10** | `scripts/implantar_no_mac_m1.sh` executa **`docker compose down -v`** (risco **R-2** herdado) — apagaria o volume MySQL do projeto em que for executado | Média | **Crítico** | **Proibido executar**; referência apenas documental |
| **R-F11** | Copiar dados reais (comerciais/pessoais/financeiros) para o ambiente descartável **sem sanitização** | Média | **Alto** | O ambiente descartável só recebe dados após o **plano de saneamento** autorizado (M2.10-A); importação direta é proibida nesta fase |

---

## 11. Plano recomendado para backup futuro (F4) — **não executado**

> Esta seção é **propositiva**. Nenhum item foi executado. Qualquer execução exige **nova autorização** da Gerência (SPEC §1: "não autoriza backup, restauração, importação ou migração").

### 11.1 Fonte recomendada

**Recomendação: o volume `gpros-crm-base_gpros_mysql_data`** (S2/S4), por ser a instância **efetivamente usada na última execução** e a única que pode conter dados posteriores a 03/06/2026.

| Opção | Fonte | Precisa iniciar serviço? | Avaliação |
|---|---|---|---|
| **A (recomendada)** | Volume `gpros-crm-base_gpros_mysql_data`, via `mysqldump` **dentro** do MySQL da origem | **SIM** — exige subir **apenas** o serviço `mysql` do projeto `gpros-crm-base` | Único caminho que captura o **estado final**; dump lógico, consistente (`--single-transaction`) e restaurável |
| **B** | Dump existente `crm_db_dump_20260603_121142.sql` | Não | **Insuficiente**: defasado em ≈3,5 meses e em 20 migrations (R-F1/R-F7) — serve apenas como linha de base histórica |
| **C** | Cópia dos arquivos do volume (container auxiliar / `tar` do `_data`) | Sim, em outra forma | **Proibida pela SPEC** (montar volumes em containers auxiliares) e **não consistente** sem `FLUSH TABLES WITH READ LOCK` |

### 11.2 Dependências e riscos da execução do backup (Opção A)

| Item | Detalhe |
|---|---|
| **Dependência crítica** | Iniciar o container `gpros_mysql` = acionar o **STOP §6.1** da SPEC ("necessário iniciar o banco legado") → só pode ocorrer com **autorização específica e por escrito** |
| Porta | O Compose publica `3306:3306` → durante o backup a porta fica exposta no host; confirmar ausência de conflito e não expor além do host |
| `healthcheck` | **Inexistente** (D-B5): **não** usar o loop de `implantar_no_mac_m1.sh`/`dump_database.sh` baseado em `State.Health.Status`; usar *readiness* real (`mysqladmin ping` dentro do container, ou `SELECT 1` via `docker exec`) |
| Volume correto | Confirmar, antes, `docker inspect gpros_mysql` → montagem de `gpros-crm-base_gpros_mysql_data` (proteção contra R-F5) |
| Proibições absolutas | **Nunca** `docker compose down -v` (R-F10/R-D2), **nunca** `docker volume prune` (R-D1), **nunca** executar os scripts legados (senha em claro, R-F4) |
| Estado final | Ao terminar, **parar o container** (`docker stop gpros_mysql`) para devolver o ambiente ao estado observado nesta auditoria (`exited`) |
| Concorrência | Garantir que nenhum outro projeto use a mesma porta/base durante a janela; o ambiente descartável pode permanecer ativo (rede `internal`, sem portas) |

### 11.3 Procedimento proposto (somente após autorização — **não executar agora**)

1. **Verificação prévia:** `docker ps -a` (garantir que `gpros_mysql` está parado e nenhum outro MySQL publica `3306`); registrar o estado.
2. **Subida mínima e explícita:** `docker compose -p gpros-crm-base up -d --no-deps mysql` (na raiz **da origem**) — **um único serviço**, sem `build`, sem `--force-recreate`.
3. **Prontidão real:** laço com `docker exec gpros_mysql mysqladmin ping` (ou `mysql -e "SELECT 1"`) até sucesso — **não** depender de `healthcheck` inexistente.
4. **Dump consistente:**
   `docker compose -p gpros-crm-base exec -T mysql mysqldump -u<user> -p "<base>" --single-transaction --routines --triggers --events --hex-blob --default-character-set=utf8mb4 --set-gtid-purged=OFF --complete-insert > <arquivo>` — credencial **sem** aparecer em `ps` (preferir `--defaults-extra-file`/`MYSQL_PWD` dentro do container).
5. **Verificação imediata:** tamanho > 0; `head`/`tail` do arquivo (`Dump completed on …`); contagem de `CREATE TABLE`; contagem de linhas por tabela.
6. **Integridade:** gerar `shasum -a 256`; registrar tamanho, data/hora UTC, containers/volumes envolvidos e o commit do repositório da origem (`a08c2a6`).
7. **Retorno ao estado inicial:** `docker stop gpros_mysql`; conferir `docker ps -a` e `docker volume ls` **inalterados** (mesmos 33/30/63 recursos globais do baseline M2.10-E).
8. **Registro:** novo documento `m2_10_g_*.md` com a execução, hashes e contagens — **sem** dados de conteúdo.

### 11.4 Local seguro de armazenamento (proposto)

| Requisito | Definição |
|---|---|
| **Fora do repositório** | **Nunca** em `gpros-crm-base/` nem em `gpros-grafica/` (R-F3). Área recomendada, já usada pelo workspace: `/Volumes/MACWORK/gpros-workspace/05-data/db-backups/mysql/gpros/` (diretório a criar) |
| Permissões | `chmod 700` no diretório e `chmod 600` no arquivo (mesmo padrão adotado para `$HOME/.config/gpros-grafica-sanit/env.mysql` na M2.10-E) |
| Nomeação | `gpros-crm-base_<YYYYMMDD_HHMMSS>.sql` + `.sha256` + arquivo de manifesto (`.md`/`.txt`) com contagens e *commit* |
| Redundância | Cópia secundária em mídia/volume distinto (decisão da Gerência), mantida **≥ 1 ciclo de release** após a validação final (PD-8 da M2.10-A) |
| Nunca | Enviar a repositório Git, anexo de e-mail, armazenamento público ou pasta compartilhada sem criptografia |

### 11.5 Estratégia de validação de integridade (proposta)

| Nível | Verificação |
|---|---|
| 1 — Artefato | `shasum -a 256`, tamanho, presença de `-- Dump completed on` no rodapé, ausência de truncamento |
| 2 — Estrutura | Contagem de `CREATE TABLE` **deve** bater com o catálogo de origem (`information_schema.tables` da própria instância baixada, sem imprimir dados) |
| 3 — Contagens (sem conteúdo) | Por tabela: `SELECT COUNT(*)` na origem × no destino (após restauração), comparando apenas **números** |
| 4 — Opcional | `CHECKSUM TABLE` (mais lento; útil para tabelas críticas como `clients`, `contracts`) |
| 5 — Amostragem proibida | **Não** inspecionar registros reais; a validação usa **contagens e metadados**, não conteúdo (respeita a SPEC) |
| 6 — Ensaio de restauração | Executar **primeiro** no ambiente descartável (`gpros_sanit`), conforme §8.3/§B2 da M2.10-A ("ensaio antes da F3") |

### 11.6 Requisitos para uma futura restauração no ambiente descartável

1. **Autorização explícita** (importação não é autorizada por esta SPEC).
2. Ambiente descartável **pré-existente e vazio**, rede `internal`, sem portas publicadas (estado atual — M2.10-E).
3. **Credenciais exclusivas** do sanit já existentes (`$HOME/.config/gpros-grafica-sanit/env.mysql`, `700`/`600`, R-E1).
4. Restauração no banco `gpros_sanit` — **nunca** em `gpros`.
5. Após importar: prever as **20 migrations** faltantes (R-F7) **e** o saneamento aprovado na M2.10-A (remoção de Facilities/`work_sites`, dados de módulos), **antes** de qualquer uso pela aplicação do GPROS Gráfica.
6. Validar a observação de `sessions` (§8.3) durante o ensaio.
7. Registrar tudo em documento próprio (contagens, hashes, desvios), **sem** dados de conteúdo.
8. **Não** importar dados comerciais para fora do ambiente descartável; **não** conectar o ambiente descartável a nenhum outro banco.

### 11.7 Backup do próprio arquivo de credenciais do sanit (pendência herdada)

O risco **R-E1** da M2.10-E permanece: a senha de `root` do `gpros_sanit_mysql` existe **apenas** em `$HOME/.config/gpros-grafica-sanit/env.mysql`. Recomenda-se incluir esse arquivo na **mesma política de backup** acima (cofre/mídia separada), por decisão da Gerência (**D-F6**).

---

## 12. Pendências que exigem decisão da Gerência

| # | Pendência | Origem | Prioridade |
|---|---|---|---|
| **D-F1** | **Autorizar (ou recusar) o backup do banco legado (Opção A, §11.3)** — único caminho para preservar o estado final. Sem autorização, **não há como garantir** que dados de jun–set/2026 sejam recuperáveis (R-F1) | Nova (STOP §6.1) | **Máxima** |
| **D-F2** | **Confirmar que `gpros-crm-base` (volume `gpros-crm-base_gpros_mysql_data`) é a origem oficial** para o saneamento do GPROS Gráfica. Evidência forte de identidade (S1=S2=S4), mas a "oficialidade" é decisão de negócio | Fecha **D-B2** | Alta |
| **D-F3** | **Destino do volume órfão `gpros-crm-base_db_data` (215,1 MB)**: preservar como está (recomendado), investigar depois ou descartar. **Não remover sem decisão** (`volume prune` = R-D1) | Nova (S5) | Alta |
| **D-F4** | **Tratamento do dump versionado no Git da origem** (R-F3) e do **saneamento das senhas em claro** do repositório da origem (R-F4) — tarefas próprias, fora desta SPEC | R-F3/R-F4 | Alta |
| **D-F5** | **Validar a ausência da tabela `sessions`** (§8.3) e o `healthcheck` ausente do serviço `mysql` (**D-B5**) na futura janela de trabalho | Nova + D-B5 | Média |
| **D-F6** | **Backup seguro do arquivo de credenciais** do ambiente descartável (**R-E1**) — ainda pendente da M2.10-E | Herdada | Média |
| **D-F7** | **Decisão sobre a exportação obrigatória `work_sites` (F2P, PD-1/O-1)**: depende do backup e do plano de saneamento da M2.10-A | Herdada | Média |

**Pendências fechadas por esta auditoria:**

| Pendência (M2.10-B) | Situação agora |
|---|---|
| **D-B1** — estado real do Docker não verificado / qual volume MySQL está em uso | ✅ **FECHADA** — volume em uso: `gpros-crm-base_gpros_mysql_data` (rótulo + montagem); estado real dos 7 containers registrado (§6.1) |
| **D-B2** — instância alvo oficial indefinida | 🟡 **Identidade técnica determinada** (§5); confirmação de negócio em **D-F2** |
| **D-B3** — sem backup verificado do banco real | 🟡 **Diagnóstico concluído** (§7/§10); execução do backup depende de **D-F1** |
| **D-B5** — `docker-compose.yml` sem `healthcheck` | ✅ **CONFIRMADO** na origem (`Healthcheck=AUSENTE`) — correção é tarefa própria (§11.2) |

---

## 13. Análise dos STOPs obrigatórios (SPEC §6)

| # | Condição de STOP | Ocorreu? | Ponto exato / tratamento |
|---|---|---|---|
| 1 | **For necessário iniciar o banco legado** | ⚠️ **ACIONADO** | Para completar **F3** (consultas `information_schema` no estado corrente) e para **executar** **F4** seria obrigatório subir `gpros_mysql`. **Ponto exato:** ao concluir que a instância legada está `exited` e que toda leitura viva exige `up`/`exec`/montagem de volume. **Ação:** **nada foi iniciado**; a auditoria foi **rebaixada para estática** (§8/§9) e a decisão foi levada à Gerência (**D-F1**) |
| 2 | **Houver dúvida sobre qual banco é a origem correta** | 🟡 **PARCIAL** | A **identidade técnica** está determinada e convergente (S1=S2=S4 — §5). Subsiste **ambiguidade documentada** sobre o volume órfão `db_data` (S5) e sobre a "oficialidade" de negócio → **D-F2/D-F3**, sem bloquear a identificação |
| 3 | **O acesso exigir exposição de credenciais** | ❌ Não ocorreu | Nenhuma conexão foi tentada; senhas foram redigidas na coleta (§3). Nenhum valor sensível consta neste relatório |
| 4 | **A inspeção apresentar risco para outro projeto** | ❌ Não ocorreu | Todos os comandos foram **somente leitura** (`inspect`, `ps -a`, `volume inspect`, `system df -v`, `ls`, `find`, `grep`, `sed -n`). Nenhum container/rede/volume foi tocado (§15) |
| 5 | **A identificação depender de operações de escrita** | ⚠️ **ACIONADO (para o estado corrente)** | O estado corrente do volume só é legível com operações proibidas (§9.1). **Decisão:** não executar; **identificação limitada ao que é comprovável sem escrita** (dados). Registrado como limitação declarada (§8.4/§9.3) |
| 6 | **For necessário acessar produção** | ❌ Não ocorreu | Nenhum acesso a VPS/produção; todo o escopo restringiu-se ao host local (`02-products`, `05-data`) |

**Registro de STOP (conforme exigido):** *"A auditoria estrutural do estado corrente do banco legado (F3) e a execução de qualquer backup (F4) exigiriam iniciar o serviço MySQL da origem — condição de STOP nº 1 e nº 5 da SPEC §6. Nenhuma dessas operações foi executada. Entrego a auditoria no limite do que é verificável sem escrita e solicito decisão (D-F1)."*

---

## 14. Evidências das verificações executadas

> Todos os comandos abaixo são **somente leitura**. Nenhuma saída contém valor de senha (redigido por `sed`/`case` na própria coleta) nem registro comercial.

### 14.1 Identidade do container legado

```
$ docker inspect gpros_mysql --format 'Image={{.Config.Image}} State={{.State.Status}} ExitCode={{.State.ExitCode}}'
Image=mysql:8.0 State=exited ExitCode=137
ImageId=sha256:7dcddc01f13bab2f15cde676d44d01f61fc9f99fe7785e86196dfc07d358ae2b
Created=2026-09-11T16:45:25Z  StartedAt=2026-09-14T19:17:22Z  FinishedAt=2026-09-17T12:58:33Z  OOMKilled=false
Restart=unless-stopped  PortBindings={"3306/tcp":[{"HostIp":"","HostPort":"3306"}]}  Healthcheck=AUSENTE
MYSQL_DATABASE=gpros   MYSQL_USER=gpros   MYSQL_PASSWORD=<REDACTED>   MYSQL_ROOT_PASSWORD=<REDACTED>
volume|gpros-crm-base_gpros_mysql_data|/var/lib/docker/volumes/gpros-crm-base_gpros_mysql_data/_data|/var/lib/mysql|rw=true
networks: gpros-crm-base_gpros_network
labels: com.docker.compose.project=gpros-crm-base · .service=mysql · .version=5.0.2 ·
        .project.config_files=/Volumes/…/gpros-crm-base/docker-compose.yml
```

### 14.2 Volumes (tamanho, criação, rótulos)

```
$ docker system df -v | sed -n '/VOLUME NAME/,$p' | grep -E 'VOLUME NAME|gpros'
VOLUME NAME                                     LINKS    SIZE
gpros-crm-base_db_data                          0        215.1MB
gpros-crm-base_gpros_mysql_data                 1        231.9MB
gpros_sanit_mysql_data                          1        210.3MB

$ docker volume inspect gpros-crm-base_gpros_mysql_data --format 'CreatedAt={{.CreatedAt}}'
CreatedAt=2026-04-18T21:07:06Z
$ docker volume inspect gpros-crm-base_db_data --format 'CreatedAt={{.CreatedAt}} Labels={{json .Labels}}'
CreatedAt=2026-03-06T07:35:34Z Labels={"com.docker.compose.project":"gpros-crm-base","com.docker.compose.volume":"db_data",…}
$ docker ps -a --filter volume=gpros-crm-base_db_data --format '{{.Names}}'   # vazio ⇒ órfão
```

### 14.3 Estado do *stack* de origem

```
$ docker ps -a --filter label=com.docker.compose.project=gpros-crm-base --format '{{.Names}}|{{.Status}}'
gpros_nginx|Exited (0) 3 weeks ago        gpros_scheduler|Exited (137) 3 weeks ago
gpros_backend|Exited (0) 3 weeks ago      gpros_worker|Exited (0) 3 weeks ago
gpros_redis|Exited (0) 3 weeks ago        gpros_mysql|Exited (137) 3 weeks ago
gpros_frontend|Exited (137) 3 weeks ago
```

### 14.4 Configuração (origem)

```
$ sed -E '/PASS|SECRET|TOKEN|_KEY/ s/([:=]).*$/\1 <REDACTED>/' gpros-crm-base/docker-compose.yml
  mysql:
    image: mysql:8.0
    container_name: gpros_mysql
    environment:  MYSQL_ROOT_PASSWORD: <REDACTED>  MYSQL_DATABASE: gpros  MYSQL_USER: gpros  MYSQL_PASSWORD: <REDACTED>
    ports: ["3306:3306"]      volumes: [gpros_mysql_data:/var/lib/mysql]      networks: [gpros_network]
  (sem chave healthcheck)

$ grep -vE '^\s*(#|$)' gpros-crm-base/backend/.env | redact
DB_CONNECTION=mysql   DB_HOST=mysql   DB_PORT=3306   DB_DATABASE=gpros   DB_USERNAME=gpros   DB_PASSWORD=<REDACTED>
SESSION_DRIVER=database   CACHE_STORE=database   QUEUE_CONNECTION=redis
```

### 14.5 Dump — metadados (sem registros comerciais)

```
-- MySQL dump 10.13  Distrib 8.0.46, for Linux (aarch64)
-- Host: localhost    Database: gpros
-- Server version  8.0.46
                                                   (… 47 × "CREATE TABLE `…`" …)
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;          (… 27 × "INSERT INTO `…`" …)
-- Dump completed on 2026-06-03 15:11:43

$ ls -la gpros-crm-base/database/crm_db_dump_20260603_121142.sql
-rw-r--r-- 188444 jun 3 12:11 crm_db_dump_20260603_121142.sql
$ grep -cE '^CREATE TABLE `' <dump>   → 47
$ grep -cE '^INSERT INTO'   <dump>   → 27
$ grep -oE '[0-9]{4}_[0-9]{2}_[0-9]{2}_[0-9]{6}_[a-zA-Z_]+' <dump> | sort -u | wc -l → 67
   última registrada: 2026_05_25_171800_create_scale_types_table
$ git -C gpros-crm-base ls-files database/ → database/crm_db_dump_20260603_121142.sql   (versionado)
$ ls backend/database/migrations | wc -l → 87 ;  filtro '> 2026_05_25' → 20
```

### 14.6 Estrutura / código de origem

```
$ ls gpros-crm-base/backend/database/migrations | wc -l → 87   (gpros-grafica: 87 — mesmo conjunto)
$ ls gpros-crm-base/backend/database/seeders | wc -l → 18 (+ DatabaseSeeder.php)
$ grep -rln "'sessions'" gpros-crm-base/backend/database/migrations/ → (vazio)
$ grep -cE '^CREATE TABLE `(sessions|jobs|failed_jobs|password_reset_tokens)`' <dump> → 0 0 0 0
```

### 14.7 Confirmação de que **nenhum dado comercial** foi consultado

Nenhum `SELECT` de conteúdo, nenhum `INSERT` lido, nenhum `.ibd`, nenhuma exportação. As únicas leituras de conteúdo do dump foram: **cabeçalho/rodapé** (`mysqldump`), **nomes de tabela** (`CREATE TABLE`), **contagens** (`INSERT`/separadores) e **nomes de migrations** (metadado de schema). Nenhum registro de `clients`, `users`, `contracts`, `employees` ou de qualquer outra tabela foi impresso.

### 14.8 Ambiente descartável — preservado (estado final medido)

```
$ docker ps -a --format '…' | grep -i sanit
gpros_sanit_mysql|Up 11 minutes (healthy)|3306/tcp, 33060/tcp
$ docker inspect gpros_sanit_mysql --format 'Health={{.State.Health.Status}} RestartCount={{.RestartCount}} Ports={{json .HostConfig.PortBindings}}'
Health=healthy  RestartCount=0  Ports={}                       ← nenhuma porta publicada
$ docker network inspect gpros_sanit_network --format 'Internal={{.Internal}}'
Internal=true                                                  ← rede exclusiva e interna
$ docker volume inspect gpros_sanit_mysql_data --format 'CreatedAt={{.CreatedAt}}'
CreatedAt=2026-10-12T14:44:18Z                                 ← volume intocado desde a M2.10-E
```

---

## 15. Confirmação de que nenhum recurso foi modificado

### 15.1 Operações proibidas — nenhuma executada

| Proibição (SPEC §3) | Executada? |
|---|---|
| Iniciar, parar ou reiniciar containers | ❌ Nenhuma |
| Alterar redes, volumes ou configurações | ❌ Nenhuma |
| Executar `docker compose up/down` | ❌ Nenhuma |
| `docker exec` em container parado | ❌ Nenhuma |
| Montar volumes em containers auxiliares | ❌ Nenhuma |
| `mysqldump`, `mysqlpump`, exportações | ❌ Nenhuma |
| Copiar dados reais para o ambiente descartável | ❌ Nenhuma |
| Executar migrations ou seeders | ❌ Nenhuma |
| Alterar código funcional | ❌ Nenhuma |
| `git add` / `commit` / `push` | ❌ Nenhuma |
| Acessar produção / VPS | ❌ Nenhuma |

Os únicos comandos Docker utilizados foram de **leitura**: `docker inspect`, `docker ps`/`ps -a`, `docker volume inspect`, `docker volume ls`, `docker network inspect`, `docker network ls`, `docker system df -v`.

### 15.2 Contagens globais inalteradas (baseline M2.10-E)

| Recurso | Baseline (M2.10-E) | Agora | Δ |
|---|---|---|---|
| Containers | 33 | **33** | 0 |
| Redes | 30 | **30** | 0 |
| Volumes | 63 | **63** | 0 |

**Estado da origem inalterado:** os 7 containers do projeto `gpros-crm-base` continuam `exited`; o volume `gpros-crm-base_gpros_mysql_data` mantém o `CreatedAt` original (2026-04-18); o volume órfão `gpros-crm-base_db_data` continua presente.

### 15.3 Repositórios

- **`gpros-grafica`:** `HEAD = f2af7b1` (inalterado); `git status --porcelain` = 9 entradas, **todas** pré-existentes desta linha de trabalho documental (docs `m2_*` + 2 modificados de M2.8/M2.9) — **nenhum arquivo funcional** alterado; **nenhum** `git add`/`commit`/`push`.
- **`gpros-crm-base` (origem):** nenhum arquivo criado, alterado ou removido — apenas leitura (`ls`, `find`, `grep`, `sed -n`, `head`, `tail`, `git ls-files`, `git status`, `git log`).
- **Único artefato criado nesta etapa:** `docs/m2_10_f_auditoria_origem_banco.md` (este documento).

### 15.4 Credenciais do ambiente descartável (R-E1)

```
drwx------  3 douglasjoneslopes  staff     96 Oct 12 11:44  $HOME/.config/gpros-grafica-sanit
-rw-------  1 douglasjoneslopes  staff    287 Oct 12 11:44  $HOME/.config/gpros-grafica-sanit/env.mysql
```

Permissões `700`/`600` preservadas; arquivo **fora do repositório**; conteúdo **não lido** nesta auditoria.

### 15.5 Critérios de aceite (SPEC §5) — veredito

| Critério | Veredito |
|---|---|
| Origem do banco identificada ou incerteza explicitamente documentada | ✅ **Identificada** (S1=S2=S4: base `gpros`, container `gpros_mysql`, volume `gpros-crm-base_gpros_mysql_data`) **+** incertezas documentadas (S5; conteúdo do volume) |
| Evidências suficientes para distinguir configuração, volume e dumps | ✅ §5, §6, §7, §14 |
| Nenhum dado comercial consultado | ✅ §14.7 |
| Nenhum banco ou container alterado | ✅ §15.1–15.3 |
| Ambiente descartável preservado | ✅ §14.8 |
| Procedimento futuro de backup documentado | ✅ §11 |
| Nenhum commit ou push realizado | ✅ §15.3 |

**Veredito final:** ✅ **todos os critérios de aceite atendidos**, com **um STOP registrado** (§13, condições 1 e 5) e **sete decisões** solicitadas à Gerência (§12) — sendo **D-F1 (backup do estado final) a de maior urgência**.

---

## Anexo A — Rastreabilidade com as etapas anteriores

| Etapa | Item herdado | Como a M2.10-F o trata |
|---|---|---|
| M2.10-B | **D-B1** (estado Docker / volume em uso não verificado) | **Fechado** — §5.2 / §14.1 |
| M2.10-B | **D-B2** (instância alvo indefinida) | Identidade técnica determinada; confirmação de negócio em **D-F2** |
| M2.10-B | **D-B3** (sem backup verificado) | Diagnóstico completo (§7/§10); execução condicionada a **D-F1** |
| M2.10-B | **D-B5** (`docker-compose.yml` sem `healthcheck`) | **Confirmado** na origem; contornado no plano de backup (§11.2) |
| M2.10-B | **R-1** (colisão de instâncias) e **R-2** (`down -v`) | Reafirmados como **R-F9** e **R-F10** |
| M2.10-B | **R-12** (schema divergente por migrations) | Quantificado: **67 × 87 ⇒ 20 migrations** de defasagem (§8.2) |
| M2.10-E | **R-D1** (`volume prune`) / **R-D2** (`down -v`) | Reafirmados em §5.5 e §11.2 |
| M2.10-E | **R-E1** (perda do arquivo de credenciais) | Reafirmado; convertido em **D-F6** |
| M2.10-A | **PD-1/O-1** (preservação de `work_sites`) | Dependência registrada; convertido em **D-F7** |
| T1 (origem) | "Segredos em claro no repositório" | Reafirmado como **R-F4**, **sem** reproduzir valores |

---

**Encerrado — aguardando QA da Gerência. Não avançando para backup, restauração ou importação.**
