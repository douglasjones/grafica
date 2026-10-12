# M2.10-A — Consolidação do saneamento após decisões de domínio

**Projeto:** GPROS Gráfica
**Raiz:** `/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica`
**SPEC de origem:** M2.10-A — Consolidação do saneamento após decisões de domínio
**Documentos-base:** `docs/m2_8_a_inventario_schema.md`, `docs/m2_8_a_plano_saneamento.md` (revisado em M2.8-B), `docs/m2_8_b_validacao_plano.md`
**Baseline Git:** `f2af7b155a34e6e81ced118adf7394024200e632` (commit inicial — **não modificado**)
**Natureza:** **exclusivamente documental** — nenhuma operação destrutiva, nenhum DDL/DML, nenhum acesso a banco.

> **Decisões encerradas na M2.10-B** (`docs/m2_10_b_preparacao_ambiente.md` §3): as orientações **O-1 a O-4** foram aprovadas pela Gerência e estão incorporadas neste documento (§3, §4.1, §4.5, §5.3, §6, §7, §8, §9, §11). Nada mais depende de decisão de domínio; dependem apenas de **inspeção do banco** (V1–V10/V4b) e das **pré-condições** do plano. Onde houver divergência quanto às decisões, **prevalece a M2.10-B**.

---

## 1. Objetivo, escopo e natureza

Este documento consolida o plano de saneamento M2.8-A/B à luz das **decisões de domínio aprovadas pela Gerência** (§3). Ele traduz cada decisão em alteração explícita do plano, produz a **matriz de dependências e impactos** dos 5 campos sinalizados no SPEC §3 e define a **sequência definitiva de implementação**, os riscos de preservação de dados, as pré-condições e os critérios de aceite da futura execução.

| Indicador | Valor |
|---|---|
| Acesso a banco | **nenhum** — nenhuma conexão, consulta, `information_schema` em runtime, `db:*`, `migrate`, `seed`, `route:list` ou PHPUnit |
| DDL/DML executado | **nenhum** |
| Migrations/seeders criados ou alterados | **nenhum** |
| Docker iniciado | **não** |
| Dependências instaladas | **nenhuma** |
| Código funcional alterado | **nenhum** |
| Projeto original `gpros-crm-base` | **não tocado** |
| `git add` / `commit` / `push` | **nenhum** — `git log` confirmou apenas o baseline `f2af7b1` |
| Saneamento físico | **não iniciado** |
| Alterações fora da documentação | **nenhuma** |

**Escopo de objetos do plano consolidado:** **23 tabelas** (20 de classe C + 3 de classe D agora **definitivas**: `work_sites`, `shift_types`, `scale_types`), **5 colunas resíduo** em tabelas preservadas (§4) e o DML de módulos/permissões Facilities (F1). **Sai do escopo destrutivo** a tabela `module_functionalities` (decisão 4 — preservação provisória). As **87 migrations históricas são preservadas integralmente** (decisão 5).

---

## 2. Método, instrumentos e contingência CodeGraph

**Ordem obrigatória de análise (AGENTS.md).** A primeira ação de descoberta foi `codegraph explore` no terminal (a ferramenta MCP `mcp__codegraph.codegraph_explore` não está disponível na sessão). Retorno literal:

```
$ codegraph explore "work_sites shift_types scale_types module_functionalities removal"
✗ CodeGraph isn't available here — no .codegraph/ index exists in
  /Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica.
  (… do not run it yourself …)

$ codegraph explore "contracts work_site_id contract_services shift_type_id scale_type_id client_occurrences"
✗ CodeGraph isn't available here — no .codegraph/ index exists (…)
```

**Contingência aplicada (SPEC §7 / AGENTS.md):** o índice `.codegraph/` **não existe** nesta cópia e não foi criado. A análise foi conduzida com **ferramentas de leitura apenas** (a falha está registrada como limitação em §11).

| Ferramenta usada | Finalidade |
|---|---|
| `read_files` (leitura direta) | Migrations-alvo, models `Contract`/`ContractService`/`ClientOccurrence`/`Client`, seeder `ModuleFunctionalitySeeder`, docs M2.8-A/B, M2.9-C |
| `search_codebase` / `grep -rn` | Ocorrências de `work_site_id`/`shift_type_id`/`scale_type_id`/`estimated_work_sites`/`work_sites`/`shift_types`/`scale_types`/`module_functionalities` em `backend/app`, `backend/routes`, `backend/database/seeders`, `backend/tests`, `frontend/` e nas 87 migrations |
| `find` / `ls` | Diretórios de módulos (`*operational*`/`*implant*` → **vazio**), arquivos de rota, contagem de migrations (**87**) |
| `git --no-pager log/status` | Baseline `f2af7b1` confirmado; nenhum comando de escrita Git |

Nenhum instrumento abre conexão de rede, escreve dentro do projeto ou toca banco.

---

## 3. Decisões incorporadas

As decisões da Gerência (§2 do SPEC) são **definitivas quanto ao domínio**, mas **não autorizam operação destrutiva**. O quadro abaixo liga cada decisão ao efeito no plano.

| # | Decisão de domínio (SPEC §2) | Efeito no plano M2.8-A/B | Fase afetada |
|---|---|---|---|
| **DD-1** | `work_sites`: **extinguir o conceito Facilities**, preservando antes as informações comerciais relevantes | **D-1 resolvida = “extinguir”.** `work_sites` **deixa de ser condicional** e passa a `DROP` definitivo na F5, **desde que** os dados comerciais sejam exportados/preservados antes (§6, PD-1). Não se reclassifica mais como “unidade do cliente” | §5.4 → F5 |
| **DD-2** | `shift_types`: **remover a estrutura herdada** (turnos do PCP terão modelagem própria) | **D-2 (parte 1) resolvida = “remover”.** `DROP` definitivo, após desacoplar `contract_services.shift_type_id` e após a saída das tabelas C que a referenciam | §5.4 → F5 |
| **DD-3** | `scale_types`: **remover a estrutura herdada** (escalas Facilities não serão reutilizadas) | **D-2 (parte 2) resolvida = “remover”.** `DROP` definitivo, após desacoplar `contract_services.scale_type_id` | §5.4 → F5 |
| **DD-4** | `module_functionalities`: **preservar provisoriamente**, até confirmar uso no sistema de permissões | **F6 deixa de ser destrutiva.** A tabela sai do escopo de `DROP`, é reclassificada como **preservada** e a fase passa a ser **verificação de integridade** (existência + uso), não remoção | §5.5 → F6 |
| **DD-5** | **Preservar as 87 migrations históricas** | **D-4 = Opção A (manter as migrations).** Nenhuma migration histórica é editada, consolidada ou removida. A “ordem topológica” do saneamento **não** reescreve o histórico | §9 → F7 |

