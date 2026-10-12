# M2.8-A — Plano de saneamento do schema legado de Facilities

> **Revisado na M2.8-B** (`docs/m2_8_b_validacao_plano.md`): ordem de remoção corrigida e consolidada em §5.0, contagens conciliadas (§4/§5.2/§5.3/§7.4/§7.5) e recuperação reescrita (§8.4 + §8.5 novo). A sequência de §5.0 é a autoridade única.
>
> **Consolidação final na M2.10-B** (`docs/m2_10_b_preparacao_ambiente.md`): as decisões **O-1 a O-4** foram aprovadas pela Gerência. **D-3 = O-3** (backup + exportação individual das 20 tabelas C + contagens/estrutura/integridade + ensaio de restauração) e **D-4 = O-4** (**Opção A**: preservar as 87 migrations; saneamento por migrations novas) estão **encerradas**; **O-1** fixa que os dados comerciais de `work_sites` são **preservados por exportação** (com relatório de vínculos/duplicidades/endereços válidos), **sem migração automática** para `client_addresses`; **O-2** fixa a **remoção** de `clients.estimated_work_sites` na F2. A M2.10-B também especifica o **ambiente descartável** de inspeção (sem executá-lo) e registra que **F5 é decisão, não autorização de execução**. Onde houver divergência, **prevalece a M2.10-B**.

> **M2.10-A** (`docs/m2_10_a_consolidacao_dominio.md`) permanece a referência técnica para a matriz de dependências (DD-1..DD-5), a fase **F2P** e o invariante **FK → índice → coluna**.

## 1. Objetivo, escopo e natureza deste documento

Este documento descreve **como** executar, no futuro e sob aprovação expressa, a limpeza física do schema herdado de Facilities inventariado em `docs/m2_8_a_inventario_schema.md`.

- **É** um plano de execução: ordem por dependência, pré-condições, verificações de existência, tratamento de dados, validação posterior e procedimento de recuperação.
- **Não é** uma migration e não contém código executável. Nenhuma migration foi criada, alterada ou executada; nenhum banco foi acessado; nada foi commitado.
- **Escopo de objetos:** 23 tabelas (20 classe C + 3 classe D tethered), 1 tabela de proveniência desconhecida (`module_functionalities`), 5 colunas resíduo em tabelas preservadas e os dados legados de módulos/permissões do módulo `occurrences` e correlatos Facilities.
- **Fora de escopo (por decisão):** qualquer tabela das classes A/B; `plans.max_employees`; os campos comerciais de `contracts` criados em `2026_08_14_120000`; a inconsistência de `clientAddressService.ts`; a documentação demo legada.

## 2. Pré-requisitos de governança (bloqueantes)

Nenhuma fase destrutiva pode iniciar enquanto **todos** os itens abaixo não estiverem atendidos e registrados:

| # | Pré-requisito | Estado atual |
|---|---|---|
| P1 | **Commit inicial no repositório** — linha de base auditável e ponto de retorno do código. | **ATENDIDO** — `f2af7b1` (`chore: baseline inicial do GPROS Grafica`), `main` + `origin/main` |
| P2 | **Aprovação expressa da Gerência** para a etapa destrutiva, com ciência do inventário M2.8-A. | **Pendente** |
| P3 | **Definição da instância alvo** (produção, homologação ou base de testes) — V10 do inventário. | **Pendente** |
| P4 | **Backup completo verificado** (§8.1) com restauração ensaiada em base de rascunho (§8.3). | **Pendente** |
| P5 | **Janela de manutenção** e comunicação a usuários (o saneamento derruba objetos; a aplicação fica consistente, mas o `DROP` deve ocorrer com tráfego reduzido). | **Pendente** |
| P6 | **Decisões de produto pendentes** (D-1 a D-4, §6) resolvidas por escrito. | **ATENDIDO** — D-1/D-2 (M2.10-A) e D-3/D-4 (= O-3/O-4, M2.10-B) decididas; **nenhuma decisão de domínio em aberto** |
| P7 | **Ambiente com `.env` configurado** para rodar `migrate` de forma controlada (hoje só existe `.env.example`). | **Pendente** |

## 3. Princípios de execução

1. **Ordenação por dependência, nunca por nome.** Cada `DROP`/`DROP COLUMN` só ocorre após eliminar todas as FKs que apontam para o objeto (mapa completo em §5).
2. **Uma intenção por migration.** Separar: (i) dados de módulos/permissões; (ii) cada coluna resíduo; (iii) cada grupo de tabelas folha; (iv) tabelas intermediárias; (v) tabelas D. Isso permite reverter um passo sem desfazer os demais.
3. **Verificação de existência obrigatória.** Usar `Schema::hasTable`/`hasColumn`/`hasIndex` e `information_schema` antes de cada operação — o schema de destino pode já ter sofrido limpezas parciais (as migrations históricas usam esse padrão; o plano o mantém).
4. **Idempotência.** Reexecutar a etapa não pode falhar nem duplicar efeito; operações já aplicadas devem ser puladas com log.
5. **Preservação antes de destruição.** Nenhum `DROP` sem dump específico das tabelas/colunas afetadas (§7.2) e sem contagem de linhas registrada (V5/V4).
6. **Sem desabilitar FK globalmente.** `Schema::disableForeignKeyConstraints()` **não** deve ser usado nas fases de tabela: se o `DROP` falhar por FK, isso é sinal de dependência não mapeada e a execução deve **abortar**, não contornar. (Exceção única e explícita: a fase de dados de módulos/permissões, onde a remoção é DML e a ordem já é definida por FK.)
7. **MySQL 8, um comando por vez.** DDL no MySQL é auto-commit: nada de transação abrangendo várias tabelas. Operações longas (`contracts`, `contract_services`, `clients`) exigem janela; não usar `ALGORITHM=INPLACE` em `DROP FOREIGN KEY` (não suportado).
8. **Backup testado antes, validação depois.** Nenhuma fase avança sem o check correspondente (§8) verde e o resultado anexado ao relatório de execução.
9. **Registro fiel.** Cada fase produz evidência: comando, saída, horário, contagens antes/depois.

## 4. Visão geral das fases

