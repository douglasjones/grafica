# T3 — MODELAGEM FÍSICA DO DOMÍNIO OPERACIONAL > IMPLANTAÇÃO

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Tarefa | T3 — Modelagem física do domínio OPERACIONAL > IMPLANTAÇÃO |
| Módulo | OPERACIONAL > IMPLANTAÇÃO |
| Natureza | Documentação / modelagem física (análise) — **sem implementação** |
| Gerente (decisão de negócio) | Usuário |
| Engenharia de Software (especificação) | ChatGPT |
| Executor | Codex (Cline) |
| Produto base | `gpros-crm-base` (Laravel 11 API + Next.js frontend) |
| Documento conceitual de origem | `docs/reports/T2.1_CONSOLIDACAO_MODELAGEM_IMPLANTACAO.md` |
| Entregável | Este arquivo (`docs/reports/T3_MODELAGEM_FISICA_IMPLANTACAO.md`) |
| Consolidação | **T3.1** — decisões **D1–D9** (aprovadas após a T3) incorporadas definitivamente — ver §0.3 |
| Papel atual do documento | **ESPECIFICAÇÃO FÍSICA OFICIAL** para as próximas tarefas de implementação (migrations de §X) |
| Decisões abertas | **NENHUMA** — D1–D9 resolvidas; ver §W (DECISÕES RESOLVIDAS × BLOQUEIOS REAIS REMANESCENTES) |
| Implementação executada | **NENHUMA** (nenhuma migration, model, service, controller, request, rota, seeder, frontend, permissão ou banco alterado) |

Escopo desta tarefa (autorizado): **somente análise física e documentação**.

Não autorizado (e **não executado**): criar/editar/executar migration, alterar banco, criar Model/Service/Controller/Request/Route, alterar frontend, permissões, seeders ou qualquer tabela existente.

### 0.1 Contingência obrigatória sobre o CodeGraph

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas deste executor — contingência registrada conforme `AGENTS.md` |
| `codegraph explore "implantation" --max-files 12` (terminal) | Executada como primeira ação de descoberta. Retornou 16 símbolos em 3 arquivos (`App\Modules\Wizard\Models\Implantation`, `WizardService`, `EnsureWizardComplete`, `frontend/services/operationsService.ts`, `frontend/app/main/setup/**`) |
| `codegraph status` | Índice **atualizado**: 338 arquivos, 4.128 nós, 7.781 arestas → `codegraph sync` **não foi necessário** |
| Reexecução na **T3.1** | `codegraph explore "operational_implantations implantation_areas implantation_tasks implantation_history"` + `codegraph status` — índice ainda **atualizado** (338 arquivos / 4.128 nós / 7.781 arestas); resultado confirma o mesmo quadro da T3 (§Y.5) |
| Conclusão do CodeGraph | Confirma que **não existe** nenhuma entidade `OperationalImplantation`, `ImplantationArea`, `ImplantationTask` ou `implantation_history` no código atual; o único símbolo `Implantation` pertence ao Wizard `primeiro_acesso` (tabela `implantations`) — domínio isolado, conforme exigido na seção 3 da especificação |

Ferramentas do CodeGraph utilizadas: `codegraph_explore` (via CLI, contingência) e `codegraph status`.

### 0.2 Convenção de referências usada neste documento

- `§<número>` (ex.: §4.1, §8, §22) = **seção da especificação T3** (o enunciado da tarefa).
- `§<letra>` (ex.: §A, §C.1, §H) = **seção deste documento** (entregável `A.` a `X.` exigido pela §33).
- `D<n>` (ex.: D1, D9) = **decisão do Gerente consolidada na T3.1** (painel completo em §0.3 e §W.1).
- `T2.1 §x` = seção do documento conceitual `docs/reports/T2.1_CONSOLIDACAO_MODELAGEM_IMPLANTACAO.md`.

### 0.3 Consolidação T3.1 — decisões D1–D9 incorporadas definitivamente

Esta atualização (T3.1) **edita exclusivamente este documento** e incorpora, de forma definitiva, as decisões **D1–D9** aprovadas pelo Gerente após a T3. Nenhuma alternativa já decidida permanece disponível neste documento; o que restar de comparação entre opções é **histórico textual** da análise, explicitamente marcado como descartado.

| # | Assunto | Decisão final (D1–D9) | Onde está fixada |
|---|---|---|---|
| D1 | `contracts` / multiempresa | **Adotar `UNIQUE(company_id, id)` em `contracts`**, por **migration aditiva e isolada**, habilitando a FK composta `operational_implantations(company_id, contract_id) → contracts(company_id, id)`. **PRÉ-REQUISITO DA IMPLEMENTAÇÃO TÉCNICA.** Opção B (FK simples + Service) **removida** das alternativas disponíveis. `idx_contracts_company` **não** é removido nesta alteração | §U, §E.2, §T.1, §T.4, §X |
| D2 | Desbloqueio de tarefa | `bloqueada → em_andamento`, **sempre**. O histórico **registra** a transição, mas **não** controla o estado corrente. Máquina de estados **determinística** | §M.3, §M.4 |
| D3 | `event_type` | Vocabulário inicial aprovado (`implantation.*`, `area.*`, `task.*`) — ver §R.3. `event_type` identifica o evento, **não** contém mensagem de interface (mensagens são produzidas pela aplicação), detalhes em `payload`, coluna permanece **VARCHAR** (sem `ENUM`) e evolui sem alteração estrutural | §R.3, §R.4, §D.5 |
| D4 | Implantação atrasada | `planned_operation_start_date < data atual` **E** `status IN ('planejada','em_andamento','pausada')`. **Não** persistir `is_overdue`; **não** criar status `atrasada`. Tarefa atrasada: `due_date < data atual` **E** `status IN ('pendente','em_andamento','bloqueada')` | §M.7, §N |
| D5 | `implantation_areas.description` | Coluna **`TEXT NULL`** incorporada à modelagem (descrição funcional da área). **Não** usada em filtro, ordenação, relacionamento, progresso ou status | §C.2, §D.2, §D.5, §H.2, §Z.3 |
| D6 | Índice de cancelamento de área | **NÃO criar `idx_ia_company_cancelled_at` na V1** (sem consulta funcional comprovada). `cancelled_at` permanece na tabela sem índice; índice apenas como **evolução futura** condicionada a evidência de uso | §C.2, §D.2, §H.2, §H.4, §Z.3 |
| D7 | `CHECK` constraints | **NÃO usar `CHECK` na V1** para status, transições, regras condicionais ou regras operacionais. Banco = integridade **estrutural** (NOT NULL, DEFAULT, FK, UNIQUE, índices); **Service** = domínio, transições, conclusão, reabertura, cancelamento, coerência de contexto, responsáveis, datas e regras operacionais | §I.2, §I.3, §I.4, §V |
| D8 | Banco de produção | A versão de produção **não** é decisão funcional da T3: é **PRÉ-CONDIÇÃO TÉCNICA DE DEPLOY** (confirmar engine, versão, charset e collation antes de qualquer migration em produção). Ambiente local comprovado: **MySQL 8.0.46 / InnoDB / utf8mb4_unicode_ci**. A modelagem **não** depende de recurso exclusivo do MySQL 8 | §A.3, §U.6, §W |
| D9 | Visão “Minhas” | Uma Implantação é “Minhas” quando o usuário é (A) `responsible_user_id` da Implantação, **ou** (B) `responsible_user_id` de Área **não cancelada**, **ou** (C) `responsible_user_id` de Tarefa **não cancelada** de Área **não cancelada**. **Não** considerar `created_by`, `updated_by`, histórico ou responsabilidade cancelada/inativa. **Sem denormalização** de responsável | §H.5, §H.1, §H.2, §H.3, §N |

**Resumo executivo da consolidação.** O documento passa a descrever **4 tabelas novas** (`operational_implantations`, `implantation_areas`, `implantation_tasks`, `implantation_history`), com **59 colunas**, **18 FKs**, **3 uniques `(company_id, id)`** e **25 objetos de indexação** nas tabelas novas, mais **1 índice único adicional em `contracts`** (pré-requisito D1). Não há `CHECK`, não há `ENUM`, não há `trigger`, não há coluna gerada, não há índice de cancelamento de área, não há denormalização de responsável, não há coluna de progresso e não há coluna de atraso. Todas as regras condicionais e operacionais são responsabilidade do **Service** (§I.3); o banco garante apenas integridade estrutural e referencial.

---

## A. Ambiente de banco comprovado

### A.1 Evidências coletadas

| Fonte | Evidência |
|---|---|
| `docker-compose.yml` (raiz do repositório) | serviço `mysql` → `image: mysql:8.0`, `MYSQL_DATABASE: gpros`, porta `3306:3306` |
| Container em execução | `gpros_mysql` · image `mysql:8.0` · `Up` no momento da análise |
| `SELECT VERSION()` no container | **8.0.46** |
| `SELECT @@version_comment` | **MySQL Community Server - GPL** |
| Dump do repositório `database/crm_db_dump_20260603_121142.sql` | primeira linha: `MySQL dump 10.13 Distrib 8.0.46, for Linux (aarch64)` · `Server version 8.0.46` |
| `information_schema.TABLES` | 48 tabelas, **todas `ENGINE = InnoDB`** |
| `information_schema.TABLES.TABLE_COLLATION` | todas as tabelas: **`utf8mb4_unicode_ci`** |
| `@@character_set_database` / `@@collation_database` | `utf8mb4` / `utf8mb4_0900_ai_ci` (default do schema; as tabelas foram criadas com `utf8mb4_unicode_ci`) |
| `lower_case_table_names` | `0` |
| `backend/config/database.php` | `mysql`: `charset` = `utf8mb4`, `collation` = `utf8mb4_unicode_ci`, `strict => true`, `engine => null` (Laravel não força engine → InnoDB, default do servidor) |
| `backend/.env` | `APP_ENV=local`, `DB_CONNECTION=mysql`, `DB_HOST=mysql`, `DB_DATABASE=gpros`, usuário `gpros` |
| `backend/config/app.php` | `'timezone' => env('APP_TIMEZONE', 'UTC')` |
| Testes (`phpunit.xml`) | bloco `DB_CONNECTION=sqlite` / `DB_DATABASE=:memory:` está **comentado** → os testes de Feature rodam no **MySQL real** (`DatabaseTransactions`) |

### A.2 Padrões físicos reais comprovados no banco

| Padrão | Estado real comprovado |
|---|---|
| Engine | `InnoDB` |
| Charset/Collation de tabela | `utf8mb4` / `utf8mb4_unicode_ci` |
| PK | `bigint unsigned NOT NULL AUTO_INCREMENT` (`$table->id()`) em **todas** as tabelas |
| `users.id` | `bigint unsigned`, PRIMARY KEY |
| `companies.id` | `bigint unsigned`, PRIMARY KEY |
| `clients.id` | `bigint unsigned`, PRIMARY KEY |
| `work_sites.id` | `bigint unsigned`, PRIMARY KEY |
| `contracts.id` | `bigint unsigned`, PRIMARY KEY |
| `created_by` / `updated_by` | `bigint unsigned NULL`, **sem FK** (padrão do projeto: `companies`, `users`, `clients`, `work_sites`, `contracts`) |
| `deleted_at` (SoftDeletes) | `timestamp NULL` |
| `created_at` / `updated_at` | `timestamp NULL` |
| FKs simples | `unsignedBigInteger`/`foreignId` + `constrained()`; `ON UPDATE NO ACTION`; `ON DELETE` majoritariamente `NO ACTION`, com `CASCADE` em tabelas-filhas de metadados e `SET NULL` em referências opcionais (ex.: `contracts.client_id`, `contracts.source_proposal_id`) |
| FK composta multiempresa | **Já é padrão consolidado**: `fk_work_sites_client_company (company_id, client_id) → clients(company_id, id)`, `fk_contracts_work_site_company (company_id, work_site_id) → work_sites(company_id, id)`, `fk_implantations_client_company`, `fk_implantations_work_site_company`, `fk_posts_client_company`, `fk_contract_services_role_company`, entre outras — declaradas por `DB::statement('ALTER TABLE ... FOREIGN KEY (company_id, x_id) REFERENCES ...')` |
| Uniques multiempresa `(company_id, id)` | Presentes em `clients` (`uq_clients_company_id`), `work_sites` (`uq_work_sites_company_id`), `posts` (`uq_posts_company_id`), `employees`, `roles`, `shift_types`, `work_scales`, `supervisors`; **ausentes em `contracts`** (§22) |
| Colunas de status | `varchar` (20/30/255) na maioria; `enum(...)` em tabelas legadas (`clients`, `posts`, `work_scales`, `supervisors`, `post_supervisors`, `client_groups`, `client_proposals`, `company_documents`, `available_services`, `client_contacts`, `client_addresses`) |
| Timestamps de domínio | `dateTime` **é** padrão do projeto para timestamps de negócio: `schedules.published_at`, `time_events.event_time`, `occurrences.resolved_at`, `client_occurrences.remind_at`, `client_occurrences.resolved_at` |
| Colunas `position` / `sort_order` | **Não existem hoje em nenhuma tabela do projeto** → esta T3 define a convenção (§25) |
| Soft delete | 33 migrations usam `softDeletes()`; **nenhum `forceDelete()` existe em `app/`** → o produto nunca apaga fisicamente; a liberação de unicidade de registros soft-deleted é feita por migration de dados (ex.: `2026_05_07_160000_release_soft_deleted_company_document_cnpjs.php`) |
| Constraints `CHECK` | **Nenhuma** existe hoje no banco |

### A.3 Limitação de prova (registro explícito, exigido pela seção 2)

- A **única versão de banco comprovada** é a do ambiente local/desenvolvimento do repositório: **MySQL 8.0.46** (imagem `mysql:8.0` do `docker-compose.yml` + dump do próprio repositório).
- **Não foi comprovada** a versão do banco do ambiente de produção/staging — não há, no repositório, arquivo de configuração de deploy que fixe essa versão.
- Consequência adotada: **nenhum recurso exclusivo de MySQL 8 foi assumido como obrigatório** para a integridade do domínio. Em particular:
  - **`CHECK` constraints** (funcionais a partir do MySQL 8.0.16) **não são utilizadas na V1 (D7)** — nem como reforço, nem como opção de implementação. A obrigatoriedade de negócio é integralmente atribuída ao **Service**, replicando o padrão já adotado pelo projeto em `2026_09_04_130000_add_closing_fields_to_contracts_table.php` (“*Ambos permanecem opcionais no banco; a obrigatoriedade é aplicada por validação sempre que o status do contrato for `ended`*”). Ver §I.3.
  - **Não** se assume índice parcial/filtrado (inexistente em MySQL/MariaDB), **não** se assume expressão em `DEFAULT` e **não** se assume `ALGORITHM=INSTANT` para colunas.
- **D8 — versão do banco em produção:** a versão de produção **não é decisão funcional** desta modelagem. É registrada como **PRÉ-CONDIÇÃO TÉCNICA DE DEPLOY** (§U.6, §W): antes de qualquer migration em produção, confirmar **engine, versão, charset e collation**. A modelagem foi especificada para **não depender de recurso exclusivo do MySQL 8**, exatamente para não tornar essa confirmação um bloqueio funcional.

---

## B. Diagrama físico

```
                 ┌─────────────────────────────────────────────┐
                 │ companies (existente)   users (existente)    │
                 └──────────────┬───────────────────┬──────────┘
                                │                   │
   clients (existente) ─────────┤                   │ responsible_user_id
   work_sites (existente) ──────┤                   │ cancelled_by_user_id
   contracts (existente) ───────┤                   │ completed_by_user_id
                                │                   │ actor_user_id
                                ▼                   ▼
    ┌───────────────────────────────────────────────────────────────────────┐
    │ operational_implantations                                  (NOVA)     │
    │ PK  id                                                                │
    │ FK  company_id                 → companies(id)                        │
    │ FK  (company_id, client_id)    → clients(company_id, id)       NULL   │
    │ FK  (company_id, work_site_id) → work_sites(company_id, id)    NULL   │
    │ FK  (company_id, contract_id)  → contracts(company_id, id)   NULL ▸   │
    │ FK  responsible_user_id        → users(id)                     NULL   │
    │     planned_operation_start_date   DATE  NULL                         │
    │     actual_operation_start_date    DATE  NULL                         │
    │     status                         VARCHAR(30) NOT NULL 'planejada'   │
    │     notes                          TEXT  NULL                         │
    │     created_by / updated_by / created_at / updated_at / deleted_at    │
    │ UQ  (company_id, id)                                                  │
    └───────────────────────────────────────────────────────────────────────┘
                 │ 1:N                                        │ 1:N
                 ▼                                            ▼
    ┌───────────────────────────────────┐      ┌─────────────────────────────────┐
    │ implantation_areas        (NOVA)  │      │ implantation_history     (NOVA) │
    │ PK  id                            │      │ PK  id                          │
    │ FK  company_id → companies(id)    │      │ FK  company_id → companies(id)  │
    │ FK  (company_id, implantation_id) │      │ FK  (company_id, implantation_id)│
    │      → operational_implantations  │      │      → operational_implantations │
    │ FK  responsible_user_id → users   │      │ FK  (company_id, area_id)  NULL │
    │ FK  cancelled_by_user_id → users  │      │ FK  (company_id, task_id)  NULL │
    │     name VARCHAR(150) NOT NULL    │      │ FK  actor_user_id → users  NULL │
    │     description TEXT NULL (D5)    │      │     event_type  VARCHAR(60)     │
    │     position SMALLINT UNSIGNED 0  │      │     from_status VARCHAR(30) NULL│
    │     cancelled_at DATETIME NULL    │      │     to_status   VARCHAR(30) NULL│
    │     created_by/updated_by/...     │      │     payload JSON NULL           │
    │ UQ  (company_id, id)              │      │     occurred_at DATETIME NOT NULL│
    └───────────────────────────────────┘      │     created_at TIMESTAMP        │
                 │ 1:N                          │  APPEND-ONLY: sem updated_at,   │
                 ▼                              │  sem deleted_at, sem FK inversa │
    │ implantation_tasks        (NOVA)  │      └─────────────────────────────────┘
    │ PK  id                            │                      ▲
    │ FK  company_id → companies(id)    │                      │ task_id / area_id
    │ FK  (company_id, area_id)         │──────────────────────┘
    │      → implantation_areas(company_id, id)
    │ FK  responsible_user_id → users   │
    │ FK  completed_by_user_id → users  │
    │     title VARCHAR(150) NOT NULL   │
    │     description TEXT NULL         │
    │     notes TEXT NULL               │
    │     due_date DATE NULL            │
    │     status VARCHAR(30) 'pendente' │
    │     position SMALLINT UNSIGNED 0  │
    │     is_required TINYINT(1) 1      │
    │     completed_at DATETIME NULL    │
    │     created_by/updated_by/...     │
    │ UQ  (company_id, id)              │
    └───────────────────────────────────┘

▸ A FK composta de `contract_id` depende do **PRÉ-REQUISITO DA IMPLEMENTAÇÃO TÉCNICA**
  `UNIQUE(company_id, id)` em `contracts` — aprovado por **D1** e a executar por **migration aditiva e isolada**
  (migration nº 1 de §X). Nenhuma variante sem esse unique permanece disponível (§U).

DOMÍNIO SEPARADO E INTOCADO:
    Wizard `primeiro_acesso` → tabela `implantations` (mode, current_step, steps_status, status_*)
    `posts`, `post_supervisors`, `supervisors`, `employees` → NÃO reutilizadas
```

Ordem de dependência física entre as quatro tabelas novas:
`operational_implantations` → `implantation_areas` → `implantation_tasks`; `implantation_history` referencia as três (área e tarefa opcionalmente).

---


## C. DDL conceitual completo das 4 tabelas

> **Este DDL é especificação para revisão. NÃO foi executado. NÃO existe migration criada.**

Convenções adotadas (derivadas do ambiente real comprovado em §A):

- `ENGINE=InnoDB`, `DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci` (idêntico a 100% das tabelas existentes).
- PK `bigint unsigned AUTO_INCREMENT` (`$table->id()`).
- `company_id` sempre `bigint unsigned NOT NULL`.
- `created_by`/`updated_by` `bigint unsigned NULL` **sem FK** (padrão do projeto).
- FKs compostas declaradas fora do `Schema::create`, por `DB::statement('ALTER TABLE ... ADD CONSTRAINT ...')` — exatamente o padrão já usado em `clients`, `work_sites`, `contracts`, `posts`, `implantations`.
- `ON DELETE RESTRICT` explícito nas FKs novas (legibilidade de intenção; comportamento idêntico a `NO ACTION`/default já usado no projeto).
- Índices que servem de prefixo a uma FK são criados **antes** da FK, para que o MySQL não crie índice automático duplicado.
- Uma FK **nunca** usa `company_id` isolado como índice próprio nesta modelagem: o `UNIQUE(company_id, id)` e os `idx_*_company_*` já suprem o requisito de prefixo (evita índice redundante).
- Os comentários `-- ...` dentro dos blocos SQL abaixo são **anotações de revisão**; na implementação devem ser movidos para comentários PHP, evitando qualquer ambiguidade de dialeto/whitespace na execução.

