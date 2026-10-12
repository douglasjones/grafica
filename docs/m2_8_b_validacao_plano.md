# M2.8-B — Validação e correção final do plano de saneamento

## 1. Objetivo, escopo e natureza

Etapa **exclusivamente documental** (SPEC M2.8-B). Corrige e consolida o plano M2.8-A, garantindo consistência entre inventário, contagens, dependências e sequência de exclusão.

| Indicador | Valor |
|---|---|
| Documentos revisados | `docs/m2_8_a_inventario_schema.md` (277 linhas) e `docs/m2_8_a_plano_saneamento.md` (376 linhas) |
| Documento criado | `docs/m2_8_b_validacao_plano.md` (este) |
| Acesso a banco | **nenhum** — nenhuma conexão, nenhum `db:*`, `migrate`, `seed`, `route:list`, PHPUnit |
| DDL/DML executado | **nenhum** |
| Migrations/seeders criados ou alterados | **nenhum** |
| Docker iniciado | **não** |
| Dependências instaladas | **nenhuma** |
| Projeto original `gpros-crm-base` | **não tocado** |
| Commit / push | **nenhum** (`git log` → `fatal: your current branch 'main' does not have any commits yet`) |
| Saneamento físico | **não iniciado** |
| Alterações fora da documentação | **nenhuma** |

Escopo de objetos do plano permanece: **23 tabelas** (20 classe C + 3 D tethered), `module_functionalities`, **5 colunas resíduo** em tabelas preservadas e o DML de módulos/permissões Facilities.

## 2. Método, instrumentos e contingência CodeGraph

**Ordem obrigatória de análise (AGENTS.md).** A primeira ação de descoberta foi `codegraph explore` no terminal — não leitura direta nem `grep`. Retorno literal:

```
$ codegraph explore "sanitation plan removal order FK dependencies tables"
✗ CodeGraph isn't available here — no .codegraph/ index exists in
  /Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica.
```

O índice `.codegraph/` não existe nesta cópia e a ferramenta MCP `codegraph_explore` não está disponível na sessão. Aplicou-se a contingência do SPEC §6 (leitura direta + varredura estática equivalente) e a limitação está registrada em §9.

**Instrumentos — todos somente leitura, fora do repositório, em `/tmp/gpros_m28b/`:**

| Instrumento | Função |
|---|---|
| `edges2.php` | Parser próprio das 87 migrations: localiza blocos `Schema::create`/`Schema::table` (com casamento de chaves) e extrai FKs das **três vias** — `foreignId()->constrained()`, `foreign(...)->references(...)->on(...)` e `ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY ... REFERENCES ...` — normalizando backticks, aspas e quebras de linha. Calcula a ordem topológica (Kahn) e as contagens. Saídas: `edges2.txt`, `edges_v2.json`. |
| `check_order.php` | **Verificador mecânico** da sequência proposta: cobertura (20 C + 3 D, sem duplicata nem omissão), ordem filho→pai para todo par interno, cobertura das arestas externas pela F2 e prova de mínimo. Saída: `check.log`. |
| `check_docs.php` | **Verificador das tabelas publicadas:** relê §5.0/§5.2/§5.3 do plano e §4 deste relatório nos arquivos `.md` e reconfere numeração, cobertura e os 32 pares contra o grafo. Saída: §5.6 abaixo. |
| `grep` / `find` / `wc` / `git --no-pager` | Contagens brutas independentes (arquivos, `Schema::create`, `ADD CONSTRAINT`, nomes distintos, `REFERENCES`, `->constrained(`, `->foreign(`, `foreignId(`) e estado do repositório. |

Nenhum instrumento abre conexão de rede, escreve dentro do projeto ou toca banco: os artefatos vivem em `/tmp/gpros_m28b/`.

## 3. Inconsistências encontradas e correções aplicadas

Todas foram **medidas na fonte** (arquivos de migration) e recontadas por dois caminhos independentes (parser próprio + `grep` cru). Nada foi corrigido por presunção.