| Fase | Objetivo | Objetos | Depende de | Reversível? |
|---|---|---|---|---|
| **F0** | Baseline, backup e trilha | — | P1–P7 | — |
| **F1** | Remover dados legados de módulos/permissões Facilities | `modules` (linhas), `group_module_permissions`, `group_template_permissions` | F0, V1, V2 | Parcial — DML reversível só por reinserção do dump (§8.2) |
| **F2** | Remover colunas resíduo em tabelas **preservadas** | `client_occurrences.work_site_id`, `contracts.work_site_id`, `contract_services.shift_type_id`, `contract_services.scale_type_id`, `clients.estimated_work_sites` | F0, V4, V9 | Parcial — `down()` da própria migration recria a **estrutura**; dados só por restauração (§8.4) |
| **F3** | `DROP` das tabelas C folha (sem dependentes) | 10 tabelas (§5.2) | F2 | Não — `DROP TABLE` é irreversível; recuperação só por restauração validada (§8.4) |
| **F4** | `DROP` das tabelas C intermediárias e raízes | 10 tabelas (§5.3) | F3 | idem F3 |
| **F5** | `DROP` das tabelas D (**incondicional** após a M2.10-A / DD-1–DD-3) | `shift_types`, `scale_types`, `work_sites` | F4, **F2P** | idem F3 |
| **F6** | Tratar `module_functionalities` (**não destrutiva** após a M2.10-A / DD-4) | 1 tabela + `down()` da migration de rename | F5, V3 | — (sem destruição) |
| **F7** | Consolidação histórica + validação final | migrations + aplicação | F1–F6 | Decisão §6 |

## 5. Mapa de dependências e ordem topológica de remoção

Fonte das arestas: **49 constraints distintas** por `ALTER TABLE ... ADD CONSTRAINT` (51 statements; 2 reusam o nome vindo de constante PHP `self::FOREIGN_KEY_NAME`), **68 chamadas `->constrained(`** (67 com tabela explícita + 1 automática em `company_module_settings`) e **5 declarações `->foreign(...)->references(...)->on(...)`** — 122 FKs declaradas, das quais **32 pares (filho→pai) são internos às 23 tabelas-alvo**. Extração e verificação em `docs/m2_8_b_validacao_plano.md` §3/§5 (inventário: `docs/m2_8_a_inventario_schema.md`, §3.2 e §5.3).

### 5.0 Sequência definitiva de remoção — autoridade única (M2.8-B)

Esta é a **única** sequência autorizada; as listas de §5.2, §5.3 e §5.4 derivam dela e não podem ser reordenadas. A ordem foi **verificada mecanicamente** contra as FKs das 87 migrations (`/tmp/gpros_m28b/check_order.php`): **32 pares internos, 0 violações**, e **4 arestas externas** (de tabelas preservadas) todas cobertas pela F2.

| # | Fase | Objeto | Só pode ser removido **depois** de | Evidência (FK → origem) |
|---|---|---|---|---|
| 1 | F3 | `schedule_entries` | — (folha: nenhuma FK de entrada em nenhuma das 87 migrations) | `2026_04_22_160026` |
| 2 | F3 | `schedule_assignments` | — (folha) | `2026_04_22_160027` |
| 3 | F3 | `employee_assignments` | — (folha) | `2026_04_22_160028` |
| 4 | F3 | `time_events` | — (folha) | `2026_04_22_160031` |
| 5 | F3 | `work_scale_allocations` | — (folha) | `2026_04_22_160030` |
| 6 | F3 | `occurrence_actions` | — (folha) | `2026_04_22_160033` |
| 7 | F3 | `post_supervisors` | — (folha) | `2026_04_22_160024` |
| 8 | F3 | `site_base_journeys` | — (folha) | `2026_04_22_160022` |
| 9 | F3 | `implantation_history` | — (folha) | `2026_09_15_090400` |
| 10 | F3 | `implantations` | — (folha) | `2026_04_22_160035` |
| 11 | F4 | `schedules` | #1, #2 | `schedule_entries.schedule_id`, `schedule_assignments.schedule_id` (inline) |
| 12 | F4 | `site_shifts` | #1, #3, **#11** | `fk_schedules_site_shift_company`, `fk_schedule_entries_site_shift_company`, `fk_assign_site_shift_company` |
| 13 | F4 | `work_scales` | #5 | `fk_wsa_scale_company` |
| 14 | F4 | `occurrences` | #6 | `occurrence_actions.occurrence_id` (inline) |
| 15 | F4 | `implantation_tasks` | #9 | `fk_implantation_history_task_company` |
| 16 | F4 | `implantation_areas` | #9, #15 | `fk_implantation_tasks_area_company`, `fk_implantation_history_area_company` |
| 17 | F4 | `operational_implantations` | #9, #16 | `fk_implantation_areas_implantation_company`, `fk_implantation_history_implantation_company` |
| 18 | F4 | `employees` | #1, #2, #3, #4, #5, #14 | `schedule_entries/…_employee_id`, `work_scale_allocations.employee_id`, `occurrences.employee_id` |
| 19 | F4 | `supervisors` | #5, #7 | `fk_wsa_supervisor_company`, `fk_post_supervisors_supervisor_company` |
| 20 | F4 | `posts` | #7, #13 | `fk_post_supervisors_post_company`, `fk_work_scales_post_company` |
| 21 | F5 | `scale_types` | F2 (§5.1, item 4) | `contract_services.scale_type_id` (inline, `2026_08_14_120100`) |
| 22 | F5 | `shift_types` | F2 (item 3), #1, #3, #5, #12 | `contract_services.shift_type_id` + `fk_site_shifts_shift_type_company`, `fk_schedule_entries_shift_type_company`, `fk_assign_shift_type_company`, `fk_wsa_shift_type_company` |
| 23 | F5 | `work_sites` | F2 (itens 1–2), #3, #8, #10, #11, #12, #17 | `fk_contracts_work_site_company`, `client_occurrences_work_site_id_foreign`, `fk_schedules_work_site_company`, `fk_site_shifts_work_site_company`, `fk_assign_work_site_company`, `fk_site_base_journeys_work_site_company`, `fk_implantations_work_site_company`, `fk_operational_implantations_work_site_company` |

**Correção crítica vs. M2.8-A (evidência `2026_04_22_160025`, linha 34):** `schedules` **aponta** para `site_shifts` (`fk_schedules_site_shift_company`); portanto **`schedules` sai antes de `site_shifts`**. A ordem anterior punha `site_shifts` antes de `schedules` e teria abortado por FK.