**Consequências diretas para o plano consolidado:**

1. O bloco “F5 condicionada a D-1/D-2” (plano §7.6) passa a **F5 incondicional** para as 3 tabelas D, mantendo-se o bloqueio por **F2/F3/F4 concluídas** e por **novas pré-condições de preservação** (§6, §7).
2. O bloco “F6 — decida entre dropar ou manter `module_functionalities`” (plano §7.7) passa a **F6 — verificar e manter**.
3. As colunas resíduo (F2) passam a ser **desacoplamento obrigatório** das tabelas D, e não mais “opção caso se decida dropar”.
4. As duas decisões **não cobertas** pelas DD-1..DD-5 foram **encerradas na M2.10-B**: **O-3** (= D-3) — backup integral + **exportação individual das 20 tabelas C** + contagens/estrutura/integridade + **ensaio de restauração** antes de qualquer exclusão; **O-4** (= D-4) — **Opção A confirmada**: as **87 migrations históricas** são preservadas e o saneamento entra por migrations **novas**. **O-1** e **O-2** também foram respondidas (§11). **Nenhuma decisão de domínio permanece em aberto.**

---

## 4. Matriz de dependências e impactos

### 4.0 Como ler esta seção

- **Tudo o que está aqui foi lido nas 87 migrations e no código versionado** (leitura direta + `grep`), portanto é **planejável estaticamente**.
- Nada foi inferido a partir da ausência de funcionalidade: a coluna “Uso em código” foi medida por `grep -rn` e por inspeção de `$fillable`/relações dos models. O **conteúdo real dos dados depende de inspeção do banco** (§8) e está marcado como **[BD]**.
- Convenção de nomes de FK: as FKs criadas por `->constrained()` recebem o nome padrão do Laravel `<tabela>_<coluna>_foreign`; as criadas por `DB::statement(...)` usam o nome explícito do `CONSTRAINT`. FKs compostas são suportadas por um índice de retaguarda que o **MySQL 8 cria automaticamente** quando não existe índice com o prefixo necessário — por isso toda remoção exige `SHOW CREATE TABLE` real (**[BD]**) antes do `DROP FOREIGN KEY`.

### 4.1 `contracts.work_site_id`

| Dimensão | Achado | Fonte |
|---|---|---|
| Coluna | `unsignedBigInteger('work_site_id')->nullable()` | `2026_04_22_160015_create_contracts_table.php` L15 |
| FK | **Composta** `fk_contracts_work_site_company` `(company_id, work_site_id) → work_sites(company_id, id)` — sem `ON DELETE/UPDATE` (default `RESTRICT`) | idem, L33 (`DB::statement`) |
| Índice próprio | **Nenhum** declarado na migration. Índices da tabela: `idx_contracts_company`, `idx_contracts_status`. O índice de retaguarda da FK composta é **[BD]** | idem, L28–L30 |
| Model | `App\Models\Contract` — `$fillable` **não** contém `work_site_id`; **não há** relação `workSite()` | `backend/app/Models/Contract.php` L25–L53 |
| Controllers/Services | `ClientContractController`, `ClientContractService`, `ProposalService`: **0** referências a `work_site` | `grep -rn` em `backend/app` |
| Rotas | **0** referências | `backend/app/Modules/Clients/Routes/api.php` |
| Seeders | **0** referências | `grep -rn` em `backend/database/seeders` |
| Frontend | **0** referências | `grep` em `frontend/` |
| Dados | Contratos comerciais **preservados** podem ter `work_site_id` preenchido (apontando para um “posto” Facilities). Quantidade **[BD]** → V4 | Inventário §6.2/§9 (V4) |
| Ordem segura de desacoplamento | 1) `DROP FOREIGN KEY fk_contracts_work_site_company` → 2) `DROP INDEX` de retaguarda **se** existir e só se o MySQL não recriar em outro **[BD]** → 3) `DROP COLUMN work_site_id` | Princípio §3.1 (FK→índice→coluna) |
| Impacto comercial | Nenhum no modelo de negócio atual (o cadastro de contrato não expõe `work_site`). **Risco:** perder o vínculo “contrato ↔ posto do cliente”. **Tratamento decidido na M2.10-B (O-1):** o vínculo é **preservado por exportação** (com relatório de vínculos/duplicidades/endereços válidos) — **sem** gravação automática em `client_addresses`. Ver §11 | — |

### 4.2 `client_occurrences.work_site_id`

