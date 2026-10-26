# GRAF-SAN-02A — Preparação da remoção definitiva dos módulos funcionais herdados

- **SPEC:** GRAF-SAN-02A — Estado, banco, dependências e plano de remoção (etapa de preparação).
- **Repositório/produto:** GPROS Gráfica — `<repo>`
- **Referência técnica:** `docs/reports/GRAF-SAN-01-relatorio-entrega.md`
- **Data/hora de execução:** 16/10/2026, 12:04–12:30 (-03:00)
- **Natureza da execução:** **somente leitura**. Nenhum código, arquivo, migration, seeder, banco, container, volume, rede, Compose file ou configuração foi criado, alterado, removido, parado ou reiniciado. Nenhum comando de `git add/commit/push/stash/reset/restore` foi executado. Nenhuma migration/seeder/teste foi executado. As consultas ao MySQL foram **exclusivamente de leitura** (`information_schema`, `SELECT COUNT(*)`, `SELECT` de identificação mínima).
- **Único artefato escrito:** este relatório (arquivos temporários auxiliares ficaram em `/tmp`, fora do repositório).
- **Idioma:** português do Brasil (pt-BR).
- **Tratamento de informação sensível:** nenhum valor de senha, `APP_KEY`, token ou hash aparece neste documento. São citados apenas **nomes** de containers, schema, variáveis, volumes, redes, arquivos e constraints. A credencial de banco foi usada **somente dentro do container** (`MYSQL_PWD="$MYSQL_PASSWORD"`, padrão já homologado no healthcheck do Compose), sem qualquer exibição de valor.

---

## 0. Controle do documento — CodeGraph e contingências

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas desta sessão — contingência registrada conforme `AGENTS.md`. Aplicada a **CLI** `codegraph` 1.4.1 (`$(command -v codegraph)`) |
| `codegraph status` | Índice **atualizado**: **296 arquivos / 3.329 nós / 6.070 arestas** (10,65 MB, `node:sqlite` WAL) — indicador final explícito: **`✓ Index is up to date`** |
| `codegraph explore 'App/Modules/Demands/Models/CommercialDemand'` | **Primeira ação de descoberta de código.** 44 símbolos em 5 arquivos; *blast radius*: `CommercialDemand` (**25 chamadores**, incl. `CommercialDemandController`, `StoreCommercialDemandRequest`, `CommercialDemandService`, `frontend/app/(main)/comercial/demandas/page.tsx`; teste `CommercialDemandsTest`), `Module` (16 chamadores), `CommercialDemandService` (2 chamadores), `CommercialDemandController` (1) |

**Ferramentas do CodeGraph utilizadas:** `codegraph_explore` (1 consulta) e `codegraph status` (verificação de atualidade do índice). Leitura direta, `ls`, `stat` e `grep` foram usados **apenas como complemento** para confirmar linhas, mtimes, contagens de arquivos e dependências de banco — nunca como primeira fonte.

**Contingências registradas nesta execução:**

| # | Contingência | Efeito |
|---|---|---|
| C-1 | MCP `mcp__codegraph` indisponível → CLI | Nenhum efeito sobre as conclusões (mesmo motor de índice, indicador de atualidade verificado) |
| C-2 | `codegraph sync` não foi necessário: o próprio `status` retornou `✓ Index is up to date` | Nenhum |
| C-3 | A etapa `A.2` (restauração de verificação de dump) da SPEC **GRAF-INF-P2-A** continua **não executada** (decisão **D-8** daquele relatório) → não há prova de restauração de dump do produto; o plano de proteção desta SPEC depende dela | Registrado como **L-3** (§6) |

---

## 1. Estado do Git e riscos de perda

### 1.1 Estado medido (somente leitura)

| Item | Valor medido |
|---|---|
| Branch local | `main` (única local) |
| Branches remotas rastreadas | `remotes/origin/main` em `f2af7b1` |
| HEAD | `49f17eeb9d9e199e21cdda6cd04bbf7bf89cea25` — "infra(grafica): consolida ambiente Docker definitivo" (Douglas Jones, 16/10/2026 09:46:44 -03) |
| Posição vs. remoto | **2 commits à frente**, **0 atrás** (`git rev-list --left-right --count origin/main...HEAD` = `0  2`) |
| Índice (staging) | **vazio** — `git diff --cached --stat` sem saída |
| Stash | **nenhum** (`git stash list` vazio) |
| Reflog (3 entradas) | `49f17ee` → `06ed875` "feat(nucleo-saas): consolida M2.10–M3.3" → `f2af7b1` "(initial)" |
| Working tree | **6 excluídos (` D`) + 13 modificados (` M`) + 33 não rastreados (`??`) = 52 entradas** |
| Verificação de `.gitignore` | `git check-ignore` em `docs/reports/GRAF-SAN-01-relatorio-entrega.md` → exit **1** (não ignorado) |
| Última alteração de código | **14/10/2026 17:24** (`CoreModuleSeeder.php`); `CommercialDemand.php` 12/10 16:47; `ClientService.php` 14/10 12:01; `demandas/page.tsx` 14/10 10:48 — **nada tocado desde o SAN-01** (relatório SAN-01 gravado em 16/10 12:04) |

**Comparação com o SAN-01:** o SAN-01 mediu 51 entradas (6 `D` + 13 `M` + 32 `??`); na medição desta SPEC são 52 (6 `D` + 13 `M` + 33 `??`, contagem com `git status --porcelain -uall`). A diferença de **+1 não rastreado é o próprio relatório SAN-01** (criado às 12:04). Conjunto de `D`/`M` **idêntico** ao SAN-01, sem regressão. **Após a gravação deste relatório o total passa a 53 entradas (34 `??`)**, sendo o 34º não rastreado exatamente este arquivo (§7.1).

### 1.2 Alterações rastreadas e não rastreadas (classificadas)

**Excluídos (` D`) — existem em `HEAD`, recuperáveis por `git restore` a qualquer momento:**
`backend/app/Models/Contract.php`, `backend/app/Models/ContractService.php`, `backend/app/Modules/Clients/Controllers/ClientContractController.php`, `backend/app/Modules/Clients/Services/ClientContractService.php`, `frontend/app/(main)/comercial/contratos/page.tsx`, `frontend/services/clientContractService.ts`.

**Modificados (` M`) — 13:** `backend/app/Modules/Clients/Routes/api.php`, `backend/app/Modules/Clients/Services/ClientService.php`, `backend/app/Modules/Clients/Services/ProposalService.php`, `backend/app/Modules/Company/Routes/api.php`, `backend/bootstrap/app.php`, `backend/database/seeders/CoreModuleSeeder.php`, `backend/database/seeders/DatabaseSeeder.php`, `backend/database/seeders/GroupTemplateSeeder.php`, `backend/tests/Feature/CoreSaasBootstrapTest.php`, `backend/tests/Unit/CoreContractStructureTest.php`, `frontend/app/(main)/comercial/clientes/[clientId]/page.tsx`, `frontend/components/layout/Sidebar.tsx`, `frontend/services/proposalService.ts`.

**Não rastreados (`??`) — 33, por escopo:**