**Observações de execução:** (i) a ordem interna da F3 é livre (nenhuma das 10 é referenciada por outra tabela-alvo), mas a numeração acima é fixa para efeito de evidência; (ii) os itens 21–23 permanecem bloqueados por D-1/D-2; (iii) nenhuma tabela sai antes de todas as que a referenciam — verificação item a item em `docs/m2_8_b_validacao_plano.md` §5.

### 5.1 Ponto de partida — as 5 colunas resíduo (F2)

| Ordem | Objeto | Constraint a derrubar | Índice a derrubar | Observação |
|---|---|---|---|---|
| 1 | `client_occurrences.work_site_id` | FK inline criada por `constrained('work_sites')` (nome padrão `client_occurrences_work_site_id_foreign`) | `idx_client_occurrences_work_site_status` | Coluna `NULLABLE`; usada pelo `down()` de `2026_08_10_000001` (que já é guardado por `hasColumn`) |
| 2 | `contracts.work_site_id` | `fk_contracts_work_site_company` (composta) | nenhum índice próprio | Coluna `NULLABLE`; criada em `2026_04_22_160015` |
| 3 | `contract_services.shift_type_id` | FK inline (`..._shift_type_id_foreign`) | — | Resíduo de `2026_08_14_120100` |
| 4 | `contract_services.scale_type_id` | FK inline (`..._scale_type_id_foreign`) | — | Resíduo de `2026_08_14_120100` |
| 5 | `clients.estimated_work_sites` | — | — | Coluna simples, `NOT NULL DEFAULT 1`, sem UI/API (0 refs) |

Regra: **FK primeiro, depois índice, depois coluna** (MySQL 8 recusa `DROP COLUMN` de coluna usada em FK ainda existente).

**Fora do escopo da F2 (registro M2.8-B):** `contract_services.shift_info` e `contract_services.scale_info` são colunas sem uso em código e sem FK (inventário §6.3), porém **não** bloqueiam nenhum `DROP TABLE`; removê-las é higiene opcional, exige decisão própria e **não** faz parte da sequência de §5.0.

### 5.2 F3 — Tabelas C folha (10 tabelas)

Ordem livre entre as 10 — nenhuma delas é referenciada por outra tabela-alvo (0 arestas de entrada; §5.0). A sequência autorizada é F1→F2→F3→F4→F5: a F2 é o que libera as tabelas D da F5 (§5.1, itens 1–4).

1. `schedule_entries` (FK → `schedules`, `employees`, `shift_types`, `site_shifts`)
2. `schedule_assignments` (FK → `schedules`, `employees`)
3. `employee_assignments` (FK → `employees`, `work_sites`, `site_shifts`, `shift_types`)
4. `time_events` (FK → `employees`)
5. `work_scale_allocations` (FK → `work_scales`, `employees`, `shift_types`, `supervisors`)
6. `occurrence_actions` (FK → `occurrences`)
7. `post_supervisors` (FK → `posts`, `supervisors`)
8. `site_base_journeys` (FK → `work_sites`)
9. `implantation_history` (FK → `operational_implantations`, `implantation_areas`, `implantation_tasks`, `users`)
10. `implantations` (FK → `work_sites`, `clients`)

**Correção M2.8-B (contagem F3):** `implantation_tasks` **saiu** desta lista. `implantation_history.task_id` aponta para ela, logo ela não é folha e passou para a F4 (§5.3, posição 15). Esse era o erro que produzia simultaneamente a lista de 11 e o resumo de 10.

### 5.3 F4 — Tabelas C não-folha: intermediárias e raízes (10 tabelas, após F3)

A ordem **é obrigatória** — cada item abaixo tem filhos-alvo que precisam sair antes. Destaque: **`schedules` sai antes de `site_shifts`** (`fk_schedules_site_shift_company`).

11. `schedules` — após `schedule_entries`, `schedule_assignments`
12. `site_shifts` — após `schedules`, `schedule_entries`, `employee_assignments`
13. `work_scales` — após `work_scale_allocations`
14. `occurrences` — após `occurrence_actions`
15. `implantation_tasks` — após `implantation_history`
16. `implantation_areas` — após `implantation_tasks`, `implantation_history`
17. `operational_implantations` — após `implantation_areas`, `implantation_history`
18. `employees` — após `schedule_entries`, `schedule_assignments`, `employee_assignments`, `time_events`, `work_scale_allocations`, `occurrences`
19. `supervisors` — após `post_supervisors`, `work_scale_allocations`
20. `posts` — após `post_supervisors`, `work_scales`

**Correções M2.8-B:** (i) `implantation_tasks` **entrou** nesta lista (posição 15) — na M2.8-A estava classificada como folha, embora `implantation_history.task_id` a referencie; (ii) `schedules` passou para **antes** de `site_shifts` (ordem invertida na M2.8-A); (iii) `employees` tem **6** dependentes-alvo entre as tabelas do escopo (a M2.8-A citava 5 — faltava `employee_assignments.employee_id`).

### 5.4 F5 — Tabelas D (3 tabelas, condicionadas às decisões §6)

Uma migration por tabela, para permitir reversão individual. **Nada aqui executa antes de D-1 e D-2 decididas por escrito.**

> **M2.10-A:** D-1 e D-2 **decididas** (DD-1/DD-2) → a F5 é **incondicional**: as 3 tabelas são removidas. A M2.10-A insere a fase **F2P** (exportação comercial obrigatória de `work_sites`) **antes** da F5; o `DROP` de `work_sites` permanece bloqueado até a resposta de **O-1** (destino dos dados de endereço comercial).

21. `scale_types` — após F2 (item 4). Não tem dependente-alvo (a única FK viva é `contract_services.scale_type_id`). Se D-2 for "manter como catálogo", **não dropar**.
22. `shift_types` — após F2 (item 3) + F3 (`schedule_entries`, `employee_assignments`, `work_scale_allocations`) + F4 (`site_shifts`).
23. `work_sites` — após F2 (itens 1–2) + F3 (`employee_assignments`, `site_base_journeys`, `implantations`) + F4 (`schedules`, `site_shifts`, `operational_implantations`). Se D-1 for "retomar como unidade do cliente", **não dropar** e exportar mesmo assim (§7.6).

### 5.5 F6 — Objeto sem histórico