### C.1 `operational_implantations`

```sql
CREATE TABLE `operational_implantations` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `company_id` BIGINT UNSIGNED NOT NULL,
  `client_id` BIGINT UNSIGNED DEFAULT NULL,
  `work_site_id` BIGINT UNSIGNED DEFAULT NULL,
  `contract_id` BIGINT UNSIGNED DEFAULT NULL,
  `responsible_user_id` BIGINT UNSIGNED DEFAULT NULL,
  `planned_operation_start_date` DATE DEFAULT NULL,
  `actual_operation_start_date` DATE DEFAULT NULL,
  `status` VARCHAR(30) NOT NULL DEFAULT 'planejada',
  `notes` TEXT DEFAULT NULL,
  `created_by` BIGINT UNSIGNED DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED DEFAULT NULL,
  `created_at` TIMESTAMP NULL DEFAULT NULL,
  `updated_at` TIMESTAMP NULL DEFAULT NULL,
  `deleted_at` TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_operational_implantations_company_id` (`company_id`,`id`),
  KEY `idx_oi_company_status_planned` (`company_id`,`status`,`planned_operation_start_date`),
  KEY `idx_oi_company_site_status` (`company_id`,`work_site_id`,`status`),
  KEY `idx_oi_company_client` (`company_id`,`client_id`),
  KEY `idx_oi_company_contract` (`company_id`,`contract_id`),
  KEY `idx_oi_responsible_company_status` (`responsible_user_id`,`company_id`,`status`),
  KEY `idx_oi_company_actual_date` (`company_id`,`actual_operation_start_date`),
  CONSTRAINT `fk_operational_implantations_company`
    FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_operational_implantations_client_company`
    FOREIGN KEY (`company_id`,`client_id`) REFERENCES `clients`(`company_id`,`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_operational_implantations_work_site_company`
    FOREIGN KEY (`company_id`,`work_site_id`) REFERENCES `work_sites`(`company_id`,`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_operational_implantations_contract_company`
    FOREIGN KEY (`company_id`,`contract_id`) REFERENCES `contracts`(`company_id`,`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,   -- ▸ depende do pré-requisito (§22)
  CONSTRAINT `fk_operational_implantations_responsible_user`
    FOREIGN KEY (`responsible_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

Mapeamento Laravel previsto (Blueprint):

```php
Schema::create('operational_implantations', function (Blueprint $table) {
    $table->id();
    $table->foreignId('company_id')->constrained('companies');          // FK gerada em ALTER posterior; o índice de apoio é o próprio unique (company_id, id)
    $table->unsignedBigInteger('client_id')->nullable();
    $table->unsignedBigInteger('work_site_id')->nullable();
    $table->unsignedBigInteger('contract_id')->nullable();
    $table->unsignedBigInteger('responsible_user_id')->nullable();
    $table->date('planned_operation_start_date')->nullable();
    $table->date('actual_operation_start_date')->nullable();
    $table->string('status', 30)->default('planejada');
    $table->text('notes')->nullable();
    $table->timestamps();
    $table->unsignedBigInteger('created_by')->nullable();
    $table->unsignedBigInteger('updated_by')->nullable();
    $table->softDeletes();
    $table->unique(['company_id', 'id'], 'uq_operational_implantations_company_id');
    $table->index(['company_id', 'status', 'planned_operation_start_date'], 'idx_oi_company_status_planned');
    $table->index(['company_id', 'work_site_id', 'status'], 'idx_oi_company_site_status');
    $table->index(['company_id', 'client_id'], 'idx_oi_company_client');
    $table->index(['company_id', 'contract_id'], 'idx_oi_company_contract');
    $table->index(['responsible_user_id', 'company_id', 'status'], 'idx_oi_responsible_company_status');
    $table->index(['company_id', 'actual_operation_start_date'], 'idx_oi_company_actual_date');
});
// FKs compostas e a FK de responsible_user_id: DB::statement(...) conforme bloco SQL acima.
```


### C.2 `implantation_areas`

```sql
CREATE TABLE `implantation_areas` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `company_id` BIGINT UNSIGNED NOT NULL,
  `implantation_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `description` TEXT DEFAULT NULL,
  `position` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `responsible_user_id` BIGINT UNSIGNED DEFAULT NULL,
  `cancelled_at` DATETIME DEFAULT NULL,
  `cancelled_by_user_id` BIGINT UNSIGNED DEFAULT NULL,
  `created_by` BIGINT UNSIGNED DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED DEFAULT NULL,
  `created_at` TIMESTAMP NULL DEFAULT NULL,
  `updated_at` TIMESTAMP NULL DEFAULT NULL,
  `deleted_at` TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_implantation_areas_company_id` (`company_id`,`id`),
  KEY `idx_ia_company_implantation_position` (`company_id`,`implantation_id`,`position`),
  KEY `idx_ia_responsible_company` (`responsible_user_id`,`company_id`),
  CONSTRAINT `fk_implantation_areas_company`
    FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_implantation_areas_implantation_company`
    FOREIGN KEY (`company_id`,`implantation_id`) REFERENCES `operational_implantations`(`company_id`,`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_implantation_areas_responsible_user`
    FOREIGN KEY (`responsible_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_implantation_areas_cancelled_by_user`
    FOREIGN KEY (`cancelled_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### C.3 `implantation_tasks`

```sql
CREATE TABLE `implantation_tasks` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `company_id` BIGINT UNSIGNED NOT NULL,
  `area_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(150) NOT NULL,
  `description` TEXT DEFAULT NULL,
  `responsible_user_id` BIGINT UNSIGNED DEFAULT NULL,
  `due_date` DATE DEFAULT NULL,
  `status` VARCHAR(30) NOT NULL DEFAULT 'pendente',
  `position` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `notes` TEXT DEFAULT NULL,
  `is_required` TINYINT(1) NOT NULL DEFAULT 1,
  `completed_at` DATETIME DEFAULT NULL,
  `completed_by_user_id` BIGINT UNSIGNED DEFAULT NULL,
  `created_by` BIGINT UNSIGNED DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED DEFAULT NULL,
  `created_at` TIMESTAMP NULL DEFAULT NULL,
  `updated_at` TIMESTAMP NULL DEFAULT NULL,
  `deleted_at` TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_implantation_tasks_company_id` (`company_id`,`id`),
  KEY `idx_it_company_area_position` (`company_id`,`area_id`,`position`),
  KEY `idx_it_company_area_status_required` (`company_id`,`area_id`,`status`,`is_required`),
  KEY `idx_it_company_due_date_status` (`company_id`,`due_date`,`status`),
  KEY `idx_it_responsible_company_status` (`responsible_user_id`,`company_id`,`status`),
  KEY `implantation_tasks_completed_by_user_id_foreign` (`completed_by_user_id`),   -- índice de apoio da FK (mesmo nome do gerado automaticamente)
  CONSTRAINT `fk_implantation_tasks_company`
    FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_implantation_tasks_area_company`
    FOREIGN KEY (`company_id`,`area_id`) REFERENCES `implantation_areas`(`company_id`,`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_implantation_tasks_responsible_user`
    FOREIGN KEY (`responsible_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_implantation_tasks_completed_by_user`
    FOREIGN KEY (`completed_by_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

> **`implantation_id` NÃO existe nesta tabela** (decisão fundamentada em §11 e §K).


### C.4 `implantation_history`

```sql
CREATE TABLE `implantation_history` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `company_id` BIGINT UNSIGNED NOT NULL,
  `implantation_id` BIGINT UNSIGNED NOT NULL,
  `area_id` BIGINT UNSIGNED DEFAULT NULL,
  `task_id` BIGINT UNSIGNED DEFAULT NULL,
  `event_type` VARCHAR(60) NOT NULL,
  `actor_user_id` BIGINT UNSIGNED DEFAULT NULL,
  `from_status` VARCHAR(30) DEFAULT NULL,
  `to_status` VARCHAR(30) DEFAULT NULL,
  `payload` JSON DEFAULT NULL,
  `occurred_at` DATETIME NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ih_company_implantation_occurred` (`company_id`,`implantation_id`,`occurred_at`),
  KEY `idx_ih_company_area_occurred` (`company_id`,`area_id`,`occurred_at`),
  KEY `idx_ih_company_task_occurred` (`company_id`,`task_id`,`occurred_at`),
  KEY `idx_ih_company_event_type_occurred` (`company_id`,`event_type`,`occurred_at`),
  KEY `implantation_history_actor_user_id_foreign` (`actor_user_id`),           -- índice de apoio da FK (mesmo nome do gerado automaticamente)
  CONSTRAINT `fk_implantation_history_company`
    FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_implantation_history_implantation_company`
    FOREIGN KEY (`company_id`,`implantation_id`) REFERENCES `operational_implantations`(`company_id`,`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_implantation_history_area_company`
    FOREIGN KEY (`company_id`,`area_id`) REFERENCES `implantation_areas`(`company_id`,`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_implantation_history_task_company`
    FOREIGN KEY (`company_id`,`task_id`) REFERENCES `implantation_tasks`(`company_id`,`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_implantation_history_actor_user`
    FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

Observações físicas do histórico:

1. **Append-only**: sem `updated_at`, sem `deleted_at`, sem `updated_by`, sem FK inversa apontando para esta tabela. Nenhum `UPDATE`/`DELETE` pertence ao fluxo normal (§18, §R).
2. `occurred_at` = momento do **evento funcional**; `created_at` = momento da **persistência** (mesmo padrão de `audit_log.created_at`, que usa `TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP`).
3. `payload` JSON nullable (mesmo padrão de `companies.settings`, `audit_log.before_json/after_json`, `implantations.steps_status`) — recebe apenas dados auxiliares do evento; **campos consultáveis não devem ser escondidos em JSON**.
4. `area_id`/`task_id` são **opcionais**: eventos de nível de implantação não os preenchem. Em MySQL `MATCH SIMPLE` (padrão), uma FK composta é **ignorada** quando qualquer coluna é `NULL` — logo `(company_id, area_id)` com `area_id = NULL` não é validada e não gera erro.
5. `from_status`/`to_status` são os únicos campos que guardam o par de estados da transição — não existe coluna de estado anterior na tabela de tarefas/área.

---


## D. Tabela campo-a-campo

Legenda da coluna **FK**: `CP` = FK composta `(company_id, x_id)`; `S` = FK simples; `—` = sem FK.
Legenda da coluna **Índice**: `PK`, `UQ(company_id,id)`, nome do índice, ou `auto` = índice de coluna única exigido pela FK (mesmo nome que o MySQL geraria automaticamente).
Legenda do marcador **▸**: depende do pré-requisito **D1** — `UNIQUE(company_id, id)` em `contracts`, a criar na migration nº 1 de §X.

### D.1 `operational_implantations`

| Coluna | Tipo | Nullable | Default | FK | Índice | Finalidade |
|---|---|---|---|---|---|---|
| `id` | BIGINT UNSIGNED AUTO_INCREMENT | NÃO | — | — | PK | Identificador da implantação |
| `company_id` | BIGINT UNSIGNED | NÃO | — | S → `companies.id` | prefixo de `UQ(company_id,id)` e de todos os `idx_oi_*` | Tenant da implantação (§4.1, §20) |
| `client_id` | BIGINT UNSIGNED | SIM | NULL | CP → `clients(company_id,id)` | `idx_oi_company_client` | **Contexto** (não gatilho); preenchível depois (§4.1, §23) |
| `work_site_id` | BIGINT UNSIGNED | SIM | NULL | CP → `work_sites(company_id,id)` | `idx_oi_company_site_status` | **Contexto**; base da regra “1 ativa por posto” (§8) |
| `contract_id` | BIGINT UNSIGNED | SIM | NULL | CP → `contracts(company_id,id)` ▸ | `idx_oi_company_contract` | **Contexto**; não dispara nem depende de status de contrato (§4.1). FK composta garantida pelo banco **após** o pré-requisito D1 |
| `responsible_user_id` | BIGINT UNSIGNED | SIM | NULL | S → `users.id` | `idx_oi_responsible_company_status` | Responsável geral; NULL permitido em `planejada` (§5) |
| `planned_operation_start_date` | DATE | SIM | NULL | — | `idx_oi_company_status_planned` | Data prevista de início da operação (§7) |
| `actual_operation_start_date` | DATE | SIM | NULL | — | `idx_oi_company_actual_date` | Data real de início; nunca preenchida automaticamente (§7) |
| `status` | VARCHAR(30) | NÃO | `'planejada'` | — | `idx_oi_company_status_planned`, `idx_oi_company_site_status` | Máquina de estados da implantação (§6) |
| `notes` | TEXT | SIM | NULL | — | — | Observações livres |
| `created_by` | BIGINT UNSIGNED | SIM | NULL | — | — | Auditoria de usuário (`TracksUserAudit`); sem FK, padrão do projeto |
| `updated_by` | BIGINT UNSIGNED | SIM | NULL | — | — | Auditoria de usuário |
| `created_at` | TIMESTAMP | SIM | NULL | — | — | `timestamps()` |
| `updated_at` | TIMESTAMP | SIM | NULL | — | — | `timestamps()` |
| `deleted_at` | TIMESTAMP | SIM | NULL | — | — | `SoftDeletes` (§24) |

### D.2 `implantation_areas`

| Coluna | Tipo | Nullable | Default | FK | Índice | Finalidade |
|---|---|---|---|---|---|---|
| `id` | BIGINT UNSIGNED AUTO_INCREMENT | NÃO | — | — | PK | Identificador da área |
| `company_id` | BIGINT UNSIGNED | NÃO | — | S → `companies.id` | prefixo de `UQ(company_id,id)` e `idx_ia_*` | Tenant (§20) |
| `implantation_id` | BIGINT UNSIGNED | NÃO | — | CP → `operational_implantations(company_id,id)` | `idx_ia_company_implantation_position` | Área pertence a exatamente uma implantação |
| `name` | VARCHAR(150) | NÃO | — | — | — | Nome/título da área (§9, §26) |
| `description` | TEXT | SIM | NULL | — | — | **Descrição funcional da área (D5)**. **Não** utilizada em filtro, ordenação, relacionamento, cálculo de progresso nem status |
| `position` | SMALLINT UNSIGNED | NÃO | `0` | — | `idx_ia_company_implantation_position` | Ordem persistente na implantação (§25) |
| `responsible_user_id` | BIGINT UNSIGNED | SIM | NULL | S → `users.id` | `idx_ia_responsible_company` | Responsável opcional pela área (§11 do T2.1) |
| `cancelled_at` | DATETIME | SIM | NULL | — | — (sem índice na V1 — **D6**) | **Decisão explícita de cancelamento** da área (§9, §10, §P) |
| `cancelled_by_user_id` | BIGINT UNSIGNED | SIM | NULL | S → `users.id` | auto (`idx` da FK) | Quem cancelou (§10) |
| `created_by` | BIGINT UNSIGNED | SIM | NULL | — | — | Auditoria de usuário |
| `updated_by` | BIGINT UNSIGNED | SIM | NULL | — | — | Auditoria de usuário |
| `created_at` | TIMESTAMP | SIM | NULL | — | — | `timestamps()` |
| `updated_at` | TIMESTAMP | SIM | NULL | — | — | `timestamps()` |
| `deleted_at` | TIMESTAMP | SIM | NULL | — | — | `SoftDeletes` (§24, §30) |

> **Não existe coluna `status` na área** — o estado da área é **derivado** das tarefas, exceto o cancelamento, que é persistido em `cancelled_at`/`cancelled_by_user_id`. Justificativa completa em §9.


### D.3 `implantation_tasks`

| Coluna | Tipo | Nullable | Default | FK | Índice | Finalidade |
|---|---|---|---|---|---|---|
| `id` | BIGINT UNSIGNED AUTO_INCREMENT | NÃO | — | — | PK | Identificador da tarefa |
| `company_id` | BIGINT UNSIGNED | NÃO | — | S → `companies.id` | prefixo de `UQ(company_id,id)` e `idx_it_*` | Tenant (§20) |
| `area_id` | BIGINT UNSIGNED | NÃO | — | CP → `implantation_areas(company_id,id)` | `idx_it_company_area_position`, `idx_it_company_area_status_required` | Área da tarefa; **único vínculo com a implantação** (§11) |
| `title` | VARCHAR(150) | NÃO | — | — | — | Título da tarefa (§26) |
| `description` | TEXT | SIM | NULL | — | — | Descrição; não indexada nem filtrada (§26) |
| `responsible_user_id` | BIGINT UNSIGNED | SIM | NULL | S → `users.id` | `idx_it_responsible_company_status` | Responsável **opcional** pela tarefa (§11 do T2.1) |
| `due_date` | DATE | SIM | NULL | — | `idx_it_company_due_date_status` | Prazo próprio da tarefa; base do cálculo de atraso (§28) |
| `status` | VARCHAR(30) | NÃO | `'pendente'` | — | `idx_it_company_area_status_required`, `idx_it_company_due_date_status` | Estado da tarefa (§12) |
| `position` | SMALLINT UNSIGNED | NÃO | `0` | — | `idx_it_company_area_position` | Ordem persistente dentro da área (§25) |
| `notes` | TEXT | SIM | NULL | — | — | Observações (§26) |
| `is_required` | TINYINT(1) / BOOLEAN | NÃO | `1` | — | `idx_it_company_area_status_required` | Bloqueia ou não a conclusão da implantação (§13) |
| `completed_at` | DATETIME | SIM | NULL | — | — | Momento da conclusão; `NULL` ao reabrir (§16) |
| `completed_by_user_id` | BIGINT UNSIGNED | SIM | NULL | S → `users.id` | auto | Quem concluiu; `NULL` ao reabrir (§16) |
| `created_by` | BIGINT UNSIGNED | SIM | NULL | — | — | Auditoria de usuário |
| `updated_by` | BIGINT UNSIGNED | SIM | NULL | — | — | Auditoria de usuário |
| `created_at` | TIMESTAMP | SIM | NULL | — | — | `timestamps()` |
| `updated_at` | TIMESTAMP | SIM | NULL | — | — | `timestamps()` |
| `deleted_at` | TIMESTAMP | SIM | NULL | — | — | `SoftDeletes` (§24, §30) |

### D.4 `implantation_history`

| Coluna | Tipo | Nullable | Default | FK | Índice | Finalidade |
|---|---|---|---|---|---|---|
| `id` | BIGINT UNSIGNED AUTO_INCREMENT | NÃO | — | — | PK | Identificador do evento |
| `company_id` | BIGINT UNSIGNED | NÃO | — | S → `companies.id` | prefixo de `idx_ih_*` | Tenant (§20) |
| `implantation_id` | BIGINT UNSIGNED | NÃO | — | CP → `operational_implantations(company_id,id)` | `idx_ih_company_implantation_occurred` | Implantação do evento (sempre presente) |
| `area_id` | BIGINT UNSIGNED | SIM | NULL | CP → `implantation_areas(company_id,id)` | `idx_ih_company_area_occurred` | Área do evento, quando aplicável |
| `task_id` | BIGINT UNSIGNED | SIM | NULL | CP → `implantation_tasks(company_id,id)` | `idx_ih_company_task_occurred` | Tarefa do evento, quando aplicável |
| `event_type` | VARCHAR(60) | NÃO | — | — | `idx_ih_company_event_type_occurred` | Tipo do evento funcional (§18, §R) |
| `actor_user_id` | BIGINT UNSIGNED | SIM | NULL | S → `users.id` | auto | Usuário que executou a ação |
| `from_status` | VARCHAR(30) | SIM | NULL | — | — | Estado de origem da transição |
| `to_status` | VARCHAR(30) | SIM | NULL | — | — | Estado de destino da transição |
| `payload` | JSON | SIM | NULL | — | — | Dados auxiliares do evento (ex.: prazo anterior/novo) |
| `occurred_at` | DATETIME | NÃO | — | — | prefixo `idx_ih_*` | Momento funcional do evento |
| `created_at` | TIMESTAMP | NÃO | `CURRENT_TIMESTAMP` | — | — | Momento de persistência (igual a `audit_log.created_at`) |

> **Ausências deliberadas** (§18): `updated_at`, `deleted_at`, `updated_by`, `SoftDeletes`. A ausência é parte da especificação, não uma omissão.

### D.5 Tamanhos de campos textuais (§26)

| Campo | Tipo escolhido | Padrão do projeto que justifica | Comentário |
|---|---|---|---|
| `implantation_areas.name` | `VARCHAR(150)` | `contracts.contract_name` VARCHAR(150); `work_sites.district/city` VARCHAR(150) | nome de área é rótulo curto; 150 dá folga com índice/filtro futuros possíveis |
| `implantation_areas.description` | `TEXT` | `implantation_tasks.description`, `clients.notes`, `work_sites.notes` | **D5** — descrição funcional da área; **nunca** usada em filtro, ordenação, relacionamento, cálculo de progresso ou status |
| `implantation_tasks.title` | `VARCHAR(150)` | idem acima | mesmo raciocínio; **não** usar 255 “por padrão” nem `TEXT` |
| `implantation_tasks.description` | `TEXT` | `client_proposals.observations`, `contracts.materials_equipment_inputs_notes` | texto livre extenso; **nunca** usado em filtro/índice |
| `implantation_tasks.notes` | `TEXT` | `contract_services.notes`, `client_groups.notes`, `work_sites.notes` | idem |
| `operational_implantations.notes` | `TEXT` | `clients.notes`, `work_sites.notes`, `contracts.general_notes` | idem |
| `implantation_history.event_type` | `VARCHAR(60)` | `implantations.current_step` VARCHAR(60) | vocabulário aprovado **D3** (§R.3): maior valor = `implantation.planned_date_changed` (**33 caracteres**) → **60 mantido** (margem de 27). Sem `ENUM`; sem aumento arbitrário |
| `implantation_history.from_status` / `to_status` | `VARCHAR(30)` | `contracts.status` VARCHAR(30) | mesmo domínio de `status` das entidades (§M.1) |
| `operational_implantations.status` / `implantation_tasks.status` | `VARCHAR(30)` | `contracts.status` VARCHAR(30); `implantations.status_*` VARCHAR(30) | maior valor: 12 caracteres |
| `payload` | `JSON` | `companies.settings`, `audit_log.before_json/after_json`, `implantations.steps_status` | estrutural, não textual |
| `name`/`title` usados em filtro | `VARCHAR(150)` **com índice possível** | o projeto não indexa colunas de texto longo | nenhum índice de texto é criado na V1 (§H.4) |

Critérios aplicados: evitar `VARCHAR` arbitrariamente enorme (nenhum 255 “por hábito”), evitar `TEXT` em campo filtrável (`name`, `title`, `status`, `event_type` são `VARCHAR`), e manter **coerência** com as colunas equivalentes já existentes no projeto.

---


## E. Foreign Keys

### E.1 Relação completa

| # | Nome da constraint | Tabela | Colunas | Referencia | ON DELETE | ON UPDATE |
|---|---|---|---|---|---|---|
| 1 | `fk_operational_implantations_company` | `operational_implantations` | `company_id` | `companies(id)` | RESTRICT | RESTRICT |
| 2 | `fk_operational_implantations_client_company` | `operational_implantations` | `company_id, client_id` | `clients(company_id, id)` | RESTRICT | RESTRICT |
| 3 | `fk_operational_implantations_work_site_company` | `operational_implantations` | `company_id, work_site_id` | `work_sites(company_id, id)` | RESTRICT | RESTRICT |
| 4 | `fk_operational_implantations_contract_company` ▸ | `operational_implantations` | `company_id, contract_id` | `contracts(company_id, id)` | RESTRICT | RESTRICT |
| 5 | `fk_operational_implantations_responsible_user` | `operational_implantations` | `responsible_user_id` | `users(id)` | RESTRICT | RESTRICT |
| 6 | `fk_implantation_areas_company` | `implantation_areas` | `company_id` | `companies(id)` | RESTRICT | RESTRICT |
| 7 | `fk_implantation_areas_implantation_company` | `implantation_areas` | `company_id, implantation_id` | `operational_implantations(company_id, id)` | RESTRICT | RESTRICT |
| 8 | `fk_implantation_areas_responsible_user` | `implantation_areas` | `responsible_user_id` | `users(id)` | RESTRICT | RESTRICT |
| 9 | `fk_implantation_areas_cancelled_by_user` | `implantation_areas` | `cancelled_by_user_id` | `users(id)` | RESTRICT | RESTRICT |
| 10 | `fk_implantation_tasks_company` | `implantation_tasks` | `company_id` | `companies(id)` | RESTRICT | RESTRICT |
| 11 | `fk_implantation_tasks_area_company` | `implantation_tasks` | `company_id, area_id` | `implantation_areas(company_id, id)` | RESTRICT | RESTRICT |
| 12 | `fk_implantation_tasks_responsible_user` | `implantation_tasks` | `responsible_user_id` | `users(id)` | RESTRICT | RESTRICT |
| 13 | `fk_implantation_tasks_completed_by_user` | `implantation_tasks` | `completed_by_user_id` | `users(id)` | RESTRICT | RESTRICT |
| 14 | `fk_implantation_history_company` | `implantation_history` | `company_id` | `companies(id)` | RESTRICT | RESTRICT |
| 15 | `fk_implantation_history_implantation_company` | `implantation_history` | `company_id, implantation_id` | `operational_implantations(company_id, id)` | RESTRICT | RESTRICT |
| 16 | `fk_implantation_history_area_company` | `implantation_history` | `company_id, area_id` | `implantation_areas(company_id, id)` | RESTRICT | RESTRICT |
| 17 | `fk_implantation_history_task_company` | `implantation_history` | `company_id, task_id` | `implantation_tasks(company_id, id)` | RESTRICT | RESTRICT |
| 18 | `fk_implantation_history_actor_user` | `implantation_history` | `actor_user_id` | `users(id)` | RESTRICT | RESTRICT |

Total: **18 FKs** (4 com `company_id, x_id` para entidades de negócio; 9 para `companies`/`users`; 1 dependente do pré-requisito ▸).

### E.2 Disponibilidade dos alvos (verificado no banco real)

| Alvo da FK composta | Unique exigido | Existe? |
|---|---|---|
| `clients(company_id, id)` | `uq_clients_company_id` | **SIM** |
| `work_sites(company_id, id)` | `uq_work_sites_company_id` | **SIM** |
| `operational_implantations(company_id, id)` | `uq_operational_implantations_company_id` | **CRIADO no §C.1** |
| `implantation_areas(company_id, id)` | `uq_implantation_areas_company_id` | **CRIADO no §C.2** |
| `implantation_tasks(company_id, id)` | `uq_implantation_tasks_company_id` | **CRIADO no §C.3** |
| `contracts(company_id, id)` ▸ | `uq_contracts_company_id` | **NÃO EXISTE** — §22 / §U |
| `users(company_id, id)` | — | **NÃO EXISTE e não será proposto**: `users.company_id` é nullable e o vínculo real usuário↔empresa é `user_company_access` (§20/§21). Responsáveis usam FK simples + validação no Service. |

### E.3 Regras de integridade referencial aplicadas

1. **Nenhum `ON DELETE CASCADE`** em nenhuma das 18 FKs — nenhuma operação normal pode apagar evidência de execução (§24).
2. **Nenhum `ON DELETE SET NULL`** — apagar o responsável/contexto não deve “limpar” silenciosamente um registro operacional. Contextos opcionais já são nullable **na origem** da informação.
3. `RESTRICT` explícito (comportamento idêntico a `NO ACTION`, já usado no projeto) para deixar a intenção legível no schema.
4. Todas as FKs apontam para entidades **soft-deletadas** no produto, e não existe nenhum `forceDelete()` em `app/` — portanto o `RESTRICT` **não produz impacto funcional** no fluxo atual (§36/§T).
5. `ON UPDATE RESTRICT`: nenhuma PK é alterada no produto; o default `NO ACTION` do restante do banco tem o mesmo efeito — a explicitação é apenas documental.

---


## F. Estratégia multiempresa

| Mecanismo | Aplicação física |
|---|---|
| `company_id NOT NULL` | nas **4** tabelas novas (inclusive `implantation_history`) |
| Unique `(company_id, id)` | em `operational_implantations`, `implantation_areas`, `implantation_tasks` → habilita as FKs compostas |
| FK composta `(company_id, x_id)` | em toda relação com entidade de negócio multiempresa: `clients`, `work_sites`, `contracts` ▸, `operational_implantations`, `implantation_areas`, `implantation_tasks` |
| FK simples | apenas para `companies(id)` e `users(id)` (ver §E.2) |
| Trait `BelongsToCompany` | `OperationalImplantation`, `ImplantationArea`, `ImplantationTask` — *global scope* por `company_id` + preenchimento automático em `creating` (trait existente em `backend/app/Support/Models/BelongsToCompany.php`) |
| Trait `TracksUserAudit` | `OperationalImplantation`, `ImplantationArea`, `ImplantationTask` — preenchimento automático de `created_by`/`updated_by` |
| `SoftDeletes` | `OperationalImplantation`, `ImplantationArea`, `ImplantationTask` (não no histórico) |
| `implantation_history` | Pode usar `BelongsToCompany` para leitura, mas na **escrita** o `company_id` deve ser **sempre explícito**, copiado da implantação no momento do evento — evita dependência do contexto de request em rotinas de sistema/queue e garante coerência com as FKs compostas |

### F.1 Garantia efetiva contra vínculo cross-company

| Cenário proibido | Mecanismo que impede |
|---|---|
| Implantação da Empresa A apontando para Cliente da Empresa B | FK composta `(company_id, client_id) → clients(company_id, id)` — **garantido no banco** |
| Implantação da Empresa A apontando para Posto da Empresa B | FK composta `(company_id, work_site_id) → work_sites(company_id, id)` — **garantido no banco** |
| Implantação da Empresa A apontando para Contrato da Empresa B | FK composta `(company_id, contract_id)` — **garantido no banco somente com o pré-requisito ▸ de §22** |
| Área/Tarefa de uma empresa apontando para implantação/área de outra | FK composta `(company_id, implantation_id)` / `(company_id, area_id)` — **garantido no banco** |
| Histórico de uma empresa referenciando implantação/área/tarefa de outra | FKs compostas 15/16/17 — **garantido no banco** |
| Responsável que **não acessa** a empresa da implantação | **NÃO é garantível por FK** (não existe `users(company_id, id)` e o vínculo real é `user_company_access`) → **validação obrigatória no Service** (§21) |

### F.2 Evidência do vínculo usuário↔empresa no projeto

- Tabela `user_company_access`: `company_id` NÃO NULO, `user_id` NÃO NULO, `is_active` (default 1), unique `uq_user_company_access_user_company (user_id, company_id)`, índice `idx_uca_company`.
- `App\Modules\Auth\Middleware\CompanyContext` resolve a empresa ativa **a partir do token** (`$token->company_id`) e valida `UserCompanyAccess::where('user_id',...)->where('company_id',...)->where('is_active', true)->exists()`.
- `App\Modules\Clients\Services\ClientContractService::resolveLinkedCompanyId()` repete o padrão com `DB::table('user_company_access')` para vínculo entre empresas.
- **Conclusão:** o projeto já possui o mecanismo (`user_company_access.is_active`) e já o usa para validar acesso; o Service de Implantação deve reutilizá-lo, aceitando como responsável apenas usuário com acesso ativo à `company_id` da implantação. **Não duplicar usuário por empresa** (§21).

---

## G. Estratégia de SoftDelete

### G.1 Comportamento por tabela

| Tabela | `deleted_at` | Efeito do soft delete | Hard delete |
|---|---|---|---|
| `operational_implantations` | SIM | Sai de todas as listagens/contagens (global scope + scope de exclusão do Eloquent); **não** conta como implantação ativa (§8); histórico permanece intacto | Bloqueado por `RESTRICT` (áreas, tarefas, histórico) — só é possível administrando dados manualmente |
| `implantation_areas` | SIM | Área e suas tarefas saem das consultas por padrão; histórico permanece intacto | Bloqueado por `RESTRICT` (tarefas e histórico) |
| `implantation_tasks` | SIM | Tarefa sai do cálculo de progresso e das listagens; histórico permanece intacto | Bloqueado por `RESTRICT` (histórico) |
| `implantation_history` | **NÃO** | Não é soft-deletável por definição | Bloqueado por `RESTRICT` das FKs que **ele** referencia (nada o referencia) |

### G.2 Regras

1. **Distinção obrigatória** entre *soft delete* (erro de cadastro, uso administrativo) e **cancelamento** (`status = 'cancelada'` / `cancelled_at`), que é **estado de negócio com histórico**. Cancelamento **não** é soft delete.
2. `§30` (alteração de estrutura durante execução) exige “não apagar fisicamente item que já teve atividade” → satisfeito por soft delete; a exclusão passa a ser sempre lógica.
3. **Não usar cascade físico que apague histórico funcional** (§24) → nenhuma das 18 FKs usa `CASCADE`.
4. A unicidade condicional de soft delete (o projeto a resolve por migration de dados, ex.: `2026_05_07_160000_release_soft_deleted_company_document_cnpjs.php`) **não é necessária aqui**: os uniques propostos são `(company_id, id)` — que permanece válido mesmo com `deleted_at` preenchido — e **não** existe unique sobre `position` (§25).
5. Item ativo para a futura implementação: incluir `deleted_at IS NULL` **em todas** as queries de progresso, contagem e “implantação ativa”.

---


## H. Índices e justificativas

Escala esperada (premissa registrada, não medida): dezenas de implantações por empresa/ano, ~5–15 áreas por implantação, ~5–30 tarefas por área. Os índices abaixo são projetados para **correção de plano de consulta e para as regras de negócio**, não por volume.

### H.1 `operational_implantations`

| Índice | Colunas (ordem) | Consulta que justifica | Impacto estimado de escrita |
|---|---|---|---|
| `PRIMARY` | `id` | acesso por id | — |
| `uq_operational_implantations_company_id` (UNIQUE) | `company_id, id` | (a) **habilita as FKs compostas** de áreas/tarefas/histórico; (b) padrão multiempresa já usado no projeto | Baixo. Também atende à FK `company_id → companies(id)` por prefixo, o que **dispensa** um `idx_oi_company` redundante |
| `idx_oi_company_status_planned` | `company_id, status, planned_operation_start_date` | Listagem por status (prefixo `company_id, status`) **e** “atrasadas” / ordenação por data prevista | Baixo |
| `idx_oi_company_site_status` | `company_id, work_site_id, status` | **Regra “1 implantação ativa por posto”** (§8) + listagem por posto. Prefixo `(company_id, work_site_id)` **atende à FK 3**, dispensando índice automático | Baixo |
| `idx_oi_company_client` | `company_id, client_id` | Listagem/filtro por cliente; prefixo atende à FK 2 | Baixo |
| `idx_oi_company_contract` | `company_id, contract_id` | Listagem/filtro por contrato; prefixo atende à FK 4 ▸ | Baixo |
| `idx_oi_responsible_company_status` | `responsible_user_id, company_id, status` | Visão **“Minhas”** — item **A** de §H.5 (responsável geral da implantação) + empresa [+ status]. **Ordem invertida deliberadamente**: o prefixo `responsible_user_id` atende à FK 5, evitando índice automático duplicado | Baixo |
| `idx_oi_company_actual_date` | `company_id, actual_operation_start_date` | “Histórico concluído” e filtro por período de operação real | Baixo |

Índices **não** criados e por quê: `idx(company_id)` (coberto pelo unique), `idx(deleted_at)` (o projeto não indexa `deleted_at` em nenhuma tabela; o filtro é sempre precedido de `company_id`), `idx(status)` isolado (coberto pelo prefixo de `idx_oi_company_status_planned`).

### H.2 `implantation_areas`

| Índice | Colunas (ordem) | Consulta que justifica | Impacto estimado de escrita |
|---|---|---|---|
| `PRIMARY` | `id` | acesso por id | — |
| `uq_implantation_areas_company_id` (UNIQUE) | `company_id, id` | habilita FK composta de tarefas e histórico | Baixo |
| `idx_ia_company_implantation_position` | `company_id, implantation_id, position` | Listagem **ordenada** de áreas da implantação (ordem persistente). Prefixo atende à FK 7 | Baixo |
| `idx_ia_responsible_company` | `responsible_user_id, company_id` | Visão **“Minhas”** — item **B** de §H.5 (responsável por Área **não cancelada**) e “Áreas sob minha responsabilidade”. Prefixo `responsible_user_id` atende à FK 8, evitando índice automático | Baixo |

Leitura por implantação (“esta área está cancelada?”) **não** precisa de índice dedicado: o dado está na própria linha da área.

**D6 — `idx_ia_company_cancelled_at` NÃO é criado na V1.** Não existe consulta funcional comprovada que justifique um índice sobre `cancelled_at` (coluna de baixa cardinalidade, quase sempre `NULL`). `cancelled_at` **permanece** normalmente na tabela, **sem índice**. Um índice dedicado fica registrado apenas como **evolução futura**, condicionada a evidência real de uso (ex.: relatório de cancelamento de áreas por empresa/período). Ele **não** é índice opcional da V1 e **não** consta do DDL, das contagens nem da ordem de implementação.


### H.3 `implantation_tasks`

| Índice | Colunas (ordem) | Consulta que justifica | Impacto estimado de escrita |
|---|---|---|---|
| `PRIMARY` | `id` | acesso por id | — |
| `uq_implantation_tasks_company_id` (UNIQUE) | `company_id, id` | habilita FK composta do histórico | Baixo |
| `idx_it_company_area_position` | `company_id, area_id, position` | Listagem **ordenada** de tarefas por área (§27/§25). Prefixo atende à FK 11 | Baixo |
| `idx_it_company_area_status_required` | `company_id, area_id, status, is_required` | **Progresso** (contagem por status na área) **e** pré-condição de conclusão (obrigatórias × concluídas) — duas agregações, um índice | Baixo/Médio — é o índice mantido em toda atualização de status, coluna mais “quente” |
| `idx_it_company_due_date_status` | `company_id, due_date, status` | **Tarefas atrasadas** (`due_date < hoje` **E** `status IN ('pendente','em_andamento','bloqueada')` — D4/§M.7) | Baixo |
| `idx_it_responsible_company_status` | `responsible_user_id, company_id, status` | Visão **“Minhas”** — item **C** de §H.5 (responsável por Tarefa **não cancelada** de Área **não cancelada**) e “Minhas tarefas”. Prefixo `responsible_user_id` atende à FK 12, evitando índice automático | Baixo |
| `implantation_tasks_completed_by_user_id_foreign` (auto) | `completed_by_user_id` | exigência da FK 13 (garantia referencial). **Não há consulta aprovada por “quem concluiu”** → aceita-se o índice automático de coluna única, sem criar composto | Baixo |

Por que **não** criar um índice único sobre `position`: MySQL não possui constraints adiáveis (`DEFERRABLE`). Um `UNIQUE(company_id, area_id, position)` tornaria a **reordenação** (§25, §30) inviável sem valores temporários e frágil sob concorrência. A ordenação usa `ORDER BY position, id` (desempate determinístico) e a movimentação é transacional.

### H.4 `implantation_history`

| Índice | Colunas (ordem) | Consulta que justifica | Impacto estimado de escrita |
|---|---|---|---|
| `PRIMARY` | `id` | acesso por id | — |
| `idx_ih_company_implantation_occurred` | `company_id, implantation_id, occurred_at` | **Timeline** da implantação (§18/§R). Prefixo atende à FK 15 | Baixo — histórico é append-only (só `INSERT`) |
| `idx_ih_company_area_occurred` | `company_id, area_id, occurred_at` | Eventos de uma área; prefixo atende à FK 16 | Baixo |
| `idx_ih_company_task_occurred` | `company_id, task_id, occurred_at` | Eventos de uma tarefa; prefixo atende à FK 17 | Baixo |
| `idx_ih_company_event_type_occurred` | `company_id, event_type, occurred_at` | Relatórios por tipo de evento/período (§27) | Baixo |
| `implantation_history_actor_user_id_foreign` (auto) | `actor_user_id` | exigência da FK 18. A consulta de auditoria por usuário é **`audit_log`**, não o histórico funcional (§S) → índice simples automático é suficiente | Baixo |

Resumo quantitativo (**recalculado na T3.1**, após D5/D6): **8** objetos de indexação em `operational_implantations` (PK + unique + 6 índices secundários), **4** em `implantation_areas` (PK + unique + 2), **7** em `implantation_tasks` (PK + unique + 4 + 1 automático da FK), **6** em `implantation_history` (PK + 4 + 1 automático da FK) — **25 no total**. Nenhum índice com colunas de texto longo (`TEXT`/`VARCHAR(150)`) — buscas textuais não fazem parte das consultas aprovadas (§26/§27). O único índice de texto do documento é o pré-requisito `uq_contracts_company_id` em `contracts`, que **não** pertence a estas quatro tabelas (§U).

### H.5 Visão “Minhas” — definição canônica e cobertura de índices (D9)

**Definição final (D9).** Uma **Implantação** pertence à visão “Minhas” quando o usuário autenticado satisfaz **qualquer** das três condições abaixo:

| Item | Condição | Suporte físico |
|---|---|---|
| **A** | é `operational_implantations.responsible_user_id` da Implantação | `idx_oi_responsible_company_status (responsible_user_id, company_id, status)` |
| **B** | é `implantation_areas.responsible_user_id` de uma **Área não cancelada** (`cancelled_at IS NULL`, `deleted_at IS NULL`) | `idx_ia_responsible_company (responsible_user_id, company_id)` + leitura da própria linha |
| **C** | é `implantation_tasks.responsible_user_id` de uma **Tarefa não cancelada** (`status <> 'cancelada'`, `deleted_at IS NULL`) pertencente a **Área não cancelada** | `idx_it_responsible_company_status (responsible_user_id, company_id, status)` + `JOIN` pela PK da área |

**NÃO são considerados** (proibição expressa — evita “falso positivo de responsabilidade”):
`created_by`; `updated_by`; presença em `implantation_history`; participação histórica; responsabilidade já cancelada ou inativa (área cancelada, tarefa cancelada, itens soft-deleted).

A visão representa **RESPONSABILIDADE ATUAL** — nunca histórico de participação.

**Consulta de referência (especificação, não implementada).** As três condições devem ser expressas como **`UNION` de três leituras indexadas** (cada uma partindo do índice de responsável), e não como um `OR`/`EXISTS` sobre `JOIN`s, para que cada ramo use seu índice sem `filesort` global:

```sql
-- A) responsável geral
SELECT oi.id FROM operational_implantations oi
WHERE oi.company_id = :company_id AND oi.responsible_user_id = :user_id
  AND oi.deleted_at IS NULL
UNION
-- B) responsável por área não cancelada
SELECT a.implantation_id FROM implantation_areas a
WHERE a.company_id = :company_id AND a.responsible_user_id = :user_id
  AND a.cancelled_at IS NULL AND a.deleted_at IS NULL
UNION
-- C) responsável por tarefa não cancelada de área não cancelada
SELECT a.implantation_id
FROM implantation_tasks t
JOIN implantation_areas a ON a.id = t.area_id AND a.company_id = t.company_id
WHERE t.company_id = :company_id AND t.responsible_user_id = :user_id
  AND t.status <> 'cancelada' AND t.deleted_at IS NULL
  AND a.cancelled_at IS NULL AND a.deleted_at IS NULL;
```

**Reavaliação dos índices (conclusão):** as três consultas acima já são atendidas pelos índices existentes de §H.1/§H.2/§H.3 — **nenhum índice novo é necessário** e **nenhum índice redundante é introduzido**:
- os três índices de responsável têm `responsible_user_id` como **primeira coluna** e `company_id` como segunda, que é exatamente o padrão de acesso da consulta;
- o filtro de cancelamento é avaliado **na própria linha** (`cancelled_at IS NULL`) ou no `JOIN` pela PK da área — não exige coluna indexada adicional;
- **não há denormalização de responsável** (nenhuma coluna `responsible_user_id` é copiada para a implantação a partir de áreas/tarefas) — o vínculo é resolvido por `JOIN` e pelos índices acima, conforme §I.7/§20.
- o filtro opcional de `status` continua coberto porque `status` é a **terceira** coluna dos índices de responsável de implantação e de tarefa.

---


## I. Constraints

### I.1 Constraints estruturais efetivamente propostas

| Tipo | Objeto | Definição | Motivo |
|---|---|---|---|
| PRIMARY KEY | 4 tabelas | `id` | acesso direto |
| UNIQUE | `operational_implantations` | `(company_id, id)` | pré-requisito de FK composta + padrão multiempresa |
| UNIQUE | `implantation_areas` | `(company_id, id)` | idem |
| UNIQUE | `implantation_tasks` | `(company_id, id)` | idem |
| FOREIGN KEY | 18 constraints | §E.1 | integridade referencial multiempresa |
| NOT NULL | `company_id`, `status` (impl./tarefa), `name`, `title`, `position`, `is_required`, `area_id`, `implantation_id` (área e histórico), `event_type`, `occurred_at`, `created_at` (histórico) | — | invariantes de negócio |
| DEFAULT | `status` impl. = `'planejada'`; `status` tarefa = `'pendente'`; `position` = `0`; `is_required` = `1`; `created_at` (histórico) = `CURRENT_TIMESTAMP` | — | §6, §12, §13, §25 |

### I.2 Constraints de consistência **não** representáveis de forma simples e portável

| Regra de negócio | Por que não vai ao banco | Onde é garantida |
|---|---|---|
| Responsável geral obrigatório a partir de `em_andamento` | condicional a `status` (§5 proíbe “gambiarra de banco”) | **Service**, na transição de status |
| `planned_operation_start_date` obrigatória antes de `em_andamento` | idem (§7) | **Service** |
| `actual_operation_start_date` obrigatória para conclusão | idem (§7, §15) | **Service** |
| Conclusão exige 100% das tarefas obrigatórias aplicáveis | agregação entre tabelas; não expressável em `CHECK` | **Service**, em transação |
| Uma implantação ativa por posto | ver §J — nenhuma constraint simples e portável (§8) | **Service** com lock transacional |
| Coerência Cliente × Posto × Contrato | cruza 3 tabelas + dados da linha | **Service** (§K) |
| Responsável com acesso ativo à empresa | depende de `user_company_access` (tabela separada) | **Service** (§L) |
| Transições de estado permitidas | matriz de estados (§M) | **Service** (máquina de estados) |
| `cancelled_at` ⟺ `cancelled_by_user_id` | regra condicional — **`CHECK` não é usado na V1 (D7)** | **Service**, gravando o par de forma atômica |

### I.3 `CHECK` constraints — **NÃO utilizadas na V1 (decisão final D7)**

**Decisão final:** **nenhuma `CHECK` constraint é criada na V1** — para status, transições, regras condicionais ou regras operacionais. As propostas de `CHECK` que existiam na versão anterior deste documento foram **removidas** do DDL oficial e **não** permanecem como opção de implementação da V1.

Divisão de responsabilidade fixada:

| Camada | Responsabilidade na V1 |
|---|---|
| **Banco de dados** | integridade **estrutural**: `NOT NULL`, `DEFAULT`, `FOREIGN KEY`, `UNIQUE` e índices |
| **Service** (aplicação) | domínio de `status`; transições de estado; conclusão; reabertura; cancelamento; coerência de contexto (Cliente × Posto × Contrato); responsáveis (existência e acesso ativo à empresa); datas; e todas as demais **regras operacionais** |

Consequências físicas:

1. O DDL de §C contém **apenas** PKs, uniques `(company_id, id)`, índices e FKs — **nenhuma cláusula `CHECK`**.
2. A modelagem deixa de depender de recurso disponível apenas a partir do MySQL 8.0.16 → **elimina** a antiga dependência de versão de produção para fins de `CHECK` (coerente com D8/§A.3).
3. A ausência de `CHECK` **não** enfraquece nenhuma regra aprovada: todas as regras condicionais já eram atribuídas ao Service (§I.2) e permanecem verificadas dentro de transação.
4. `CHECK` poderá ser reavaliado no futuro apenas como decisão nova e explícita do Gerente — **não** é escopo da V1 nem item pendente deste documento.


### I.4 Decisão física: status da ÁREA é derivado (com cancelamento explícito persistido)

**Não existe coluna `status` em `implantation_areas`.** Justificativa:

1. Os estados `pendente`, `em_andamento` e `concluida` da área são **função pura** das tarefas aplicáveis — persistir seria redundância sujeita a divergência (§9, §14).
2. Existe **uma exceção real**: a área pode ser **cancelada manualmente**, e isso **não** é derivável das tarefas (uma área com todas as tarefas canceladas individualmente não é a mesma coisa que uma área cancelada; e uma área cancelada pode ter tarefas concluídas historicamente).
3. Solução física adotada: persistir **apenas a decisão explícita** — `cancelled_at` (quando) + `cancelled_by_user_id` (quem). Rastreabilidade exigida pela §10.
4. **Não** foi adotada nenhuma coluna de estado redundante (ex.: `is_cancelled` boolean ou `status` varchar): `cancelled_at` já carrega a decisão **e** a informação temporal, sem risco de dupla fonte de verdade.
5. Estados derivados da área (§9), em ordem de precedência:

| Precedência | Condição | Estado derivado |
|---|---|---|
| 1 | `cancelled_at IS NOT NULL` | `cancelada` |
| 2 | `total_aplicaveis > 0` **e** `concluidas_aplicaveis = total_aplicaveis` | `concluida` |
| 3 | existe tarefa aplicável com `status IN ('em_andamento','bloqueada')` **ou** (`concluidas_aplicaveis > 0`) | `em_andamento` |
| 4 | caso contrário (inclusive `total_aplicaveis = 0`) | `pendente` |

> Área **sem tarefas aplicáveis** nunca é `concluida` — coerente com a regra de denominador zero (§14). Ver §N.

6. A área cancelada **não** participa do progresso global e **não** impede a conclusão da implantação (§10, §14, §O).

### I.5 Decisão física: `is_required`

- `is_required` é **persistido** (`TINYINT(1) NOT NULL DEFAULT 1`) porque é **decisão do usuário** por tarefa, não estado derivado.
- Semântica fixada (§13): `true` = precisa estar concluída para permitir a conclusão da implantação; `false` = não bloqueia o encerramento.
- **`is_required` não altera o denominador do progresso** — ambas participam normalmente enquanto ativas (§13, §14, §N).
- Default `1` validado como tecnicamente adequado: `NOT NULL`, valor constante, custo nulo em `INSERT`, e corresponde ao cenário conservador (tarefa criada sem marcação explícita bloqueia a conclusão até ser concluída ou desmarcada). Alternativa `0` foi descartada por enfraquecer silenciosamente a §15.
- Nenhuma tabela de dependência, `dependency_id` ou `is_blocking` é criada (§12, §31).

### I.6 Decisão física: `position`

- Tipo `SMALLINT UNSIGNED NOT NULL DEFAULT 0` (`$table->unsignedSmallInteger('position')->default(0)`).
  - Motivo: ordem é local ao pai (área dentro da implantação, tarefa dentro da área); 65.535 posições são folgadamente suficientes e o tipo ocupa metade de um `INT` — inclusive considerando a prática de posições espaçadas (ex.: `10, 20, 30`) para inserções intermediárias sem reescrever a lista.
  - Precedente de uso do tipo no projeto: `contracts.term_months` (`unsignedSmallInteger`).
- **Reordenação esvaziada/duplicada é permitida pelo banco** de propósito (nenhum unique sobre `position` — ver §H.3); a consistência da ordem é responsabilidade da operação transacional de mover (§25, §30).
- Ordenação de leitura obrigatória: `ORDER BY position ASC, id ASC` (desempate determinístico, evita ordem instável em caso de empate).

---


### I.7 Decisão de normalização — `implantation_id` NÃO existe em `implantation_tasks` (DECISÃO FINAL)

| Critério | **A — Normalizado** (DECISÃO FINAL, adotada): `Task → Area → Implantation` | B — Desnormalizado (**descartada** — histórico da análise) |
|---|---|---|
| Filtro “todas as tarefas da implantação X” | `JOIN implantation_areas ON a.id = t.area_id AND a.company_id = t.company_id WHERE a.implantation_id = X` | `WHERE implantation_id = X` — sem JOIN |
| Progresso por implantação | agregação por área (o `JOIN` já é necessário para excluir áreas canceladas) | a agregação **ainda** exigiria o `JOIN` com a área para saber se ela está cancelada → benefício **anulado** |
| Integridade | **garantida**: a área pertence a uma única implantação; não existe estado inconsistente possível | exigiria FK composta de **três** colunas `(company_id, area_id, implantation_id) → implantation_areas(company_id, id, implantation_id)`, forçando **outro unique de 3 colunas** em `implantation_areas` só para viabilizar a FK |
| Atualização | 1 tabela | mover tarefa entre áreas exigiria atualizar 2 colunas de forma atômica (risco de divergência) |
| Custo de escrita | menor (1 índice e 1 coluna a menos) | maior | 
| Volume | dezenas de tarefas por implantação; custo de JOIN irrelevante | idem |

**DECISÃO FINAL: A (normalizado). `implantation_id` NÃO existe em `implantation_tasks`.** A alternativa B está **descartada** e consta acima apenas como histórico textual da análise; não é opção disponível para a implementação.

Motivos decisivos (analisados, não supostos):
1. O `JOIN` com a área **é inevitável** em toda consulta de progresso/atraso, porque a exclusão de área cancelada (§14) exige ler `implantation_areas.cancelled_at`. Logo, a “economia de JOIN” que justificaria a denormalização **não se materializa**.
2. Manter integridade com B exigiria um unique de 3 colunas em `implantation_areas` — complexidade adicional sem benefício comprovado (§11: “somente recomendar se houver benefício real comprovável”).
3. Nenhum requisito de performance aprovado exige leitura sem `JOIN`; a escala operacional é de dezenas de linhas por implantação.
4. Se um *profile* futuro comprovar necessidade, a coluna pode ser adicionada de forma **aditiva** (migration própria + backfill + FK) sem quebrar o modelo A; o caminho inverso (remover B) seria destrutivo. **A assimetria de risco favorece A.**

---


### I.8 Proibições estruturais (§31) e registro de permissões (§32)

**NÃO** são criados, nesta V1, nenhum dos itens abaixo (§31):

`template_id`, `workflow_id`, `workflow_definition_id`, `trigger_id`, `workflow_templates`, `workflow_definitions`, `workflow_triggers`, `template_areas`, `template_tasks`.

O módulo Implantação apenas materializa `Implantação → Áreas → Tarefas`. A execução **não** depende fisicamente de tabelas que ainda não existem; quando o módulo de Workflow futuro existir, ele poderá **criar** essa estrutura (via Service, usando as mesmas tabelas). A estrutura dinâmica em linhas (§I.7, T2.1 §16.3) é o que preserva essa compatibilidade — nenhuma coluna de template/origem é necessária.

**Permissões (§32):** não implementadas nesta tarefa. Fica registrada apenas a necessidade futura de operações independentes, sem definir slug/perfil agora:

| Operação futura | 
|---|
| visualizar implantação |
| criar/iniciar implantação |
| editar implantação |
| atribuir responsável |
| concluir tarefa |
| cancelar tarefa |
| concluir implantação |
| reabrir implantação |
| cancelar implantação |

Mecanismo já existente a ser reutilizado na tarefa de permissões: middleware `module.permission:<modulo>.<recurso>,<acao>` (ex.: `module.permission:worksites.cadastro,view` em `app/Modules/WorkSites/Routes/api.php`), com módulos/hierarquia em `modules` + `group_module_permissions`/`group_template_permissions` e seeders dedicados. **Nenhuma linha de seeder/módulo é tocada nesta tarefa.**

---

## J. Regra da implantação ativa por Posto

### J.1 Regra (§8)

- Um mesmo `work_site` pode ter **várias implantações históricas**.
- Pode ter **no máximo UMA implantação ativa**.
- Ativas: `planejada`, `em_andamento`, `pausada`. Não ativas: `concluida`, `cancelada`.
- A verificação considera ainda `deleted_at IS NULL` (implantação soft-deleted não é ativa) e `work_site_id IS NOT NULL` (sem posto informado, a regra não se aplica — §23).

### J.2 Análise técnica de garantia no banco

| Abordagem | Viável? | Veredito |
|---|---|---|
| Índice parcial/filtrado (`UNIQUE ... WHERE status IN (...)`) | **NÃO** existe em MySQL/MariaDB | descartado |
| `UNIQUE(company_id, work_site_id)` puro | Sintaticamente sim, semanticamente **incorreto**: impediria implantações históricas, que a §8 expressamente permite | descartado |
| Coluna gerada + `UNIQUE` (ex.: `active_site_key = CASE WHEN status IN (...) AND deleted_at IS NULL THEN work_site_id END`, com `UNIQUE(company_id, active_site_key)`) | **Sim, tecnicamente** em MySQL 8.0 (vários `NULL` convivem em índice unique) | **PROIBIDO na V1** — *workaround* expressamente vedado (§17 da especificação consolidada); ver abaixo |
| `TRIGGER` | Sim | **PROIBIDO na V1** |
| Validação transacional no Service + lock consistente | Sim | **OBRIGATÓRIO na V1** |

Motivos para **não** usar a coluna gerada:
1. Duplica a lista de status “ativos” **dentro do DDL** — se um novo status ativo surgir, o banco deixa de proteger **silenciosamente** (divergência DDL × aplicação).
2. Acopla a constraint à semântica de soft delete (`deleted_at`), regra que passa a existir em dois lugares.
3. Insere uma coluna “fantasma” que aparece em `SELECT *`, dumps e ferramentas de introspecção.
4. É exatamente o caso que a §8 classifica como *workaround complexo / comportamento obscuro*.

### J.3 Solução recomendada (BACKEND, obrigatória na futura implementação)

1. **Índice de apoio físico**: `idx_oi_company_site_status (company_id, work_site_id, status)` (§H.1) — transforma a verificação em leitura de faixa indexada, não *scan*.
2. **Verificação transacional** em `create` / `update` / ativação / reabertura, **dentro de uma única transação**:
   - `SELECT id FROM work_sites WHERE id = :work_site_id AND company_id = :company_id FOR UPDATE;` → **lock de linha no registro-pai**;
   - `SELECT id FROM operational_implantations WHERE company_id = :company_id AND work_site_id = :work_site_id AND deleted_at IS NULL AND status IN ('planejada','em_andamento','pausada') AND id <> :own_id FOR UPDATE;` → se houver linha, rejeitar com erro de validação.
3. Por que o **lock no registro-pai** (e não apenas na tabela filha): o lock em linha **existente** de `work_sites` é adquirido de forma determinística por todos os fluxos que podem ativar uma implantação e **serializa** as concorrências independentemente do nível de isolamento, sem depender de *gap locks* (sensíveis a `READ COMMITTED` × `REPEATABLE READ`).
4. O `SELECT ... FOR UPDATE` extra sobre as implantações é defesa em profundidade (rechecagem após o lock). A criação deve ocorrer **depois** das duas leituras, na mesma transação.
5. Erro de negócio esperado: “Este Posto já possui uma implantação ativa.” (texto final é decisão de produto/UI).

### J.4 Limitação explícita e residual

- Sem constraint física, o banco **sozinho** não impede duas linhas ativas em caso de *bypass* do Service (`INSERT` manual, importação, rotina futura que não utilize o Service). Risco **aceito e documentado**.
- As alternativas estruturais foram **expressamente proibidas** para a V1 (§17 da especificação consolidada) e **não** ficam disponíveis como decisão pendente:
  - **`TRIGGER`** — proibido;
  - **coluna gerada + `UNIQUE`** (workaround dependente de status) — proibido, pelos quatro motivos listados em §J.2;
  - **`UNIQUE` artificial dependente de status** — proibido;
  - **índice parcial/filtrado** — inexistente em MySQL/MariaDB.
- A garantia obrigatória é, portanto, **Service + transação + locking adequado** (§J.3), apoiada pelo índice `idx_oi_company_site_status` — e nada mais.

---


## K. Regras de Client / WorkSite / Contract

### K.1 O que o banco garante

| Campo informado | Garantia física | Como |
|---|---|---|
| `client_id` | pertence à **mesma** `company_id` da implantação | FK composta 2 |
| `work_site_id` | idem | FK composta 3 |
| `contract_id` | idem — **garantido pelo banco após o pré-requisito D1** | FK composta 4 |

### K.2 O que o banco **não** garante (validação obrigatória no Service, §23)

| Coerência exigida | Regra a validar |
|---|---|
| Cliente + Posto | `work_sites.client_id = operational_implantations.client_id` |
| Posto + Contrato | `contracts.work_site_id = operational_implantations.work_site_id` |
| Cliente + Contrato (quando o contrato possuir `client_id`) | `contracts.client_id = operational_implantations.client_id` |

- **Nullable ≠ ausência de integridade** (§23): quando o campo é informado, a coerência é obrigatória; quando é `NULL`, nada é exigido.
- `client_id`, `work_site_id` e `contract_id` permanecem **nullable fisicamente** (§4.1) — a modelagem **preserva o preenchimento posterior**, porque o momento em que Cliente/Posto/Contrato ficam disponíveis não foi definido no conceito e **não** deve ser presumido pelo executor.
- O gatilho/origem que cria a implantação **não** faz parte deste domínio (§1.2 do T2.1 — *FORA DO ESCOPO ATUAL / RESPONSABILIDADE DE INTEGRAÇÃO FUTURA*) e não produziu nenhuma coluna física.

### K.3 Risco funcional explicitamente assumido

Uma implantação `planejada` sem `work_site_id` **não é alcançada** pela regra “1 ativa por posto” (§J). Isso é intencional e deriva da §4.1/§23: a regra só se aplica ao posto efetivamente vinculado.

---

## L. Regras de responsáveis / users

### L.1 Modelo físico adotado (§20, §21)

| Aspecto | Decisão física | Justificativa |
|---|---|---|
| FK dos responsáveis | **FK simples** `responsible_user_id → users(id)`, `completed_by_user_id → users(id)`, `cancelled_by_user_id → users(id)`, `actor_user_id → users(id)` | `users` **não** possui `UNIQUE(company_id, id)` (verificado); `users.company_id` é nullable e **não é** o vínculo real de acesso. Criar essa unique + FK composta (com `company_id` nullable) seria incorreto e não provaria acesso |
| Garantia de acesso do usuário à empresa | **Service** (`user_company_access` com `is_active = true`) | §21 |
| Duplicação de usuário por empresa | **Não** | §21 |
| `users.role` como papel operacional | **Não utilizar** | restrição expressa do T2.1 §11 |
| Papel do `company.context` | Middleware já resolve a empresa ativa do request e valida `user_company_access` — as rotas futuras do módulo devem usar o mesmo stack (`token.expiration`, `auth:sanctum`, `company.context`, `password.changed`) | padrão de `WorkSites/Routes/api.php` e `Wizard/Routes/api.php` |

### L.2 Validação obrigatória no Service (usuário responsável)

Para **atribuir** um responsável (geral, de área ou de tarefa), validar:

1. `users.id` existe (a FK já garante no banco);
2. existe `user_company_access` com `user_id = :responsavel`, `company_id = :company_id_da_implantação`, `is_active = true`;
3. o usuário não está soft-deleted.

> Observação: o middleware `CompanyContext` valida o acesso do **usuário logado**; ele **não** valida o acesso do **usuário que está sendo atribuído**. Por isso a checagem do item 2 é responsabilidade explícita do Service.

### L.3 Regras de obrigatoriedade dos responsáveis (§5, T2.1 §11)

| Responsável | Obrigatório? | Momento |
|---|---|---|
| Implantação — responsável geral | Pode ser `NULL` em `planejada`; **obrigatório** a partir de `em_andamento` | regra de **Service** (não representável no banco) |
| Área | **Opcional** | sempre |
| Tarefa | **Opcional** | sempre |

---


## M. Estados e matrizes de transição

### M.1 Tipo físico dos status — decisão e justificativa (§6)

**Adotado: `VARCHAR(30)` com domínio validado pela aplicação. `ENUM` do banco NÃO será usado.**

Justificativa baseada no estado real do projeto:

| Evidência | Leitura |
|---|---|
| `contracts.status` = `varchar(30) NOT NULL DEFAULT 'active'` (após `2026_09_04_120000_normalize_contract_status_case.php`, que **converteu** valores legados em maiúsculas para a taxonomia minúscula e **reescreveu a coluna como VARCHAR**) | a evolução mais recente do projeto **saiu** do padrão `ENUM`/maiúsculas e convergiu para `VARCHAR` minúsculo |
| `implantations.status_geral` e as 5 colunas `status_*` do Wizard = `varchar(30)` default `'pendente'`/`'PENDENTE'` | a tabela vizinha (Wizard) usa `VARCHAR(30)` |
| `companies.status`, `users.status` = `varchar` | padrão dominante |
| `Model Contract::status()` (Attribute) normaliza para minúsculas em `get`/`set` | o projeto resolve domínio/caixa **na aplicação**, não no banco |
| `ENUM` existe apenas em tabelas legadas (`clients`, `posts`, `work_scales`, `supervisors`, `post_group`, `client_groups`, `client_proposals`, `company_documents`, `available_services`, `client_contacts`, `client_addresses`) | é padrão **legado**, não o padrão evolutivo |

Consequências físicas fixadas:

1. `VARCHAR(30)` em `operational_implantations.status`, `implantation_tasks.status`, `implantation_history.from_status` e `implantation_history.to_status`.
   - Valor mais longo do domínio aprovado: `em_andamento` (12 caracteres) → 30 confere folga sem desperdício e **alinha com `contracts.status`**, coluna mais recentemente padronizada do projeto.
2. **Nunca misturar maiúsculas/minúsculas** (§6): todos os valores são **minúsculos**, exatamente como a taxonomia aprovada (`planejada`, `em_andamento`, `pausada`, `concluida`, `cancelada` / `pendente`, `em_andamento`, `bloqueada`, `concluida`, `cancelada`).
   - Diferente das tabelas legadas (`work_sites.status = 'ACTIVE'`, Wizard `'PENDENTE'`), o novo domínio **não** herda a caixa alta.
3. `DEFAULT` conforme aprovado: implantação `'planejada'`; tarefa `'pendente'`.
4. O domínio dos valores é validado na aplicação (Request/Service/Enum PHP), **sem** `ENUM` do banco — permite evolução (novo status) sem `ALTER TABLE` e sem `CHECK` obrigatório.

### M.2 Matriz de transição — IMPLANTAÇÃO

| De | Para | Permitida | Pré-condições de negócio (Service) | Efeitos |
|---|---|---|---|---|
| `planejada` | `em_andamento` | ✔ | `responsible_user_id` preenchido (§5); `planned_operation_start_date` preenchida (§7) | histórico `implantation.status_changed` (from/to status) |
| `planejada` | `cancelada` | ✔ | — | histórico `implantation.status_changed`; registro passa a somente leitura |
| `em_andamento` | `pausada` | ✔ | — | histórico `implantation.status_changed` |
| `em_andamento` | `concluida` | ✔ | **todas as pré-condições da §15 / §O** | histórico `implantation.status_changed` |
| `em_andamento` | `cancelada` | ✔ | — | histórico `implantation.status_changed`; somente leitura |
| `pausada` | `em_andamento` | ✔ | `responsible_user_id` preenchido (§5) | histórico `implantation.status_changed` |
| `pausada` | `cancelada` | ✔ | — | histórico `implantation.status_changed`; somente leitura |
| `concluida` | `em_andamento` | ✔ | **reabertura explícita** (§16): motivo obrigatório + usuário + data/hora + histórico | histórico `implantation.reopened` com motivo em `payload`. **`actual_operation_start_date` NÃO é limpa** (fato histórico ocorrido) |
| `cancelada` | qualquer | ✘ | termina o ciclo operacional (§17) | — |
| qualquer | mesma | ✘ (no-op) | — | — |

`concluida` e `cancelada` são **somente leitura** (§17, §30): qualquer alteração exige reabertura (apenas a partir de `concluida`).

### M.3 Matriz de transição — TAREFA

| De | Para | Operação | Permitida | Efeitos |
|---|---|---|---|---|
| `pendente` | `em_andamento` | iniciar | ✔ | histórico `task.status_changed` (`from_status = pendente`) |
| `pendente` | `bloqueada` | bloquear | ✔ | histórico `task.status_changed` (`from_status = pendente`) |
| `pendente` | `concluida` | concluir | ✔ | `completed_at = now()`, `completed_by_user_id = usuário`; histórico `task.completed` |
| `pendente` | `cancelada` | cancelar | ✔ | histórico `task.cancelled`; não participa do progresso |
| `em_andamento` | `bloqueada` | bloquear | ✔ | histórico `task.status_changed` (`from_status = em_andamento`) |
| `em_andamento` | `concluida` | concluir | ✔ | `completed_at`/`completed_by_user_id`; histórico `task.completed` |
| `em_andamento` | `cancelada` | cancelar | ✔ | histórico `task.cancelled` |
| `em_andamento` | `pendente` | (voltar) | ✘ | não consta como operação aprovada (§29 lista: iniciar, bloquear, desbloquear, concluir, reabrir, cancelar) |
| `bloqueada` | `em_andamento` | desbloquear | ✔ | histórico `task.status_changed` (`from_status = bloqueada`) — destino **determinístico** (D2, §M.4) |
| `bloqueada` | `pendente` | desbloquear | ✘ | **removido por D2**: o estado de retorno **não** é lido do histórico; a máquina de estados é determinística |
| `bloqueada` | `concluida` | — | ✘ **derivada**: exigiria resolver o bloqueio sem registrá-lo; o caminho aprovado é `desbloquear` → `concluir` | — |
| `bloqueada` | `cancelada` | cancelar | ✔ | histórico `task.cancelled` |
| `concluida` | `em_andamento` | reabrir | ✔ (explícito, §16) | **`completed_at = NULL` e `completed_by_user_id = NULL`**; a conclusão anterior **permanece no histórico** (evento `task.completed` + novo `task.reopened`); nenhuma tabela de versões é criada |
| `concluida` | `cancelada` | — | ✘ **derivada** de §10/§17/§24: apagar/cancelar historicamente uma execução já concluída destruiria evidência de execução | — |
| `cancelada` | qualquer | — | ✘ terminal (§17): “tarefa cancelada não retorna ao fluxo normal” | — |

**Matriz final consolidada (transições permitidas) — D2 aplicada:**

```
pendente     → em_andamento   (iniciar)
pendente     → bloqueada      (bloquear)
pendente     → concluida      (concluir)
pendente     → cancelada      (cancelar)

em_andamento → bloqueada      (bloquear)
em_andamento → concluida      (concluir)
em_andamento → cancelada      (cancelar)

bloqueada    → em_andamento   (desbloquear — SEMPRE)
bloqueada    → cancelada      (cancelar)

concluida    → em_andamento   (SOMENTE por REABERTURA explícita)

cancelada    → nenhuma transição operacional
```

- `concluida → em_andamento` depende de **reabertura explícita** — nunca de um `update` genérico (§Q.2).
- `bloqueada → em_andamento` é **determinística** (D2): o Service **não** consulta `implantation_history` para decidir o estado de retorno. O histórico **registra** a transição, mas **não** controla o estado corrente.
- Nenhum status novo é criado; `em_andamento → pendente` e `bloqueada → pendente` permanecem **proibidos**.
- Bloco de proibições derivadas (não introduzem estado novo nem coluna nova; decorrem dos princípios explicitados na especificação):
`bloqueada → concluida` e `concluida → cancelada`.


### M.4 Desbloqueio de tarefa — decisão final (D2)

**DECISÃO FINAL (D2): `bloqueada → em_andamento`, sempre.**

| Aspecto | Definição final |
|---|---|
| Estado de destino | `em_andamento` — **fixo e determinístico** |
| Leitura do histórico | **NÃO**. O Service **não** consulta `implantation_history` para decidir o estado de retorno |
| Papel do histórico | **registra** a transição (`task.status_changed`, `from_status = 'bloqueada'`, `to_status = 'em_andamento'`) — **não controla** o estado corrente |
| Efeito no progresso | nenhum (`bloqueada` e `em_andamento` são igualmente **não concluídas**) |
| Efeito no estado derivado da área | a área permanece `em_andamento` (não retrocede para `pendente`) |
| Coluna nova | **nenhuma** |
| Status novo | **nenhum** |

As alternativas de destino (`→ pendente` e “restaurar o estado anterior ao bloqueio lido do histórico”) foram **descartadas** pela decisão D2 e **não** permanecem disponíveis. Em particular, o campo `from_status` continua existindo na timeline apenas para **registro histórico** (§R), nunca como fonte de decisão de estado.

> Consequência direta: a máquina de estados de tarefa é **determinística** por construção (§M.3) — o mesmo estado de origem e a mesma operação produzem sempre o mesmo estado de destino.

### M.5 Estados da ÁREA (derivados) e transição de cancelamento

- A área **não possui máquina de estados persistida** (§I.4). Seus estados são calculados (§I.4 tabela de precedência): `pendente`, `em_andamento`, `concluida`, `cancelada`.
- A **única** transição explícita de área é o **cancelamento**:
  - `ativo → cancelada` (registra `cancelled_at` + `cancelled_by_user_id`; evento `area.cancelled`);
  - `cancelada → ativo` **não existe** (§17: “Área cancelada não retorna ao fluxo normal”).
- Operações de **criar**, **renomear**, **reordenar** e **trocar responsável** da área **não** são transições de estado derivado — são edições de dados permitidas conforme §30 (§M.6) e produzem os eventos `area.created`, `area.updated`, `area.reordered` e `area.responsible_changed` (§R.3).

### M.6 Alteração de estrutura durante a execução (§30)

| Estado da implantação | Criar | Editar título/descrição/responsável/prazo/observação | Reordenar | Cancelar item | Remover item |
|---|---|---|---|---|---|
| `planejada` | ✔ (área e tarefa) | ✔ | ✔ | ✔ | ✔ — pode **soft delete** (nada teve atividade ainda) |
| `em_andamento` | ✔ (adicionar área/tarefa) | ✔ | ✔ | ✔ (área `cancelled_at`, tarefa `status = 'cancelada'`) | ✘ **não apagar fisicamente**; item que já teve atividade só pode ser **cancelado** |
| `pausada` | ✔ (as mesmas regras de `em_andamento`) | ✔ | ✔ | ✔ | ✘ idem |
| `concluida` | ✘ | ✘ | ✘ | ✘ | ✘ — **somente leitura**; alterar exige **reabrir** |
| `cancelada` | ✘ | ✘ | ✘ | ✘ | ✘ — **somente leitura** (§17) |

Sustentação física da regra (§30): a modelagem suporta todas as operações **sem perda de histórico** porque
(a) remoção é `SoftDeletes` (`deleted_at`), nunca `DELETE`;
(b) cancelamento usa `cancelled_at` (área) e `status = 'cancelada'` (tarefa), preservando as linhas;
(c) `position` permite reordenação transacional;
(d) `implantation_history` registra cada evento, inclusive os ocorridos após `em_andamento`.

---


### M.7 Atraso — estado estritamente calculado (§28)

**Nenhuma coluna `is_overdue` (ou equivalente) é criada.** Atraso é derivado em consulta.

| Alvo | Definição técnica | Consulta de referência |
|---|---|---|
| **Implantação atrasada** | `planned_operation_start_date <` data atual **E** `status IN ('planejada','em_andamento','pausada')` (+ `deleted_at IS NULL`, consolidação estrutural de §G.2) | índice `idx_oi_company_status_planned` (§H.1) |
| **Tarefa atrasada** | `due_date <` data atual **E** `status IN ('pendente','em_andamento','bloqueada')` (+ `deleted_at IS NULL` e Área não soft-deleted/**não cancelada**, conforme §N.2) | índice `idx_it_company_due_date_status` (§H.3) |
| **Implantação iniciada com atraso** (indicador derivado complementar, **não** é a definição de “atrasada” e **não** alimenta a visão “Atrasadas” de §18 do T2.1) | `actual_operation_start_date IS NOT NULL AND actual_operation_start_date > planned_operation_start_date` | `idx_oi_company_actual_date` |

**Definição final consolidada (D4) — texto normativo:**

```
Implantação atrasada:
    planned_operation_start_date < data atual
    AND status IN ('planejada', 'em_andamento', 'pausada')

Tarefa atrasada:
    due_date < data atual
    AND status IN ('pendente', 'em_andamento', 'bloqueada')
```

- `concluida` e `cancelada` **nunca** são atrasadas em ambos os alvos.
- **Não** se persiste `is_overdue` (nem qualquer equivalente) e **não** se cria o status `atrasada`. Atraso é **condição derivada**, calculada em consulta (§28).
- O status de destino coincide exatamente com o conjunto de status considerados aplicáveis/ativos — nenhuma regra condicional nova, nenhum `CHECK` (D7) e nenhuma coluna nova.

Observações técnicas:

1. A comparação usa a data atual; a futura implementação deve decidir entre data do **banco** e data da **aplicação** (UTC, §A). A escolha **não** altera o schema nem a definição acima.
2. `pausada` continua contando como atrasada porque §8 a classifica como **ativa** — decisão derivada, não nova.
3. Tarefa de **área cancelada** não é “atrasada” (§10: não participa de nada).
4. O indicador “implantação iniciada com atraso” é **informativo e complementar**: mede o desvio previsto × realizado, **não** define o conjunto de implantações atrasadas e **não** concorre com a definição final de D4 — não há mais nenhuma decisão pendente sobre este ponto.

---

## N. Cálculo de progresso

### N.1 Nenhuma coluna de progresso é criada (§14)

**Não** existem (e não devem existir) `progress`, `progress_percentage`, `area_progress` ou `implantation_progress`. Progresso é **sempre derivado** em consulta.

### N.2 Definição de “tarefa aplicável” (§14)

Participam do cálculo:
`pendente`, `em_andamento`, `bloqueada`, `concluida`.

Não participam:
- tarefa com `status = 'cancelada'`;
- **qualquer** tarefa pertencente a **área cancelada** (`areas.cancelled_at IS NOT NULL`);
- (derivado de §24/§30) tarefa com `deleted_at IS NOT NULL` e área com `deleted_at IS NOT NULL` — itens removidos/soft-deleted não fazem parte da estrutura.

### N.3 Fórmula (§14)

```
progresso = concluidas_aplicaveis / total_aplicaveis * 100
```

- **Peso igual** para todas as tarefas aplicáveis; **não existe** peso por área.
- `is_required` **NÃO** altera o denominador — `true` e `false` participam igualmente enquanto ativas (§13).
- Arredondamento: recomenda-se 2 casas decimais; o valor **não** é armazenado.

### N.4 Denominador zero (§14)

| Situação | Resultado |
|---|---|
| `total_aplicaveis = 0` (implantação sem tarefas; ou todas canceladas; ou todas em áreas canceladas) | **0 %** — nunca 100 % |

Nunca retornar 100 % para estrutura vazia.

### N.5 Consulta de referência (especificação, não implementada)

```sql
SELECT
  COUNT(*)                                        AS total_aplicaveis,
  SUM(t.status = 'concluida')                     AS concluidas_aplicaveis
FROM implantation_tasks t
JOIN implantation_areas a
  ON a.id = t.area_id AND a.company_id = t.company_id
WHERE t.company_id = :company_id
  AND a.implantation_id = :implantation_id
  AND t.deleted_at IS NULL
  AND a.deleted_at IS NULL
  AND a.cancelled_at IS NULL
  AND t.status <> 'cancelada';
-- progresso = (total_aplicaveis = 0) ? 0 : ROUND(concluidas_aplicaveis / total_aplicaveis * 100, 2)
```

Progresso por área: a **mesma** consulta agrupada por `a.id` (`GROUP BY a.id`), aplicada somente a áreas sem `cancelled_at`.
Índice de apoio: `idx_it_company_area_status_required` (§H.3) — o `JOIN` sai por `idx_ia_company_implantation_position`.

### N.6 Consequência intencional: concluída com progresso < 100 % (§15)

A implantação pode estar `concluida` com **progresso geral inferior a 100 %**, quando existirem tarefas **opcionais** (`is_required = false`) pendentes. Isso é **intencional e aprovado** (§15) e **não** é um defeito de dado:
- o progresso mede a **execução** da estrutura;
- a conclusão mede a **prontidão do encerramento** (apenas obrigatórias).

> Registro explícito para evitar implementação incorreta futura: nenhuma constraint, validação ou tela deve exigir `progresso = 100 %` para aceitar a conclusão.

---

## O. Regra de conclusão

### O.1 Natureza

Conclusão é **ação explícita/manual**. A implantação **não** é concluída automaticamente por: preenchimento de datas, conclusão de todas as tarefas ou qualquer evento automático (§15).

### O.2 Pré-condições (todas obrigatórias, verificadas no Service dentro de transação)

| # | Pré-condição | Como verificar |
|---|---|---|
| 1 | existir **pelo menos uma** tarefa obrigatória **aplicável** | `is_required = 1`, `status <> 'cancelada'`, tarefa e área não soft-deleted, área não cancelada (§N.2) |
| 2 | **100 %** das tarefas obrigatórias aplicáveis estarem `concluida` | `COUNT(*) = SUM(status = 'concluida')` no mesmo conjunto do item 1 |
| 3 | `actual_operation_start_date` informada | coluna 9 de §D.1 — **nunca preenchida automaticamente** (§7) |
| 4 | responsável geral válido | `responsible_user_id` preenchido **e** com acesso ativo à empresa (§L) |
| 5 | implantação em estado permitido | apenas `em_andamento` (§M.2) |

- Tarefas **opcionais** pendentes **não** impedem a conclusão (§15).
- Tarefas de **área cancelada** não participam de nenhuma das contagens (§10).
- Item 1 é o “piso”: sem nenhuma tarefa obrigatória aplicável, **não** há como concluir (evita concluir estrutura vazia). O mesmo raciocínio de §N.4 (denominador zero ⇒ 0 %) permanece válido para o progresso, enquanto a conclusão exige o item 1.

### O.3 Efeitos

- `status = 'concluida'`; registro passa a **somente leitura** (§30);
- evento `implantation.status_changed` em `implantation_history` (`from_status = 'em_andamento'`, `to_status = 'concluida'`, `actor_user_id`, `occurred_at`);
- **não** se apaga nem se altera nenhuma data, tarefa ou área.

### O.4 Consulta de referência das pré-condições 1 e 2 (especificação, não implementada)

```sql
SELECT COUNT(*) AS obrigatorias_aplicaveis,
       SUM(t.status = 'concluida') AS obrigatorias_concluidas
FROM implantation_tasks t
JOIN implantation_areas a ON a.id = t.area_id AND a.company_id = t.company_id
WHERE t.company_id = :company_id AND a.implantation_id = :implantation_id
  AND t.is_required = 1
  AND t.deleted_at IS NULL AND a.deleted_at IS NULL AND a.cancelled_at IS NULL
  AND t.status <> 'cancelada';
-- exige obrigatorias_aplicaveis >= 1 E obrigatorias_concluidas = obrigatorias_aplicaveis
```

---


## P. Cancelamento

### P.1 Cancelamento de IMPLANTAÇÃO

| Aspecto | Definição física/lógica |
|---|---|
| Representação | `status = 'cancelada'` — colunas já existentes; **nenhuma coluna nova** |
| Quem/quando | `updated_by` + `updated_at` + evento em `implantation_history` (`actor_user_id`, `occurred_at`, `from_status`, `to_status = 'cancelada'`) |
| Terminidade | terminal: **nenhuma** transição operacional a partir de `cancelada` (§17) |
| Efeito | **somente leitura** (§17): áreas, tarefas e datas não podem mais ser alteradas |
| Progresso | continua **derivável** para consulta histórica; não há coluna a manter |
| Regra “1 ativa por posto” | a implantação deixa de contar como ativa (§J), liberando o Posto |

### P.2 Cancelamento de ÁREA (§9, §10)

| Aspecto | Definição |
|---|---|
| Representação | `cancelled_at` (momento) + `cancelled_by_user_id` (usuário) — §I.4 |
| Não representação | **não** existe coluna `status` nem `is_cancelled` — evita estado derivado redundante |
| Efeito nas tarefas (regra validada §10) | tarefas `pendente` → `cancelada`; `em_andamento` → `cancelada`; `bloqueada` → `cancelada`; **`concluida` permanece `concluida`** (histórico preservado) |
| Efeito no progresso | nenhuma tarefa da área cancelada participa do progresso global (§14/§N.2) |
| Efeito na conclusão da implantação | a área cancelada **não impede** a conclusão (§10) |
| Retorno | **não** retorna ao fluxo normal (§17) |
| Registro | 1 evento `area.cancelled` (nível de Área) + 1 evento `task.cancelled` por tarefa cancelada em cascata, na **mesma transação**; tarefas que permanecem `concluida` **não** geram evento |

Propagação do cancelamento: deve ocorrer na **mesma transação** do cancelamento da área (atomicidade), e as tarefas `concluida` **nunca** são tocadas.

### P.3 Cancelamento de TAREFA

| Aspecto | Definição |
|---|---|
| Representação | `status = 'cancelada'` (coluna existente) |
| Quem/quando | `implantation_history` (`task.cancelled`, `actor_user_id`, `occurred_at`) — não há `cancelled_at` na tarefa, pois o evento da timeline é a fonte temporal (§18 permite e o histórico é o lugar correto) |
| Efeito no progresso | sai do denominador (§N.2) |
| Retorno | **não** retorna ao fluxo normal (§17) |
| `completed_at` | permanece `NULL` (tarefa cancelada não é concluída) |
| Tarefa já `concluida` | **não pode** ser cancelada (§M.3) |

### P.4 Correção administrativa futura

Fora do escopo (§17). Se necessária um dia, deve ser tratada como **operação administrativa auditada** (não como um estado novo do domínio).

---

## Q. Reabertura

### Q.1 Reabertura de IMPLANTAÇÃO (`concluida → em_andamento`, §16)

| Requisito | Tratamento físico |
|---|---|
| Ação **explícita** | endpoint/ação dedicada (não um `update` genérico de status) |
| **Motivo obrigatório** | gravado em `implantation_history.payload` (JSON) — **não** se cria coluna `reopen_reason` (§16 não exige persistência fora do histórico) |
| Usuário | `implantation_history.actor_user_id` + `updated_by` |
| Data/hora | `implantation_history.occurred_at` + `updated_at` |
| Histórico | evento `implantation.reopened` com `from_status = 'concluida'`, `to_status = 'em_andamento'` |
| Efeito sobre dados | **nenhum campo é limpo**: `actual_operation_start_date` permanece (fato histórico já ocorrido); áreas, tarefas e `completed_at` de tarefas **permanecem** intactos |
| Estado resultante | `em_andamento` → edição liberada novamente (§M.6) |
| Pré-condição de retorno | `responsible_user_id` deve continuar válido (§5) |

### Q.2 Reabertura de TAREFA (`concluida → em_andamento`, §16)

| Requisito | Tratamento físico |
|---|---|
| Ação explícita | sim |
| `completed_at` | **`NULL`** |
| `completed_by_user_id` | **`NULL`** |
| Conclusão anterior | **permanece registrada** no histórico (eventos `task.completed` seguido de `task.reopened`) |
| Tabela adicional de versões da tarefa | **NÃO criar** na V1 (§16) |
| Efeito no progresso | a tarefa volta a não contar como concluída (§N.3) |
| Efeito na conclusão da implantação | se for obrigatória, a implantação concluída passa a **não** satisfazer mais a pré-condição 2 — porém ela **não** é desconcluída automaticamente: a inconformidade é histórica e pode ser resolvida reabrindo a implantação (ação explícita) |

### Q.3 Consequência intencional do par conclusão/reabertura

`implantation_history` é a **única** fonte da verdade sobre o ciclo `concluída → reaberta`, porque os campos `completed_at` / `completed_by_user_id` são limpos (§16). Nenhum estado fica inauditável.

---


## R. Histórico / timeline

### R.1 Natureza física

`implantation_history` é **append-only**: `INSERT` apenas. Ausências deliberadas (§18): `updated_at`, `deleted_at`, `updated_by`, `SoftDeletes`. Nenhum evento anterior é editado pelo fluxo normal.

### R.2 Campo-a-campo (reuso do §D.4 — resumo de intenção)

| Campo | Papel na timeline |
|---|---|
| `implantation_id` | sempre presente: toda timeline pertence a uma implantação |
| `area_id` / `task_id` | opcionais, quando o evento é de área/tarefa |
| `event_type` | natureza funcional do evento — **VARCHAR(60) NOT NULL** (D3: identifica o evento; **nunca** mensagem de interface) |
| `actor_user_id` | quem provocou o evento (nullable: eventos de sistema/importação) |
| `from_status` / `to_status` | par de estados da transição (nullable em eventos que não mudam estado) |
| `payload` | JSON com dados auxiliares (ex.: `{"prazo_anterior":"2026-09-10","prazo_novo":"2026-09-20"}`, `{"motivo":"..."}` na reabertura) |
| `occurred_at` | momento funcional (DATETIME, NOT NULL) — **não** confundir com `created_at` |

### R.3 Vocabulário de `event_type` — **DECISÃO FINAL (D3)**

O vocabulário **inicial aprovado** (não há mais lista “proposta” nem itens “a confirmar”) é:

| `event_type` | Escopo | `from_status` → `to_status` |
|---|---|---|
| `implantation.created` | implantação | — (criação) |
| `implantation.status_changed` | implantação | `from`/`to` (iniciar, pausar, retomar, concluir, cancelar) |
| `implantation.responsible_changed` | implantação | — (`payload` antes/depois) |
| `implantation.planned_date_changed` | implantação | — (`payload` antes/depois) |
| `implantation.actual_date_changed` | implantação | — (`payload` antes/depois) |
| `implantation.reopened` | implantação | `concluida` → `em_andamento` (+ `payload.motivo`) |
| `area.created` | área | — |
| `area.updated` | área | — |
| `area.responsible_changed` | área | — (`payload` antes/depois) |
| `area.cancelled` | área | `ativo` → `cancelada` |
| `area.reordered` | área | — (`payload` da nova ordem) |
| `task.created` | tarefa | — |
| `task.updated` | tarefa | — |
| `task.responsible_changed` | tarefa | — (`payload` antes/depois) |
| `task.due_date_changed` | tarefa | — (`payload` antes/depois) |
| `task.status_changed` | tarefa | `from`/`to` (iniciar, bloquear, desbloquear) |
| `task.completed` | tarefa | `*` → `concluida` |
| `task.reopened` | tarefa | `concluida` → `em_andamento` |
| `task.cancelled` | tarefa | `*` → `cancelada` |
| `task.reordered` | tarefa | — (`payload` da nova ordem) |

**Regras fixadas (D3):**

1. `event_type` **identifica o evento** — não é rótulo de negócio e não contém nada específico do caso concreto.
2. `event_type` **não contém mensagem pronta para interface**. As mensagens exibidas na timeline são **produzidas pela aplicação** (a partir de `event_type` + `from_status`/`to_status` + `payload`), jamais armazenadas na coluna.
3. Os **detalhes** do evento ficam em `payload` (JSON) — ex.: prazo anterior/novo, responsável anterior/novo, motivo da reabertura, nova ordem.
4. `event_type` **permanece `VARCHAR`** e **não** usa `ENUM` do banco.
5. **Novos eventos poderão ser adicionados sem alteração estrutural** — nenhuma migration é necessária para ampliar o vocabulário; o domínio é validado na aplicação (§I.3/D7).
6. Transições **sem evento dedicado** no vocabulário aprovado são registradas pelo evento genérico de status do próprio escopo:
   - pausar / retomar / cancelar **implantação** → `implantation.status_changed` (com `from`/`to`);
   - iniciar / bloquear / desbloquear **tarefa** → `task.status_changed` (com `from`/`to`; `desbloquear` sempre com `to_status = 'em_andamento'`, conforme D2).
   Não há evento específico novo criado por esta regra — é apenas o uso direto do vocabulário aprovado.
7. **Revisão do tamanho físico de `event_type`:** maior valor aprovado = **`implantation.planned_date_changed` (33 caracteres)**. `VARCHAR(60)` cobre **todos** os valores aprovados com **margem de 27 caracteres** e coincide com `implantations.current_step` (VARCHAR(60)) — portanto **60 é mantido**; não há aumento arbitrário nem redução que comprometa evolução do vocabulário.
8. Mapeamento com os eventos conceituais do T2.1 §14.2 (nenhuma decisão conceitual é contrariada): “implantação criada” → `implantation.created`; “responsável alterado” → `*.responsible_changed`; “tarefa criada” → `task.created`; “tarefa atribuída” → `task.responsible_changed`; “tarefa iniciada” → `task.status_changed`; “tarefa concluída” → `task.completed`; “tarefa reaberta” → `task.reopened`; “prazo alterado” → `task.due_date_changed` (ou `implantation.planned_date_changed`, conforme o alvo); “status da implantação alterado” → `implantation.status_changed`.

- O vocabulário **não** é um `ENUM` de banco (mesmo raciocínio de §M.1: evolução sem `ALTER TABLE`).

### R.4 Regras de escrita

1. Todo evento relevante de negócio é **inserido** (nunca atualizado) — inclusive quando o efeito é uma limpeza de campos (ex.: reabertura de tarefa).
2. `company_id` do evento = `company_id` da implantação (nunca do contexto do request) — §F.
3. Eventos de nível de implantação não preenchem `area_id`/`task_id`.
4. `occurred_at` deve ser gravado a partir do instante efetivo da ação no Service (não do `created_at` do banco), permitindo reconstruir a ordem mesmo em operações em lote.
5. A timeline **não** substitui `audit_log` (§S) e **não** recebe eventos técnicos (login, alteração de senha, permissão).
6. Custo de escrita: apenas `INSERT` (5 índices estreitos) — §H.4.
7. `event_type` **não** transporta mensagem de interface: a coluna recebe **apenas** um valor do vocabulário de §R.3; a mensagem exibida é montada pela aplicação (§R.3, regra 2).
8. Todo detalhe variável do evento vai para `payload` — **nenhum** campo consultável é escondido em JSON (§C.4, observação 3) e **nenhuma** regra de estado é derivada do histórico (D2).

### R.5 Retenção

Sem política de expurgo na V1: o histórico é a memória funcional do módulo. Crescimento é proporcional ao número de ações do usuário (não a *jobs*), portanto ordens de magnitude menor que `audit_log`/`time_events`. Arquivamento/particionamento ficam como evolução futura (§V).

---

## S. Integração futura com `audit_log`

### S.1 Papéis distintos (reafirmado)

| Tabela | Papel |
|---|---|
| `audit_log` | **auditoria técnica**: quem alterou o quê, `before_json`/`after_json`, `ip`, `user_agent`, `origin` |
| `implantation_history` | **timeline funcional**: o que aconteceu no processo de implantação, para o usuário do módulo |

Nenhuma alteração é feita em `audit_log` nesta tarefa (§19). Estrutura atual (comprovada): `id`, `company_id` (nullable), `tenant_cnpj`, `user_id` (NOT NULL), `action` VARCHAR(80), `entity` VARCHAR(80), `entity_id` (nullable), `before_json`, `after_json`, `origin`, `ip` VARCHAR(45), `user_agent` VARCHAR(500), `created_at`; preenchida exclusivamente por `App\Services\Audit\AuditLogService::log()`.

### S.2 Entidades que **deverão** integrar `audit_log`

| Entidade (valor de `audit_log.entity`) | Tamanho | Operações a auditar |
|---|---|---|
| `operational_implantation` (23 chars ≤ 80) | ok | `create`, `update`, `status_change`, `conclude`, `reopen`, `cancel`, `delete` (soft) |
| `implantation_area` | ok | `create`, `update`, `reorder`, `cancel`, `delete` (soft) |
| `implantation_task` | ok | `create`, `update`, `assign`, `start`, `block`, `unblock`, `complete`, `reopen`, `cancel`, `delete` (soft) |

- `entity_id` recebe o `id` da entidade auditada (§ compatível).
- `before_json`/`after_json` recebem o estado relevante (não o histórico inteiro).
- `implantation_history` **não** entra no `audit_log` como entidade: ela é o complemento funcional, não o objeto auditado.

### S.3 Regra de duplicação

Grafar **os dois** registros é esperado e correto: são audiências diferentes. Nenhuma fusão de tabelas será proposta.

---


## T. Impacto em tabelas existentes

### T.1 Nenhuma alteração é feita em tabela existente, exceto o pré-requisito D1 de §U

As 4 tabelas são **novas**. O único item que toca uma tabela existente é a criação de `UNIQUE(company_id, id)` em `contracts` (§U), **decidida pelo Gerente (D1)**, classificada como **PRÉ-REQUISITO DA IMPLEMENTAÇÃO TÉCNICA**, a executar por **migration aditiva e isolada** (migration nº 1 de §X) e **não executada** nesta tarefa. Nenhum outro índice, coluna ou constraint de tabela existente é criado, alterado ou removido.

### T.2 Impacto por área funcional (resultado da análise de regressão, §36)

| Área | Impacto | Detalhamento |
|---|---|---|
| **Wizard `primeiro_acesso`** | **NENHUM** | tabela `implantations` intocada; `WizardService`, `WizardController`, `EnsureWizardComplete` e as rotas `/api/v1/wizard/*` não são alterados; nenhuma FK aponta daqui para o Wizard nem vice-versa; nomes de tabela distintos (`operational_implantations` ≠ `implantations`) |
| **Clientes** | **NENHUM funcional** | `clients` ganha apenas uma **nova FK de entrada** (`(company_id, client_id)`) com `ON DELETE RESTRICT`. O produto nunca faz `forceDelete()` de clientes (soft delete). Nenhuma coluna, índice ou comportamento muda |
| **Postos (`work_sites`)** | **NENHUM funcional** | idem: nova FK de entrada `(company_id, work_site_id)` RESTRICT. `WorkSiteService`, `WorkSiteController` e o módulo `WorkSites` não são tocados. O lock `FOR UPDATE` de §J.3 recai sobre a mesma linha, sem alterar seu semântica |
| **Contratos** | **NENHUM funcional**; **índice novo** apenas se §U for aprovado | FKs existentes (`fk_contracts_work_site_company`, `contracts_company_id_foreign`, `fk_contracts_parent_contract`) permanecem válidas. `Contract` model, `ClientContractService` e `WorkSiteContractService` não são alterados |
| **Usuários** | **NENHUM funcional** | 4 FKs de entrada para `users(id)` com RESTRICT. O produto só faz soft delete de usuários. **Não** há duplicação de usuário por empresa (§21) |
| **Kanban Comercial** | **NENHUM** | `client_proposals`, `client_proposal_items` e o frontend `comercial/clientes/ClientesKanban` não são referenciados nem alterados |
| **Contratos dos postos** | **NENHUM** | fluxo `WorkSiteContractForm` / `ClientContractService` / `WorkSiteContractModuleTest` intocado |
| **Escalas existentes** | **NENHUM** | `schedules`, `schedule_entries`, `schedule_assignments`, `site_shifts`, `work_scales`, `work_scale_allocations` não são referenciados |
| **`implantations` (Wizard)** | **INTOCADA** | §3 — não reutilizada, não alterada |
| **`posts`, `post_supervisors`, `supervisors`, `employees`** | **NÃO reutilizadas** | §3 |
| **`audit_log`** | **NENHUMA alteração** | §19/§S — apenas registro documental de uso futuro |
| **Módulos/permissões/seeders** | **NENHUMA alteração** | §32 |

### T.3 Único efeito colateral técnico real (documentado)

| Efeito | Consequência prática |
|---|---|
| 4 FKs de entrada `RESTRICT` em `users` | impede `DELETE` físico de um usuário que seja responsável/ator. O produto **não** apaga usuários fisicamente (soft delete) → sem impacto. Ferramentas manuais (`tinker`, SQL direto) passariam a falhar nesse caso — comportamento desejado (“nenhuma operação normal pode apagar evidência de execução”, §24) |
| FKs de entrada em `clients`/`work_sites`/`contracts` | idem |
| Testes de Feature | usam `DatabaseTransactions` (não `RefreshDatabase`) contra o MySQL real → **as futuras migrations precisarão ser aplicadas no banco de desenvolvimento** antes que testes do novo módulo passem. Não é regressão; é pré-requisito operacional da implementação |

### T.4 Impacto de regressão do pré-requisito D1 em `contracts` (decisão consolidada)

| Item | Análise |
|---|---|
| Risco de a `ALTER TABLE` falhar por dados duplicados | **ZERO**: a chave é `(company_id, id)` e `id` já é `PRIMARY KEY`. Comprovado: `COUNT(DISTINCT company_id, id) = COUNT(*) = 16` |
| Linhas existentes | 16 contratos, 5 empresas, 6 postos, 11 clientes, 20 usuários (snapshot da análise) — custo de construção do índice desprezível |
| Índices existentes | `idx_contracts_company (company_id)` torna-se **redundante por prefixo**, porém **NÃO é removido por esta alteração (D1)**: a eventual redundância **não** é tratada junto com o pré-requisito e **não** integra a migration nº 1. `idx_contracts_status (company_id, status)` **não** é redundante (segunda coluna distinta) e permanece |
| FKs existentes | permanecem válidas; a FK `contracts_company_id_foreign` passa a poder usar o novo índice (não é obrigatório remover nada) |
| Aplicação | nenhum código lê ou depende da ausência de unique; `Contract` model inalterado. Comportamento de escrita **idêntico** (nenhum contrato novo passa a ser rejeitado) |
| Deploy | InnoDB suporta `ADD UNIQUE INDEX` com `ALGORITHM=INPLACE, LOCK=NONE` → não bloqueia escrita na tabela |

---


## U. Pré-requisitos de migrations futuras

### U.1 Revalidação técnica: `contracts` NÃO possui `UNIQUE(company_id, id)` (estado atual comprovado)

**Confirmado em duas fontes independentes:**

| Fonte | Resultado |
|---|---|
| `SHOW INDEX FROM contracts` (banco em execução) | únicos existentes: apenas `PRIMARY (id)`. `idx_contracts_company (company_id)`, `idx_contracts_status (company_id,status)`, `fk_contracts_parent_contract (parent_contract_id)`, `fk_contracts_work_site_company (company_id,work_site_id)`, `contracts_client_id_foreign (client_id)`, `contracts_source_proposal_id_foreign`, `contracts_linked_company_id_foreign`, `idx_contracts_contract_name`, `contracts_responsible_company_document_id_foreign` — **todos `Non_unique = 1`** |
| Dump `database/crm_db_dump_20260603_121142.sql` (bloco `CREATE TABLE contracts`) | `PRIMARY KEY (id)`, `KEY idx_contracts_company`, `KEY idx_contracts_status`, `KEY fk_contracts_parent_contract`, `KEY fk_contracts_work_site_company` — **nenhum `UNIQUE KEY (company_id, id)`** |

Contraste comprovado: `clients` (`uq_clients_company_id`), `work_sites` (`uq_work_sites_company_id`), `posts` (`uq_posts_company_id`), `employees`, `roles`, `shift_types`, `work_scales`, `supervisors` **possuem** o unique multiempresa; `contracts` é a exceção.

### U.2 Consequência e decisão

A FK composta `(company_id, contract_id) → contracts(company_id, id)` **não pode ser criada hoje** (MySQL exige índice único correspondente no lado referenciado).

**DECISÃO FINAL (D1):** adotar `UNIQUE(company_id, id)` em `contracts`, por **migration aditiva e isolada**, habilitando a FK composta. A criação do unique é **PRÉ-REQUISITO DA IMPLEMENTAÇÃO TÉCNICA** e integra a **migration nº 1** da ordem de §X.

### U.3 Migration do pré-requisito (NÃO executar nesta tarefa)

```sql
-- PRÉ-REQUISITO DA IMPLEMENTAÇÃO TÉCNICA (D1 — decisão final do Gerente)
ALTER TABLE `contracts`
  ADD UNIQUE KEY `uq_contracts_company_id` (`company_id`, `id`),
  ALGORITHM=INPLACE, LOCK=NONE;
-- NÃO remover `idx_contracts_company` nesta migration (D1):
-- a eventual redundância por prefixo não é tratada junto com esta alteração.
```

Arquivo previsto: `2026_09_XX_XXXXXX_add_company_id_unique_to_contracts_table.php` (timestamp posterior a `2026_09_04_130000`, último já existente) — **migration nº 1** de §X.

### U.4 Avaliação de segurança

| Item exigido | Resultado |
|---|---|
| 1. Revalidar tecnicamente | **FEITO** — §U.1 (duas fontes independentes) |
| 2. Impacto de adicionar o unique | Criação de **1 índice único**; `idx_contracts_company` permanece (**não** é removido — D1); nenhuma coluna, dado ou comportamento alterado; DDL online em InnoDB |
| 3. Risco de duplicidade atual | **NULO** — `id` é `PRIMARY KEY`; `(company_id, id)` é trivialmente único. `COUNT(DISTINCT company_id, id) = COUNT(*) = 16` |
| 4. Impacto em índices/FKs existentes | Nenhum índice é invalidado; FKs existentes continuam válidas; nenhuma FK precisa ser recriada |
| 5. Propor migration futura se segura | **SIM — segura.** Consolidada como **PRÉ-REQUISITO DA IMPLEMENTAÇÃO TÉCNICA** (D1), destinada à FK composta `(company_id, contract_id)` |

### U.5 Histórico da análise (alternativa descartada)

A T3 havia registrado duas variantes para o vínculo de `contract_id`. **A decisão D1 encerrou o assunto:**

| Opção | Situação |
|---|---|
| **A** — `UNIQUE(company_id, id)` em `contracts` + FK composta `(company_id, contract_id)` | **ADOTADA (decisão final D1)** |
| **B** — não alterar `contracts`; FK simples `contract_id → contracts(id)` + validação de mesma empresa no Service | **DESCARTADA**. Registrada apenas como histórico textual da análise; **não** é alternativa disponível e **não** pode ser implementada na V1 |

**Impacto da decisão:** apenas a **FK 4** e o índice `idx_oi_company_contract` (as demais 17 FKs não mudam); `contracts` recebe **apenas** um índice único adicional, na migration nº 1.

### U.6 Outros pré-requisitos técnicos da futura implementação (não são migrations)

| # | Pré-requisito | Observação |
|---|---|---|
| 1 | Aplicar as novas migrations no banco de desenvolvimento **antes** de escrever testes | testes usam `DatabaseTransactions` no MySQL real (§T.3) |
| 2 | **D8 — PRÉ-CONDIÇÃO TÉCNICA DE DEPLOY:** antes de qualquer migration em **produção**, confirmar **engine, versão, charset e collation** | não define a modelagem (nenhum recurso exclusivo de MySQL 8 é usado — §A.3/§I.3). Ambiente local comprovado: MySQL 8.0.46 / InnoDB / utf8mb4_unicode_ci |
| 3 | Definir o mecanismo de autorização (`module.permission`) | tarefa própria de permissões (§32) |
| 4 | Definir o módulo/menu e o padrão de UI | `DataGrid` para listagens e `cpanel-tabs` para navegação interna (AGENTS.md / docs de padrão) |

---


## V. Riscos

| # | Risco | Probabilidade | Impacto | Mitigação especificada |
|---|---|---|---|---|
| R1 | Regra “1 implantação ativa por posto” não é garantida pelo banco → duas linhas ativas via *bypass* do Service | Baixa | Médio | §J.3 (índice + lock transacional) + §J.4 (risco aceito e documentado). As alternativas físicas (`TRIGGER`, coluna gerada + `UNIQUE`, índice parcial, `UNIQUE` dependente de status) estão **expressamente proibidas** na V1 (§J.2/§J.4) |
| R2 | Pré-requisito **D1** (migration nº 1 — `UNIQUE(company_id, id)` em `contracts`) não aplicado → a FK composta de `contract_id` (FK 4) não pode ser criada | Baixa | Baixo | Migration aditiva e isolada, comprovadamente segura e sem impacto de dados (§U.4); é o **primeiro** passo da ordem de §X. Nenhuma outra FK depende dela |
| R3 | Concorrência na reordenação de `position` (duplicação/ordem instável) | Média | Baixo | Reordenação **transacional** (§25/§30) + ordenação determinística `ORDER BY position, id` (§I.6) |
| R4 | Divergência entre `status` (VARCHAR livre) e o domínio validado na aplicação | Média | Baixo | **D7**: o domínio é responsabilidade exclusiva do Service (Enum/Request/Service); **não** há `CHECK` no banco como rede de proteção (§I.3) — risco assumido de forma explícita, com validação centralizada e única |
| R5 | FKs `RESTRICT` para `users`/`clients`/`work_sites`/`contracts` dificultarem limpeza manual de dados | Baixa | Baixo | Produto nunca faz `forceDelete` (§T.3); comportamento desejado para preservar evidência (§24) |
| R6 | `created_at`/`updated_at`/`deleted_at` em `TIMESTAMP` (limite 2038) | Baixa (longo prazo) | Médio | Risco **pré-existente e global** do projeto (todas as tabelas usam `TIMESTAMP` via `timestamps()`/`softDeletes()`), não introduzido pela T3. Os timestamps **de domínio** novos (`occurred_at`, `cancelled_at`, `completed_at`) usam `DATETIME`, que não tem esse limite |
| R7 | Semântica de fuso: `DATETIME` é “ingênuo” (não converte fuso) vs `TIMESTAMP` (converte) | Média | Baixo | Projeto roda com `APP_TIMEZONE=UTC` (default do Laravel); gravar sempre UTC no Service. Testes de comparação de data devem usar o mesmo referencial |
| R8 | `is_required` default `1` fazendo tarefas não intencionais bloquearem a conclusão | Média | Baixo | Default é aprovado (§13); UI deve expor o campo com clareza e o Service deve informar na conclusão quais obrigatórias faltam |
| R9 | Crescimento indefinido de `implantation_history` (append-only) | Baixa | Baixo | Volume proporcional a ações humanas (§R.5); arquivamento/particionamento como evolução futura |
| R10 | Consultas de progresso com `JOIN` executadas em listagens grandes | Baixa | Baixo | Índices §H.3 + premissa de escala (§H); evolução possível sem alterar schema (agregação em subconsulta/contadores) |
| R11 | Ausência de índice dedicado a `cancelled_at` de Área (D6) dificultando um futuro relatório de cancelamento por período | Baixa | Muito baixo | D6 é decisão final: não há consulta comprovada hoje. Se surgir evidência de uso, o índice entra em **migração aditiva própria** (evolução futura), sem impacto no modelo |
| R12 | Visão “Minhas” (§H.5/D9) encadeando três ramos (`UNION`) em listagens grandes | Baixa | Baixo | Consulta especificada como `UNION` de três leituras **indexadas**, cada uma ancorada em índice de responsável (§H.5). **Não** há denormalização de responsável nem índice redundante; eventual ajuste futuro é localizado na consulta, não no schema |

---

## W. Bloqueios e decisões — situação após a consolidação T3.1

### W.1 DECISÕES RESOLVIDAS (D1–D9 — encerradas pelo Gerente)

| # | Decisão | Resolução final | Registrada em |
|---|---|---|---|
| D1 | `UNIQUE(company_id, id)` em `contracts` | **RESOLVIDA** — adotado, como **PRÉ-REQUISITO DA IMPLEMENTAÇÃO TÉCNICA**, por **migration aditiva e isolada** (migration nº 1 de §X), habilitando a FK composta de `contract_id`. Opção B **descartada** (apenas histórico em §U.5). `idx_contracts_company` **não** é removido | §U.2–§U.5, §T.1, §T.4, §X |
| D2 | Destino do `desbloquear` de tarefa | **RESOLVIDA** — `bloqueada → em_andamento`, **sempre**; sem consulta ao histórico; máquina de estados **determinística** | §M.3, §M.4 |
| D3 | Vocabulário de `event_type` | **RESOLVIDA** — lista inicial aprovada (`implantation.*`, `area.*`, `task.*`); `event_type` identifica o evento, não contém mensagem de interface, detalhes em `payload`, coluna **VARCHAR**, sem `ENUM`, extensível sem migration; `VARCHAR(60)` mantido (maior valor: 33 caracteres) | §R.3, §R.4, §D.5 |
| D4 | Definição de “implantação atrasada” | **RESOLVIDA** — `planned_operation_start_date < data atual` **E** `status IN ('planejada','em_andamento','pausada')`; tarefa atrasada: `due_date < data atual` **E** `status IN ('pendente','em_andamento','bloqueada')`; **sem** `is_overdue` e **sem** status `atrasada` | §M.7 |
| D5 | `implantation_areas.description` | **RESOLVIDA** — coluna **`TEXT NULL`** incorporada (DDL, tabela campo-a-campo, tamanhos de campo e contagens); **não** usada em filtro, ordenação, relacionamento, progresso ou status | §C.2, §D.2, §D.5, §Z.3 |
| D6 | `idx_ia_company_cancelled_at` | **RESOLVIDA** — **NÃO criado na V1**; removido do DDL, da relação de índices, das contagens e da ordem de implementação; `cancelled_at` permanece na tabela sem índice; índice apenas como evolução futura condicionada a evidência de uso | §C.2, §D.2, §H.2, §H.4, §V (R11), §Z.3 |
| D7 | `CHECK` constraints | **RESOLVIDA** — **nenhuma `CHECK` na V1** (status, transições, regras condicionais e operacionais). Banco = integridade estrutural (NOT NULL, DEFAULT, FK, UNIQUE, índices); Service = domínio, transições, conclusão, reabertura, cancelamento, coerência de contexto, responsáveis, datas e regras operacionais | §I.3, §I.2, §A.3, §V (R4) |
| D8 | Banco de produção | **RESOLVIDA** — **não é decisão funcional**: é **PRÉ-CONDIÇÃO TÉCNICA DE DEPLOY** (confirmar engine, versão, charset e collation antes de qualquer migration em produção). Ambiente local comprovado: MySQL 8.0.46 / InnoDB / utf8mb4_unicode_ci; a modelagem **não** depende de recurso exclusivo do MySQL 8 | §A.3, §U.6 (item 2) |
| D9 | Visão “Minhas” | **RESOLVIDA** — definição canônica por responsabilidade **atual** (implantação **ou** área não cancelada **ou** tarefa não cancelada de área não cancelada); `created_by`/`updated_by`/histórico **excluídos**; índices reavaliados sem redundância e **sem denormalização** de responsável | §H.5, §H.1, §H.2, §H.3, §V (R12) |

**Nenhuma decisão aberta do Gerente permanece neste documento.** As opções A/B que existiam na T3 estão explicitamente **descartadas** onde ainda aparecem como histórico textual (§U.5 — `contracts`; §I.7 — normalização de tarefas; §M.4 — desbloqueio; §J.2/§J.4 — garantia da regra “1 ativa por posto”).

### W.2 BLOQUEIOS REAIS REMANESCENTES

| # | Item | Situação |
|---|---|---|
| — | **Nenhum bloqueio funcional conhecido.** A especificação física está completa e as migrações de §X podem ser redigidas **sem nova descoberta estrutural** | ✔ |
| P1 | **PRÉ-CONDIÇÃO TÉCNICA DE DEPLOY (D8)** — confirmar engine, versão, charset e collation do banco de produção antes de qualquer migration em produção | não bloqueia a redação das migrations; bloqueia apenas a **execução em produção** |
| P2 | **PRÉ-REQUISITO TÉCNICO (D1)** — a migration nº 1 (`UNIQUE(company_id, id)` em `contracts`) precisa existir **antes** da migration da tabela raiz que contém a FK 4 | não é bloqueio de especificação; é **ordem de execução** (§X) |

> Não foi identificado **novo** bloqueio técnico real durante a consolidação T3.1. Nenhuma decisão nova foi tomada pelo executor.

### W.3 Regras conceituais da T2.1 preservadas (confirmação explícita)

Confirmação de que **nenhuma decisão conceitual aprovada no T2.1 foi contrariada** por esta consolidação:

| # | Regra conceitual (T2.1) | Confirmação neste documento |
|---|---|---|
| 1 | **Status da Implantação**: `planejada`, `em_andamento`, `pausada`, `concluida`, `cancelada` | ✔ §M.1, §M.2 — nenhum status novo (e **não** existe status `atrasada` — D4) |
| 2 | **Responsável geral** nullable em `planejada` | ✔ §D.1, §L.3, §M.2 |
| 3 | Responsável geral **obrigatório antes de `em_andamento`** | ✔ §M.2 (pré-condição de Service), §L.3, §I.2 |
| 4 | `planned_operation_start_date` **nullable fisicamente** e **obrigatória antes de `em_andamento`** | ✔ §D.1 (`DATE NULL`), §M.2, §O.2, §I.2 |
| 5 | `actual_operation_start_date` **nullable fisicamente** e **obrigatória para conclusão** | ✔ §D.1 (`DATE NULL`), §O.2 (pré-condição 3), §M.2 |
| 6 | **Conclusão manual, nunca automática** | ✔ §O.1 — “não é concluída automaticamente por preenchimento de datas, conclusão de todas as tarefas ou qualquer evento automático” |
| 7 | **Reabertura** `concluida → em_andamento` com **motivo obrigatório** e **histórico** | ✔ §M.2, §Q.1 (`implantation.reopened`, `payload.motivo`, `actor_user_id`, `occurred_at`) |
| 8 | **`cancelada` é estado terminal** no fluxo operacional | ✔ §M.2 (`cancelada → qualquer` ✘), §P.1 |
| 9 | Área **sem status persistido** (derivado) e **não editável manualmente** na V1 | ✔ §I.4, §M.5 — apenas o cancelamento é persistido (`cancelled_at`) |
| 10 | Áreas/tarefas como **estruturas dinâmicas** (linhas, sem colunas fixas) | ✔ §I.7, §I.8 — nenhuma coluna por área/tarefa; `Task → Area → Implantação` |
| 11 | Responsáveis **sempre `users`**; `users.role` **não** é função operacional; sem `employees`/`supervisors` | ✔ §L.1, §L.2, §L.3 |
| 12 | **Não persistir progresso** (cálculo dinâmico) | ✔ §N.1 — nenhuma coluna `progress*` |
| 13 | Timeline funcional **append-only**, distinta de `audit_log` | ✔ §R.1, §S.1–§S.3 |
| 14 | Isolamento **multiempresa** (FK composta sempre que tecnicamente possível; sem vínculo cross-company) | ✔ §F, §F.1, §E, §U (D1) |
| 15 | **Desacoplamento** de gatilho comercial, de status de `Contract` e do módulo futuro de Workflow | ✔ §I.8, §K.2, §T.2 — nenhuma coluna/tabela de template ou gatilho foi criada |
| 16 | Wizard `primeiro_acesso` (`implantations`) **isolado e intocado** | ✔ §T.2 — nenhuma referência cruzada; nomes de tabela distintos |

**Clarificação de uma leitura do T2.1 (sem contradição):** o T2.1 §8.1 registrava “pré-condição para `concluida`: **progresso = 100%**”. A consolidação mantém a **intenção** (nada é concluído com obrigatoriedade pendente) e fixa a leitura definitiva: **100 % das tarefas obrigatórias aplicáveis** concluídas — e **não** necessariamente progresso geral de 100 %. Por consequência, uma Implantação **pode** estar `concluida` com **progresso geral inferior a 100 %** quando existirem tarefas **opcionais** pendentes (regra explicitada em §N.6 e §O.1–§O.2). O item 21.1 do T2.1 (que estava aberto) fica assim integralmente resolvido.

### W.4 Pendências da T2.1 resolvidas pela especificação da T3 (mantidas por rastreabilidade)

| Pendência do T2.1 §21 | Resolução | Onde |
|---|---|---|
| 21.1 `is_required` × progresso | Resolvido: **não altera o denominador** (alternativa A do T2.1) | §13, §I.5, §N.3, §W.3 |
| 21.2 Área cancelada × progresso | Resolvido: **não participa** do progresso; cancelamento propaga às tarefas não concluídas | §10, §I.4, §N.2, §P.2 |
| 21.3 Denominador zero | Resolvido: **0 %** (nunca 100 %) | §14, §N.4 |
| 21.4 Matriz de transições / reabertura | Resolvido: matrizes completas de implantação e tarefa, determinísticas | §M.2, §M.3, §M.4 |
| 21.5 Edição estrutural pós-início/conclusão | Resolvido: tabela de permissões por estado | §M.6 |
| 21.6 Obrigatoriedade/uso das datas | Resolvido: nullable no banco; obrigatórias em transições específicas | §7, §15, §O.2, §W.3 |
| 21.7 Multiplicidade por posto | Resolvido: várias históricas, **1 ativa** garantida por Service + transação + locking | §8, §J |

---


## X. Ordem futura de criação das migrations (consolidada)

### X.1 Sequência consolidada

| Ordem | Migration (arquivo previsto) | Conteúdo | Depende de |
|---|---|---|---|
| **1** | `2026_09_XX_XXXXXX_add_company_id_unique_to_contracts_table.php` | `ALTER TABLE contracts ADD UNIQUE uq_contracts_company_id (company_id, id)` — **PRÉ-REQUISITO DA IMPLEMENTAÇÃO TÉCNICA (D1)**, aditivo e isolado; **não** remove `idx_contracts_company` | — |
| **2** | `2026_09_XX_XXXXXX_create_operational_implantations_table.php` | tabela raiz + unique `(company_id,id)` + índices + FKs 1,2,3,4▸,5 | 1 (a FK 4 depende do unique de `contracts`) |
| **3** | `2026_09_XX_XXXXXX_create_implantation_areas_table.php` | áreas (inclui `description` — D5) + unique `(company_id,id)` + índices + FKs 6,7,8,9 | 2 |
| **4** | `2026_09_XX_XXXXXX_create_implantation_tasks_table.php` | tarefas + unique `(company_id,id)` + índices + FKs 10,11,12,13 | 3 |
| **5** | `2026_09_XX_XXXXXX_create_implantation_history_table.php` | histórico append-only + índices + FKs 14,15,16,17,18 | 2, 3, 4 |

**Nenhuma destas migrations é implementada nesta tarefa (T3.1 é consolidação documental).**

### X.2 Confirmação técnica da ordem

- A migration **1** é **obrigatória** (não é mais condicional): a FK composta `(company_id, contract_id)` exige o `UNIQUE(company_id, id)` em `contracts` (D1). Nenhuma outra parte da modelagem depende dela.
- A ordem **2 → 3 → 4** é **obrigatória** (FK de filho para pai); a migration **5** (histórico) vem por último porque referencia as três tabelas anteriores.
- **Total: 5 migrations** — 1 de alteração aditiva em tabela existente (`contracts`) + 4 de criação.
- Os **timestamps dos arquivos** devem ser posteriores a `2026_09_04_130000` (última migration existente no repositório) e **estritamente crescentes** na ordem acima, para preservar a ordem de execução do `migrate`.
- Padrão de escrita a seguir (já usado no projeto): `Schema::create(...)` com *guards* `if (!Schema::hasColumn(...))` apenas quando a migration for do tipo `alter` (como em `2026_07_10_182000_add_client_links_to_contracts_table.php`); para `create`, declarar tudo dentro do `Schema::create` e as **FKs compostas** por `DB::statement('ALTER TABLE ... ADD CONSTRAINT ...')` — exatamente como em `clients`, `work_sites`, `posts`, `implantations`.
- `down()`: as migrations existentes do projeto **não** implementam rollback (`// Handled by migrate:fresh in reverse order.`). Manter o mesmo padrão é o alinhado ao repositório; se o Gerente preferir rollbacks reais, isso é uma decisão de padrão global (fora do escopo desta tarefa).
- Nenhuma cláusula `CHECK` integra qualquer das 5 migrations (D7).

### X.3 Estimativa de esforço/risco por migration

| Migration | Risco | Observação |
|---|---|---|
| 1 | **Muito baixo** | índice único sobre chave já única; DDL online; sem `DROP INDEX` (D1) |
| 2 | Baixo | tabela nova; sem backfill |
| 3 | Baixo | idem; inclui `description` (D5) |
| 4 | Baixo | idem |
| 5 | Baixo | idem; append-only |

Nenhuma migration exige *backfill* de dados, *data migration* ou parada de sistema.

---


## Y. Rastreabilidade da execução da T3

### Y.1 Arquivos analisados

**Ambiente / configuração**

- `docker-compose.yml` (raiz)
- `backend/.env`, `.env.example` (raiz), `backend/config/database.php`, `backend/config/app.php`, `backend/phpunit.xml`
- `database/crm_db_dump_20260603_121142.sql` (dump do repositório — cabeçalho e bloco `CREATE TABLE contracts`)
- Consultas somente-leitura em `information_schema` / `SHOW INDEX` no container `gpros_mysql` (banco `gpros`)

**Migrations (leitura direta)**

- `2026_04_22_160000_create_companies_table.php`
- `2026_04_22_160001_create_users_table.php`
- `2026_04_22_160002_create_user_company_access_table.php`
- `2026_04_22_160006_create_audit_log_table.php`
- `2026_04_28_150000_add_security_columns_to_audit_log_table.php`
- `2026_04_22_160009_create_clients_table.php`
- `2026_04_22_160012_create_posts_table.php`
- `2026_04_22_160013_create_work_sites_table.php`
- `2026_04_22_160015_create_contracts_table.php`
- `2026_04_22_160017_create_contract_services_table.php`
- `2026_04_22_160035_create_implantations_table.php`
- `2026_04_27_200000_alter_implantations_add_wizard_fields.php`
- `2026_05_07_160000_release_soft_deleted_company_document_cnpjs.php`
- `2026_07_10_182000_add_client_links_to_contracts_table.php`
- `2026_07_10_194000_add_contract_category_and_linked_company_to_contracts.php`
- `2026_08_14_120000_expand_contracts_for_work_site_contracts.php`
- `2026_09_04_120000_normalize_contract_status_case.php`
- `2026_09_04_130000_add_closing_fields_to_contracts_table.php`
- inventário completo de `backend/database/migrations/` (84 arquivos listados)

**Código (leitura direta)**

- `backend/app/Support/Models/BelongsToCompany.php`, `TracksUserAudit.php`
- `backend/app/Models/Contract.php`
- `backend/app/Modules/WorkSites/Models/WorkSite.php`, `Services/WorkSiteService.php`, `Routes/api.php`
- `backend/app/Modules/Clients/Models/Client.php`, `Services/ClientContractService.php`
- `backend/app/Modules/Auth/Models/User.php`, `UserCompanyAccess.php`, `Middleware/CompanyContext.php`
- `backend/app/Modules/Wizard/Models/Implantation.php`, `Routes/api.php`
- `backend/app/Services/Audit/AuditLogService.php`
- `backend/bootstrap/app.php`
- `backend/tests/Feature/` (inventário) + `WizardModuleTest.php` / `WorkSiteContractModuleTest.php` (uso de `DatabaseTransactions`)
- estrutura `backend/app/Modules/**` (inventário)

**Frontend / documentação (contexto de não-regressão)**

- `frontend/components/layout/Sidebar.tsx`
- `frontend/app/(main)/operacional/**` (estrutura: `mesa`, `postos`, `supervisores`)
- `AGENTS.md`, `docs/reports/T2.1_CONSOLIDACAO_MODELAGEM_IMPLANTACAO.md`

### Y.2 Ferramentas utilizadas

| Ferramenta | Uso | Observação |
|---|---|---|
| CodeGraph MCP (`mcp__codegraph.codegraph_explore`) | Obrigatória pelo AGENTS.md como primeira ação | **INDISPONÍVEL** — contingência registrada (§0.1) |
| `codegraph explore "implantation" --max-files 12` (CLI) | Exploração obrigatória de área/símbolos | Contingência executada |
| `codegraph status` (CLI) | Verificar atualidade do índice | 338 arquivos / 4.128 nós / 7.781 arestas → atualizado, **sem** necessidade de `codegraph sync` |
| `read_files` | Leitura dos arquivos listados em Y.1 e do relatório T2.1 | — |
| `run_commands` | `ls`, `wc`, `grep`, `sed`, `cat`, `head`, `git status/branch/rev-parse/log`, `docker exec ... mysql -e "SHOW/SELECT information_schema"` | **Somente leitura/inspeção**. Nenhum `INSERT`/`UPDATE`/`ALTER`/`CREATE` executado |
| `editor` | Criação e composição deste documento | **Único** artefato criado |
| `search_codebase`, `fetch_web_content`, `ask_question` | — | Não utilizadas |


### Y.3 `git status` antes e depois

**Antes da T3** — `git status --short` (branch `main`, HEAD `2901936`, `git log --oneline -5` → commit único):

```
 M backend/app/Models/Contract.php
 M backend/app/Modules/Clients/Controllers/ClientContractController.php
 M backend/app/Modules/Clients/Requests/StoreWorkSiteContractRequest.php
 M backend/app/Modules/Clients/Services/ClientContractService.php
 M backend/app/Modules/WorkSites/Services/WorkSiteService.php
 M backend/tests/Feature/WorkSiteContractModuleTest.php
 M docs/LOGIN_LAYOUT_SPEC.md
 M frontend/app/(auth)/change-password/page.tsx
 M frontend/app/(auth)/login/page.tsx
 M frontend/app/(main)/comercial/clientes/ClientesKanban.module.css
 M frontend/app/(main)/comercial/clientes/[clientId]/ClientDetailPage.module.css
 M frontend/app/(main)/comercial/clientes/[clientId]/page.tsx
 M frontend/app/(main)/comercial/postos/page.tsx
 M frontend/app/(main)/operacional/postos/page.tsx
 D frontend/app/icon.png
 M frontend/components/clients/ContactForm.tsx
 M frontend/components/proposals/ServiceAddForm.tsx
 M frontend/components/proposals/ServiceCard.tsx
 M frontend/components/proposals/ServiceCardBuilder.tsx
 M frontend/components/ui/DataGrid.tsx
 M frontend/components/worksites/WorkSiteContractForm.tsx
 M frontend/components/worksites/WorkSiteContractServiceComposer.tsx
 M frontend/components/worksites/WorkSiteForm.tsx
 M frontend/contexts/AuthContext.tsx
 M frontend/services/clientContractService.ts
?? backend/database/migrations/2026_09_04_120000_normalize_contract_status_case.php
?? backend/database/migrations/2026_09_04_130000_add_closing_fields_to_contracts_table.php
?? docs/reports/T2.1_CONSOLIDACAO_MODELAGEM_IMPLANTACAO.md
?? frontend/app/apple-icon.png
?? frontend/app/favicon.ico
?? frontend/app/icon.svg
?? frontend/public/images/logo_g_azul.png
?? frontend/public/images/logo_g_azul.svg
?? frontend/public/images/logo_g_branco.png
?? frontend/public/images/logo_g_branco.svg
?? frontend/public/images/logo_gppros_branco.svg
?? frontend/public/images/logo_gpros_azul.png
?? frontend/public/images/logo_gpros_azul.svg
?? frontend/public/images/logo_gpros_branco.png
```

**Depois da T3** — `git status --short`: **idêntico ao anterior**, com **uma única linha adicional**:

```
?? docs/reports/T3_MODELAGEM_FISICA_IMPLANTACAO.md
```

### Y.4 Separação entre pré-existente e produzido pela T3

| Grupo | Arquivos |
|---|---|
| **Alterações PREEXISTENTES** (não pertencem à T3 e **não** foram tocadas) | `backend/app/Models/Contract.php`; `backend/app/Modules/Clients/{Controllers/ClientContractController.php,Requests/StoreWorkSiteContractRequest.php,Services/ClientContractService.php}`; `backend/app/Modules/WorkSites/Services/WorkSiteService.php`; `backend/tests/Feature/WorkSiteContractModuleTest.php`; `docs/LOGIN_LAYOUT_SPEC.md`; `frontend/**` (21 arquivos, incluindo `D frontend/app/icon.png`); migrations não rastreadas `2026_09_04_120000_*` e `2026_09_04_130000_*`; imagens/ícones em `frontend/public/images/**` e `frontend/app/*icon*`; `docs/reports/T2.1_CONSOLIDACAO_MODELAGEM_IMPLANTACAO.md` |
| **Criado pela T3** | **`docs/reports/T3_MODELAGEM_FISICA_IMPLANTACAO.md`** (único) |
| **Alterado pela T3.1** | **exclusivamente** `docs/reports/T3_MODELAGEM_FISICA_IMPLANTACAO.md` (o mesmo arquivo, ainda não rastreado) — nenhum outro arquivo entrou no `git status` (§Y.5) |

Nenhum arquivo preexistente foi modificado, movido ou removido pela T3.

### Y.5 Rastreabilidade da execução da T3.1 (consolidação documental)

**Contexto de versionamento (snapshot antes da edição):**

| Item | Valor |
|---|---|
| `git branch --show-current` | `main` |
| `git rev-parse --short HEAD` | `2901936` |
| `git status --short` (antes) | **24 modificações + 1 exclusão preexistentes** (`backend/**` 6 arquivos, `docs/LOGIN_LAYOUT_SPEC.md` 1, `frontend/**` 17, e a exclusão `D frontend/app/icon.png`) e **15 itens não rastreados** (2 migrations `2026_09_04_*`, `docs/reports/T2.1_*.md`, `docs/reports/T3_*.md` e 11 ativos de frontend em `frontend/app/*icon*` e `frontend/public/images/*`) |

**Contexto de versionamento (snapshot depois da edição):**

| Item | Valor |
|---|---|
| `git status --short` (depois) | **idêntico ao snapshot anterior** — nenhuma linha nova, nenhum arquivo removido, nenhuma modificação adicional |
| `git diff -- docs/reports/T3_MODELAGEM_FISICA_IMPLANTACAO.md` | **vazio** — o arquivo é **não rastreado** (`??`), portanto não há diff contra o índice; a verificação de escopo é feita pelo `git status --short` acima (inalterado) |
| Arquivo alterado pela T3.1 | **apenas** `docs/reports/T3_MODELAGEM_FISICA_IMPLANTACAO.md` |
| Dimensão do documento consolidado | **≈ 158 KB · ≈ 1.930 linhas** (crescimento em relação à T3 explicado pelas seções novas §0.3, §H.5, §W.1–§W.4, §Y.5 e §Z.4) |

**CodeGraph (obrigatório pelo `AGENTS.md`):**

| Ferramenta | Uso |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas deste executor — contingência registrada (§0.1), igual à T3 |
| `codegraph explore "operational_implantations implantation_areas implantation_tasks implantation_history"` (CLI) | executada como **primeira ação de descoberta**; confirmou que **não existe** nenhum símbolo das 4 entidades novas no código atual (apenas o `Implantation` do Wizard, domínio isolado) |
| `codegraph status` (CLI) | índice **atualizado**: 338 arquivos, 4.128 nós, 7.781 arestas → `codegraph sync` **não necessário** |

**Validações objetivas executadas (comandos somente-leitura):**

| Verificação | Comando | Resultado |
|---|---|---|
| Colunas do DDL por tabela | `awk '/CREATE TABLE .../,/ENGINE=InnoDB/' \| grep -c '^  \`'` | `15 / 14 / 18 / 12` = **59 colunas** (confere com §Z.3) |
| Objetos de indexação por tabela (PK + unique + KEY + índice automático de FK) | idem com `grep -c 'KEY '` | `8 / 4 / 7 / 6` = **25 objetos** (confere com §H.4/§Z.3) |
| FKs por tabela | idem com `grep -c 'FOREIGN KEY'` | `5 / 4 / 4 / 5` = **18 FKs** (confere com §E.1) |
| Eventos do vocabulário `event_type` | `grep -c '^\| \`\(implantation\|area\|task\)\.'` | **20 eventos** (confere com §R.3) |
| Fences Markdown | `grep -c '^\`\`\`'` | **30** (número par = blocos balanceados) |
| `CHECK` / tipo enumerado na modelagem nova | inspeção por `grep` das cláusulas de restrição e do tipo enumerado | **nenhuma ocorrência** de cláusula de verificação condicional nem de tipo enumerado; as únicas menções a tipo enumerado descrevem tabelas **legadas** já existentes (§A.2) |
| `idx_ia_company_cancelled_at` | `grep -n` | **nenhuma ocorrência no DDL**; aparece apenas como texto explicativo da decisão D6 |
| `implantation_areas.description` | `grep -n` | **presente** em §B, §C.2, §D.2, §D.5, §X e §Z.3 |

**Escopo:** a T3.1 **não** criou, editou ou executou migration; **não** tocou banco; **não** alterou backend, frontend, models, services, controllers, requests, rotas, permissões, seeders, configurações nem o documento T2.1.

---


## Z. Critério de aceite e confirmações finais

### Z.1 Critério de aceite (§39)

> “T3 somente estará concluída quando for possível especificar as migrations reais sem nova descoberta estrutural.”

| Verificação | Resultado |
|---|---|
| Tipos, nullability, defaults e charset definidos para as 4 tabelas | **ATENDIDO** (§C, §D) |
| Engine/versão/charset/collation comprovados | **ATENDIDO** (§A) — MySQL 8.0.46 / InnoDB / utf8mb4_unicode_ci |
| PKs e tipos de `users.id`, `companies.id`, `clients.id`, `work_sites.id`, `contracts.id` comprovados | **ATENDIDO** (§A.2) |
| FKs, ON DELETE/ON UPDATE definidos e viabilidade de cada alvo verificada | **ATENDIDO** (§E) |
| Índices necessários projetados com justificativa e impacto | **ATENDIDO** (§H) |
| Uniques e constraints definidos | **ATENDIDO** (§I) |
| Soft delete, multiempresa, integridade referencial definidos | **ATENDIDO** (§F, §G, §E) |
| Regra “1 ativa por posto” analisada (banco × Service) | **ATENDIDO** (§J) |
| Normas de progresso, conclusão, cancelamento, reabertura, histórico | **ATENDIDO** (§N, §O, §P, §Q, §R) |
| Impacto em `contracts` (`UNIQUE(company_id,id)`) revalidado | **ATENDIDO** (§U) |
| Regressão avaliada | **ATENDIDO** (§T) |
| Ordem futura das migrations confirmada | **ATENDIDO** (§X.1 — 5 migrations, com o pré-requisito D1 como migration nº 1) |
| Decisões abertas registradas sem escolha silenciosa | **ATENDIDO** (§W — **DECISÕES RESOLVIDAS (D1–D9)** × **BLOQUEIOS REAIS REMANESCENTES**; nenhuma decisão aberta) |

**Conclusão: a T3 + T3.1 satisfazem o critério de aceite.** As **cinco** migrations futuras (1 a 5, conforme §X.1) estão especificáveis linha a linha a partir deste documento, sem nova descoberta estrutural e sem decisão pendente do Gerente.

### Z.2 Confirmação explícita de que nada foi alterado

| Área | Alteração pela T3 + T3.1 |
|---|---|
| Código backend (`app/**`) | **Nenhuma** |
| Código frontend (`frontend/**`) | **Nenhuma** |
| Banco de dados (DDL/DML) | **Nenhuma** — apenas `SHOW`/`SELECT` de leitura em `information_schema` (T3) |
| Migrations | **Nenhuma** criada, editada ou executada |
| Models / Services / Controllers / Requests / Routes | **Nenhuma** |
| Permissões / seeders / módulos | **Nenhuma** |
| Configuração / `docker-compose` / `.env` / nginx | **Nenhuma** |
| `implantations` (Wizard `primeiro_acesso`) | **Intocada** |
| `posts`, `post_supervisors`, `supervisors`, `employees` | **Não reutilizadas** |
| `contracts` | **Intocada** (o `ALTER` de §U.3 é apenas o pré-requisito especificado, não executado) |
| `docs/reports/T2.1_CONSOLIDACAO_MODELAGEM_IMPLANTACAO.md` | **Intocada** (apenas consultada como referência conceitual) |
| Documentação | **Alterado** exclusivamente este arquivo: `docs/reports/T3_MODELAGEM_FISICA_IMPLANTACAO.md` (criado na T3, consolidado na T3.1) |

### Z.3 Tabelas e objetos propostos (resumo — **recalculado na T3.1**)

| Tabela | Colunas | Índices (incl. PK/unique) | FKs | SoftDeletes |
|---|---|---|---|---|
| `operational_implantations` | 15 | 8 | 5 | Sim |
| `implantation_areas` | **14** | **4** | 4 | Sim |
| `implantation_tasks` | 18 | 7 | 4 | Sim |
| `implantation_history` | 12 | 6 | 5 | **Não** (append-only) |

Total: **4 tabelas novas**, **59 colunas**, **25 objetos de indexação**, **18 FKs**, **3 uniques `(company_id, id)`** nas tabelas novas — mais **1 índice único adicional em `contracts`** (pré-requisito D1, migration nº 1) —, **0 `CHECK`** (D7), **0 `ENUM`**, **0 triggers**, **0 colunas geradas**, **0 índice `idx_ia_company_cancelled_at`** (D6), **0 colunas de progresso/atraso persistidas**, **0 denormalização de responsável** (D9), **0 tabela de dependência de tarefas**, **0 tabela/coluna de template ou Workflow**.

Variação em relação à T3 (justificada por D5/D6): `implantation_areas` passou de 13 → **14** colunas (entrada de `description`) e de 5 → **4** objetos de indexação (saída de `idx_ia_company_cancelled_at`); o total de colunas passou de 58 → **59** e o de objetos de indexação de 26 → **25**.

### Z.4 Validações documentais executadas na T3.1

| # | Validação | Resultado |
|---|---|---|
| 1 | Headings/seções consistentes (numeração §A–§Z e subseções) | **OK** — nenhuma seção foi renumerada ou perdida; novas subseções adicionadas: §0.3, §H.5, §Y.5, §Z.4 |
| 2 | Fences Markdown balanceados (` ``` `) | **OK** — conferido por contagem de aberturas/fechamentos |
| 3 | DDL coerente com as tabelas campo-a-campo | **OK** — §C.1–§C.4 × §D.1–§D.4 conferidos coluna a coluna |
| 4 | Nomes de tabelas consistentes | **OK** — `operational_implantations`, `implantation_areas`, `implantation_tasks`, `implantation_history` (nunca `implantations` do Wizard) |
| 5 | Nomes de colunas consistentes (DDL, tabelas, índices, consultas) | **OK** |
| 6 | FKs apontando para colunas existentes | **OK** — as 18 FKs referenciam `companies(id)`, `users(id)`, `clients(company_id,id)`, `work_sites(company_id,id)`, `contracts(company_id,id)`▸ e as PKs/uniques das 4 tabelas novas |
| 7 | Índices apontando para colunas existentes | **OK** — os 25 objetos de indexação usam apenas colunas existentes nas tabelas em que foram criados |
| 8 | Contagens recalculadas | **OK** — §H.4, §Z.3 (14 colunas em áreas; 4 índices em áreas; 25 no total) |
| 9 | Nenhum `CHECK` na V1 | **OK** — nenhuma cláusula de verificação condicional foi mantida no documento; o DDL contém apenas PK, unique, índices e FKs (§I.3 — D7) |
| 10 | Nenhum `ENUM` | **OK** — todos os status/vocabulário são `VARCHAR` (§M.1, §R.3) |
| 11 | Nenhum índice `idx_ia_company_cancelled_at` | **OK** — referência existente apenas como explicação da decisão D6 |
| 12 | `implantation_areas.description` presente | **OK** — §C.2 (DDL), §D.2 (campo-a-campo), §D.5 (tamanho), §B (diagrama), §Z.3 (contagem) |
| 13 | D1–D9 marcadas como **resolvidas** | **OK** — §0.3 e §W.1 |
| 14 | Nenhuma opção A/B apresentada como escolha pendente | **OK** — §U.5, §I.7, §M.4 e §J.2/§J.4 marcam explicitamente as alternativas não adotadas como **descartadas/proibidas** (histórico textual) |
| 15 | Nenhuma decisão de gatilho/Workflow introduzida | **OK** — §I.8, §K.2, §T.2 (nenhuma coluna/tabela `gate*`, `workflow*`, `template*`, `trigger*`) |
| 16 | Nenhuma contradição com o T2.1 | **OK** — §W.3 (16 regras confirmadas) + §W.4 |
| 17 | Coerência semântica dos limites de seção (§P × §N.2 × §Q.3 × §R, §Q.2 × §O.2) | **OK** — colunas de tarefa terminam em `deleted_at`; tabelas de histórico e metadados terminam no último campo real (sem `updated_at`/`deleted_at` mal posicionados) |
| 18 | Escopo estrito: apenas este arquivo alterado | **OK** — `git status --short` antes/depois (§Y.5) |

---

**T3 executada exclusivamente como modelagem física. Nenhum código, migration, banco, configuração ou comportamento do produto foi alterado.**

**T3.1 concluída exclusivamente como consolidação documental. Nenhum código, migration, banco, configuração ou comportamento do produto foi alterado.**