| Dimensão | Achado | Fonte |
|---|---|---|
| Coluna | `$table->foreignId('work_site_id')->nullable()->after('client_id')` | `2026_08_10_000001_add_work_site_id_to_client_occurrences_table.php` L13 |
| FK | `client_occurrences_work_site_id_foreign` `work_site_id → work_sites(id)` com **`ON DELETE SET NULL`** (via `->nullOnDelete()`) | idem L13 |
| Índice próprio | **Explícito:** `idx_client_occurrences_work_site_status` `(company_id, work_site_id, status)` — criado na mesma migration | idem L16 |
| Model | `App\Modules\Clients\Models\ClientOccurrence` — `$fillable` **não** contém `work_site_id`; sem relação `workSite()` | `backend/app/Modules/Clients/Models/ClientOccurrence.php` L18–L32 |
| Controllers/Services | `ClientOccurrenceController`, `ClientOccurrenceService`: **0** referências | `grep -rn` em `backend/app` |
| Rotas | Ocorrências comerciais **ativas** em `clients/{clientId}/occurrences` e `client-occurrences/{id}` — **não** usam `work_site_id` | `.../Clients/Routes/api.php` L40–L42 |
| Seeders / Frontend | **0** referências | `grep` |
| Dados | Tabela comercial **preservada e ativa**; linhas podem ter `work_site_id` preenchido. Quantidade **[BD]** → V4 | Inventário §6.2 |
| Ordem segura de desacoplamento | 1) `DROP FOREIGN KEY client_occurrences_work_site_id_foreign` → 2) `DROP INDEX idx_client_occurrences_work_site_status` → 3) `DROP COLUMN work_site_id` | Princípio §3.1 |
| Impacto comercial | **Nenhum** no fluxo de ocorrências (a coluna nunca é escrita nem lida). Nota: o `down()` da migration histórica derruba o índice **antes** da coluna; a ordem do saneamento (FK→índice→coluna) é a correta para o MySQL 8 | — |

### 4.3 `contract_services.shift_type_id`

| Dimensão | Achado | Fonte |
|---|---|---|
| Coluna | `$table->foreignId('shift_type_id')->nullable()->after('shift_info')` | `2026_08_14_120100_expand_contract_services_for_work_site_contracts.php` L12–L18 |
| FK | `contract_services_shift_type_id_foreign` `shift_type_id → shift_types(id)` com **`ON DELETE SET NULL`** | idem L16–L17 |
| Índice próprio | **Nenhum** declarado. Índice de retaguarda auto-criado pelo MySQL 8 é **[BD]** | idem |
| Model | `App\Models\ContractService` — `$fillable` **não** contém `shift_type_id`; sem relação | `backend/app/Models/ContractService.php` L21–L34 |
| Controllers/Services | `ClientContractController`, `ClientContractService`, `ProposalService`: **0** referências | `grep -rn` em `backend/app` |
| Rotas / Seeders / Frontend | **0** referências | `grep` |
| Dados | `contract_services` é tabela **preservada e ativa** (proposta/contrato). Linhas podem ter `shift_type_id` preenchido. Quantidade **[BD]** → V4 | Inventário §6.3 |
| Ordem segura de desacoplamento | 1) `DROP FOREIGN KEY contract_services_shift_type_id_foreign` → 2) `DROP INDEX` de retaguarda **se** existir **[BD]** → 3) `DROP COLUMN shift_type_id` | Princípio §3.1 |
| Impacto comercial | **Nenhum** — coluna resíduo, sem produtor nem consumidor. É **pré-requisito** para o `DROP TABLE shift_types` (DD-2) | — |

### 4.4 `contract_services.scale_type_id`

| Dimensão | Achado | Fonte |
|---|---|---|
| Coluna | `$table->foreignId('scale_type_id')->nullable()->after('scale_info')` | `2026_08_14_120100…` L20–L26 |
| FK | `contract_services_scale_type_id_foreign` `scale_type_id → scale_types(id)` com **`ON DELETE SET NULL`** | idem L24–L25 |
| Índice próprio | **Nenhum** declarado; índice de retaguarda **[BD]** | idem |
| Model | `ContractService::$fillable` **não** contém `scale_type_id`; sem relação | `ContractService.php` L21–L34 |
| Controllers/Services / Rotas / Seeders / Frontend | **0** referências | `grep` |
| Dados | Idem 4.3 — tabela preservada e ativa; quantidade **[BD]** → V4 | Inventário §6.3 |
| Ordem segura de desacoplamento | 1) `DROP FOREIGN KEY contract_services_scale_type_id_foreign` → 2) `DROP INDEX` de retaguarda **se** existir **[BD]** → 3) `DROP COLUMN scale_type_id` | Princípio §3.1 |
| Impacto comercial | **Nenhum** — resíduo. É **pré-requisito** para `DROP TABLE scale_types` (DD-3) | — |

**Nota comum a 4.3/4.4 — colunas irmãs fora do escopo:** `contract_services.shift_info` e `contract_services.scale_info` (criadas em `2026_07_10_193000`) também são resíduo **sem FK**; **não** bloqueiam nenhum `DROP TABLE`. Permanecem fora da F2 por decisão registrada (plano §5.1), salvo decisão própria de higiene.

### 4.5 `clients.estimated_work_sites`

| Dimensão | Achado | Fonte |
|---|---|---|
| Coluna | `$table->unsignedInteger('estimated_work_sites')->default(1)->after('registration_type')` — **`NOT NULL DEFAULT 1`** | `2026_07_15_000001_align_clients_commercial_flow.php` L17–L19 |
| FK | **Nenhuma** | idem |
| Índice | **Nenhum** | idem |
| Model | `App\Modules\Clients\Models\Client` — `$fillable` **não** contém `estimated_work_sites` | `.../Clients/Models/Client.php` L24–L46 |
| Controllers/Services / Rotas / Seeders / Frontend | **0** referências | `grep` |
| Dados | É uma **estimativa comercial do cliente** (“quantos postos/unidades ele tem”). Como `DEFAULT 1`, valores `<> 1` indicam preenchimento real. Contagem **[BD]** → V4 (`WHERE estimated_work_sites <> 1`) | Inventário §6.5 |
| Ordem segura de desacoplamento | Remoção simples de coluna (`DROP COLUMN`), após exportar valores `<> 1` | — |
| Impacto comercial | **Baixo**, porém é **dado comercial explícito** do cliente (não é “posto”, é “estimativa”). **Decidido na M2.10-B (O-2):** o campo é **removido na F2**, após confirmação do schema real + análise de dados + backup, e **não é reutilizado** no domínio Gráfica. Ver §11 | — |

### 4.6 Impacto nas três tabelas D (destino final das colunas acima)