- `module_functionalities`: verificar existência (V3), exportar conteúdo, decidir entre (a) dropar e aceitar que `down()` de `2026_07_10_160000` falhará (documentar como *reverse-blocked*), ou (b) manter a tabela e reclassificá-la como B/A. **Não remover sem decisão explícita.**

> **M2.10-A (DD-4):** a alternativa **(b) manter** está **adotada**: a F6 passa a ser **não destrutiva** (verificar + exportar conteúdo + confirmar uso). A tabela **sai do escopo destrutivo**; decide-se a remoção apenas no futuro, com base em V3. O risco R3 (*reverse-blocked*) continua **documentado** porque a alternativa (a) fica apenas arquivada.

## 6. Decisões pendentes (bloqueiam fases específicas)

> **Atualizado na M2.10-A** (`docs/m2_10_a_consolidacao_dominio.md` §3): **D-1 e D-2 foram decididas** e a **F5 é agora incondicional**.
>
> **Encerrado na M2.10-B** (`docs/m2_10_b_preparacao_ambiente.md` §3): **D-3 e D-4 também estão decididas** (O-3 e O-4). **O quadro de decisões está fechado** — as quatro decisões estão abaixo em estado final.

| # | Decisão | Situação (M2.10-A) | Fase | Efeito |
|---|---|---|---|---|
| **D-1** | `work_sites` é “posto Facilities” a extinguir ou “unidade do cliente” a retomar no módulo comercial? | **RESOLVIDA = extinguir** (DD-1) | F5 | `DROP` definitivo de `work_sites`, precedido de **preservação obrigatória** dos dados comerciais (fase **F2P**). Bloqueio residual: **O-1** (destino dos endereços comerciais) — ver M2.10-A §11 |
| **D-2** | `shift_types` e `scale_types` são catálogos úteis à Gráfica (turnos/escalas) ou resíduo? | **RESOLVIDA = remover** (DD-2/DD-3) | F5 | `DROP` definitivo de `shift_types` e `scale_types`, após desacoplar `contract_services.shift_type_id`/`scale_type_id`. Turnos do PCP terão modelagem própria |
| **D-3** | Preservar dados operacionais das 20 tabelas C (exportação para arquivo/planilha) ou apenas o dump completo? | **RESOLVIDA = preservar em arquivo** (O-3, M2.10-B) | F3 | **Incondicional:** backup integral + **exportação individual das 20 tabelas** + registro de **contagens, estrutura e integridade** + **ensaio de restauração** antes de qualquer exclusão |
| **D-4** | Consolidação das migrations históricas (Opção A vs. B, §9). | **RESOLVIDA = Opção A** (O-4, M2.10-B) | F7 | Manter as **87 migrations históricas**; o saneamento entra por **migrations novas**; a Opção B (consolidação) fica **arquivada** |

## 7. Execução fase a fase

Cada fase tem o mesmo contrato de saída: *comando executado → saída → contagens antes/depois → decisão de avançar ou abortar*. Enquanto um critério de saída não estiver satisfeito, **a fase seguinte não começa**.

### 7.1 F0 — Baseline, backup e trilha

| Item | Conteúdo |
|---|---|
| **Objetivo** | Congelar o estado atual (código e dados) para permitir auditoria e retorno. |
| **Operações** | (1) commit inicial do repositório (P1); (2) `V8` — conferir `migrations` = 87; (3) `V6`/`V7` — inventariar FKs, views, triggers e rotinas; (4) `V5`/`V4` — contar linhas das 23 tabelas e das colunas resíduo; (5) dump completo (§8.1); (6) `SHOW CREATE TABLE` das tabelas-alvo. |
| **Pré-condições** | P1–P3 e P7 atendidos. |
| **Verificação de existência** | `SELECT COUNT(*) FROM migrations`; contagem de tabelas em `information_schema.TABLES` antes/depois. |
| **Tratamento de dados** | Nenhuma alteração. |
| **Critério de saída** | Dump íntegro + contagens registradas + FKs de F2–F5 confirmadas. |
| **Recuperação** | Não aplicável (nada foi alterado). |

### 7.2 F1 — Dados legados de módulos e permissões (não estrutural)

| Item | Conteúdo |
|---|---|
| **Objetivo** | Eliminar o registro legado do módulo `occurrences` (id 13) e demais módulos Facilities, evitando links mortos no menu e permissões órfãs. |
| **Operações** | Na ordem: (1) `DELETE` em `group_module_permissions` e `group_template_permissions` dos `module_id` identificados em **V1**; (2) `DELETE` em `modules` das linhas **filhas** (funcionalidades com `parent_id` Facilities); (3) `DELETE` em `modules` das linhas **pai**. |
| **Pré-condições** | V1 e V2 executados; backup §8.1; janela P5. |
| **Verificação de existência** | `Schema::hasTable('modules')`; os ids vêm **de V1**, nunca de ids fixos (o histórico já usou 3, 5, 13, 14…). |
| **Tratamento de dados** | Backup dedicado de `modules`, `group_module_permissions`, `group_template_permissions` (§8.2) **antes** do `DELETE`. |
| **Validação** | Menu renderiza sem `/occurrences`; `PermissionService`/`MenuService` sem erro; V2 = 0 órfãos; login e navegação E2E manual. |
| **Recuperação** | Reinserção a partir do dump dessas 3 tabelas. |

### 7.3 F2 — Colunas resíduo em tabelas preservadas (§5.1)

| Item | Conteúdo |
|---|---|
| **Objetivo** | Libertar `work_sites`, `shift_types` e `scale_types` das amarras comerciais e remover `clients.estimated_work_sites`. |
| **Operações** | Para cada coluna de §5.1: derrubar a FK (nome explícito), depois o índice (quando houver), depois a coluna — cada uma protegida por `hasColumn`/`hasIndex`, em migration própria. `clients.estimated_work_sites` é remoção simples de coluna. |
| **Pré-condições** | F1 concluída; V4 executado; dados das colunas tratados. |
| **Verificação de existência** | `Schema::hasColumn`/`hasIndex` + V9 (`SHOW CREATE TABLE`). |
| **Tratamento de dados** | Se `V4 > 0`: exportar as linhas afetadas (com join em `work_sites`/`shift_types`/`scale_types` para preservar o texto do vínculo) antes de dropar. |
| **Validação** | CRUD E2E de `contracts`, `client_occurrences`, `contract_services` e `clients`; PHPUnit igual ao baseline M2.7-B (6/170). |
| **Recuperação** | Preferencial: `down()` da **própria** migration da fase (recria apenas a coluna/FK/índice que ela mesma derrubou). **Recriar estrutura não é recuperar dados:** reexecutar `2026_08_10_000001`, `2026_04_22_160015`, `2026_08_14_120100` e `2026_07_15_000001` readiciona coluna/FK **vazias** (e só é seguro antes de a coluna ter sido dropada — ver §8.4). Os valores retornam exclusivamente por restauração validada. |