| Escopo | Qtd | Itens |
|---|---|---|
| **DEMANDAS M4.1 (preservar)** | 11 | `backend/app/Modules/Demands/{Controllers/CommercialDemandController,Models/CommercialDemand,Requests/StoreCommercialDemandRequest,Requests/UpdateCommercialDemandRequest,Routes/api,Services/CommercialDemandService}.php`; `backend/database/migrations-core/2026_10_12_162929_create_commercial_demands_table.php`; `backend/tests/Feature/CommercialDemandsTest.php`; `frontend/app/(main)/comercial/demandas/{page.tsx,DemandasPage.module.css}`; `frontend/services/commercialDemandService.ts` |
| **Núcleo / infraestrutura / testes** | 6 | `backend/app/Http/Middleware/EnsureCompanyAdmin.php`; `backend/database/migrations-core/2026_10_14_172439_remove_contracts_legacy_domain.php`; `backend/tests/Feature/{CompanyServiceAuthorizationTest,DatabaseSeederNeutralizationTest,ClientCreationTest,ContractsLegacyRemovalTest}.php` |
| **Documentos (`docs/reports/`)** | 16 | `GRAF-AUD-01`, `GRAF-AUD-02`, `GRAF-COR-CORE-P1`, `GRAF-COR-R1`, `GRAF-COR-R2-C`, `GRAF-COR-R2-D`, `GRAF-COR-R2`, `GRAF-COR-R3-A`, `GRAF-COR-R3-B`, `GRAF-INF-DEF-01`, `GRAF-INF-DEF-03`, `GRAF-INF-P1`, `GRAF-INF-P2-A`, `GRAF-INF-P2`, `GRAF-SAN-01`, `M4.1` |

> **Constatação crítica de proteção:** **nenhum** dos 33 arquivos não rastreados está em stash, em staging, em `.gitignore`, em commit ou em qualquer cópia de backup. Todo o trabalho novo (M4.1 completo, middleware `company.admin`, 2 migrations-core, 5 testes e 16 relatórios) existe **apenas no disco de trabalho**. As duas migrations-core não rastreadas são especialmente sensíveis: a `remove_contracts_legacy_domain` **já foi aplicada** no banco de desenvolvimento, logo há **estado de banco (60 migrations) sem lastro em commit**. Além disso, o `ClientCreationTest` e a correção `clientsTableHasColumn()` foram escritos **dentro** de código do módulo `Clients`, que é justamente o alvo da remoção (bloqueio B-7 do SAN-01, ainda aberto).

### 1.3 Mecanismos de backup já existentes (verificados, nenhum executado)

| Mecanismo | Evidência | Natureza |
|---|---|---|
| Diretório de backups do produto, **fora do repositório** | `~/.config/gpros-grafica-core/backups/` (permissão `0700`) | Contém `gpros_sanit_full_20261015_130442.sql` + `.sql.sha256` + `.err` (0 bytes) e o snapshot `infra_snapshot_20261015_130442/` — do padrão **GRAF-INF-P2-A** |
| Backups da etapa DEF-02 | `~/.config/gpros-grafica-core/backups/gpros-grafica-def-02/` (19 itens) | Dump `gpros_sanit_pre_def02_20261016_073517.sql` + `.sha256` + `.err`, `destino-contagens.txt`, `origem-contagens.txt`, `origem-tabelas.txt`, `ultimo-dump.txt`, `verify-destino.sql`, logs `up-*.log`, `build.log`, `import.log` |
| Snapshot de rollback do domínio Contratos (R2-D) | `backend/storage/app/legacy-contracts-domain/metadata-snapshot.json` (142 bytes, 15/10 12:23) | Snapshot de metadados em `storage` (não versionado), gerado pela migration `remove_contracts_legacy_domain` |
| Recuperabilidade via Git | os 6 arquivos ` D` **existem em `HEAD`** (`49f17ee`) | `git restore` restaura integralmente |
| Rotina/script versionado de backup | **não existe** — busca textual por `mysqldump`/`backup` em `infrastructure/` e `backend/app/Console` só retorna menções em `infrastructure/dev/README.md` e `infrastructure/sanitization/docker-compose.sanit.yml` | O padrão P2-A é **manual e ad hoc** (scripts em `/tmp/gpros-inf-p2a/`, cf. §8.4 daquele relatório) |
| `.gitignore` | raiz + `infrastructure/{dev,tests,sanitization}/.gitignore` | Ignoram `.env`, `*.log`, `*.sql.gz`, `*.dump`, `*.bak`, `.next`, `vendor`, `node_modules` — **nenhum dos 33 arquivos pendentes é ignorado** |

### 1.4 Riscos de perda identificados

| # | Risco | Severidade | Mitigação necessária (não executada) |
|---|---|---|---|
| R-1 | 33 arquivos não rastreados sem **nenhuma** cópia (incl. M4.1 inteiro + 2 migrations-core + 5 testes + 16 relatórios) | **Alta** | Proteção antes de qualquer remoção (P0.1–P0.3 de §5) |
| R-2 | Banco de desenvolvimento com 60 migrations aplicadas, incluindo uma migration **não versionada** (`remove_contracts_legacy_domain`) → recriar o ambiente perderia o estado atual do banco | **Alta** | `mysqldump` de `gpros_grafica_dev` + `sha256` fora do repositório (P0.1) |
| R-3 | Working tree mistura **4 escopos** (M4.1 / remoção de Contratos R2-D / autorização R3 / 16 relatórios) → um `commit` único impediria reverter só o legado | Média | Consolidação por escopo, em commits separados (P0.2) |
| R-4 | `client_id` **NOT NULL** e populado em `commercial_demands` (§3.5) → remover `clients` sem repontar os vínculos **perde dado** | **Alta** | Guarda de dados obrigatória + decisão de negócio (§4.3, §6) |
| R-5 | Não há prova de **restauração** de nenhum dump do produto (etapa `A.2` do P2-A não executada — decisão **D-8** aberta) | Média | Autorizar `A.2` ou aceitar formalmente o risco de restauração não verificada |
| R-6 | `ClientCreationTest.php` vive dentro do escopo do módulo `Clients` a remover (bloqueio B-7 do SAN-01) | Média | Decidir destino do teste antes da remoção (P1.3) |
| R-7 | Nada foi perdido até aqui: nenhum arquivo `D` sem origem em `HEAD`, nenhum stash oculto, nenhum estado intermediário no índice | — | — |

---

## 2. Banco oficial identificado e evidências

### 2.1 Identificação do banco do ambiente oficial

| Pergunta | Resposta | Evidência |
|---|---|---|
| Qual é o ambiente Docker oficial de desenvolvimento? | Projeto Compose **`gpros-grafica-dev`**, arquivo `infrastructure/dev/docker-compose.dev.yml` (cabeçalho: "INFRAESTRUTURA DOCKER DEFINITIVA DE DESENVOLVIMENTO — SPEC GRAF-INF-DEF-01") | `infrastructure/dev/docker-compose.dev.yml:1-48` (`name: gpros-grafica-dev`) |
| Qual container é o banco? | **`gpros_grafica_dev_mysql`** (`mysql:8.0`) | `docker ps` + `docker inspect` |
| Projeto Compose real do container | `gpros-grafica-dev` | label `com.docker.compose.project` |
| Compose file que o originou | `<repo>/infrastructure/dev/docker-compose.dev.yml` | label `com.docker.compose.project.config_files` |
| Arquivo de segredos usado | `~/.config/gpros-grafica-core/dev/env.dev` (modo `0600`, 2236 bytes, 16/10 07:29) | label `com.docker.compose.project.environment_file` + `ls -l` |
| Schema de aplicação | **`gpros_grafica_dev`** | declarado em `docker-compose.dev.yml:82` (`DB_DATABASE`), `:167` (`MYSQL_DATABASE`), `:168` (`MYSQL_USER`); confirmado por `printenv` no container (`MYSQL_DATABASE=gpros_grafica_dev`, `MYSQL_USER=gpros_grafica_dev`) |
| Volume de dados | **`gpros_grafica_dev_mysql_data`** (nomeado, persistente, exclusivo) | `docker inspect … .Mounts`; `docker-compose.dev.yml:178, 380-390` |
| Rede | **`gpros_grafica_dev_network`** (sub-rede explícita `192.168.66.0/24`) | `docker inspect … .NetworkSettings.Networks`; `docker-compose.dev.yml:351, 365-367` |
| Porta publicada do banco | **nenhuma** (deliberadamente omitida) | `docker-compose.dev.yml:155-159`; `docker ps` sem mapeamento para 3306 |
| Estado do container | `Up (healthy)`, `StartedAt=2026-10-16T10:51:10Z`, `RestartCount=0` | `docker inspect` — **prova de que esta SPEC não iniciou/reiniciou nada** |