| Tabela D | Colunas / linhagem | FKs de **entrada** (dependentes) | Bloqueio removido por | Preservação antes do `DROP` |
|---|---|---|---|---|
| `scale_types` (`2026_05_25_171800`) | `id`, `company_id`, `name`, `status` + timestamps/auditoria/softDeletes | **Só** `contract_services.scale_type_id` (4.4) | **F2** | Dump por tabela + CSV (`id, company_id, name, status`) |
| `shift_types` (`2026_04_22_160020`) | idem | `contract_services.shift_type_id` (4.3) + `site_shifts.shift_type_id`, `schedule_entries.shift_type_id`, `employee_assignments.shift_type_id`, `work_scale_allocations.shift_type_id` | **F2** (4.3) **+** F3 (`schedule_entries`, `employee_assignments`, `work_scale_allocations`) **+** F4 (`site_shifts`) | Dump por tabela + CSV |
| `work_sites` (`2026_04_22_160013` + `2026_05_07_170050`) | `id`, `company_id`, `client_id`, `cnpj_site`, `name`, **endereço completo** (`zip_code`,`street`,`number`,`complement`,`district`,`city`,`state`,`latitude`,`longitude`) + **7 campos comerciais** (`cnpj`,`razao_social`,`nome_fantasia`,`phone`,`email`,`contact_name`,`notes`) | `contracts.work_site_id` (4.1), `client_occurrences.work_site_id` (4.2) + `site_shifts`, `site_base_journeys`, `schedules`, `employee_assignments`, `implantations`, `operational_implantations` | **F2** (4.1/4.2) + F3 (`employee_assignments`, `site_base_journeys`, `implantations`) **+** F4 (`schedules`, `site_shifts`, `operational_implantations`) | **Exportação obrigatória e específica** (documento de preservação — §6, PD-1): dump por tabela + CSV/JSON com todas as colunas comerciais, chaveado por `client_id` |

**Ordem interna entre as três D (livre, mantida estável para evidência):** `scale_types` → `shift_types` → `work_sites`. Não há FK entre elas; a ordem é fixada apenas para rastreabilidade e porque `work_sites` é a de maior linhagem comercial (**sai por último**).

### 4.7 Resumo consolidado dos 5 campos

| Campo (tabela preservada) | FK | Índice próprio | Refs em código | Dados a preservar | Ordem de desacoplamento | Destino |
|---|---|---|---|---|---|---|
| `contracts.work_site_id` | `fk_contracts_work_site_company` (composta, RESTRICT) | nenhum declarado **[BD]** | 0 | sim **[BD]** (V4) | FK → índice → coluna | libera `work_sites` (F5) |
| `client_occurrences.work_site_id` | `client_occurrences_work_site_id_foreign` (SET NULL) | `idx_client_occurrences_work_site_status` | 0 | sim **[BD]** (V4) | FK → índice → coluna | libera `work_sites` (F5) |
| `contract_services.shift_type_id` | `contract_services_shift_type_id_foreign` (SET NULL) | nenhum **[BD]** | 0 | sim **[BD]** (V4) | FK → índice → coluna | libera `shift_types` (F5) |
| `contract_services.scale_type_id` | `contract_services_scale_type_id_foreign` (SET NULL) | nenhum **[BD]** | 0 | sim **[BD]** (V4) | FK → índice → coluna | libera `scale_types` (F5) |
| `clients.estimated_work_sites` | — | — | 0 | sim **[BD]** (V4) | coluna | higiene do cadastro de cliente |

**Regra invariante:** *FK primeiro, depois índice, depois coluna* — o MySQL 8 recusa `DROP COLUMN` de coluna ainda usada por FK. Nunca usar `Schema::disableForeignKeyConstraints()` nas fases de tabela (plano §3.6): falha de `DROP` por FK é sinal de dependência não mapeada e deve **abortar**.

---

## 5. Sequência proposta de implementação

### 5.1 Visão das fases (consolidada com as decisões)

| Fase | Objetivo (atualizado pela M2.10-A) | Objetos | Depende de | Reversível? | Planejável sem banco? |
|---|---|---|---|---|---|
| **F0** | Baseline, backup, trilha e **verificações de preservação** | — | P1–P7 (§7) | — | Parcial — depende de [BD] |
| **F1** | Remover **dados** legados de módulos/permissões Facilities (não estrutural) | linhas de `modules`, `group_module_permissions`, `group_template_permissions` | F0, V1, V2 | Parcial (re-inserção do dump) | Sim |
| **F2** | **Desacoplar** as tabelas D: derrubar FK/índice/coluna das 5 colunas resíduo | 4.1–4.5 | F1, V4, V9 | Parcial (`down()` da própria migration recria estrutura; dados só por restauração) | **Sim** (estrutura) / **[BD]** (dados) |
| **F2P** | **Preservação comercial** de `work_sites` (novo, exigido pela DD-1) | exportação de `work_sites` (+ colunas resíduo preenchidas) | F2 | n/a (exportação) | **[BD]** |
| **F3** | `DROP` das 10 tabelas C folha | §5.2 do plano, itens 1–10 | F2 | Não (recuperação = restauração) | Estrutura sim; dados **[BD]** |
| **F4** | `DROP` das 10 tabelas C intermediárias/raízes | §5.3 do plano, itens 11–20 | F3 | Não | Idem |
| **F5** | `DROP` das **3 tabelas D** — **agora incondicional** (DD-1/DD-2/DD-3) | `scale_types`, `shift_types`, `work_sites` | F2, F2P, F3, F4 | Não | Idem |
| **F6** | **`module_functionalities` — verificar e PRESERVAR** (não dropar) | `module_functionalities` | F5, V3 | n/a (não há remoção) | **[BD]** (existência/uso) |
| **F7** | Consolidação histórica e validação final | migrations + aplicação | F1–F6 | — | Sim (com [BD]) |

**Diferenças versus o plano M2.8-A/B:** (i) **F5 deixa de ser condicionada**; (ii) **F6 muda de natureza** (de remoção para verificação/preservação); (iii) **surge F2P** (preservação comercial de `work_sites`), exigida pela DD-1; (iv) as colunas resíduo passam a ser **desacoplamento obrigatório**, condição de entrada da F5.