| # | Inconsistência na M2.8-A | Evidência (fonte) | Correção aplicada |
|---|---|---|---|
| **I-1** | **Ordem topológica invertida:** o plano punha `site_shifts` (item 2) **antes** de `schedules` (item 4) na lista da F4, embora `schedules` aponte para `site_shifts`. | `2026_04_22_160025_create_schedules_table.php:34` → `ALTER TABLE schedules ADD CONSTRAINT fk_schedules_site_shift_company FOREIGN KEY (company_id, site_shift_id) REFERENCES site_shifts(company_id, id)` | Plano §5.0: item **11 `schedules`** → item **12 `site_shifts`**; §5.3 reordenada e §7.5 com o destaque explícito. |
| **I-2** | **Classificação errada:** `implantation_tasks` estava na lista de folhas (F3), mas tem dependente (`implantation_history.task_id`). | `2026_09_15_090400_create_implantation_history_table.php` → `ADD CONSTRAINT fk_implantation_history_task_company ... REFERENCES implantation_tasks(...)` | Movida da F3 (§5.2) para a F4 — **item 15** (§5.0/§5.3); F3 passa a ter 10 folhas reais. |
| **I-3** | **Contagens divergentes:** §4 dizia F3 = 10 e F4 = 10; §5.2 listava **11** e §5.3 listava **9**; §7.4 dizia "11 tabelas" e §7.5 "9 tabelas". | Soma correta = 20 C (§5.3 do inventário). | 10 + 10 = 20; §5.2/§5.3/§7.4/§7.5 alinhados; a origem do erro era o item I-2. |
| **I-4** | **Colunas resíduo:** plano §1 declarava **4** colunas; §5.1 e o inventário (§1 e §7) diziam **5**. | §5.1 lista 5 (2 em `contracts`/`client_occurrences` + 2 em `contract_services` + `clients.estimated_work_sites`). | Plano §1 → **5 colunas resíduo**. |
| **I-5** | **Dependências incompletas/deslocadas:** `employees` citava 5 dependentes (são 6); `work_sites` citava menos dependentes-alvo; `implantations` (F3) aparecia agrupada como F4. | `2026_04_22_160028_create_employee_assignments_table.php:15` → `foreignId('employee_id')->constrained('employees')`; `2026_09_15_090100` → `fk_operational_implantations_work_site_company` | §5.4 e §5.0 passaram a discriminar dependentes **por fase**; §5.3 registra "6 dependentes" para `employees`. |
| **I-6** | **Fonte de FKs incompleta:** plano §5 e inventário §3.2 consideravam apenas duas vias (ALTER 49/51 + inline 68), omitindo as declarações `->foreign(...)->references(...)->on(...)`. | `grep -rho -- '->foreign('` = **5** (3 simples + 2 com nome explícito: `fk_contracts_parent_contract`, `fk_clients_parent`). | Inventário §1 (novas linhas + **total 122**) e §3.2 ("FKs por três vias"); plano §5 (linha de fonte). |
| **I-7** | **Recuperação tratava recriação de estrutura como recuperação:** §4 ("Estrutural sim; dados por backup"), §7.3 ("recreia a estrutura"), §7.4 ("para estrutura, as migrations históricas") e §8.4 ("estrutura ... vem das migrations históricas"). | DDL no MySQL 8 é auto-commit; `Schema::create` nunca devolve dados; `up()`/`down()` históricos não foram validados após o saneamento. | §4 (coluna "Reversível?"), §7.3/§7.4/§7.5/§7.6 (linhas de Recuperação), §8.3, §8.4 reescrito e **§8.5 (interrupção segura) criado**; nota no §9. |
| **I-8** | **Referência cruzada quebrada:** o inventário §9 (V5) mandava contar "as 20 tabelas de §5.3 [do plano]", seção que listava 9. | Plano §5.2/§5.3. | Inventário V5 → "20 tabelas C (10 folhas + 10 não-folha: `§5.2` e `§5.3`; ordem definitiva em `§5.0`)". |
| **I-9** | **Pré-requisito desatualizado:** §2 (P6) exigia "D-1 a D-3", mas o §6 tem **quatro** decisões. | Plano §6 (D-1, D-2, D-3, D-4). | P6 → **D-1 a D-4**. |