### 2.2 Confirmação de exclusividade do schema para o GPROS Gráfica

| Verificação | Resultado |
|---|---|
| Schemas existentes **no servidor** do container do produto | `gpros_grafica_dev`, `mysql`, `performance_schema`, `information_schema`, `sys` — **apenas um schema de aplicação**, pertencente ao produto |
| Volume montado | somente `gpros_grafica_dev_mysql_data` → `/var/lib/mysql` (nenhum bind mount, nenhum volume do CRM base, do `sanit` ou dos testes) |
| Rede do container | somente `gpros_grafica_dev_network` |
| Labels de proveniência no container | `com.gpros.projeto=gpros-grafica`, `com.gpros.ambiente=desenvolvimento`, `com.gpros.etapa=GRAF-INF-DEF-01`, `com.gpros.escopo=desenvolvimento-oficial`, `com.gpros.projeto-compose=gpros-grafica-dev` |
| Bancos de **outros projetos** no host | Existem containers de outro projeto (`interno_web`, `interno_db` — `mysql:5.7`) — **não acessados, não consultados, não tocados**. O servidor MySQL consultado é exclusivamente o do container `gpros_grafica_dev_mysql` |

**Conclusão:** o banco oficial está identificado **com segurança**; não houve e não há risco de acesso a banco de outro projeto. **A condição de STOP "não for possível identificar com segurança o banco oficial" / "houver risco de acesso a outro projeto" NÃO se aplica.**

### 2.3 Ambientes irmãos (não utilizados)

`infrastructure/tests/docker-compose.tests.yml` (projeto `gpros-grafica-tests`, schema `gpros_grafica_tests`) e `infrastructure/sanitization/docker-compose.sanit.yml` (banco descartável) existem e permanecem **independentes e intactos**; nenhum container desses projetos está em execução no momento (`docker ps` mostra apenas `interno_*` e `gpros_grafica_dev_*`). Não foram iniciados, consultados nem alterados.

---

## 3. FKs, tabelas e contagens relevantes

### 3.1 Tabelas e migrations

| Item | Medido |
|---|---|
| Tabelas no schema `gpros_grafica_dev` | **32** |
| Migrations aplicadas (tabela `migrations`) | **60** |
| Arquivos de migration em `backend/database/migrations-core` | **61 entradas** = **60 arquivos `.php` + `README.md`** → **cobertura integral: 60 arquivos = 60 aplicadas**, **sem migration pendente** e **sem registro órfão** (verificado por `comm` entre a lista de arquivos `.php` e a tabela `migrations`, nos **dois sentidos**) |
| `backend/database/migrations` (congelado) | 87 arquivos — não executado, não alterado |
| Tabelas `contract%` | **nenhuma** (`SELECT DISTINCT table_name … LIKE 'contract%'` → vazio) → o domínio Contratos do R2-D está **efetivamente removido do banco** |
| Migrations de contratos ainda registradas em `migrations` | 11 registros (`2026_04_22_160015` … `2026_09_04_130000`) + o registro da remoção `2026_10_14_172439_remove_contracts_legacy_domain` — histerese normal (tabelas dropadas depois; histórico preservado) |
| Conclusão sobre a divergência "61 arquivos × 60 aplicadas" | **não há migration pendente**: a diferença é o `README.md` (documento, não migration) |

### 3.2 FKs realmente existentes envolvendo `clients` (fonte: `information_schema`, banco instalado)

| Tabela | Constraint | Coluna(s) → destino | `ON DELETE` | Efeito sobre `DROP TABLE clients` |
|---|---|---|---|---|
| `clients` | `fk_clients_parent` | `parent_client_id` → `clients(id)` | NO ACTION | auto-referência — remover antes |
| `clients` | `clients_company_id_foreign` | `company_id` → `companies(id)` | NO ACTION | irrelevante (`companies` é núcleo preservado) |
| `clients` | `fk_clients_group_company` | `(company_id, client_group_id)` → `client_groups(company_id, id)` | NO ACTION | **bloqueia** `DROP client_groups` |
| `client_addresses` | `fk_client_addresses_client_company` | `(company_id, client_id)` → `clients(company_id, id)` | **CASCADE** | **bloqueia** |
| `client_contacts` | `fk_client_contacts_client_company` | `(company_id, client_id)` → `clients(company_id, id)` | **CASCADE** | **bloqueia** |
| `client_occurrences` | `client_occurrences_client_id_foreign` | `client_id` → `clients(id)` | NO ACTION (≡ RESTRICT) | **bloqueia** |
| `client_proposals` | `fk_client_proposals_client_company` | `(company_id, client_id)` → `clients(company_id, id)` | NO ACTION (≡ RESTRICT) | **bloqueia** |
| **`commercial_demands`** | **`commercial_demands_client_id_foreign`** | **`client_id` → `clients(id)`** | **NO ACTION (≡ RESTRICT)** | **bloqueia — é o ponto de acoplamento de M4.1** |

**Ordem de `DROP` consequente (derivada das FKs reais):** `client_proposal_items` → `client_proposals` → `client_occurrences` → `client_addresses` → `client_contacts` → remover as FKs `fk_clients_group_company` e `fk_clients_parent` → `clients` → `client_groups` → `client_segments`.

### 3.3 FKs de ativos compartilhados (relevantes para o desacoplamento)

| Tabela | Constraint | Coluna → destino | `ON DELETE` |
|---|---|---|---|
| `client_proposal_items` | `client_proposal_items_service_id_foreign` | `service_id` → **`services`** | NO ACTION |
| `company_module_settings` | `company_module_settings_service_id_foreign` | `service_id` → `available_services` | CASCADE |
| — | **nenhuma** FK de tabela do legado aponta para `roles` | — | — |

**Consequência:** `services` só é referenciada pelo legado através de `client_proposal_items` (confirma **D13** do SAN-01); `roles` **não** tem aresta de banco com o legado. `services` tem **0 registros** hoje → retirar essa aresta não perde dado. `available_services` **não** é tabela do legado: tem 1 linha de núcleo (`Comercial`/`comercial`/`modulo`, `is_required=1`) e é referenciada por `company_module_settings` (1 linha, CASCADE) — verificado, **não é afetada** por esta remoção.

### 3.4 Índices relevantes

| Tabela | Índice | Colunas |
|---|---|---|
| `commercial_demands` | `PRIMARY`, `commercial_demands_client_id_foreign`, `idx_commercial_demands_client`, `idx_commercial_demands_status`, `idx_commercial_demands_title` | `client_id`; `(company_id, client_id)` |
| `clients` | `PRIMARY`, **`uq_clients_company_id`** (alvo das FKs compostas), `idx_clients_company`, `idx_clients_company_cnpj`, `idx_clients_company_cpf`, `idx_clients_company_cpf_cnpj`, `idx_clients_parent`, `idx_clients_status`, `fk_clients_group_company` | `(company_id, id)` |
| `client_segments` | `PRIMARY`, `uq_client_segments_company_name` | `(company_id, name)` |