### 5.2 Ordem topológica de remoção (mantida da M2.8-B §5.0, com o destino das D atualizado)

A sequência de `DROP TABLE` abaixo é a mesma validada mecanicamente na M2.8-B (**32 pares internos, 0 violações**) e **permanece** — a M2.10-A não altera a topologia, apenas remove a condicionalidade da F5 e acrescenta a preservação prévia.

| # | Fase | Objeto | Só pode ser removido depois de |
|---|---|---|---|
| 1–10 | F3 | `schedule_entries`, `schedule_assignments`, `employee_assignments`, `time_events`, `work_scale_allocations`, `occurrence_actions`, `post_supervisors`, `site_base_journeys`, `implantation_history`, `implantations` | — (folhas dentro do escopo) |
| 11–20 | F4 | `schedules` → `site_shifts` → `work_scales` → `occurrences` → `implantation_tasks` → `implantation_areas` → `operational_implantations` → `employees` → `supervisors` → `posts` | F3 (ordem obrigatória; destaque: **`schedules` antes de `site_shifts`**) |
| 21 | F5 | `scale_types` | F2 (4.4) |
| 22 | F5 | `shift_types` | F2 (4.3) + F3 (`schedule_entries`, `employee_assignments`, `work_scale_allocations`) + F4 (`site_shifts`) |
| 23 | F5 | `work_sites` | F2 (4.1/4.2) + **F2P** + F3 (`employee_assignments`, `site_base_journeys`, `implantations`) + F4 (`schedules`, `site_shifts`, `operational_implantations`) |

### 5.3 O que é planejável estaticamente × o que depende de inspeção do banco

| Planejável estaticamente (feito nesta etapa) | Depende da inspeção do banco real **[BD]** |
|---|---|
| Lista e classificação das 23 tabelas e das 5 colunas | Contagem real de linhas por tabela/coluna (V4, V5) |
| Grafo de FKs a partir das 87 migrations (32 pares internos) | Nomes reais de índices/constraints de retaguarda (`SHOW CREATE TABLE` — V9/V6) |
| Nome/coluna/`ON DELETE` de cada FK dos 5 campos | Existência efetiva da FK índice (schema pode divergir das migrations) |
| Ordem topológica filho→pai | Views/triggers/rotinas que citem objetos-alvo (V7) |
| Estratégia de desacoplamento (FK→índice→coluna) | Presença/ausência de registros em `module_functionalities` e seu uso real (V3) |
| Fases, pré-condições, critérios de aceite | Instância alvo e volume (V10) |
| **Não planejável:** decidir “dropar ou não” — **já decidido** (DD-1..DD-3) | **Decidido (M2.10-B, O-1):** **não** migrar automaticamente para `client_addresses`; preservar por exportação + relatório de vínculos/duplicidades/endereços válidos |

---

## 6. Riscos de preservação de dados

> **Premissa reafirmada:** não se presume ausência de dados porque uma funcionalidade foi removida do código. As 20 tabelas C e as 3 tabelas D existem no schema; **podem conter registros** (inclusive de homologação, no caso das tabelas de 2026-09-15). Todo `DROP` é precedido de contagem e exportação.

| # | Risco de preservação | Prob. | Impacto | Medida de preservação obrigatória |
|---|---|---|---|---|
| **PD-1** | Perda das **informações comerciais de `work_sites`** (CNPJ, razão social, nome fantasia, telefone, e-mail, contato, endereço completo, `client_id`) — exigidas pela DD-1 | Média | **Alto** | **F2P obrigatória:** `mysqldump` por tabela + CSV/JSON com **todas** as colunas comerciais, chaveado por `company_id`/`client_id`, versionado **fora do repositório**, com `shasum` e contagem. Só após isso a F5 pode dropar `work_sites`. **O-1 (M2.10-B):** acompanhar o **relatório de vínculos/duplicidades/endereços válidos** e **não** migrar automaticamente para `client_addresses` |
| **PD-2** | Perda dos **vínculos comerciais** `contracts.work_site_id` e `client_occurrences.work_site_id` (qual contrato/ocorrência apontava para qual “posto”) | Média | Alto | Exportação dos 5 campos (§8, V4) **com join** a `work_sites` para preservar o rótulo textual (`name`, `cnpj`, `city`) — precedente do plano §7.3 |
| **PD-3** | Perda dos vínculos `contract_services.shift_type_id` / `scale_type_id` (qual serviço apontava para qual turno/escala) | Baixa | Médio | Exportação com join a `shift_types`/`scale_types` para preservar `name` |
| **PD-4** | Perda de `clients.estimated_work_sites` (estimativa comercial `<> 1`) | Baixa | Médio | Exportação `WHERE estimated_work_sites <> 1` antes do `DROP COLUMN`. **O-2 decidida (M2.10-B):** exportar e **remover a coluna na F2** (schema real + análise de dados + backup); campo **não** reutilizado |
| **PD-5** | Perda de dados operacionais das 20 tabelas C (postos, turnos, escalas, ponto, ocorrências operacionais, trilha de implantação) | Média | Alto | Dump completo (F0) + **exportação individual das 20 tabelas** com **contagens, estrutura e integridade** + **ensaio de restauração** — **O-3 decidida (M2.10-B): preservação incondicional** (não depende de decisão futura) |
| **PD-6** | Perda do conteúdo de `module_functionalities` (sem migration de criação; estrutura desconhecida) | Baixa | Médio | **Não remover** (DD-4). Exportar o conteúdo por precaução (V3) e documentar |
| **PD-7** | Restaurar a **estrutura** é confundido com restaurar **dados** após o `DROP` | Alta | Alto | Reforçar: `DROP TABLE`/`DROP COLUMN` no MySQL 8 são **auto-commit**; recriar por migrations históricas devolve objetos **vazios**. Recuperação de dados = **restauração validada** (§8.1+§8.3 do plano), com ensaio prévio em base de rascunho |
| **PD-8** | Restauração de `work_sites` exigida após um `DROP` tardio | Baixa | **Alto** | `work_sites` é o **último** objeto do plano e o de maior risco de negócio; o dump de F0 **e** a exportação de F2P devem ser retidos por **≥ 1 ciclo de release** após a validação final |