### 7.4 F3 — `DROP` das tabelas C folha (§5.2)

| Item | Conteúdo |
|---|---|
| **Objetivo** | Remover as 10 tabelas folha — nenhuma FK das 87 migrations aponta para elas (§5.2). |
| **Operações** | Um `Schema::dropIfExists` por tabela, na ordem de §5.2. Agrupar em até 3 migrations (ponto, escalas/turnos, implantação) é aceitável, desde que cada uma liste explicitamente suas tabelas. |
| **Pré-condições** | F2 concluída; V5/V6 executados; **O-3 (=D-3) decidida** (atendido pela M2.10-B); backup §8.1 + exportações §8.2. |
| **Verificação de existência** | `Schema::hasTable` antes de cada `DROP`; V6 deve retornar **zero** FKs apontando para essas tabelas. |
| **Tratamento de dados** | **O-3 (M2.10-B) — incondicional:** exportação individual das 10 tabelas (§8.2) + registro de **contagens, estrutura e integridade**; o dump completo de F0 **não** substitui a exportação. |
| **Validação** | Aplicação sobe; novos registros em `migrations`; nenhuma FK órfã; 103 rotas. |
| **Recuperação** | §8.4 — **não existe `down()` útil**: a F3 é `DROP TABLE`. Estrutura das tabelas só se recria subindo de novo as migrations históricas `2026_04_22_1600xx`/`2026_09_15_09xx`, **sempre vazias**; dados, apenas por restauração validada. |

### 7.5 F4 — `DROP` das tabelas C intermediárias e raízes (§5.3)

| Item | Conteúdo |
|---|---|
| **Objetivo** | Remover as 10 tabelas não-folha da classe C (§5.3). |
| **Operações** | `DROP` na ordem exata de §5.3 (itens 11→20) — a ordem é obrigatória: **`schedules` antes de `site_shifts`** (`fk_schedules_site_shift_company`), `implantation_tasks` antes de `implantation_areas`/`operational_implantations`, `employees` só depois de **6** dependentes. |
| **Pré-condições** | F3 concluída e validada; V6 reexecutado (0 FKs pendentes). |
| **Verificação de existência** | `hasTable` por tabela + V6 antes de cada `DROP`. |
| **Tratamento de dados** | idem F3 — **O-3 (M2.10-B): incondicional** (exportação individual + contagens + estrutura + integridade). |
| **Validação** | Igual a F3, mais comparação de `SHOW CREATE TABLE` de `companies`, `users`, `clients`, `contracts`, `contract_services` e `plans` com o snapshot de F0 (garantia de que nenhuma tabela A/B perdeu coluna). |
| **Recuperação** | §8.4 — `DROP TABLE` não tem `down()`; a ordem inversa (itens 20→11) também não é recuperação, pois só recria estrutura vazia a partir das migrations históricas. Dados: restauração validada. |

### 7.6 F5 — `DROP` das tabelas D (§5.4) — **incondicional desde a M2.10-A (DD-1–DD-3)**

> **M2.10-A:** a F5 **não é mais condicional**. A decisão de produto (D-1/D-2) foi tomada: as 3 tabelas são removidas. Acrescenta-se a **F2P** (exportação comercial de `work_sites`) como pré-condição de dados.
>
> **M2.10-B:** **decisão definitiva ≠ autorização de execução.** A **O-1** fixa que os dados comerciais de `work_sites` são **preservados por exportação** (acompanhada do **relatório de vínculos/duplicidades/endereços válidos**) e que **não há migração automática** para `client_addresses`. A **F5 permanece bloqueada** até a preservação estar **comprovada e aceita**; a aprovação de execução é **ato específico e posterior** (M2.10-B §8, E9).

| Item | Conteúdo |
|---|---|
| **Objetivo** | Remover `shift_types`, `scale_types` e `work_sites` (decidido — DD-1/DD-2/DD-3; M2.10-A §3). |
| **Operações** | `DROP` na ordem de §5.4, **uma migration por tabela**, para permitir reversão individual. |
| **Pré-condições** | D-1 e D-2 decididas **por escrito** (atendido pela M2.10-A); F2, **F2P** e F3–F4 concluídas; V6 = 0 FKs pendentes por tabela; **O-1 cumprida** — exportação aceita + relatório de vínculos/duplicidades/endereços válidos; **autorização específica de execução** (M2.10-B §8). |
| **Verificação de existência** | `hasTable` + filtro em `information_schema.KEY_COLUMN_USAGE` por `REFERENCED_TABLE_NAME`. |
| **Tratamento de dados** | **F2P (obrigatória, M2.10-A §5/§6; ampliada pela O-1/M2.10-B):** exportação integral dos dados comerciais de `work_sites` (CNPJ, razão social, nome fantasia, telefone, e-mail, contato e endereço completo) **+ relatório de vínculos com clientes, duplicidades e endereços comerciais válidos**, **antes** do `DROP`. A tabela é dropada depois disso. **Não há migração automática para `client_addresses`**; eventual migração exigirá inspeção real, mapeamento determinístico e QA específico (tarefa própria). |
| **Validação** | E2E de clientes/contratos; menu; PHPUnit; ausência de referências em `information_schema`. |
| **Recuperação** | §8.4 — **ponto de maior irreversibilidade**: `work_sites` carrega linhagem comercial (2026-05-07). Recuperação só por restauração validada; manter o dump de F0 até um ciclo de release após a validação. |

### 7.7 F6 — `module_functionalities`