**Fato técnico relevante:** as FKs de `client_addresses`/`client_contacts`/`client_proposals` apontam para o **índice composto `(company_id, id)`** de `clients`, e `commercial_demands.client_id` aponta para o `PRIMARY` de `clients`. Duas rotas de referência distintas ao mesmo alvo — a substituição (§4.3) precisa satisfazer **ambas**, se a FK for mantida para outra entidade.

### 3.5 Contagens exatas (guarda de perda de dados)

| Tabela | Registros | Leitura |
|---|---|---|
| `clients` | **1** | id `110`, "Cliente Validacao M4.1", company `2`, criado **14/10/2026 12:02** |
| `commercial_demands` | **2** | ids `85` e `86`, `client_id = 110` (**ambos vinculados**), `status = em_levantamento`, criados 14/10 12:07 e 12:10 |
| `commercial_demands` com `client_id` não nulo | **2 de 2** | **a FK está em uso com dado — a remoção não é inócua** |
| `client_occurrences` | **1** | id `3`, client `110`, company `2`, 14/10 12:02 |
| `client_segments` | **11** | dados de referência (Varejo, Saúde, Condomínio, Educação, Indústria, Logística, Escritórios, Governo, Hotelaria, Outro) |
| `client_addresses` / `client_contacts` / `client_groups` / `client_proposals` / `client_proposal_items` | **0 / 0 / 0 / 0 / 0** | sem dado |
| `services` / `available_services` / `roles` | **0 / 1 / 0** | `services` e `roles` sem dado; `available_services` tem **1 linha de núcleo** (`Comercial`/`comercial`/`modulo`, `is_required=1`, criada 14/10 15:18) referenciada por `company_module_settings` (1 linha, CASCADE) — **não pertence ao legado** |
| `companies` / `users` | **1** (id `2`, "GPROS Gráfica", `active`, 12/10 15:47) / **1** (id `2`, company `2`) | ambiente de desenvolvimento |
| `plans` / `sessions` / `cache` / `audit_log` | 2 / 15 / 10 / 3 | provisionamento/infraestrutura |
| `migrations` | 60 | §3.1 |

**Conclusão de perda:** os poucos registros de negócio do legado (`clients` 1 + `client_occurrences` 1 + as 2 demandas vinculadas) têm assinatura explícita de **dados de validação da M4.1** ("Cliente Validacao M4.1", "Fachada em ACM - validacao M4.1"), criados em **14/10** — não há indício de dado real de produção neste ambiente. Ainda assim, **as 2 demandas são `NOT NULL` em `client_id`**: qualquer `DROP`/remoção sem repontar ou excluir esses vínculos **falha na FK ou perde o vínculo** → exige **guarda explícita** na migration e **decisão registrada** (não é decisão técnica). **Este é o STOP técnico da remoção.**

### 3.6 Provisionamento no banco (módulos e permissões)

| Item | Medido |
|---|---|
| `modules` | **19 linhas**; `contracts*` = **0 linhas** (R2-D aplicado também na permissão) |
| Módulos legados ainda presentes | `clients` (id 4, rota `/comercial/clientes`), `clients.cadastro` (12), `clients.contatos` (13), `clients.enderecos` (14) → **4 linhas** |
| Módulo de navegação inconsistente | **`dashboard` (id 2) com `route = '/comercial/clientes'`** — aponta para a rota/tela que deixará de existir (confirma **D9** do SAN-01) |
| Módulos preservados | `comercial`, `adm`, `users`, `users.cadastro`, `users.perfis`, `settings.*`, `cpanel`, `manage-companies`, `global-settings` |
| Demandas | `demands` (id 23, rota `/comercial/demandas`) + `demands.levantamento` (24) |
| `group_module_permissions` | **1 linha para cada** slug de `clients*` (4) e de `demands*` (2) + 1 de `dashboard` |
| `group_template_permissions` | **2 linhas para cada** slug `clients*` (template "Financeiro", nível `viewOnly`, cf. `GroupTemplateSeeder`) + 1 para cada `demands*` + 1 `dashboard` |

**Consequência:** módulos e funcionalidades vivem na **mesma tabela `modules`** (hierarquia por `parent_id`: `clients` e `demands` → pai `3` = `comercial`; `clients.cadastro/contatos/enderecos` → pai `4`; `demands.levantamento` → pai `23`) — logo a limpeza é sobre **linhas de `modules`** e sobre **duas famílias de permissões** (`group_module_permissions`, **14 linhas** no total; `group_template_permissions`, **20 linhas** no total, das quais **8 são de `clients*`**). Não é cosmético: o template "Financeiro" concede `viewOnly` a `clients*`, que ficará **órfão**.

---

## 4. Dependências ainda existentes (divergências vs. SAN-01)

### 4.1 Confirmação ponto a ponto do mapa do SAN-01

**Backend — 8 pontos (B1–B8): todos confirmados, sem divergência.**

| # | Local verificado agora | Estado |
|---|---|---|
| B1 | `backend/app/Modules/Demands/Models/CommercialDemand.php` — `use App\Modules\Clients\Models\Client;` | **presente** |
| B2 | `…/CommercialDemand.php` — `public function client(): BelongsTo` | **presente** |
| B3 | `…/CommercialDemand.php` — `apiRelations()` (inclui `client:id,name,razao_social,nome_fantasia,cnpj`) | **presente** |
| B4 | `…/CommercialDemand.php` — `CONCLUSION_REQUIRED_FIELDS` inclui `client_id` | **presente** |
| B5 | `backend/app/Modules/Demands/Services/CommercialDemandService.php` — `use App\Modules\Clients\Models\Client;` | **presente** |
| B6 | `…/CommercialDemandService.php` — `resolveClient()` (usado nos fluxos de criação e atualização); retorno tipado `Client` | **presente** |
| B7 | `…/CommercialDemandService.php` — `->orWhereHas('client', …)` na busca textual | **presente** |
| B8 | `backend/app/Modules/Demands/Controllers/CommercialDemandController.php` — `mapDemand()` | **presente** |

**Frontend — 5 pontos (F1–F5): todos confirmados.**

| # | Local verificado agora | Estado |
|---|---|---|
| F1 | `frontend/app/(main)/comercial/demandas/page.tsx` — `import clientService … from '@/services/clientService'` | **presente** |
| F2 | `…/demandas/page.tsx` — `clientService.list({ per_page: 500 })` | **presente** |
| F3 | `…/demandas/page.tsx` — `clientService.create({…})` (criação inline de cliente no próprio formulário de demanda) | **presente** |
| F4 | `…/demandas/page.tsx` — coluna/filtro `client_id` do `DataGrid` | **presente** |
| F5 | `frontend/services/commercialDemandService.ts` — `CommercialDemandClientRef` e `client_id` obrigatório no payload | **presente** |

**Testes — 2 pontos (T1–T2): confirmados.**

| # | Local | Estado |
|---|---|---|
| T1 | `backend/tests/Feature/CommercialDemandsTest.php` — import de `Client` + `Client::create([…])` como fixture | **presente** |
| T2 | `backend/tests/Feature/ClientCreationTest.php` — cobre o fluxo de cliente novo **usado pelo formulário de demandas** | **presente** |

**Pontos fora do par Demandas↔Clients (D9–D15): 7 de 7 verificados.**