**Nota sobre o inventário (`m2_8_a_inventario_schema.md`).** Além de I-6 e I-8, foi feita **uma** correção factual na lista nominal das 20 tabelas C: no §5.3, a linha de `employees` **omitia** o dependente `employee_assignments.employee_id` (confirmado pela migration `2026_04_22_160028`). Todas as demais linhas das classes A/B/C/D foram conferidas contra o grafo extraído e estão corretas — inclusive `operational_implantations → work_sites`, que o parser da M2.8-B só encontrou após normalizar backticks.

## 4. Tabela definitiva de remoção

Sequência única (reproduz, sem divergência, o §5.0 do plano — a autoridade é o plano, esta tabela é a prova de validação). F3 = folhas, sem FK de entrada; F4 = não-folhas, ordem obrigatória; F5 = classe D, bloqueada por D-1/D-2.

| # | Fase | Objeto | Remover **depois** de | FK de entrada (evidência) |
|---|---|---|---|---|
| 1 | F3 | `schedule_entries` | — | — (folha) |
| 2 | F3 | `schedule_assignments` | — | — (folha) |
| 3 | F3 | `employee_assignments` | — | — (folha) |
| 4 | F3 | `time_events` | — | — (folha) |
| 5 | F3 | `work_scale_allocations` | — | — (folha) |
| 6 | F3 | `occurrence_actions` | — | — (folha) |
| 7 | F3 | `post_supervisors` | — | — (folha) |
| 8 | F3 | `site_base_journeys` | — | — (folha) |
| 9 | F3 | `implantation_history` | — | — (folha) |
| 10 | F3 | `implantations` | — | — (folha) |
| 11 | F4 | `schedules` | 1, 2 | `schedule_entries.schedule_id`, `schedule_assignments.schedule_id` |
| 12 | F4 | `site_shifts` | 1, 3, **11** | `fk_schedules_site_shift_company`, `fk_schedule_entries_site_shift_company`, `fk_assign_site_shift_company` |
| 13 | F4 | `work_scales` | 5 | `fk_wsa_scale_company` |
| 14 | F4 | `occurrences` | 6 | `occurrence_actions.occurrence_id` |
| 15 | F4 | `implantation_tasks` | 9 | `fk_implantation_history_task_company` |
| 16 | F4 | `implantation_areas` | 9, 15 | `fk_implantation_tasks_area_company`, `fk_implantation_history_area_company` |
| 17 | F4 | `operational_implantations` | 9, 16 | `fk_implantation_areas_implantation_company`, `fk_implantation_history_implantation_company` |
| 18 | F4 | `employees` | 1, 2, 3, 4, 5, 14 | `schedule_entries/…_employee_id`, `work_scale_allocations.employee_id`, `occurrences.employee_id` |
| 19 | F4 | `supervisors` | 5, 7 | `fk_wsa_supervisor_company`, `fk_post_supervisors_supervisor_company` |
| 20 | F4 | `posts` | 7, 13 | `fk_post_supervisors_post_company`, `fk_work_scales_post_company` |
| 21 | F5 | `scale_types` | F2 (item 4) | `contract_services.scale_type_id` |
| 22 | F5 | `shift_types` | F2 (item 3), 1, 3, 5, 12 | `contract_services.shift_type_id`, `fk_site_shifts_shift_type_company`, `fk_schedule_entries_shift_type_company`, `fk_assign_shift_type_company`, `fk_wsa_shift_type_company` |
| 23 | F5 | `work_sites` | F2 (itens 1–2), 3, 8, 10, 11, 12, 17 | `fk_contracts_work_site_company`, `client_occurrences_work_site_id_foreign`, `fk_schedules_work_site_company`, `fk_site_shifts_work_site_company`, `fk_assign_work_site_company`, `fk_site_base_journeys_work_site_company`, `fk_implantations_work_site_company`, `fk_operational_implantations_work_site_company` |

**F2 (pré-requisito das tabelas D)** — 5 colunas resíduo, na regra FK → índice → coluna: (1) `client_occurrences.work_site_id` (+ índice `idx_client_occurrences_work_site_status`), (2) `contracts.work_site_id` (`fk_contracts_work_site_company`), (3) `contract_services.shift_type_id`, (4) `contract_services.scale_type_id`, (5) `clients.estimated_work_sites`.

## 5. Verificações executadas

### 5.1 Contagens brutas (`grep` cru, independente do parser)