| Item | Conteúdo |
|---|---|
| **Objetivo** | Encerrar a ambiguidade da única tabela sem migration de criação. |
| **Operações** | **(b) adotada pela M2.10-A (DD-4):** verificar existência/uso + **exportar o conteúdo** + **manter** a tabela, excluindo-a de todas as fases destrutivas. A alternativa (a) — dropar e registrar o `down()` de `2026_07_10_160000_rename_contracts_module_to_proposals.php` como *reverse-blocked* — fica **arquivada**, não executada. |
| **Pré-condições** | V3 executado (existência + volume + uso); preservação confirmada. |
| **Verificação de existência** | `Schema::hasTable('module_functionalities')` — onde nunca existiu, a fase é no-op. |
| **Tratamento de dados** | Exportação integral da tabela: é a única prova do modelo antigo de funcionalidades. |
| **Validação** | `migrate:status` consistente; nenhum seeder/model dependente (0 referências comprovadas). |
| **Recuperação** | Reimportar o arquivo exportado e recriar a tabela. Como a estrutura original é **desconhecida** (sem migration), a exportação é obrigatória e a recuperação é considerada **parcial**. |

### 7.8 F7 — Consolidação histórica e validação final

| Item | Conteúdo |
|---|---|
| **Objetivo** | Fechar o ciclo: decisão sobre migrations (§9) e validação completa (§10). |
| **Operações** | Aplicar **O-4 (=D-4)**: preservar integralmente as **87 migrations históricas** e implementar o saneamento por **migrations novas**; reexecutar `migrate:status`, `route:list` (103 rotas) e PHPUnit (6/170); revisar resíduos (`grep` por `work_site`, `shift_type`, `scale_type`, `implantations`) em `backend/` e `frontend/`; avaliar a atualização dos documentos demo legados. |
| **Pré-condições** | F1–F6 concluídas e validadas individualmente. |
| **Validação** | Checklist §10 totalmente verde. |
| **Recuperação** | Manter os dumps de F0 por **no mínimo um ciclo completo de release** após a validação. |

## 8. Preservação, backup e recuperação

### 8.1 Backup completo (obrigatório, em F0)

- Escopo: base inteira (`gpros`) com rotinas, triggers e eventos: `mysqldump --single-transaction --routines --triggers --events --default-character-set=utf8mb4`.
- Destino: **fora do repositório** (dumps não devem ser versionados), em diretório datado — sugestão `_backups/m2_8_a_<YYYYMMDD-HHMM>/`.
- Integridade: registrar `shasum` e tamanho do arquivo; conferir o rodapé `-- Dump completed`.
- Retenção: até pelo menos um release após a validação final; exclusão apenas por ato explícito e registrado.

### 8.2 Exportação por objeto (antes de F1, F3, F4, F5 e F6)

| Objeto | Conteúdo a exportar | Formato |
|---|---|---|
| `modules`, `group_module_permissions`, `group_template_permissions` | Linhas dos módulos Facilities e permissões vinculadas (ids vindos de V1) | `mysqldump` filtrado + CSV |
| As 20 tabelas C | Dump por tabela + `SELECT COUNT(*)` por tabela | `mysqldump` por tabela + CSV |
| `work_sites`, `shift_types`, `scale_types` | Dump por tabela (podem ser catálogos reaproveitáveis) | `mysqldump` por tabela |
| Colunas resíduo com conteúdo (V4 > 0) | `SELECT` com join para preservar o rótulo textual do vínculo | CSV |
| `module_functionalities` | Dump integral | `mysqldump` + CSV |

### 8.3 Ensaio de restauração (obrigatório antes de F3)

- Criar base de rascunho (ex.: `gpros_m2_8_a_drill`), restaurar o dump de §8.1 e comparar as contagens das tabelas-alvo com as do ambiente de origem (V5/V4).
- Somente após o ensaio bem-sucedido a F3 pode iniciar. O ensaio **não** toca o ambiente alvo.
- O ensaio roda em **ambiente isolado** (base descartável/container), e a restauração validada é o **único** procedimento reconhecido de recuperação de dados neste plano (M2.8-B §6).

### 8.4 Recuperação por tipo de falha

**Restrição estrutural (corrigida na M2.8-B):** DDL no MySQL 8 é auto-commit — **não existe rollback transacional** de `DROP TABLE`/`DROP COLUMN`. Consequências assumidas neste plano:

1. o procedimento preferencial de reversão de **estrutura** é o `down()` da **própria** migration de saneamento (ela desfaz somente o que criou);
2. **recriar estrutura não é recuperar dados** — subir de novo as migrations históricas `2026_04_22_1600xx`/`2026_09_15_09xx` devolve tabelas e colunas **vazias**;
3. o `down()` das **migrations históricas não é procedimento de recuperação** após o saneamento: além de não devolver dados, ele não foi validado nesse estado e pode falhar por dependências (parte das FKs compostas vive em `DB::statement` separado do `Schema::create`);
4. **recuperação de dados = restauração validada** (§8.1 + §8.3) executada em ambiente isolado.

| Falha | Procedimento |
|---|---|
| F1 falhou no meio | F1 é DML ordenada por FK: reexecutar de forma idempotente. Se houver inconsistência, restaurar as 3 tabelas a partir do dump §8.2. |
| F2 falhou (FK/índice) | Abortar, conferir V9 e executar o `down()` da própria migration (remove apenas o que ela criou). Não há perda de dados de negócio — só de colunas resíduo. |
| F2 falhou **depois** de a coluna já ter sido dropada | Não existe `down()` que devolva valores: restaurar §8.1 (ou o dump dedicado da coluna, §8.2) e repetir a F2 inteira. |
| `DROP` de F3/F4 falhou por FK não mapeada | **Abortar** (sem `disableForeignKeyConstraints`), revisar V6/V7 e reexecutar. Estrutura das tabelas já dropadas só se recria **vazia** pelas migrations históricas; dados, apenas por restauração validada. |
| Falha em F5 (`work_sites`) | Abortar de imediato: é o último objeto do plano e o de maior risco de perda (linhagem comercial de 2026-05-07). Recuperação exclusivamente por restauração validada. |
| Perda de dados detectada na validação | Restaurar §8.1 em base limpa, reaplicar migrations e repetir as fases com o item corrigido. |
| Rollback total de release | Restauração integral do dump + `git reset --hard <commit inicial>` (por isso P1 é bloqueante). |

### 8.5 Interrupção segura (falha no meio de uma fase)