| Ponto | Verificação | Estado |
|---|---|---|
| D9 — `CoreModuleSeeder` `dashboard.route` | `backend/database/seeders/CoreModuleSeeder.php` = `/comercial/clientes`; **confirmado também no banco** (`modules.id=2`) | **presente** |
| D10 — `CoreSaasBootstrapTest` | 3 asserções sobre o slug `clients` (pertencimento, conjunto de slugs, permissões concedidas) | **presente** |
| D11 — `GroupTemplateSeeder` | `viewOnly(['clients','clients.cadastro','clients.contatos','clients.enderecos'])` | **presente** |
| D12 — Redirects fixos | `frontend/app/(auth)/login/page.tsx`, `(auth)/change-password/page.tsx`, `(main)/cpanel/empresas/page.tsx` → `/comercial/clientes` | **presente** |
| D13 — aresta `services` | `client_proposal_items_service_id_foreign` **confirmada no banco**; `services` = 0 registros | **presente** |
| D14 — resíduo R2-D | `ClientService::validateContractClosing()` chamado no fluxo de fechamento e usando `ClientProposal::TYPE_CONTRACT` | **presente** |
| D15 — `Sidebar` | chaves `comercial`, `demands` e `matcher: '/comercial'` | **preservável — manter** |

**Total:** **15/15 dependências do SAN-01 confirmadas sem alteração** (8 backend + 5 frontend + 2 testes) **+ 7 pontos de provisionamento/navegação/teste (D9–D15)**, todos ainda vivos. Nenhuma dependência regrediu; nenhuma nova dependência surgiu além de **DV-1**.

### 4.2 Divergências relevantes encontradas (código/banco atual × relatório SAN-01)

| # | Divergência | Evidência | Relevância |
|---|---|---|---|
| **DV-1** | **O módulo `Diagnostic` não está classificado no SAN-01** — a palavra `diagnostic` **não aparece em nenhuma linha** do SAN-01 (§5.1 preservar, §5.4 remover, §7 bloqueios): é omissão total, não divergência de categoria | `backend/app/Modules/Diagnostic/Controllers/DiagnosticController.php` é o **único** arquivo do módulo (`find` → 1 arquivo), referenciado **fora** do glob de módulos por `backend/routes/api.php:16` → `GET /v1/diagnostic`; **sem** módulo provisionado no banco (não existe slug `diagnostic` em `modules`) e **sem** tela no frontend (`frontend/app/(main)/` = `adm, analytics, comercial, configuracoes, cpanel, financeiro, perfis, usuarios`) | **Alta para o escopo** — ponto cinza: nem núcleo declarado, nem herança classificada, nem placeholder de frontend (categoria já coberta pelo SAN-01). Exige **decisão explícita de escopo** (mesma natureza do bloqueio B5 do SAN-01) |
| **DV-2** | O SAN-01 §4.1 registrou `ON DELETE RESTRICT` para `client_proposals` e `client_occurrences`; no banco instalado ambos são **`NO ACTION`** | `information_schema.REFERENTIAL_CONSTRAINTS` | **Baixa** — `NO ACTION` no InnoDB tem a mesma semântica de bloqueio; **não altera o plano** |
| **DV-3** | O SAN-01 §4.1 não listou `clients_company_id_foreign` → `companies(id)` | `information_schema` | **Baixa** — `companies` é núcleo preservado; irrelevante para a remoção |
| **DV-4** | O SAN-01 §4.5 cita `2026_04_22_160015_create_contracts_table` entre as migrations que "criam o legado" a considerar; ela **já foi aplicada** e as tabelas **já não existem** | `migrations` (11 registros de contratos) × `SELECT DISTINCT table_name WHERE table_name LIKE 'contract%'` → vazio | **Baixa** — registro de histórico; confirma que o R2-D está **consumado no banco**, não só no código |
| **DV-5** | SAN-01 §4.5 sugere que a criação de `contract_services` foi "removida do histórico aplicável"; na verdade o **registro permanece** em `migrations` (a remoção foi feita por migration nova, sem reescrever histórico) | `migrations` | **Baixa** — imprecisão de redação; o efeito prático (tabelas ausentes) está correto |
| **DV-6** | O SAN-01 contou 32 não rastreados; hoje são 33 | §1.1 | **Nula** — a diferença é o próprio relatório SAN-01, criado depois da medição |
| **DV-7** | Bloqueio **B1 do SAN-01** (relatório `GRAF-SAN-S1` ausente, com STOP) | A SPEC GRAF-SAN-02A define `GRAF-SAN-01` como **referência técnica** | **Resolvido por esta SPEC** — B1 deixa de bloquear |
| **DV-8** | O módulo `clients` continua **ativo e permissionável** no banco e o template "Financeiro" ainda concede `viewOnly` de `clients*`, embora nenhuma tela de Clientes seja usada pelas Demandas | §3.6 | Média — confirma que o saneamento de permissões (§5, fase P3) é **obrigatório**, não cosmético |

**Não houve divergência entre o código atual e o SAN-01 no que afeta a remoção**: os 15 pontos + 7 de provisionamento estão idênticos. As divergências acima são de **classificação de escopo** (DV-1), **nomenclatura de DDL** (DV-2/DV-3) e **redação de histórico** (DV-4/DV-5) — nenhuma delas invalida o plano proposto.

### 4.3 O que precisaria ser substituído para preservar Demandas sem o módulo Clients herdado

> **Restrição respeitada:** não foi proposto reaproveitamento de models, services, controllers, telas, regras ou tabelas herdadas, e **não foi inventado nenhum requisito** do novo módulo Clientes (Decisão 7 e restrições da SPEC). Abaixo há **apenas o inventário técnico do que a remoção exige que esteja resolvido**, para que a decisão de negócio tenha os pontos exatos — **nada aqui deve ser implementado nesta etapa**.

O único ponto de contato Demandas↔Clients é o par **`client_id` (FK) + apresentação do cliente**. Para remover o módulo herdado sem quebrar a M4.1, é necessário que exista uma **origem substituta** que responda, no mínimo, a estes 6 contratos hoje atendidos pelo legado:

| # | Contrato hoje atendido pelo legado | Onde é consumido |
|---|---|---|
| S-1 | Entidade alvo da FK `commercial_demands.client_id`, com garantia de escopo por empresa (`company_id` + `id`) | banco (`commercial_demands_client_id_foreign`), `resolveClient()` |
| S-2 | Validação "o cliente pertence à mesma empresa" no create e no update | `CommercialDemandService::resolveClient()` |
| S-3 | Lista de clientes para seleção no formulário (até 500 itens) e para o filtro do grid | `demandas/page.tsx` (`clientService.list`) e coluna/filtro `client_id` do `DataGrid` |
| S-4 | Criação de cliente **de dentro do formulário de demanda** | `demandas/page.tsx` (`clientService.create`) → endpoint de clientes; fluxo coberto por `ClientCreationTest` |
| S-5 | Os 5 campos usados na apresentação: `id`, `name`, `razao_social`, `nome_fantasia`, `cnpj` | `apiRelations()`, `mapDemand()`, `CommercialDemandClientRef` |
| S-6 | Busca textual da demanda por dados do cliente (nome/razão social/nome fantasia) | `CommercialDemandService` (`orWhereHas('client')`) |

**Sem uma decisão documentada sobre S-1 a S-6, a remoção não pode ser executada** — este é o **bloqueio decisório central** (§6, B-2). As alternativas de decisão (não escolhidas em documento) são, por exemplo: (a) definir a nova entidade/origem do futuro módulo Clientes — cujo início a Decisão 7 proíbe nesta etapa, exigindo **sequenciamento explícito** pelo Gerente — ou (b) definir uma solução transitória, caso o Gerente decida que as Demandas operam antes de existir o novo módulo. **Nenhuma implementação deve ocorrer dentro desta SPEC.**