**Backup e recuperação (herdados do plano, permanecem válidos):** §8.1 (dump completo com `--routines --triggers --events`, fora do repositório, com `shasum`), §8.2 (exportação por objeto), §8.3 (ensaio de restauração em base de rascunho **antes** da F3) e §8.4 (recuperação por tipo de falha). A M2.10-A **acrescenta F2P** como exportação obrigatória específica de `work_sites`.

---

## 7. Pré-condições para execução

Nenhuma fase destrutiva pode iniciar enquanto **todos** os itens abaixo não estiverem atendidos e registrados. Os itens P1–P7 vêm do plano M2.8-A §2 (atualizados pelo estado de governança Git de M2.9-C).

| # | Pré-condição | Estado atual | Observação M2.10-A |
|---|---|---|---|
| **P1** | **Commit inicial do repositório** | **ATENDIDO** — `f2af7b1` (`chore: baseline inicial do GPROS Grafica`), `main` com `origin/main` | Não modificar o commit inicial (SPEC §5) |
| **P2** | **Aprovação expressa da Gerência** para a etapa destrutiva, com ciência do inventário + plano | **Pendente** | Deve cobrir também a M2.10-A (consolidação) |
| **P3** | **Definição da instância alvo** (produção, homologação ou testes) — V10 | **Pendente** | **[BD]** |
| **P4** | **Backup completo verificado** + ensaio de restauração | **Pendente** | Ver PD-7/PD-8 |
| **P5** | **Janela de manutenção** e comunicação | **Pendente** | `contracts`/`contract_services`/`clients` exigem janela |
| **P6** | **Decisões de produto resolvidas por escrito** | **ATENDIDO** — DD-1..DD-5 incorporadas e **O-1..O-4 decididas na M2.10-B** | §11 / M2.10-B §3 |
| **P7** | **Ambiente com `.env`** configurado para rodar `migrate` de forma controlada | **Pendente** (só há `.env.example`) | — |
| **P8** *(novo)* | **Exportação F2P de `work_sites`** concluída, com `shasum` e contagem, **relatório de vínculos/duplicidades/endereços válidos** e **aceite** da Gerência | **Pendente** (execução) | Exigida pela DD-1 e **ampliada pela O-1**; destino **decidido**: exportação, **sem migração automática** |
| **P9** *(novo)* | **V4/V6/V9 executados** (contagem das colunas resíduo, FKs reais, `SHOW CREATE TABLE`) | **Pendente** | **[BD]** — sem eles, a F2 não abre |

**Critério de abertura da primeira fase destrutiva (F1):** P1, P2, P3, P7 atendidos + V1/V2 executados. **Critério de abertura de F5:** P4, P8, P9 atendidos + F2/F2P/F3/F4 concluídas e validadas.

---

## 8. Pendências que exigem inspeção do banco

Nenhuma consulta foi executada nesta etapa. As verificações abaixo (herdadas do inventário §9, com a **V3 ressignificada** pela DD-4) são **pré-requisito** da execução futura. Todas são **somente leitura**.

| # | Verificação | Consulta (referência) | Fase | O que se decide com o resultado |
|---|---|---|---|---|
| **V1** | Módulos Facilities remanescentes e filhos | `SELECT id, slug, parent_id, name, is_active FROM modules WHERE slug IN ('occurrences','worksites',…) OR parent_id IN (SELECT id FROM modules WHERE slug IN ('occurrences','worksites',…));` | F0/F1 | Quais linhas a F1 remove (ids **reais**, nunca fixos) |
| **V2** | Permissões órfãs | `SELECT COUNT(*) FROM group_module_permissions p LEFT JOIN modules m ON m.id=p.module_id WHERE m.id IS NULL;` (idem `group_template_permissions`) | F0/F1 | Se a F1 deixou órfãos |
| **V3** *(ressignificada)* | **Existência e uso de `module_functionalities`** | `SELECT COUNT(*), MIN(created_at), MAX(updated_at) FROM module_functionalities;` + conferir se o sistema de permissões lê a tabela | F6 | **Confirmar a preservação provisória (DD-4)** — só depois disso a Gerência decide se um dia ela sai |
| **V4** | Colunas resíduo com conteúdo | `SELECT COUNT(*) FROM contracts WHERE work_site_id IS NOT NULL;` · `client_occurrences` (idem) · `contract_services WHERE shift_type_id IS NOT NULL OR scale_type_id IS NOT NULL` · `clients WHERE estimated_work_sites <> 1` | F2 | Se há dados a exportar (PD-2..PD-4); dimensiona F2P |
| **V4b** *(novo)* | **Volume e perfil comercial de `work_sites`** | `SELECT COUNT(*), COUNT(client_id), COUNT(DISTINCT client_id) FROM work_sites;` + `SELECT DISTINCT city,state FROM work_sites;` | F2P | Dimensiona a exportação obrigatória (PD-1) |
| **V5** | Volume por tabela C | `SELECT COUNT(*) FROM <cada uma das 20 tabelas C>` | F3/F4 | **O-3 decidida (M2.10-B): exportar sempre** (contagens + estrutura + integridade) |
| **V6** | FKs reais apontando para C/D | `SELECT TABLE_NAME,CONSTRAINT_NAME,COLUMN_NAME,REFERENCED_TABLE_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME IN (<20 C ∪ work_sites, shift_types, scale_types>);` | F3–F5 | **Fonte de verdade**: confirmar 0 dependentes antes de cada `DROP` |
| **V7** | Views/triggers/rotinas que citem C/D | `information_schema.VIEWS` · `TRIGGERS` · `ROUTINES … LIKE '%work_sites%'` | F3–F6 | Objetos de banco não versionados que quebrariam |
| **V8** | Histórico de migrations | `SELECT COUNT(*) FROM migrations;` (esperado **87**) | F0 | Confirma o estado do schema e a preservação histórica (DD-5) |
| **V9** | Índices/constraints a derrubar (dos 5 campos) | `SHOW CREATE TABLE contracts;` · `client_occurrences;` · `contract_services;` · `clients;` | F2 | **Nome real** dos índices de retaguarda das FKs (marcados **[BD]** em §4) |
| **V10** | Instância alvo | Confirmação formal da Gerência | Todas | Qual base será saneada |