```
87   arquivos em backend/database/migrations
51   Schema::create
51   ADD CONSTRAINT          (51 REFERENCES)
49   nomes distintos de constraint
68   ->constrained(
 5   ->foreign(
69   foreignId(
```

**Interpretação:** 51 statements = 49 nomes distintos porque `fk_contract_services_role_company` aparece 3× (`create` de `2026_04_22_160017` + `up()`/`down()` de `2026_08_14_130000`, que a referenciam por `self::FOREIGN_KEY_NAME = 'fk_contract_services_role_company'`). `->constrained(` = 68 → **67 com tabela explícita + 1 automática** (`company_module_settings.company_id`). `foreignId(` = 69 → os mesmos 68 com `constrained(` **+ 1 sem FK**: `clients.segment_id` (`2026_05_11_000001_alter_clients_table_v2.php`, linha 17, coluna sem `constrained()`), que portanto **não** entra no total de 122 FKs declaradas.

### 5.2 Parser próprio (v2) — saída literal

```
Schema::create distintas = 51
arestas = 121 (constrained 67, foreign-on 5, alter-table 49)
ALTER capturados = 49 / nomes distintos = 49 / nomes repetidos = nenhum
BRUTO: ADD CONSTRAINT=51 ->constrained(=68 ->foreign(=5
```

121 arestas capturadas + 1 automática (`constrained()` sem nome, resolvida por convenção) = **122 FKs declaradas** — igual ao total cruzado do inventário §1. Os 2 statements com nome por constante PHP não entram como aresta nova (já contados entre as 49 constraints distintas).

### 5.3 Verificador mecânico da sequência — saída literal

```
--- 1) Cobertura ---
C esperadas=20 presentes=20
D esperadas=3  presentes=3
total na sequencia=23 (duplicatas=0)

--- 2) Arestas internas (child antes de parent) ---   → 32 pares, todos "OK"
--- 3) Arestas externas bloqueantes resolvidas na F2 ---
contracts.company_id, work_site_id  -> work_sites    coberto por F2
client_occurrences.work_site_id     -> work_sites    coberto por F2
contract_services.shift_type_id     -> shift_types   coberto por F2
contract_services.scale_type_id     -> scale_types   coberto por F2

--- 4) Prova de minimo: nenhuma tabela podia sair antes ---
RESULTADO: OK — 32 arestas internas + externas coerentes, 0 violacoes
F3=10 F4=10 F5=3
```

### 5.4 Os 32 pares internos (filho → pai) verificados

| Pai (só cai depois de) | Filhos-alvo que o referenciam | Qtd. |
|---|---|---|
| `posts` | `post_supervisors`, `work_scales` | 2 |
| `employees` | `schedule_entries`, `schedule_assignments`, `employee_assignments`, `work_scale_allocations`, `time_events`, `occurrences` | 6 |
| `site_shifts` | `schedules`, `schedule_entries`, `employee_assignments` | 3 |
| `supervisors` | `post_supervisors`, `work_scale_allocations` | 2 |
| `schedules` | `schedule_entries`, `schedule_assignments` | 2 |
| `work_scales` | `work_scale_allocations` | 1 |
| `occurrences` | `occurrence_actions` | 1 |
| `implantation_areas` | `implantation_tasks`, `implantation_history` | 2 |
| `operational_implantations` | `implantation_areas`, `implantation_history` | 2 |
| `implantation_tasks` | `implantation_history` | 1 |
| `work_sites` | `site_shifts`, `site_base_journeys`, `schedules`, `employee_assignments`, `implantations`, `operational_implantations` | 6 |
| `shift_types` | `site_shifts`, `schedule_entries`, `employee_assignments`, `work_scale_allocations` | 4 |
| `scale_types` | — (nenhum interno) | 0 |
| **Total** | | **32** |

Fora dos 23, existem 4 arestas vindas de tabelas **preservadas** (coluna 3 da saída acima) — todas resolvidas na F2, e **nenhuma** outra detectada em 87 migrations.

### 5.5 Consistência entre os dois documentos (SPEC §2)