---

## 5. Sequência recomendada de remoção

### 5.1 Estado de partida e premissas

| Item | Situação |
|---|---|
| Base de código | Intacta; nenhuma dependência regrediu desde o SAN-01 |
| Base de dados | `gpros_grafica_dev` íntegra; 60 migrations aplicadas; **nenhuma tabela `contract%`** (R2-D consumado) |
| Código legado a remover | Módulo `Clients` completo (models, services, controllers, requests, rotas, telas, service de frontend), resíduos de Contratos (D14), provisionamento (`modules`/permissões), seeders/testes/redirects (D9–D12) |
| Código a preservar | Núcleo SaaS, `Demands` (M4.1), `commercial_demands` no banco |
| Bloqueio dominante | Decisão de negócio sobre a origem do cliente usado pelas Demandas (§4.3, §6 B-2) |
| Regra de migration | Toda migration nova deste produto vai para **`backend/database/migrations-core`** (`php artisan make:migration`), com `backend/database/migrations` **congelado**; nada de `--path=database/migrations` |
| Regra de contrato | Sem alterar contrato ou assinatura de API de núcleo, regra de negócio de núcleo, nem banco fora do escopo dos módulos removidos |
| Regra de UI | Grids continuam em `DataGrid`; abas internas continuam no padrão `cpanel-tabs`/`cpanel-tab` |

### 5.2 Fase P0 — Proteção (executável **antes** de qualquer remoção; independente de decisão de negócio)

| # | Ação | Detalhe |
|---|---|---|
| P0.1 | **Dump de segurança do banco de desenvolvimento** | `mysqldump` apenas do schema `gpros_grafica_dev` (no container `gpros_grafica_dev_mysql`, sem publicar porta), gravado **fora do repositório** (padrão `~/.config/gpros-grafica-core/backups/`, modo `0600`), acompanhado de `.sha256` e `.err` vazio; nunca versionado |
| P0.2 | **Congelar o working tree por escopo** | Commits **separados**: (i) documentos `docs/reports/`; (ii) núcleo/autorização R3 (`EnsureCompanyAdmin` + `CompanyServiceAuthorizationTest` + `DatabaseSeederNeutralizationTest`); (iii) R2-D (`remove_contracts_legacy_domain` + `ContractsLegacyRemovalTest` + os 6 ` D` + os ` M` correlatos); (iv) M4.1 (11 arquivos de Demandas). **Proibido** um único `git add .`. Alternativa aceitável se o Gerente recusar commits agora: arquivar o working tree em `tar` fora do repositório, mantendo o estado do banco documentado |
| P0.3 | **Registrar o baseline de dados** | Salvar contagens de §3.5 + tabelas/índices/FKs de §3.2–§3.4 como artefato de comparação antes/depois da remoção |
| P0.4 | **Decidir a restauração verificada** | Fechar a decisão **D-8** do P2-A (executar a etapa `A.2` de restauração de verificação ou aceitar formalmente o risco — **L-3**) |

### 5.3 Fase P1 — Desacoplamento das Demandas (**bloqueada** pela decisão de negócio)

| # | Ação | Dependência |
|---|---|---|
| P1.1 | **Decisão de negócio sobre S-1 a S-6** (§4.3): qual origem de cliente substitui o legado | **Bloqueio B-2** — Gerente |
| P1.2 | Com a decisão tomada, criar a **origem substituta** de cliente conforme as regras do produto (nova entidade/módulo **ou** solução transitória definida) — **fora desta SPEC** | P1.1 |
| P1.3 | Repontar os 8 pontos de backend (B1–B8), os 5 de frontend (F1–F5) e o fixture T1; decidir o destino de `ClientCreationTest` (T2 / B-7) | P1.2 |
| P1.4 | Ajustar `apiRelations()`, `mapDemand()`, `resolveClient()`, a busca textual (S-5/S-6) e o `CommercialDemandClientRef` | P1.2 |
| P1.5 | Enquanto B-2 não estiver resolvido: **as Demandas continuam funcionando** e o módulo `Clients` permanece no lugar — é o estado **atual e seguro** | — |

### 5.4 Fase P2 — Remoção do legado (somente após P0 e P1 resolvidas)

| # | Ação | Ordem / Nota |
|---|---|---|
| P2.1 | Remover os resíduos de Contratos ainda no **código** (D14: `validateContractClosing()`, `TYPE_CONTRACT` e seus usos) e artefatos correlatos (`CoreContractStructureTest`, snapshot `backend/storage/app/legacy-contracts-domain`) | **primeiro** — resíduos que já não têm banco |
| P2.2 | Remover o módulo `Clients` do backend: rotas, controllers, services, requests, models e testes do módulo; remover a montagem das rotas em `backend/bootstrap/app.php` e as rotas de clientes em `backend/app/Modules/Company/Routes/api.php` | depois de P1 |
| P2.3 | Remover o frontend do módulo: `frontend/app/(main)/comercial/clientes/**`, `frontend/services/clientService.ts`, `clientSegmentService.ts`, `clientOccurrenceService.ts`, `clientContractService.ts` (já ` D`) e `proposalService.ts` se ficar órfão | depois de P2.2 |
| P2.4 | Remover os services/controllers de Contratos remanescentes do módulo (`ClientContract*`) | incluído em P2.1/P2.2 |
| P2.5 | **Saneamento de banco:** remover a FK `commercial_demands_client_id_foreign` **apenas se** decidido em P1; dropar as tabelas do legado na **ordem de §3.2** (`client_proposal_items` → `client_proposals` → `client_occurrences` → `client_addresses` → `client_contacts` → FKs de `clients` → `clients` → `client_groups` → `client_segments`), **com guarda** que aborta se houver dado inesperado | migration **nova** em `migrations-core`, com `down()` real |
| P2.6 | **Saneamento de provisionamento:** remover as 4 linhas `clients*` de `modules` (id 4, 12, 13, 14) e as permissões `clients*` em `group_module_permissions` (4 linhas) e `group_template_permissions` (8 linhas) | mesma migration ou migration irmã |
| P2.7 | **Saneamento de seeders:** `CoreModuleSeeder` (remover entradas `clients*` e corrigir `dashboard.route`, hoje `/comercial/clientes`), `GroupTemplateSeeder` (remover `viewOnly(['clients', …])`) e `DatabaseSeeder` conforme padrão vigente | refletir no código **e** no banco (idempotência) |
| P2.8 | Ajustar `CoreSaasBootstrapTest` (3 asserções sobre `clients`) e os redirects D12 (`login`, `change-password`, `cpanel/empresas`) para a nova rota de destino | último ajuste funcional |

### 5.5 Fase P3 — Consolidação e validação

| # | Ação | Critério de aceite |
|---|---|---|
| P3.1 | `php artisan migrate` no ambiente de desenvolvimento (somente `migrations-core`) | migrations aplicadas sem erro; nenhuma migration de `database/migrations` executada |
| P3.2 | Suíte de testes do produto (núcleo + Demandas + módulos removidos) | 100% verde, incluindo `CoreSaasBootstrapTest` ajustado |
| P3.3 | Verificação de resíduos: busca por `Modules\Clients`, `clientService`, `contract` em backend e frontend | zero referências ativas |
| P3.4 | Verificação de banco: nenhuma tabela `client%`/`contract%` além do decidido; nenhuma permissão órfã; `modules` sem `clients*` | conforme §3 |
| P3.5 | Comparação de contagens e estrutura × baseline de P0.3 | nenhuma perda fora do decidido |
| P3.6 | Validação funcional das Demandas no ambiente oficial | telas de Demandas operando com a nova origem de cliente |