- **Regra de ouro:** falha **encerra a execução**. Nenhuma operação destrutiva posterior à falha pode rodar na mesma janela, mesmo que o erro pareça contornável — erro de FK é sinal de **dependência não mapeada**, não de obstáculo a contornar com `disableForeignKeyConstraints()`.
- **Granularidade:** cada fase é composta de migrations com **uma intenção** cada, todas guardadas por `hasTable`/`hasColumn`/`hasIndex`. Interromper entre duas migrations deixa o schema em estado intermediário **consistente** (nenhuma FK órfã), porque a ordem é filho→pai.
- **Retomada:** reexecutar a fase é seguro (idempotência) — o que já foi aplicado é pulado com log. O ponto de retomada é o último item **validado** de §5.0, nunca o último item executado.
- **Saída obrigatória por fase:** comando + saída + contagens antes/depois + V2/V6 verdes + registro no relatório de execução. Sem isso, a fase seguinte não inicia.
- **Aborto definitivo:** duas tentativas consecutivas da mesma operação com o mesmo erro ⇒ **encerrar a janela**, restaurar §8.1 e reabrir a análise antes de qualquer nova tentativa (M2.8-B §6).

## 9. Decisão sobre as migrations históricas (D-4)

| Opção | Como fica | Prós | Contras |
|---|---|---|---|
| **A — Manter as 87 migrations + adicionar as de saneamento** (recomendada para o 1º ciclo) | Histórico íntegro; cada fase é uma migration nova e auditável | Permite reexecução em ambientes já existentes; mantém rastreabilidade; possibilita reconstrução estrutural a partir das migrations originais | Em instalação nova, as tabelas legadas são criadas e depois removidas (ruído) |
| **B — Consolidar tudo em um baseline único** | Um conjunto reduzido de migrations refletindo o schema final | Instalação limpa sem ruído; schema mais legível | Exige *reset* documentado de todos os ambientes; destrói o histórico; irreversível para quem não migrou; deve ser feito **após** E2E verde e com o commit inicial (P1) |

Recomendação: **A agora**, com a avaliação de **B** na F7, condicionada a (i) suíte verde, (ii) commit inicial existente, (iii) anuência da Gerência sobre o reset de ambientes.

> **Decisão final (O-4, M2.10-B):** a **Opção A está adotada em definitivo**. As **87 migrations históricas são preservadas** e todo saneamento entra por **migrations novas**. A **Opção B fica arquivada** — não é etapa do plano e exige tarefa própria com reset documentado de todos os ambientes.

**Nota M2.8-B (limite da Opção A):** manter as 87 migrations preserva o **histórico** e a rastreabilidade, mas **não** transforma o histórico em plano de recuperação: `up()`/`down()` das migrations originais reproduzem apenas estrutura (tabelas vazias) e, após o saneamento, reexecutá-las fora da ordem original pode falhar por dependências (FKs compostas em `DB::statement` separado). Recuperação de dados continua sendo restauração validada (§8.4).

## 10. Validação posterior (checklist de aceite do saneamento)

1. **Estrutura:** `SELECT COUNT(*) FROM migrations` = 87 + N (N = número de migrations de saneamento); todas as tabelas-alvo ausentes (`SHOW TABLES LIKE ...` para as 23); nenhuma tabela A/B removida.
2. **Integridade:** V6 retorna 0 FKs apontando para objetos removidos; V2 retorna 0 permissões órfãs; `CHECK TABLE` sem erros.
3. **Aplicação:** `php artisan route:list` = **103** rotas (99 API + 4 non-API), igual à M2.7-B; PHPUnit = **6 testes / 170 assertions OK**.
4. **Núcleo funcional (E2E manual):** login/logout; troca de empresa (multiempresa); CRUD de cliente; contatos; ocorrência comercial; proposta; contrato; documentos da empresa (CNPJs); usuários/perfis/módulos; auditoria gravando.
5. **Menu:** nenhum item aponta para rota inexistente (`/occurrences`, `/worksites` etc. ausentes).
6. **Código:** `grep` por `work_site`, `shift_type`, `scale_type`, `implantations` em `backend/app`, `backend/routes`, `backend/tests` e `frontend/` sem novas ocorrências em código ativo.
7. **Documentação:** inventário e plano atualizados com o resultado real (contagens, dumps, hashes) e o item D-4 decidido.
8. **Governança:** nenhum dump, credencial ou artefato sensível versionado; nenhum `Schema::disableForeignKeyConstraints()` remanescente no código; commit + push conforme política vigente.

## 11. Riscos e mitigação

| # | Risco | Prob. | Impacto | Mitigação no plano |
|---|---|---|---|---|
| R1 | Perda de dados operacionais das 20 tabelas C | Média | Alto | Dump completo (§8.1) + exportação individual por tabela (§8.2) + **O-3 decidida (M2.10-B: incondicional)** + ensaio de restauração (§8.3) |
| R2 | Dependência não mapeada na análise estática (FK/coluna fora do inventário) | Média | Alto | **V6/V7** (fonte de verdade = `information_schema`), abortar em qualquer falha de `DROP`, sem desabilitar FKs |
| R3 | `down()` de migrations históricas volta a escrever em objetos removidos | Alta | Médio | Documentar *reverse-blocked* (`2026_07_10_160000` → `module_functionalities`; `2026_05_07_170050` → `work_sites`; `2026_08_10_000001`/`2026_08_14_120100`/`120000` → colunas) e ensaiar `migrate:rollback` em cópia antes de F3 |
| R4 | Consumidor externo (BI, planilha, integração) lendo tabelas C | Média | Alto | V10 (confirmação da Gerência) + retenção dos dumps + exportação CSV legível por humano |
| R5 | Menu/permissões inconsistentes após F1 | Média | Médio | F1 ordenada por FK, ids vindos de V1, validação V2 = 0 órfãos e navegação E2E |
| R6 | Remoção precipitada de `work_sites`/`shift_types`/`scale_types` | Média | Alto | Classe **D** + decisões D-1/D-2 **antes** de F5 + padrão “não dropar” quando a decisão não existir |
| R7 | `module_functionalities`: estrutura desconhecida | Alta | Médio | F6 isolada, com exportação obrigatória e recuperação declarada como parcial |
| R8 | Ausência de commit inicial inviabiliza rollback de código | Alta | Alto | **P1 bloqueante** (pré-requisito de governança) |
| R9 | DDL demorado em `contracts`/`contract_services`/`clients` | Média | Médio | Janela de manutenção, dump com `--single-transaction`, execução fora de pico, sem `ALGORITHM=INPLACE` em `DROP FOREIGN KEY` |
| R10 | Falso negativo do inventário estático (parser heurístico de 87 migrations) | Baixa | Alto | Contagens cruzadas (87 arquivos / 51 `Schema::create` / 51 `ADD CONSTRAINT` → 49 nomes distintos / 68 `->constrained(` / 5 `->foreign(`) + validação por `information_schema` + comparação de `SHOW CREATE TABLE` antes/depois |
| R11 | Execução parcial deixando o schema no meio do caminho | Média | Médio | Uma intenção por migration, idempotência, ordem topológica e critério de saída por fase (§8.5) |
| R12 | **Ordem de remoção incorreta** (FK filho→pai fora de sequência; ex.: `schedules` antes de `site_shifts`) | Alta (na revisão M2.8-A) | Alto | Corrigido na M2.8-B: sequência única em §5.0, **verificada mecanicamente** (32 pares internos, 0 violações) + aborto obrigatório em erro de FK (§8.5) |
| R13 | Contagens divergentes entre resumo e listas (F3/F4, colunas resíduo) | Alta (na revisão M2.8-A) | Médio | Reconciliação nominal na M2.8-B (20 C = 10 + 10; 5 colunas resíduo) com verificação de cobertura em `docs/m2_8_b_validacao_plano.md` §5 |