| Grandeza | Inventário | Plano | Coerente? |
|---|---|---|---|
| Migrations | 87 | 87 (§7.1, §9, §10) | ✅ |
| Tabelas do projeto | 51 `Schema::create` + 1 sem criação + `migrations` (52 + infra) | 23 objetos destrutíveis (20 C + 3 D) + `module_functionalities` | ✅ |
| Classificação | A 16 / B 12 / C 20 / D 4 = **52** | C 20 = 10 (F3) + 10 (F4); D 3 tethered | ✅ |
| FKs | 49 distintas (51 statements) / 68 `->constrained(` / 5 `->foreign(` / **122** | mesma base; 32 pares internos | ✅ |
| Colunas resíduo | 5 (A/B) | 5 (F2) | ✅ |

### 5.6 Verificação das tabelas **publicadas** (não do rascunho)

As tabelas de §5.0 do plano e de §4 deste relatório foram lidas de volta dos arquivos `.md` e conferidas contra o grafo das migrations (`/tmp/gpros_m28b/check_docs.php`):

```
== 1) Plano §5.0: numeração e cobertura ==
  linhas=23 distintas=23 C+D presentes=23
== 2) Plano §5.0: filhos-alvo antes do pai (grafo real) + menção na célula ==
  pares internos verificados = 32 (ordem + menção '#N' na célula)
== 3) Plano §5.2 (F3) / §5.3 (F4): 10 + 10, sem repetição/omissão ==
  §5.2 = 10 itens | §5.3 = 10 itens
  numeração de §5.2/§5.3 casa com os itens 1–20 de §5.0
== 4) M2.8-B §4: tabela definitiva publicada ==
  linhas=23
RESULTADO FINAL: OK — tabelas publicadas nos 2 documentos conferem com as FKs das 87 migrations (0 violações)
```

Ou seja: para cada um dos 32 pares, o filho aparece **antes** do pai na numeração publicada **e** o número do filho está citado na célula "Remover depois de" do pai — não é só prosa, é checagem item a item.

## 6. Estratégia de recuperação (revisada)

1. **DDL não é transacional.** No MySQL 8, `DROP TABLE`/`DROP COLUMN`/`DROP FOREIGN KEY` são auto-commit: não existe rollback. Cada fase é uma migration isolada com **uma intenção**, e o `down()` da **própria** migration de saneamento é o único procedimento de reversão de **estrutura**.
2. **Recriar estrutura ≠ recuperar dados.** As migrations históricas (`2026_04_22_1600xx`, `2026_09_15_09xx`) devolvem tabelas **vazias**; nenhum caminho de DDL recupera linhas.
3. **`down()` histórico não é procedimento de recuperação pós-saneamento.** Não foi validado nesse estado, escreve FKs compostas por `DB::statement` separado e pode falhar por dependências. Está explicitamente fora do plano como mecanismo de recuperação (plano §8.4, §9).
4. **Recuperação de dados = restauração validada** (§8.1 dump + §8.3 ensaio) executada em **ambiente isolado**, nunca no alvo.
5. **Fases interrompíveis sem continuar destruição.** Uma falha encerra a execução; erro de FK ⇒ **abortar** (é dependência não mapeada); nada de `Schema::disableForeignKeyConstraints()`; o ponto de retomada é o último item **validado** de §5.0; duas falhas idênticas encerram a janela (plano §8.5).

## 7. Decisões de produto preservadas

Nenhuma decisão foi antecipada: as quatro estruturas da classe D continuam **sem autorização de exclusão**, e nenhuma foi reclassificada por inferência.

| Objeto | Estado na M2.8-B | Bloqueio |
|---|---|---|
| `work_sites` | classe **D**, item 23 da sequência, só se D-1 = "posto Facilities a extinguir" | **D-1** (Gerência + Produto) |
| `shift_types` | classe **D**, item 22 | **D-2** |
| `scale_types` | classe **D**, item 21 | **D-2** |
| `module_functionalities` | classe **D**, fase F6 (fora da sequência das 23) | **V3** + decisão da F6 (dropar vs. manter) |

M2.8-B **não** alterou: código funcional, migrations, seeders, `.env`, `docker-compose.yml`, banco de dados, nem o projeto original `gpros-crm-base`. A alteração de arquivos limitou-se à documentação (`docs/m2_8_a_inventario_schema.md`, `docs/m2_8_a_plano_saneamento.md`, `docs/m2_8_b_validacao_plano.md`).