**Pendências que dependem de inspeção e podem alterar o plano:** (i) índices de retaguarda ausentes nas migrations (§4, marcados **[BD]**) — se o schema real divergir, a F2 muda; (ii) existência de views/triggers (V7); (iii) volume e perfil dos dados comerciais de `work_sites` (V4b), que define o tamanho de F2P; (iv) uso efetivo de `module_functionalities` (V3).

---

## 9. Critérios de aceite da futura implementação

A implementação só é considerada **aceita** quando **todos** os itens abaixo estiverem verdes e evidenciados (comando, saída, horário, contagens antes/depois).

### A. Estrutura

| # | Critério | Evidência |
|---|---|---|
| A1 | As 5 colunas resíduo removidas das tabelas preservadas, **nesta ordem** FK→índice→coluna, cada uma em migration própria e idempotente | `SHOW CREATE TABLE` de `contracts`, `client_occurrences`, `contract_services`, `clients` (0 resíduos) |
| A2 | `contracts`, `client_occurrences`, `contract_services`, `clients` **sem nenhuma outra alteração** de coluna | `SHOW CREATE TABLE` compara com snapshot de F0 |
| A3 | As 20 tabelas C removidas na ordem de §5.2 | `information_schema.TABLES` sem as 20 |
| A4 | As 3 tabelas D (`scale_types`, `shift_types`, `work_sites`) removidas na ordem de §5.2 | `information_schema.TABLES` sem as 3 |
| A5 | `module_functionalities` **presente e intacta** (DD-4) | `hasTable` = true; contagem igual à de F0 |
| A6 | V6 = **0** FKs apontando para qualquer objeto removido; nenhuma FK órfã | `information_schema.KEY_COLUMN_USAGE` |
| A7 | As **87 migrations históricas** preservadas e não editadas (DD-5) | `git status` limpo em `backend/database/migrations/`; contagem = **87** |

### B. Dados e preservação

| # | Critério | Evidência |
|---|---|---|
| B1 | Dump completo de F0 íntegro (`-- Dump completed`), com `shasum`/tamanho | Arquivo datado **fora** do repositório |
| B2 | Ensaio de restauração bem-sucedido em base de rascunho **antes** da F3 | Contagens batem com a origem |
| B3 | **F2P concluída:** exportação completa de `work_sites` (todas as colunas comerciais) com `shasum` + contagem | Arquivo + relatório |
| B4 | Exportação dos 5 campos resíduo com conteúdo (V4 > 0), **com join** para preservar rótulo textual | CSV/relatório |
| B5 | Exportação **individual das 20 tabelas C** (O-3), com contagens, estrutura e integridade | Dump/CSV por tabela + relatório |
| B6 | Nenhum dump/exportação versionado no repositório | `.gitignore` + `git status --ignored` |

### C. Aplicação e não regressão

| # | Critério | Evidência |
|---|---|---|
| C1 | `php artisan migrate` sobe sem erro e `migrate:status` consistente | Log |
| C2 | `php artisan route:list` = **103** rotas (99 API + 4 non-API) — baseline M2.7-B | Saída |
| C3 | PHPUnit = **6 testes / 170 assertions OK** — baseline M2.7-B | Saída |
| C4 | E2E manual: login, multiempresa, CRUD cliente, contatos, **ocorrência comercial**, proposta, contrato, documentos, usuários/perfis/módulos, auditoria | Checklist |
| C5 | Menu sem item apontando para rota inexistente | Inspeção |
| C6 | `grep` por `work_site`, `shift_type`, `scale_type`, `implantations` sem novas ocorrências em código ativo | Saída |
| C7 | Ausência de `Schema::disableForeignKeyConstraints()` remanescente | `grep` |

### D. Governança

| # | Critério | Evidência |
|---|---|---|
| D1 | Nenhum segredo/dump versionado; baseline `f2af7b1` **não alterado** | `git status`/`git log` |
| D2 | P1–P9 satisfeitos e registrados | Relatório de execução |
| D3 | **ATENDIDO** — O-3 (= D-3) e O-4 (= D-4) decididas e registradas na M2.10-B | M2.10-B §3 |
| D4 | Toda alteração funcional passou por **QA da Gerência** antes do push (SPEC §5) | Aprovação |

---

## 10. Governança Git

| Item | Estado |
|---|---|
| Baseline inicial publicado | `f2af7b155a34e6e81ced118adf7394024200e632` — `chore: baseline inicial do GPROS Grafica` (branch `main`, `origin/main` presente) |
| Modificação do commit inicial | **Proibida** (SPEC §5) — **não modificado** |
| `git add` / `commit` / `push` nesta tarefa | **Nenhum executado** |
| Arquivos alterados pela M2.10-A | Apenas documentação: **criado** `docs/m2_10_a_consolidacao_dominio.md` e **atualizado** `docs/m2_8_a_plano_saneamento.md` (nota de revisão + §6) |
| Implementação futura | Deve passar por **QA da Gerência** antes de atualizar o repositório |

> **Nota:** os comandos Git desta etapa foram exclusivamente de leitura (`git log --oneline`, `git status`) e confirmaram que o working tree é o baseline `f2af7b1`. Nenhum objeto Git foi alterado.

---

## 11. STOP, orientação pendente e limitações

### 11.1 Orientações que exigiram decisão — **todas respondidas na M2.10-B**