## 12. Matriz de rastreabilidade — critérios de aceite da M2.8-A (SPEC §8)

| Critério de aceite | Onde foi atendido |
|---|---|
| Todas as tabelas identificáveis pelas migrations classificadas | Inventário §3 (87 migrations → 51 `Schema::create` + `module_functionalities` + `migrations`) e §4/§5 (52 tabelas + infra, com contagens) |
| Tabelas Facilities e dependências documentadas | Inventário §5.3/§5.4 (FKs de saída/entrada por tabela) e Plano §5 (mapa topológico) |
| Estruturas compartilhadas protegidas | Inventário §7 (8 áreas do núcleo, todas “Não”) + Plano §3 (princípios) e §5 (ordem que só toca C/D e colunas resíduo) |
| Nenhuma decisão destrutiva baseada apenas em nomenclatura | Inventário §4 (critério por evidência) + reclassificação de `work_sites`, `shift_types`, `scale_types` de C para **D** + `module_functionalities` como D |
| Plano de saneamento tecnicamente ordenado | Plano §4 (fases), §5 (ordem por dependência), §7 (fase a fase), §8 (backup/recuperação) |
| Nenhuma alteração no banco ou no código funcional | Inventário §1 e §10 (0 migrations/seeders executados, 0 DDL/DML, 0 dependências, Docker não iniciado) |
| Nenhum commit/push | Inventário §1 e §10 |
| **M2.8-B** — ordem de remoção consistente com as FKs conhecidas | Plano §5.0 (sequência única verificada) + `docs/m2_8_b_validacao_plano.md` §4/§5 (32 pares internos, 0 violações) |
| **M2.8-B** — contagens conciliadas, sem tabela duplicada ou omitida | Plano §4/§5.2/§5.3/§7.4/§7.5 + `docs/m2_8_b_validacao_plano.md` §2 (C = 10 + 10 = 20; D = 3 + `module_functionalities`) |
| **M2.8-B** — recuperação coerente com DDL não transacional | Plano §8.4/§8.5 + `docs/m2_8_b_validacao_plano.md` §6 |
| **M2.8-B** — decisões de produto preservadas | Plano §5.4/§6 + `docs/m2_8_b_validacao_plano.md` §7 (`work_sites`, `shift_types`, `scale_types`, `module_functionalities` sem autorização de exclusão) |
| **M2.8-B** — nenhuma alteração fora da documentação | `docs/m2_8_b_validacao_plano.md` §1/§9 (0 acesso a banco, 0 DDL/DML, 0 migration/seeder, 0 commit) |

## 13. STOP e aprovações necessárias

- **Condição de parada (SPEC §9):** a análise **não** exigiu acesso não autorizado a dados ou ambientes e **não** houve risco concreto de alteração fora do escopo — portanto a etapa foi concluída sem interrupção.
- **Nenhuma execução deste plano está autorizada.** A F0 só pode começar após:
  1. **P1** — commit inicial do repositório; ✅ **atendido** (`f2af7b1`, M2.9-C);
  2. **P2** — aprovação expressa da Gerência sobre este plano e o inventário (e sobre a M2.10-A/M2.10-B);
  3. **P3/V10** — definição da instância alvo (**a especificação do ambiente isolado de inspeção está em M2.10-B §5**, ainda não executada);
  4. **P4/P5/P7** — backup verificado, janela definida, `.env` configurado;
  5. **D-1, D-2, D-3, D-4** — decisões registradas por escrito; ✅ **atendido** (D-1/D-2 na M2.10-A; D-3/D-4 = O-3/O-4 na M2.10-B).
- **Perguntas objetivas para a Gerência (todas respondidas):** (i) *algum consumidor externo lê as tabelas operacionais legadas?* → tratado por **O-3** (preservação incondicional antes de qualquer exclusão); (ii) *`work_sites` deve ser retomada como “unidade do cliente”?* → **não** (DD-1: extinguir; **O-1**: preservar por exportação, sem migração automática); (iii) *turnos/escalas devem virar catálogo?* → **não** (DD-2/DD-3: remover); (iv) *os dados operacionais legados precisam ser preservados em arquivo, além do dump?* → **sim** (**O-3**).
- **Entrega desta etapa (M2.8-A + M2.8-B):** `docs/m2_8_a_inventario_schema.md` (inventário, classificação, dependências e evidências), `docs/m2_8_a_plano_saneamento.md` (plano, sequência definitiva, riscos, verificações e recuperação) e `docs/m2_8_b_validacao_plano.md` (inconsistências encontradas, correções aplicadas, tabela definitiva de remoção, verificações e limitações) — prontos para QA da Gerência.
- **M2.8-B não autoriza nada:** a validação do plano é documental. Continuam valendo integralmente os bloqueios **P2, P3, P4, P5 e P7** (P1 e P6 estão atendidos), bem como **todo o §9/§8.1–§8.5** (backup, exportações, ensaio de restauração). As decisões **D-1 a D-4 estão fechadas** (M2.10-A e M2.10-B) — mas **nenhum saneamento físico pode iniciar** antes da inspeção do banco no ambiente isolado (M2.10-B §5/§7) e da autorização expressa de execução.