## 8. Limitações

- **CodeGraph indisponível** nesta cópia (sem `.codegraph/`, sem MCP): toda a extração veio de leitura direta + parser próprio (limitação herdada da M2.8-A, §2.1 do inventário).
- **Nada foi validado contra banco real:** V1–V10 seguem pendentes. A ordem de §4 é correta **em relação ao schema descrito pelas migrations**; se o ambiente tiver DDL manual não versionado, o V6 (`information_schema.KEY_COLUMN_USAGE`) é obrigatório antes de cada `DROP`.
- **Uma FK foi inferida por convenção:** a única `->constrained()` sem tabela explícita (`company_module_settings.company_id → companies`).
- **Lição de método (reforça R10):** a primeira versão do parser da M2.8-B subcontou arestas (41 `ALTER` e 67 `constrained`) por não tratar backticks, `ADD CONSTRAINT` multilinha com nome por constante PHP e `foreign('col', 'nome')` de dois argumentos. A subcontagem só apareceu porque houve **contagem cruzada com `grep` cru** — inclusive o par `operational_implantations → work_sites` só foi detectado depois da correção. Nenhuma contagem estática substitui o V6.
- **Colunas fora do escopo por decisão registrada:** `contract_services.shift_info` e `contract_services.scale_info` (sem uso em código e sem FK) não bloqueiam `DROP TABLE` e foram deixadas fora da F2 (plano §5.1).
- **Baseline funcional não reexecutado:** as 103 rotas e o PHPUnit `OK (6 testes, 170 assertions)` vêm da M2.7-B e servem apenas como referência de não regressão.
- **Conteúdo real das colunas resíduo não medido:** depende de V4 (pendente).

## 9. Critérios de aceite do SPEC M2.8-B

| Critério (SPEC §7) | Atendido em |
|---|---|
| Ordem de remoção consistente com as FKs conhecidas | §4 (tabela definitiva) + §5.3/§5.4 (verificação mecânica: 32/32 OK, 0 violações) + plano §5.0 |
| Contagens conciliadas | §3 (I-2, I-3, I-4) + §5.5 |
| Nenhuma tabela duplicada ou omitida | §5.3 ("C=20/20, D=3/3, duplicatas=0") + §3 (I-2) |
| Estratégia de recuperação coerente com DDL não transacional | §6 + plano §8.4/§8.5/§9 |
| Decisões de produto preservadas | §7 |
| Nenhuma alteração fora da documentação | §1 + §10 |

## 10. STOP, aprovações e estado final

**Restrições do SPEC §6 — cumpridas integralmente:** não houve acesso a banco; nenhuma migration ou seeder foi executada; Docker não foi iniciado; nenhuma dependência foi instalada; `gpros-crm-base` não foi tocado; nenhum commit/push; saneamento físico não iniciado.

**Nada foi autorizado por este documento.** A F0 continua bloqueada até que:

1. **P1** — commit inicial do repositório; ✅ **atendido** (`f2af7b1`, M2.9-C);
2. **P2** — aprovação expressa da Gerência sobre inventário + plano corrigido;
3. **P3/V10** — definição da instância alvo;
4. **P4/P5/P7** — backup verificado, janela de manutenção, `.env` configurado;
5. **D-1, D-2, D-3, D-4** — decisões registradas por escrito; ✅ **atendido**: D-1/D-2 na M2.10-A (`docs/m2_10_a_consolidacao_dominio.md`) e D-3/D-4 = O-3/O-4 na M2.10-B (`docs/m2_10_b_preparacao_ambiente.md` §3).

**Reprodução das medições:** `php /tmp/gpros_m28b/edges2.php` (arestas + ordem), `php /tmp/gpros_m28b/check_order.php` (verificador da sequência) e `php /tmp/gpros_m28b/check_docs.php` (verificador das tabelas publicadas); saídas em `edges2.txt`, `edges_v2.json`, `check.log` e no §5.6 deste relatório.

**Entrega:** `docs/m2_8_a_inventario_schema.md` (inventário corrigido), `docs/m2_8_a_plano_saneamento.md` (plano corrigido com sequência única) e `docs/m2_8_b_validacao_plano.md` (este relatório). **Encerrado — aguardando QA da Gerência.**