> **Encerrado na M2.10-B** (`docs/m2_10_b_preparacao_ambiente.md` §3): as quatro orientações abaixo foram **decididas pela Gerência**. Nenhum item desta seção permanece em aberto; o que resta são **execuções** (inspeção do banco e pré-condições), não decisões.

| # | Decisão da Gerência (M2.10-B) | Efeito no plano |
|---|---|---|
| **O-1** | Dados comerciais de `work_sites`: **preservar integralmente por exportação** antes da exclusão futura; **não migrar automaticamente** para `client_addresses`; planejar a identificação de **vínculos com clientes**, **duplicidades** e **endereços comerciais válidos**. A exclusão **permanece bloqueada até a preservação ser comprovada** | F2P **ampliada** (exportação + relatório de vínculos/duplicidades/endereços válidos); `client_addresses` **não** é destino automático; F5 condicionada à comprovação |
| **O-2** | `clients.estimated_work_sites`: **remover na F2**, após **confirmação do schema real**, **análise de dados** e **backup**; **não reutilizar** o campo | F2 deixa de ser condicional |
| **O-3** | Antes de qualquer exclusão: **backup integral** + **exportação individual das 20 tabelas C** + **registro de contagens, estrutura e integridade** + **ensaio de restauração em ambiente descartável** | F3/F4 com preservação **incondicional** (substitui a antiga D-3) |
| **O-4** | **Preservar as 87 migrations históricas**; saneamento por **novas migrations**, sem alterar o histórico | Fecha a **Opção A**; risco R3 (*reverse-blocked*) permanece documentado |

**Proibições reafirmadas:** nenhuma migração de dados de `work_sites` para `client_addresses` é autorizada por este documento; nenhum `DROP` é autorizado por decisão de domínio (a F5 é **decisão**, não **autorização de execução**).

### 11.2 Condição de parada (SPEC §9)

A análise **não** exigiu acesso não autorizado a dados/ambientes e **não** houve operação fora do escopo. As orientações O-1..O-4 foram registradas como **pendências de decisão** (nunca como execução) e **foram respondidas na M2.10-B**; por isso esta etapa conclui **sem STOP de execução**. Permanece bloqueada **toda execução** (F2, F2P, F3–F5) até que ocorram a **inspeção do banco** (V1–V10/V4b, no ambiente isolado especificado na M2.10-B §5) e as **pré-condições** P4/P8/P9 do §7.

### 11.3 Limitações

- **CodeGraph indisponível** nesta cópia (inexistência de `.codegraph/`, MCP ausente): toda a extração veio de leitura direta + `grep`/`find` (§2). O índice **não** foi criado.
- **Nada foi validado contra banco real:** V1–V10 e V4b permanecem pendentes. A matriz de §4 é correta **em relação ao schema descrito pelas 87 migrations**; se houver DDL manual não versionado, V6/V9 são obrigatórios antes de cada `DROP`.
- **Índices de retaguarda das FKs** marcados **[BD]** não aparecem nas migrations (criados automaticamente pelo MySQL 8); o nome real depende de `SHOW CREATE TABLE`.
- **Baseline funcional não reexecutado:** as 103 rotas e o PHPUnit `6/170` vêm da M2.7-B e servem apenas como referência de não regressão.

---

## 12. Matriz de rastreabilidade — SPEC M2.10-A

| Exigência do SPEC | Onde foi atendida |
|---|---|
| §2 — Decisões obrigatórias incorporadas (5) | §3 (DD-1..DD-5) |
| §3 — Dependências de `contracts.work_site_id` | §4.1 |
| §3 — Dependências de `client_occurrences.work_site_id` | §4.2 |
| §3 — Dependências de `contract_services.shift_type_id` | §4.3 |
| §3 — Dependências de `contract_services.scale_type_id` | §4.4 |
| §3 — Dependências de `clients.estimated_work_sites` | §4.5 |
| §3 — FKs, índices, models, controllers, services, rotas, seeders | §4.1–§4.7 (0 refs em código ativo) |
| §3 — Dados a preservar / ordem de desacoplamento / impacto comercial | §4.6, §4.7, §6 |
| §4 — Plano definitivo (desacoplamento, dados, remoção, preservação, ordem, backup) | §5, §6, §7 |
| §4 — Distinguir o estaticamente planejável do que depende do banco | §5.3, §8 |
| §4 — Preservação de `module_functionalities` | §3 (DD-4), §5.1 (F6), §9 (A5) |
| §5 — Governança Git (baseline, sem commit/push) | §10 |
| **M2.10-B — decisões O-1..O-4 e ambiente isolado** | §3, §4.1, §4.5, §5.3, §6 (PD-1/PD-4/PD-5), §7 (P6/P8), §8 (V5), §9 (B5/D3), §11 |
| §6 — Entregável `docs/m2_10_a_consolidacao_dominio.md` | **este documento** |
| §6 — Atualização de `docs/m2_8_a_plano_saneamento.md` quando necessário | nota de revisão no topo + §6 do plano |
| §7 — Restrições (sem banco, migrations, seeders, Docker, código, `gpros-crm-base`, dependências, commit/push) | §1 (tabela) + §10 |
| §9 — STOP para dependência não compreendida / risco de perda / decisão de negócio não coberta | §11 (O-1, O-2, O-3, O-4) |

---

**Entrega da M2.10-A:** `docs/m2_10_a_consolidacao_dominio.md` (este relatório) e `docs/m2_8_a_plano_saneamento.md` (nota de revisão + quadro de decisões em §6). **Nenhuma execução autorizada.**

**Atualização da M2.10-B:** as decisões **O-1 a O-4** foram aprovadas e incorporadas (banner do topo, §3, §4.1, §4.5, §5.3, §6, §7, §8, §9 e §11), encerrando todas as pendências de decisão de domínio. Ver `docs/m2_10_b_preparacao_ambiente.md` (relatório da M2.10-B), que também especifica o **ambiente descartável** (sem executá-lo) e as **pré-condições** de criação. Encerrado — **aguardando QA da Gerência**.