### 5.6 Regras transversais da execução futura

1. Não alterar `backend/database/migrations` (congelado) nem usar `--path=database/migrations`.
2. Não alterar contrato/assinatura de API de núcleo, regra de negócio de núcleo, nem banco fora do escopo dos módulos removidos.
3. Toda remoção de tabela com FKs em uso exige **guarda explícita** na migration (abortar se houver dado) e `down()` que restaure estrutura e índices.
4. Grid novo/refatorado = `DataGrid`; abas internas = `cpanel-tabs`/`cpanel-tab`.
5. Remoção em **fases separadas e verificáveis**, nunca em uma única migração gigante.

---

## 6. Bloqueios, decisões pendentes e limitações

### 6.1 Bloqueios ativos

| # | Bloqueio | Evidência | Impacto | Quem resolve |
|---|---|---|---|---|
| **B-1** | **Origem do cliente usada pelas Demandas** não definida (contratos S-1 a S-6 de §4.3) | 2 demandas com `client_id` `NOT NULL` populado; FK `commercial_demands_client_id_foreign`; 13 pontos de código acoplados | **Bloqueia as fases P1 e P2** (§5.3–§5.4). Bloqueia **apenas** a remoção do módulo `Clients`; **não** bloqueia a fase P0 (proteção) | Gerente/negócio |
| **B-2** | **Dado real nas tabelas do legado** (`clients` 1 + `client_occurrences` 1 + 2 demandas vinculadas) | §3.5 | Exige **guarda de dados** na migration e decisão explícita (repontar, migrar ou excluir) | Engenheiro + Gerente |
| **B-3** | **Proteção do trabalho não versionado** (33 arquivos sem nenhuma cópia no momento da medição; **34** contando este relatório) | §1.2 | Qualquer remoção/limpeza feita hoje pode destruir a M4.1 inteira | Engenheiro (P0.2) |
| **B-4** | **Estado de banco sem lastro em commit** (migration `remove_contracts_legacy_domain` aplicada e não versionada) | §1.2, §3.1 | Recriar ambiente a partir do Git reproduz estado divergente | Engenheiro (P0.1/P0.2) |
| **B-5** | **Escopo do módulo `Diagnostic` não classificado** (DV-1) | §4.2 | Impede declarar a remoção "completa" com critério objetivo sobre "módulos herdados" | Gerente |
| **B-6** | **Destino de `ClientCreationTest` e da correção `clientsTableHasColumn()`** — hoje dentro do módulo `Clients` | §1.2, T2 | Remover o módulo sem realocar o teste pode perder cobertura do fluxo de criação usada pelas Demandas | Engenheiro + Gerente |
| **B-7** | **Restauração verificada inexistente** (decisão **D-8** do P2-A aberta; etapa `A.2` não executada) | §1.3, §2 | Backup sem prova de restauração é proteção parcial | Gerente |
| **B-8** | **Telas placeholder sem lastro de backend** — `frontend/app/(main)/comercial/oportunidades/page.tsx`, `frontend/app/(main)/financeiro/**` (4 stubs) e `frontend/app/(main)/analytics/page.tsx` (herdado do **bloqueio B5 do SAN-01**, que exige "decisão explícita de escopo do SAN-02") | Não há slug correspondente em `modules` (19 linhas, §3.6) e nenhuma tela usa API de legado | Não bloqueia a remoção do `Clients` (não têm lastro), mas precisa de decisão para que o **escopo declarado** da limpeza fique completo e verificável | Gerente |

### 6.2 Decisões de negócio pendentes (exigem registro formal antes da execução)

| # | Decisão | Alternativas conhecidas (não escolhidas) | Efeito da decisão |
|---|---|---|---|
| **PN-1** | Qual entidade/origem substitui o cliente do legado nas Demandas (S-1 a S-6) | (a) nova origem do futuro módulo Clientes, com sequenciamento explícito; (b) solução transitória enquanto o novo módulo não existe | Determina **todo** o conteúdo de P1 e o que sobra em P2.5 |
| **PN-2** | O que fazer com os 4 registros de validação da M4.1 (`clients` 1, `client_occurrences` 1, `commercial_demands` 2) | (a) migrar para a nova origem; (b) excluir (são dados de validação); (c) manter e só trocar a FK | Define a **guarda de dados** da migration de remoção |
| **PN-3** | Classificação do módulo `Diagnostic` (DV-1) | (a) infraestrutura auxiliar do núcleo — preservar e documentar; (b) herança — remover neste ciclo | Define o **escopo** declarado da remoção |
| **PN-4** | Momento de versionar o trabalho acumulado (P0.2) | (a) commits por escopo agora; (b) commits por escopo após a remoção; (c) arquivamento externo temporário | Define a **rede de segurança** do processo |
| **PN-5** | Escopo das **telas placeholder** sem lastro de backend — `comercial/oportunidades`, `financeiro/**`, `analytics` (herdado do bloqueio **B5 do SAN-01**) | (a) remover neste mesmo ciclo; (b) manter como stubs até definição de produto; (c) tratar em SPEC própria | Fecha o **escopo declarado** da limpeza (não afeta `Clients` nem Demandas) |

### 6.3 Limitações e lacunas desta SPEC (declaração honesta)

| # | Limitação | Motivo |
|---|---|---|
| L-1 | Não foi executada **nenhuma** ação de remoção, migration, seed, teste, commit ou alteração de banco | Natureza read-only imposta pela SPEC |
| L-2 | A verificação de dependências de **código** se apoia no índice do CodeGraph e em leitura dirigida; não foi executada análise estática completa (PHPStan/ESLint) | Fora do escopo e exigiria executar ferramentas sobre o working tree |
| L-3 | Não há prova de **restauração** de dump para o banco oficial (D-8/A.2 do P2-A) | Decisão pendente do Gerente |
| L-4 | Não foram inspecionados dados de `audit_log`, `sessions`, `cache` quanto a referências a clientes | Não são tabelas de negócio; sem FK para o legado |
| L-5 | Os nomes de tabelas/constraints foram obtidos do **banco instalado** (fonte autoritativa); se o ambiente `tests` divergir, será necessário repetir §3 lá antes de P3.1 | A SPEC restringe a medição ao banco oficial de desenvolvimento |
| L-6 | Nenhuma necessidade de **novo módulo Clientes** foi especificada — apenas os 6 contratos que a remoção deixa em aberto | Restrição explícita da SPEC (Decisão 7) |

### 6.4 Condições de STOP da SPEC — autoverificação

| Condição | Verificação | Resultado |
|---|---|---|
| "Não for possível identificar com segurança o banco oficial" | §2.1/§2.2 — container, schema, volume, rede, labels, porta e exclusividade confirmados | **não ocorreu** |
| "Houver risco de acesso a outro projeto" | §2.2 — apenas o schema do produto foi consultado; containers de outros projetos intactos | **não ocorreu** |
| "For necessário alterar código que não deveria ser alterado" | Nenhuma escrita em código/banco/config; apenas este relatório e arquivos em `/tmp` | **não ocorreu** |
| "Houver decisão de negócio não documentada" | **Ocorreu** — PN-1 e PN-2 (origem do cliente e destino dos dados) não estão documentadas | **STOP DECLARADO** para a **execução** da remoção (SAN-02). Esta SPEC de preparação **conclui** com o STOP registrado para o Gerente |
| "Houver divergência relevante entre código e relatório anterior" | **Ocorreu** — DV-1 (`Diagnostic` não classificado) + DV-2 a DV-8 | **Declarado** em §4.2 |

---

## 7. Declaração de conformidade

Declaro, com base nas evidências registradas neste relatório, que a execução da SPEC **GRAF-SAN-02A** cumpriu integralmente as restrições e os objetivos definidos:

| # | Requisito da SPEC | Situação | Evidência |
|---|---|---|---|
| 1 | **Não alterar código** | **CUMPRIDO** | Nenhum arquivo de `backend/` ou `frontend/` foi criado, editado, movido ou removido. `git status` final idêntico ao inicial (§1.1), com mtimes inalterados (último 14/10 17:24) |
| 2 | **Não alterar banco de dados** | **CUMPRIDO** | Somente consultas de leitura (`information_schema`, `COUNT(*)`, `SELECT`); nenhum `INSERT/UPDATE/DELETE/ALTER/DROP/TRUNCATE`; nenhuma migration/seed executada; `RestartCount=0` e `StartedAt` anterior à sessão (§2.1) |
| 3 | **Não alterar Git** | **CUMPRIDO** | Nenhum `add/commit/push/stash/reset/restore/checkout/clean`; nenhum branch ou tag criado; índice e stash permanecem vazios |
| 4 | **Não alterar containers, volumes, redes ou Compose** | **CUMPRIDO** | Nenhum `docker start/stop/restart/down/up/rm/volume prune`; apenas `docker ps`, `docker inspect`, `docker exec` de leitura; containers de outros projetos não tocados |
| 5 | **Não expor segredos** | **CUMPRIDO** | Apenas nomes de variáveis e caminhos; nenhum valor de senha, chave ou hash transcrito |
| 6 | **Usar o CodeGraph como primeira descoberta** | **CUMPRIDO (com contingência C-1)** | `codegraph_explore` antes de qualquer leitura; MCP indisponível → CLI, conforme previsto no `AGENTS.md`; `codegraph status` = **up to date** |
| 7 | **Levantar estado do Git e riscos de perda** | **CUMPRIDO** | §1 (branch, HEAD, posição vs. remoto, staging, stash, reflog, 52 entradas classificadas, mtimes, backups existentes, 7 riscos) |
| 8 | **Confirmar que o banco oficial é o de `gpros_grafica_dev`** | **CUMPRIDO** | §2 (container, projeto Compose, Compose file, env file, schema, volume, rede, porta, labels, exclusividade) |
| 9 | **Conferir tabelas, FKs e contagens relacionadas aos módulos a remover** | **CUMPRIDO** | §3 (32 tabelas, 60/60 migrations com explicação da divergência 61, 8 FKs de `clients`, 2 FKs de ativos compartilhados, índices, contagens exatas, provisionamento) |
| 10 | **Anexar dependências ainda existentes** | **CUMPRIDO** | §4.1 (15/15 + 7) e §4.2 (DV-1 a DV-8) |
| 11 | **Anexar sequência recomendada de remoção** | **CUMPRIDO** | §5 (fases P0 → P3, com ordem de `DROP` derivada das FKs reais, guardas, `down()` e regras transversais) |
| 12 | **Registrar bloqueios e decisões de negócio** | **CUMPRIDO** | §6.1 (B-1 a B-8), §6.2 (PN-1 a PN-5), §6.3 (L-1 a L-6) |
| 13 | **Parar e aguardar avaliação** | **CUMPRIDO** | **STOP declarado** em §6.4: nenhuma fase de remoção foi iniciada |

### 7.1 Estado final dos artefatos (prova de não intervenção)

| Artefato | Estado final |
|---|---|
| `backend/**`, `frontend/**`, `infrastructure/**` | Sem alteração (nenhuma escrita nesta sessão) |
| Banco `gpros_grafica_dev` | Sem alteração — re-verificado ao final: 32 tabelas, 60 migrations, `clients`=1, `commercial_demands`=2 (2 com `client_id`), `client_occurrences`=1, `client_segments`=11, `client_addresses`/`client_contacts`/`client_groups`/`client_proposals`/`client_proposal_items`=0, `services`=0, `available_services`=1, `roles`=0, `companies`=1, `users`=1, `modules`=19, `group_module_permissions`=14, `group_template_permissions`=20 |
| Git | HEAD `49f17ee`, branch `main`, staging vazio, stash vazio; **53 entradas** (6 ` D` + 13 ` M` + 34 `??`, sendo o 34º este relatório) |
| Código (mtimes) | **0 arquivos** de `backend/app`, `backend/routes`, `frontend/app`, `frontend/services` e `frontend/components` modificados a partir de 15/10/2026 — última alteração permanece 14/10 17:24 |
| Containers | `gpros_grafica_dev_mysql` `Up (healthy)`, `StartedAt=2026-10-16T10:51:10Z`, `RestartCount=0`; demais serviços do projeto `gpros-grafica-dev` com `Up 4–5 hours`; containers de outro projeto (`interno_web`, `interno_db`) intocados |
| CodeGraph | `codegraph status` → `✓ Index is up to date` (nenhum arquivo novo indexável alterado) |
| **Criado nesta SPEC** | **`docs/reports/GRAF-SAN-02A-relatorio-entrega.md`** (este arquivo) — único artefato |
| Arquivos temporários | Apenas em `/tmp` (`san02a_*.sql`, `san02a_*.txt`), fora do repositório |

### 7.2 Próximo passo recomendado (para avaliação do Gerente)

1. Aprovar a **fase P0** (§5.2) — proteção do banco e do working tree — que **não depende** de decisão de negócio e é o único passo seguro a executar imediatamente.
2. Decidir **PN-1** e **PN-2** (§6.2) — origem do cliente para as Demandas e destino dos 4 registros de validação; sem isso, **as fases P1 e P2 permanecem bloqueadas**.
3. Decidir **PN-3** (escopo do módulo `Diagnostic`), **PN-4** (momento do versionamento) e **PN-5** (telas placeholder sem lastro).
4. Somente então autorizar a SPEC de execução (removal) — já com o escopo fechado por escrito.

**Veredito final: SPEC GRAF-SAN-02A concluída em modo somente-leitura, com STOP declarado para a execução da remoção, conforme exigido.**

---

### Anexo A — Comandos de evidência utilizados (sem valores sensíveis)

| Etapa | Natureza | Exemplos de comandos |
|---|---|---|
| CodeGraph | leitura | `codegraph status`; `codegraph explore 'App/Modules/Demands/Models/CommercialDemand'` |
| Git | leitura | `git status --porcelain`, `git rev-parse HEAD`, `git rev-list --left-right --count origin/main...HEAD`, `git stash list`, `git --no-pager reflog -n 5`, `git diff --cached --stat`, `git check-ignore -v <path>` |
| Docker | leitura | `docker ps`, `docker inspect <container>` (Mounts, Networks, Labels, State) |
| Banco | leitura | `SELECT` em `information_schema.TABLES/TABLE_CONSTRAINTS/KEY_COLUMN_USAGE/REFERENTIAL_CONSTRAINTS/STATISTICS`; `SELECT COUNT(*)` por tabela; `SELECT id, status … LIMIT 1` para identificação; `SELECT … FROM migrations` |
| Arquivos | leitura | `ls -l`, `stat`, `grep -n`, `comm` (comparação arquivos × migrations aplicadas) |

**Nenhum comando de escrita, migração, seed, teste, inicialização, parada ou remoção foi executado.**

