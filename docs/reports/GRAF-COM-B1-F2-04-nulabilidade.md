# GRAF-COM-B1-F2-04 — Nulabilidade definitiva das colunas da F2

| Campo | Valor |
| --- | --- |
| **SPEC** | GRAF-COM-B1-F2-04 |
| **Objetivo** | Resolver **exclusivamente F2-D03** — nulabilidade (`NULL`/`NOT NULL`) de todas as colunas das cinco migrations da F2 |
| **Projeto** | Agiliza — GPROS Gráfica |
| **Natureza** | **Análise arquitetural, somente leitura** |
| **Revisão** | **R0** (4 de novembro de 2026) |
| **Skill aplicada** | `senior-fullstack-developer` |
| **Referências** | `GRAF-COM-B1-ARQ-02.md` (R2), `GRAF-COM-B1-F2-01-preparacao.md`, `GRAF-COM-B1-F2-02-decisao-m4.md`, `GRAF-COM-B1-F2-03-politica-fks.md`, migrations e código existentes |
| **Colunas inventariadas** | **82** (M1: 13 · M2: 10 · M3: 35 · M4: 6 · M5: 18) + **1–2** de timestamp na M5 cuja **existência** é F2-D07 |
| **Decisão final** | **`NOT NULL` em 45** · **`NULL` em 37** |
| **Já decidido antes desta rodada** | **41 colunas** — 29 `NULL` literais na R2, 3 `NOT NULL` por `default` literal, 5 por chave primária, 4 por `timestamps()` |
| **Fechado nesta rodada** | **41 colunas** — silêncio da R2 preenchido por isolamento, integridade referencial, invariante aprovada ou convenção medida (nenhuma por suposição) |
| **Mudanças de rumo** | **1** (`cost_hash`/`result`/`calculated_at` na M5 ⇒ `NULL`; §7.4) e **2 riscos novos** (R-04 e R-05, §6) |
| **Veredito** | **F2-D03 APTA PARA APROVAÇÃO**, com **3 condições** (§10.2) e **6 pendências** (§9) |
| **Implementação** | **NÃO INICIADA.** Nenhuma migration, model, seeder, teste, rota ou arquivo de produto foi criado ou alterado |

---

## 0. Escopo, método e limites

### 0.1 O que esta rodada faz e o que não faz

| Faz | Não faz |
| --- | --- |
| Inventaria **todas** as colunas das cinco tabelas e decide `NULL`/`NOT NULL` de cada uma | Não cria nem edita migrations, models, services, controllers, requests ou rotas |
| Separa nulabilidade **literal** da R2, **implícita** (PK/restrição/regra de negócio) e **ainda não definida** | Não reabre F2-D01 nem F2-D02 |
| Avalia as **15 colunas da M5** uma a uma, com consequência de cada erro | Não resolve F2-D04…D07 |
| Verifica compatibilidade com as **30 FKs** e as políticas `ON DELETE` da F2-D02 | Não executa `migrate`, seeders, testes, builds ou containers |
| Registra riscos de integridade, histórico e manutenção | Não altera a R2 nem tabelas existentes |
| Entrega o **texto normativo** pronto para encerrar F2-D03 (§8) | Não decide o que é decisão do Gerente (§9) |

### 0.2 Método de descoberta (ordem obrigatória do `AGENTS.md`)

| Ordem | Ferramenta | Consulta | Retorno usado |
| --- | --- | --- | --- |
| 1ª ação de descoberta | `codegraph_explore` | `"CatalogItemAttribute CatalogAttributeOption catalog_item_attributes catalog_attribute_options TechnicalSheetVersion technical_sheet_versions migrations created_by nullable"` | `CatalogItemAttribute` (`:18`), `CatalogAttributeOption` (`:11`), `TechnicalSheetVersion` (`:23`), blast radius de 18/5/64 chamadores, lista de `migrations-core` |
| Complemento | leitura direta | `TracksUserAudit`, migrations `100000`/`100100`/`100400`/`140200`, `TechnicalSheetCostService` (`:93-170`, `:389`) | fatos citados linha a linha (§0.5, Anexo A) |
| Complemento | `grep` / contagem | R2 §4.3, §4.4, §4.5, §4.6, §6.2, §6.3, §6.5, §8.2, §9.2–§9.5, §17; F2-01 §2.0–§2.5, §6.1; F2-02 §2.2; F2-03 §2 | evidências numéricas de §1.4 e §3 |

**Estado do índice CodeGraph:** a consulta devolveu fonte verbatim relida do disco na própria chamada (`"re-read from disk on this call"`), sem indicativo de índice desatualizado; **não** foi necessário `codegraph sync`.

### 0.3 Ambiente preservado

`git status --porcelain` mede **186** entradas (`14 M` + `172 ??`) **preexistentes** — as mesmas 185 da F2-03 mais o próprio `GRAF-COM-B1-F2-03-politica-fks.md`. Nenhuma foi tocada. Esta rodada **cria um único arquivo**: este relatório (`docs/reports` passa de **579** para **580** arquivos).

### 0.4 Convenção de classificação (herdada da R2 §0.3)

`[FATO]` = verificado no código/documento, com `arquivo:linha` · `[INFERÊNCIA]` = dedução explícita de fatos · `[RECOMENDAÇÃO]` = proposta desta rodada · `[DECISÃO — APROVADA]` = decisão do Gerente já registrada na R2 · `[LACUNA]` = contrato silente · `[RISCO]` = consequência a vigiar · `[STOP]` = bloqueio ao Gerente.

### 0.5 Fatos de código que sustentam a decisão

| # | Fato | Evidência |
| --- | --- | --- |
| A | O trait de auditoria grava **as duas** colunas em `creating` e `updated_by` em `updating`, usando `auth()->id()` — que é **`null`** fora de request autenticado (console, seeder, teste, job) | `app/Support/Models/TracksUserAudit.php:9-23` |
| B | **24 de 24** declarações de `created_by`/`updated_by` em `migrations-core` são `->nullable()` (**0** sem `nullable`) e usam `nullOnDelete` | §3.1 (medição) |
| C | Os **12** models que usam o trait pertencem a tabelas com **`created_by` e `updated_by`** — não existe caso de só `created_by` | `grep -rln TracksUserAudit app/Modules` + as 24 declarações |
| D | O envelope do motor **sempre** traz as três chaves; quando bloqueado, `result` é **`null`** e `blockers` **não** é vazio; quando pronto, `blockers` é **`[]`** e `result` é array | `TechnicalSheetCostService.php:111-118`, `:130-137`, `:151-154`, `:159-162`, `:248-259` |
| E | `calculated_at` é produzido **dentro** do resultado (`calculateFromComposition`), portanto **não existe** quando `result` é `null` | `TechnicalSheetCostService.php:389` |
| F | A quantidade é validada (`> 0`) **antes** de qualquer envelope de bloqueio — logo sempre existe quando um snapshot pode ser gravado | `TechnicalSheetCostService.php:102-107` |
| G | **Nenhuma** coluna de isolamento `company_id` é `nullable` no schema de negócio; a única exceção é `users.company_id` (pré-existente, tabela de identidade) | `grep "company_id')->nullable()"`: 3 ocorrências, 2 falsos positivos (§3.4) |
| H | JSON `NOT NULL` **é** padrão real do projeto | `2026_04_28_160000_create_company_documents_table.php:19` |
| I | O MySQL permite **vários `NULL`** em coluna de índice `UNIQUE` — o `unique` deixa de garantir unicidade | comportamento InnoDB, já registrado em [F2-01, L-08, `:519`] |

---

## 1. Diagnóstico da F2-D03

### 1.1 O que a lacuna cobria

[FATO] A F2-01 registrou a lacuna em **L-06** (`:517`), **L-08** (`:519`) e **L-09** (`:520`) e encaminhou as três para **F2-D03**. A medição literal da R2 mostra que a lacuna é **menor e mais bem delimitada** do que o texto de L-06 sugere:

| Grupo de L-06 | Colunas | Situação real na R2 | Tratamento aqui |
| --- | --- | --- | --- |
| M5, itens 3–17 | **15** | sem nulabilidade escrita (§6.2 é tabela de **conteúdo**, não de nulabilidade) | §4 (análise individual) + §8 (NUL-08…NUL-10) |
| `created_by`/`updated_by` (M1, M3) e `created_by` (M5) | **5** | sem nulabilidade escrita | §3 (convenção medida: 24/24 `nullable`) + §8 (NUL-02) |
| `company_id` (×5) | **5** | não escrito na R2; **obrigatório** por §9.1/§17 (isolamento) | §3.4 (NOT NULL, com prova de que o schema nunca fez diferente) + §8 (NUL-01) |
| `precedence` (M3) | **1** | não escrito (§9.4), mas **`D-B1-05` aprovada** fixa ordem total por `precedence` + `unique` + `422 configuration.rule_precedence_duplicated` | §3.5 (NOT NULL **forçado** pela decisão aprovada) + §8 (NUL-05) |

[INFERÊNCIA] Dos quatro grupos, **três** têm resposta derivável de fato já decidido; apenas o **primeiro** (15 colunas da M5) exige análise coluna a coluna de verdade — e é onde está a única decisão interpretativa desta rodada (§7.4).

### 1.2 Por que a nulabilidade é decisão de banco e não de serviço

[FATO] A R2 não usa `CHECK` em nenhuma das cinco tabelas e o projeto não tem esse padrão (`CatalogItemService`/`TechnicalSheetService` validam em serviço). Portanto o banco só pode dizer `NULL` ou `NOT NULL`; **toda condicionalidade de negócio** (por `value_type`, por `condition_type`, por `effect_type`, por geometria) fica no serviço, na fase dona da escrita.

[RECOMENDAÇÃO] **(regra de ouro desta rodada — NUL-00).** Uma coluna só é `NOT NULL` quando **uma** destas condições se verifica:

1. o valor **sempre existe** no momento da inserção, para **qualquer** escritor legítimo ([FATO] de código);
2. a coluna **compõe chave/índice** cuja unicidade ou ordenação **aprovada** quebra com `NULL` ([DECISÃO — APROVADA]);
3. a coluna é de **isolamento** (`company_id`) — `NULL` desligaria a segregação multiempresa;
4. a coluna é **PK** ou `timestamps()` do framework.

E é `NULL` quando: **(a)** a própria R2 escreve `null` (29 colunas); **(b)** a ausência é **estado legítimo** do contrato (o envelope do motor devolve `result: null`); **(c)** a obrigatoriedade é **condicional ao tipo de regra/efeito**, e promovê-la a `NOT NULL` global tornaria o schema incapaz de representar as outras regras.

[INFERÊNCIA] Sem essa regra, a tentação natural é "quanto mais `NOT NULL`, mais seguro" — e o resultado seria uma migration que **impede** a M3 de representar 9 efeitos diferentes, ou que **quebra** o insert do snapshot quando o motor devolve bloqueio. As duas armadilhas estão em §6.

### 1.3 O que **não** é decisão desta rodada

| Item | Por que fica fora | Onde está |
| --- | --- | --- |
| `updated_at` da M5 **existe ou não** | é a lacuna **L-07** → **F2-D07** | §2.5 nota, §9 P-06 |
| `unique (company_id, id)` da M1 | **L-05** → F2-D04 | §2.1 nota |
| Política `ON DELETE` | **F2-D02**, decidida na F2-03 | §5 (só compatibilidade) |
| Estrutura da M4 | **F2-D01**, decidida na F2-02 | §2.4, §7.5 |
| Defaults de negócio (ex.: `precedence` quando omitida no payload) | regra de F4 | §9 P-03 |

### 1.4 Números desta rodada (fechamento)

| Origem da decisão | Colunas | `NULL` | `NOT NULL` |
| --- | --- | --- | --- |
| Literal na R2 (`null` escrito) | 29 | 29 | 0 |
| Literal na R2 (`default` escrito) | 3 | 0 | 3 |
| Chave primária `id()` | 5 | 0 | 5 |
| `timestamps()` do framework | 8 | 0 | 8 |
| Convenção medida (`created_by`/`updated_by`) | 5 | 5 | 0 |
| Invariante aprovada / unicidade | 4 | 0 | 4 |
| Isolamento `company_id` | 5 | 0 | 5 |
| Integridade referencial (FK `cascade`/`restrict`) | 8 | 0 | 8 |
| Regra de negócio literal (M1, versão pinada) | 1 | 0 | 1 |
| Obrigatórios da regra (M3: `code`, `name`, `condition_type`, `effect_type`) | 4 | 0 | 4 |
| M5 não-FK ainda não definidas | 10 | 3 | 7 |
| **Total** | **82** | **37** | **45** |

**Conferência por tabela:** M1 = 13 (8 `NOT NULL` + 5 `NULL`) · M2 = 10 (6 + 4) · M3 = 35 (12 + 23) · M4 = 6 (6 + 0) · M5 = 18 (13 + 5). **Nenhuma coluna fica sem decisão** — critério de aceite do encargo §6.

---

## 2. Matriz completa de nulabilidade

### 2.0 Legenda

`Nul.` = decisão final (`—` só para `id`, que é PK). `Origem`: **R2** (literal) · **DEF** (`default` literal na R2) · **PK** · **TS** (`timestamps()`) · **CONV** (convenção medida) · **INV** (invariante aprovada / unicidade) · **ISO** (isolamento) · **FK** (integridade referencial) · **NEG** (regra de negócio literal na R2) · **NOVA** (fechada nesta rodada, §indicado).

### 2.1 M1 — `quote_item_configurations` (13 colunas)

| # | Coluna | Tipo R2 | `Nul.` | Origem | Fundamento |
| --- | --- | --- | --- | --- | --- |
| 1 | `id` | `id()` | **NOT NULL** | PK | auto-incremento primário |
| 2 | `company_id` | FK | **NOT NULL** | ISO | §9.1/§17 — `NULL` desligaria isolamento; schema nunca declarou `company_id` nulo (§3.4) |
| 3 | `catalog_item_id` | FK | **NOT NULL** | FK | configuração **de um item**; `restrict` (FK-02) exige valor; `NULL` faria "configuração sem item", que §4.1/§5.3 não preveem |
| 4 | `technical_sheet_version_id` | FK | **NOT NULL** | NEG | §9.2 “Versão obrigatória — **sempre preenchido** (pinada na criação)” + §5.3 “derivado no servidor” |
| 5 | `status` | `varchar(20)` default `'draft'` | **NOT NULL** | DEF | §9.2 literal; `NULL` criaria um quarto estado fora do vocabulário `draft`/`ready`/`archived` |
| 6 | `width_m` | `decimal(10,4)` null | **`NULL`** | R2 | §9.2 literal; obrigatoriedade é **condicional** (§5.3: “`required` se alguma regra aplicável usar geometria”, validado no serviço; §8.2 #7 `422 configuration.measure_missing`) |
| 7 | `height_m` | `decimal(10,4)` null | **`NULL`** | R2 | idem |
| 8 | `linked_to_quote_item` | `boolean` default `false` | **NOT NULL** | DEF | §9.2 literal; `false` é o valor de B1 (§5.3 “`false` nesta fase”) |
| 9 | `created_by` | FK `users` | **`NULL`** | CONV | §3.1 — 24/24 `nullable`; obrigatório com `set null` (FK-04) |
| 10 | `updated_by` | FK `users` | **`NULL`** | CONV | idem (FK-05) |
| 11 | `archived_at` | `timestamp` | **`NULL`** | R2 | §9.2 literal; ausência = “não arquivada” (§6.1 encerra por `status`/`archived_at`) |
| 12 | `created_at` | `timestamps()` | **NOT NULL** | TS | framework grava sempre |
| 13 | `updated_at` | `timestamps()` | **NOT NULL** | TS | idem |

**Notas.** (i) `width_m`/`height_m` **não** podem ser `NOT NULL`: a obrigatoriedade depende de **quais regras se aplicam** ao item, o que o banco não sabe; promovê-las a obrigatórias quebraria toda configuração de item sem geometria (§4.3, §5.3). (ii) O `unique (company_id, id)` da R2 §9.2 é **F2-D04** (L-05) — não interfere em nulabilidade, porque as duas colunas são `NOT NULL` por outros motivos.

### 2.2 M2 — `quote_item_configuration_choices` (10 colunas)

| # | Coluna | Tipo R2 | `Nul.` | Origem | Fundamento |
| --- | --- | --- | --- | --- | --- |
| 1 | `id` | `id()` | **NOT NULL** | PK | — |
| 2 | `company_id` | FK | **NOT NULL** | ISO | §9.1/§17 |
| 3 | `quote_item_configuration_id` | FK **`cascade`** | **NOT NULL** | FK | §9.3; escolha órfã não existe (pai é dono) |
| 4 | `catalog_item_attribute_id` | FK | **NOT NULL** | INV | §9.3 **não** escreve `null` (só `catalog_attribute_option_id` é nulo) + compõe `unique (quote_item_configuration_id, catalog_item_attribute_id)`: com `NULL` o MySQL aceitaria **N escolhas "sem atributo"** e a invariante “uma escolha por atributo” cairia (§0.5-I) |
| 5 | `catalog_attribute_option_id` | FK | **`NULL`** | R2 | §9.3 literal — é **uma das quatro** colunas de valor |
| 6 | `value_text` | `varchar(255)` | **`NULL`** | R2 | §9.3 literal; “exatamente uma das quatro” (§9.3, recomendação) ⇒ **todas** as quatro precisam aceitar `NULL` |
| 7 | `value_number` | `decimal(15,4)` | **`NULL`** | R2 | idem |
| 8 | `value_boolean` | `boolean` | **`NULL`** | R2 | idem |
| 9 | `created_at` | `timestamps()` | **NOT NULL** | TS | — |
| 10 | `updated_at` | `timestamps()` | **NOT NULL** | TS | — |

**Notas.** (i) A regra “exatamente uma preenchida” **não** pode virar `NOT NULL` em nenhuma das quatro: são mutuamente exclusivas por `value_type` (§4.2/§9.3). (ii) `catalog_attribute_option_id` `NULL` é **obrigatório** para as escolhas `text`/`number`/`boolean` — torná-lo `NOT NULL` inviabilizaria três dos quatro tipos. (iii) A M2 é a única tabela das cinco **sem** colunas de autoria (§9.3 lista só `timestamps`) — não há `created_by` a decidir aqui.

### 2.3 M3 — `item_cost_effect_rules` (35 colunas)

| # | Coluna | Tipo R2 | `Nul.` | Origem | Fundamento |
| --- | --- | --- | --- | --- | --- |
| 1 | `id` | `id()` | **NOT NULL** | PK | — |
| 2 | `company_id` | FK | **NOT NULL** | ISO | §9.1/§17 |
| 3 | `catalog_item_id` | FK | **NOT NULL** | FK | escopo da regra (§5.6); `restrict` (FK-11) |
| 4 | `technical_sheet_version_id` | FK | **NOT NULL** | FK | escopo da regra (D-B1-04/D-B1-09); `cascade` (FK-12) |
| 5 | `code` | `varchar(40)` | **NOT NULL** | INV | §9.4 **não** escreve `null`; compõe `unique (…, code)` — com `NULL` o MySQL aceitaria códigos "vazios" duplicados |
| 6 | `name` | `varchar(120)` | **NOT NULL** | NEG | §9.4 sem `null`; rótulo exibido na tela de regras (§4.6 “regra 10 antes da regra 20”) |
| 7 | `is_active` | `boolean` default `true` | **NOT NULL** | DEF | §9.4 literal; `NULL` seria um terceiro estado de atividade, não previsto |
| 8 | `precedence` | `unsignedSmallInteger` | **NOT NULL** | INV | §3.4 — `D-B1-05` **aprovada** ordena por `precedence ASC` e §8.2 #15 pune duplicidade; `NULL` fura o `unique` (§0.5-I) e a ordem total |
| 9 | `condition_type` | `varchar(40)` | **NOT NULL** | NEG | §9.4 sem `null`; `always` já cobre “sem condição” — regra sem tipo de condição seria ininterpretável |
| 10 | `catalog_item_attribute_id` | FK | **`NULL`** | R2 | §9.4 literal (`nullable`) |
| 11 | `compare_option_id` | FK | **`NULL`** | R2 | §9.4 literal (`nullable`) |
| 12 | `compare_number_min` | `decimal(15,4)` | **`NULL`** | R2 | §9.4 literal (`null`) |
| 13 | `compare_number_max` | `decimal(15,4)` | **`NULL`** | R2 | §9.4 literal (`null`) |
| 14 | `compare_boolean` | `boolean` | **`NULL`** | R2 | §9.4 literal (`null`) |
| 15 | `measure_field` | `varchar(20)` | **`NULL`** | R2 | §9.4 literal (`null`); só `measure_between` usa (§4.5) |
| 16 | `effect_type` | `varchar(40)` | **NOT NULL** | NEG | §9.4 sem `null`; §4.4 é vocabulário **fechado** — tipo desconhecido ⇒ `422`, nunca “sem efeito” |
| 17 | `target_stage_id` | FK | **`NULL`** | R2 | §9.4 literal (`null`) |
| 18 | `target_material_link_id` | FK | **`NULL`** | R2 | §9.4 literal (`null`) |
| 19 | `stage_key` | `varchar(40)` | **`NULL`** | R2 | §9.4 literal (`null`) — alvo alternativo, nunca simultâneo a `target_stage_id` (§9.4) |
| 20 | `value_material_id` | FK | **`NULL`** | R2 | §9.4 literal (`nullable`) |
| 21 | `value_resource_id` | FK | **`NULL`** | R2 | §9.4 literal (`nullable`) |
| 22 | `consumption_source` | `varchar(10)` | **`NULL`** | R2 | §9.4 literal (`null`); só `set_material_consumption` (§4.4 #2) |
| 23 | `value_quantity` | `decimal(12,4)` | **`NULL`** | R2 | §9.4 literal (`null`) |
| 24 | `value_unit` | `varchar(20)` | **`NULL`** | R2 | §9.4 literal (`null`); só `set_material_unit` (§4.4 #3) |
| 25 | `factor_material_unit` | `decimal(16,6)` | **`NULL`** | R2 | §9.4 literal (`null`); opcional em §4.4 #1/#3 |
| 26 | `factor_base_unit` | `decimal(16,6)` | **`NULL`** | R2 | §9.4 literal (`null`) |
| 27 | `value_minutes` | `decimal(10,4)` | **`NULL`** | R2 | §9.4 literal (`null`); `set_run_time`/`set_setup_time` |
| 28 | `quantity` | `decimal(10,4)` | **`NULL`** | R2 | §9.4 literal (`null`); `add_resource` (§4.4 #8) |
| 29 | `is_primary` | `boolean` | **`NULL`** | R2 | §9.4 literal (`null`); `add_resource` (§4.4 #8) |
| 30 | `effect_payload` | `json` | **`NULL`** | R2 | §9.4 literal (`null`); só `add_stage` (§4.4 #6) |
| 31 | `notes` | `varchar(255)` | **`NULL`** | R2 | §9.4 literal (`null`) |
| 32 | `created_by` | FK `users` | **`NULL`** | CONV | §3.1 (FK-19) |
| 33 | `updated_by` | FK `users` | **`NULL`** | CONV | §3.1 (FK-20) |
| 34 | `created_at` | `timestamps()` | **NOT NULL** | TS | — |
| 35 | `updated_at` | `timestamps()` | **NOT NULL** | TS | — |

**Notas da M3 — por que 23 colunas são `NULL` por decisão, e não por omissão.**

[FATO] A M3 representa **9 efeitos** (§4.4) e **7 condições** (§4.5) num **único** formato de linha. Cada efeito usa um subconjunto **diferente** das colunas de valor:

| `effect_type` (§4.4) | Campos que a regra **precisa** ter | Colunas que ficam `NULL` nesse tipo |
| --- | --- | --- |
| `replace_material` | `target_material_link_id` + `value_material_id` | todas as outras 19 |
| `set_material_consumption` | `target_material_link_id` + `consumption_source` (+ `value_quantity` **ou** medidas) | ~19 |
| `set_material_unit` | `target_material_link_id` + `value_unit` | ~19 |
| `set_run_time` / `set_setup_time` | `target_stage_id` + `value_minutes` | ~19 |
| `add_stage` | `stage_key` + `effect_payload` | ~19 |
| `remove_stage` | `target_stage_id` **ou** `stage_key` | ~19 |
| `add_resource` | `target_stage_id` + `value_resource_id` + `quantity` + `is_primary` | ~18 |
| `remove_resource` | `target_stage_id` + `value_resource_id` | ~19 |

[INFERÊNCIA] Tornar **qualquer** dessas colunas `NOT NULL` globalmente inviabilizaria os outros 8 efeitos: `quantity NOT NULL`, por exemplo, passaria a exigir quantidade em `set_run_time` — dado sem sentido que o serviço teria de **inventar** para conseguir gravar, violando DA-03 e a proibição de §4.9. A condicionalidade é, portanto, **contrato**, não descuido.

[RECOMENDAÇÃO] A obrigatoriedade por tipo fica **integralmente** em F4 (`ItemCostEffectRuleRequest` + validador de domínio reaplicado no cálculo, §4.4/§8.2 #10–#15). O banco **não** ganha `CHECK` (padrão inexistente no projeto) e **não** ganha `NOT NULL` condicional (impossível no MySQL sem `CHECK`).

[FATO] Mesma lógica para as **7 condições** (§4.5): `always` e `has_customer_material` não usam nenhuma coluna de comparação; `attribute_option_is` usa `catalog_item_attribute_id`+`compare_option_id`; `attribute_option_in` usa a M4 (nenhuma coluna da M3); `attribute_number_between` usa o par `compare_number_*`; `attribute_boolean_is` usa `compare_boolean`; `measure_between` usa `compare_number_*`+`measure_field`. Nenhuma delas pode ser `NOT NULL` sem excluir as outras seis.

### 2.4 M4 — `item_cost_effect_rule_options` (6 colunas)

| # | Coluna | Tipo (F2-02 §2.2) | `Nul.` | Origem | Fundamento |
| --- | --- | --- | --- | --- | --- |
| 1 | `id` | `id()` | **NOT NULL** | PK | — |
| 2 | `company_id` | FK | **NOT NULL** | ISO | F2-02 §2.2 (“isolamento + FK; **sempre derivado da regra**, nunca do cliente”) |
| 3 | `item_cost_effect_rule_id` | FK | **NOT NULL** | INV | dono do conjunto; `cascade` (FK-22) só funciona com valor; membro do `unique` |
| 4 | `catalog_attribute_option_id` | FK | **NOT NULL** | INV | membro do `unique (item_cost_effect_rule_id, catalog_attribute_option_id)`; `NULL` fura a unicidade do conjunto (§0.5-I) e uma “opção vazia” não pertence a conjunto algum |
| 5 | `created_at` | `timestamps()` | **NOT NULL** | TS | — |
| 6 | `updated_at` | `timestamps()` | **NOT NULL** | TS | — |

[FATO] A F2-01 **não** declarou nulabilidade para a M4 (a estrutura era a lacuna); a F2-02 **propôs** as quatro colunas de dados como `NOT NULL` (§2.2, `:124-127`). Esta rodada **confirma** a F2-02 **e acrescenta o motivo formal** que faltava: as colunas 3 e 4 compõem o `unique` do conjunto, e `NULL` em qualquer uma delas anularia a garantia “escolha ∈ conjunto sem repetição” (§0.5-I). **Não há divergência** (§7.5); a M4 permanece **pendente de ratificação** como um todo (F2-03, P-05).

### 2.5 M5 — `quote_item_cost_snapshots` (18 colunas)

| # | Coluna | Tipo R2 | `Nul.` | Origem | Fundamento (resumo; análise completa em §4) |
| --- | --- | --- | --- | --- | --- |
| 1 | `id` | `bigint` | **NOT NULL** | PK | — |
| 2 | `company_id` | FK | **NOT NULL** | ISO | §9.1/§17 (FK-24) |
| 3 | `quote_item_configuration_id` | FK | **NOT NULL** | FK | “origem” (§6.2); `restrict` (FK-25) |
| 4 | `catalog_item_id` | FK | **NOT NULL** | FK | rastreabilidade (§6.2); `restrict` (FK-26) |
| 5 | `technical_sheet_id` | FK | **NOT NULL** | FK | rastreabilidade (§6.2); `restrict` (FK-27) |
| 6 | `technical_sheet_version_id` | FK | **NOT NULL** | FK | rastreabilidade (§6.2); `restrict` (FK-28) |
| 7 | `quantity` | `decimal(12,4)` | **NOT NULL** | NOVA §4.5 | validada `> 0` **antes** de qualquer bloqueio (§0.5-F) ⇒ sempre existe; compõe `cost_hash` (§6.3) |
| 8 | `composition_hash` | `char(64)` | **NOT NULL** | NOVA §4.6 | a composição existe sempre que há snapshot; sem ele o `drift` (§6.4) não detecta mudança estrutural |
| 9 | `cost_hash` | `char(64)` | **`NULL`** | NOVA §4.4 | é função de `result.totals` (§6.3) — **inexistente** quando `result` é `null` |
| 10 | `applied_rules` | `json` | **NOT NULL** | NOVA §4.7 | array; “nenhuma regra aplicada” = `[]`, que é **valor**, não ausência |
| 11 | `substitutions` | `json` | **NOT NULL** | NOVA §4.7 | idem (`[]`) |
| 12 | `measures` | `json` | **NOT NULL** | NOVA §4.7 | objeto; medidas ausentes = chaves `null` **dentro** do JSON (§4.3/§5.3) |
| 13 | `insumos` | `json` | **NOT NULL** | NOVA §4.7 | array de custo congelado; composição sem insumo = `[]` |
| 14 | `blockers` | `json` | **NOT NULL** | NOVA §4.7 | array; `[]` quando `ready` (§6.2 e §0.5-D) — `NULL` confundiria “sem bloqueio” com “não avaliado” |
| 15 | `result` | `json` | **`NULL`** | NOVA §4.2 | §6.2 remete ao envelope de §5.4, e o envelope devolve **`result: null`** quando bloqueado (§0.5-D) |
| 16 | `calculated_at` | `timestamp` | **`NULL`** | NOVA §4.3 | produzido **dentro** do `result` (§0.5-E) ⇒ não existe sem resultado |
| 17 | `created_by` | FK `users` | **`NULL`** | CONV | §3.1 (FK-29); **risco novo** §6 R-05 |
| 18 | `supersedes_id` | FK `bigint` | **`NULL`** | R2 | §6.2 literal (“FK **nullable**”) + R2 §6.5 (correção encadeada) |

**Nota sobre `timestamps` (F2-D07, fora de escopo).** [FATO] O §9.5 diz “sem `updated_at` significativo” e o §6.2 **não** lista `created_at`/`updated_at`. A **existência** dessas colunas é **L-07 → F2-D07** e **não** é decidida aqui. [RECOMENDAÇÃO] Qualquer que seja a decisão, a nulabilidade já está fixada pela regra NUL-00 item 4: `created_at` e, se existir, `updated_at` são **`NOT NULL`** (`timestamps()` do framework grava sempre). A matriz acima **não** conta essas colunas nos 18 — se F2-D07 as incluir, os totais passam de 18 para 19/20 e o fechamento de §1.4 continua válido (as colunas novas entram como `NOT NULL` por TS).

### 2.6 Fechamento da matriz

| Tabela | Colunas | `NOT NULL` | `NULL` | FKs | Autoria |
| --- | --- | --- | --- | --- | --- |
| M1 `quote_item_configurations` | 13 | 8 | 5 | 5 | `created_by`, `updated_by` |
| M2 `quote_item_configuration_choices` | 10 | 6 | 4 | 4 | — (nenhuma) |
| M3 `item_cost_effect_rules` | 35 | 12 | 23 | 11 | `created_by`, `updated_by` |
| M4 `item_cost_effect_rule_options` | 6 | 6 | 0 | 3 | — (nenhuma) |
| M5 `quote_item_cost_snapshots` | 18 | 13 | 5 | 7 | `created_by` |
| **Total** | **82** | **45** | **37** | **30** | **5** |

**Conferências.** (i) As **5** colunas `NULL` por convenção de autoria (§3) coincidem exatamente com as FKs `set null` da F2-03 (FK-04, FK-05, FK-19, FK-20, FK-29) + `supersedes_id` (FK-30) = **6** colunas `NULL` associadas a `set null`. (ii) Nenhuma coluna `NOT NULL` é alvo de `set null`; nenhuma coluna `NULL` é alvo de `cascade`/`restrict`. (iii) Nenhuma coluna desta matriz pertence a tabela **existente** — as 82 estão nas cinco tabelas **novas**.

---

## 3. Decisão das cinco colunas de autoria

### 3.1 Convenção medida (não presumida)

| Medição (somente leitura, `backend/database/migrations-core`) | Resultado |
| --- | --- |
| Declarações de `foreignId('created_by')` + `foreignId('updated_by')` | **24** |
| Dessas, com `->nullable()` imediato | **24** ⇒ **100%**; **0** sem `nullable` |
| Ocorrências do **método** `nullOnDelete()` | **35** |
| Ocorrências do **token** `nullOnDelete` (inclui 2 menções em comentário) | **37** — é a contagem registrada na F2-03 (§5.8, `:280`), aqui **reconciliada**: o número de chamadas é 35 |
| Mesmo padrão no diretório congelado `database/migrations` (informativo) | **8** `nullOnDelete()` |
| Total em `database/` | **43** `nullOnDelete()` |

[FATO] O padrão do produto é inequívoco: **toda** coluna de autoria é `nullable` + `nullOnDelete`. Precedente direto das tabelas que a F2 referencia: `technical_sheets` (`2026_10_21_100000:39-40`) e `technical_sheet_versions` (`2026_10_21_100100:48-52`), ambas com `created_by`/`updated_by` `nullable()->constrained('users')->nullOnDelete()`.

### 3.2 Decisão proposta

| Tabela | Coluna | Decisão | Compatível com `set null` (F2-D02)? |
| --- | --- | --- | --- |
| M1 | `created_by` | **`NULL`** + `nullOnDelete` (FK-04) | **Sim** — exigido |
| M1 | `updated_by` | **`NULL`** + `nullOnDelete` (FK-05) | **Sim** — exigido |
| M3 | `created_by` | **`NULL`** + `nullOnDelete` (FK-19) | **Sim** — exigido |
| M3 | `updated_by` | **`NULL`** + `nullOnDelete` (FK-20) | **Sim** — exigido |
| M5 | `created_by` | **`NULL`** + `nullOnDelete` (FK-29) | **Sim** — exigido |

[RECOMENDAÇÃO] As cinco são `nullable()` **sem** `default` e **sem** backfill. Nenhuma recebe valor fictício (o que violaria a proibição de inventar dado para contornar ausência).

### 3.3 Por que `NOT NULL` seria pior — três razões independentes

| # | Razão | Evidência |
| --- | --- | --- |
| 1 | **Quebraria a política aprovada**: `set null` é inaplicável em coluna `NOT NULL` ⇒ a única alternativa seria `restrict`, que passaria a **bloquear a exclusão de qualquer usuário** que já tenha criado configuração/regra/snapshot (varredura de cinco tabelas comerciais) | F2-03 §5.8, `:281-282`; F2-D02 |
| 2 | **Quebraria o trait** em todo contexto sem sessão: `auth()->id()` é `null` em console, seeder, teste e job, e o trait **sobrescreve** `created_by`/`updated_by` com ele | `TracksUserAudit.php:9-23` (§0.5-A). Os testes de F5 e as factories/seeders rodam exatamente nesse contexto |
| 3 | **Contrariaria 24 de 24 precedentes** do próprio schema — a F2 seria a única família de tabelas com autoria obrigatória, sem motivo registrado | §3.1 |

[INFERÊNCIA] O argumento “autoria obrigatória é mais segura” troca **auditoria** por **integridade referencial**: a trilha forte do produto é o `AuditLogService` (com `origin`, B0.1), não a FK. Excluir um usuário não deve reescrever o histórico — e `set null` preserva a **linha** (configuração/regra/snapshot), perdendo apenas o **vínculo** com o usuário removido, que o log de auditoria continua capaz de reconstituir.

### 3.4 `company_id` — as cinco colunas de isolamento

[FATO] Nenhuma das cinco tabelas nasce em uma empresa **opcional**: as configurações, escolhas, regras, conjuntos e snapshots são todos escopados por `company_id` (R2 §9.1/§17). Medição do schema: **nenhuma** coluna `company_id` de negócio é `nullable`; as 3 ocorrências do padrão no `grep` são `users.company_id` (tabela de identidade, pré-existente, **fora do escopo**), `contracts.linked_company_id` (outra coluna) e um falso positivo (`clients.name … ->after('company_id')->nullable()`).

[RECOMENDAÇÃO] **`NOT NULL` nas cinco**, sem `default`. `NULL` aqui teria três efeitos imediatos: (a) o registro escaparia de qualquer consulta `forCompany` (§2.7 de `AGENTS.md`, 68 pontos de uso); (b) a política `cascade` de FK-01/06/10/21/24 deixaria de valer (não há pai a apagar); (c) os índices compostos que começam por `company_id` passariam a ignorar essas linhas.

### 3.5 `precedence` — `NOT NULL` forçado por decisão aprovada

[FATO] A R2 §9.4 lista `precedence` **sem** o sufixo `null` (ao contrário das 21 colunas que o têm) e a §4.6 registra a **[DECISÃO — APROVADA] D-B1-05**: ordem **total e estável** `ORDER BY precedence ASC, effect_type, id ASC`; a §9.4 cria `unique (company_id, catalog_item_id, technical_sheet_version_id, precedence)`; a §8.2 #15 pune `precedence` duplicada com `422 configuration.rule_precedence_duplicated`.

[INFERÊNCIA] Com `precedence` `NULL`: (a) o `unique` **não** dispararia (MySQL admite N nulos — §0.5-I), permitindo duas regras "sem precedência"; (b) o `ORDER BY` colocaria nulos **antes** de todos (semântica MySQL), criando uma ordem que a R2 não descreve; (c) a validação #15 não teria o que comparar. Nenhuma das três é prevista no contrato ⇒ **`NOT NULL`**.

[PENDÊNCIA] O **valor** quando o payload não o informa é decisão de **F4** (não desta rodada): §9 P-03.

---

## 4. As 15 colunas da M5, uma a uma

[FATO] São exatamente as 15 que a F2-01 marcou como “não declarado” (§2.5, itens 3–17). `company_id` (item 2) já foi tratada em §3.4 e `supersedes_id` (item 18) tem `nullable` **literal** na R2 §6.2 — nenhuma das duas entra nesta seção.

### 4.1 Síntese por coluna

| # | Coluna | `Nul.` | Obrigatória na criação? | Ausência legítima? | Se `NULL` indevido | Se `NOT NULL` indevido |
| --- | --- | --- | --- | --- | --- | --- |
| 3 | `quote_item_configuration_id` | **NOT NULL** | **Sim** — é a origem (§6.2) | Não: snapshot sem origem não tem dono | snapshot órfão, `restrict` inerte | — (nunca falta) |
| 4 | `catalog_item_id` | **NOT NULL** | **Sim** — rastreabilidade | Não | perde a consulta por item (§6.2 índice) | — |
| 5 | `technical_sheet_id` | **NOT NULL** | **Sim** — rastreabilidade | Não | perde a prova de qual ficha gerou o custo | — |
| 6 | `technical_sheet_version_id` | **NOT NULL** | **Sim** — rastreabilidade | Não | perde a versão exata (origem do `drift`) | — |
| 7 | `quantity` | **NOT NULL** | **Sim** — validada `> 0` antes de tudo | Não | `cost_hash` sem `quantity` (§6.3) | F5 teria de inventar quantidade |
| 8 | `composition_hash` | **NOT NULL** | **Sim** — a composição existe sempre | Não | sem prova de estrutura; `drift` cego | F5 não teria hash para gravar (T-HS) |
| 9 | `cost_hash` | **`NULL`** | **Não** — só quando há `result` | **Sim**: `result: null` ⇒ sem totais | hash de valor inexistente (falso “mesmo dinheiro”) | bloqueia snapshot de momento bloqueado |
| 10 | `applied_rules` | **NOT NULL** | **Sim** (`[]` é valor) | Não | “não avaliado” indistinguível de “nenhuma” | F5 teria de inventar `[]` — trivial |
| 11 | `substitutions` | **NOT NULL** | **Sim** (`[]` é valor) | Não | idem | idem |
| 12 | `measures` | **NOT NULL** | **Sim** (objeto, chaves podem ser `null`) | Não | “não medido” indistinguível de “não avaliado” | proibiria snapshot de item sem geometria |
| 13 | `insumos` | **NOT NULL** | **Sim** (`[]` é valor) | Não | custo congelado ausente sem sinal | proibiria snapshot de composição sem insumo |
| 14 | `blockers` | **NOT NULL** | **Sim** (`[]` quando pronto) | Não | “sem bloqueio” indistinguível de “não avaliado” | proibiria registrar bloqueio (§6.2) |
| 15 | `result` | **`NULL`** | **Não** — o envelope devolve `null` | **Sim**: estado bloqueado | consumidor leria `NULL` como valor | F5 quebraria em bloqueio (erro 1364/1048) |
| 16 | `calculated_at` | **`NULL`** | **Não** — nasce dentro do `result` | **Sim**: sem `result` | data de cálculo sem cálculo | obrigaria data fictícia |
| 17 | `created_by` | **`NULL`** | **Não** — `auth()->id()` pode ser nulo | **Sim** (console/teste) | autoria perdida sem auditoria | quebra o trait (§3.3) |

### 4.2 `result` — a única decisão interpretativa

[FATO] §6.2 define `result` como “envelope de `result` do motor (§5.4)”. [FATO] O motor devolve **sempre** a chave `result`, com `null` quando não está pronto, e `blockers` **preenchido** nesse caso (§0.5-D). [FATO] O §6.2 cria a coluna `blockers` “bloqueios **do momento** (vazio quando `ready`)” — se o snapshot só pudesse nascer pronto, a coluna seria sempre `[]` e não teria razão de existir.

[INFERÊNCIA] A leitura coerente é: o snapshot registra **o momento**, que pode estar **pronto** (com `result`) ou **bloqueado** (sem `result`, com `blockers`). Logo `result` é **`NULL`**.

[RECOMENDAÇÃO] **`result JSON NULL`**. Consequências: (i) **F5** ganha liberdade para gravar com ou sem resultado, e o serviço (L2) decide — o banco não decide por ele; (ii) o `drift` (§6.4) e a revalidação de B3 devem tratar `result IS NULL` como “não há dinheiro congelado” (nunca como total zero); (iii) o **histórico append-only não perde nada**: a ausência do resultado é um **fato registrado**, não um buraco.

[RECOMENDAÇÃO] **Reversibilidade:** enquanto a M5 estiver **vazia** (a F2 só cria a tabela; a primeira escrita é da F5), trocar `NULL` ↔ `NOT NULL` nesta coluna é um `ALTER` de metadata, sem dado a migrar. Se o Gerente decidir que **só snapshots prontos** são gravados, a coluna vira `NOT NULL` e nada mais muda (§9 P-01).

### 4.3 `calculated_at` — consequência direta de `result`

[FATO] O `calculated_at` que o contrato manda congelar (§6.2 “do motor”) é o do **resultado**: `'calculated_at' => now()->toIso8601String()` é escrito dentro do array de `result`, em `TechnicalSheetCostService.php:389` (§0.5-E). Em caminho bloqueado **não há** esse valor.

[RECOMENDAÇÃO] **`calculated_at timestamp NULL`**, pela mesma razão de `result` — e **não** `NOT NULL` com `now()` do banco: preencher com o instante da gravação seria **inventar** a data do cálculo (violaria a proibição de valor fictício) e faria o snapshot afirmar um cálculo que não ocorreu.

### 4.4 `cost_hash` — derivado de `result.totals`

[FATO] §6.3 define `cost_hash` como hash de `insumos[].unit_cost` + `result.totals` + `quantity`. Sem `result`, **não existe** `result.totals`.

[RECOMENDAÇÃO] **`cost_hash char(64) NULL`**, coerente com `result`. [RISCO] Se ficasse `NOT NULL`, a F5 só poderia gravar snapshots prontos — decisão de **negócio** que o banco não pode tomar sozinho (seria antecipar regra de F5, proibido pela SPEC §7).

### 4.5 `quantity` — sempre existe

[FATO] A quantidade é validada (`> 0`) **antes** de qualquer portão de bloqueio (§0.5-F) e é insumo do `cost_hash` (§6.3) e do `drift` de custo.

[RECOMENDAÇÃO] **`quantity decimal(12,4) NOT NULL`**. [INFERÊNCIA] Precedente do vínculo de material da ficha: `technical_sheet_stage_materials.quantity` é `decimal(12,4)` **sem** `nullable` (`2026_10_21_100400:35`) — mesma escala, mesma natureza.

### 4.6 `composition_hash` — a estrutura existe sempre

[FATO] O `composition_hash` (§6.3/§6.3.1) é calculado sobre a **composição**, que a F1 já produz (`TechnicalSheetCostComposition`) e que existe também no caminho bloqueado por aptidão (o motor projeta e só então avalia R-16/D-2: `TechnicalSheetCostService.php:130-137`).

[RECOMENDAÇÃO] **`composition_hash char(64) NOT NULL`**. [RISCO] `NULL` aqui destruiria a única prova de “mesma estrutura” que o `drift` (§6.4) usa para separar mudança estrutural de mudança de preço — exatamente o que `D-B1-06` protege.

### 4.7 `applied_rules`, `substitutions`, `measures`, `insumos`, `blockers` — JSON `NOT NULL`

[FATO] JSON `NOT NULL` **é** padrão do projeto (§0.5-H). [FATO] Nenhum dos cinco é “informação que pode faltar”: todos são **coleções** ou **objetos** cuja ausência se representa pelo próprio valor vazio (`[]`/`{}`/chaves `null`).

| Coluna | Forma canônica quando não há conteúdo | Por que `NULL` seria ambíguo |
| --- | --- | --- |
| `applied_rules` | `[]` | `NULL` = “não avaliado” vs `[]` = “avaliado, nenhuma regra aplicável” — o §6.2 só descreve a segunda |
| `substitutions` | `[]` | idem |
| `measures` | `{"width_m": null, "height_m": null, ...}` | medidas opcionais (§4.3) vivem **dentro** do JSON; o objeto em si sempre existe |
| `insumos` | `[]` | “composição sem insumo” é fato; `NULL` sugeriria snapshot incompleto |
| `blockers` | `[]` (quando `ready`) | `NULL` = “não avaliado” vs `[]` = “avaliado, sem bloqueio” — §6.2 é explícito |

[RECOMENDAÇÃO] **`NOT NULL` nos cinco**, **sem `default`** (nada de `->default('[]')`: o projeto não usa `DEFAULT` em JSON e o MySQL só o aceita como *expression default*, 8.0.13+). A obrigação de enviar `[]`/objeto é do **escritor** (F5), não do banco.

### 4.8 As quatro FKs de identidade da M5 (itens 3–6)

[RECOMENDAÇÃO] **`NOT NULL`** nas quatro. [INFERÊNCIA] Um snapshot é a **prova de um custo de um item de um orçamento**: se qualquer elo puder ser nulo, a prova deixa de identificar o que prova e as consultas de §6.2 (`(company_id, quote_item_configuration_id)`, `(company_id, catalog_item_id)`) passam a ter linhas inalcançáveis. A política `restrict` (FK-25…FK-28) também só é verificável com valor.

---

## 5. Compatibilidade com as 30 FKs e as políticas `ON DELETE`

### 5.1 Conferência FK por FK

| FK | Coluna | `ON DELETE` (F2-D02) | Efeito da política na nulabilidade | Nul. desta rodada | ✓ |
| --- | --- | --- | --- | --- | --- |
| FK-01 | M1 `company_id` | `cascade` | não impõe | `NOT NULL` | ✅ |
| FK-02 | M1 `catalog_item_id` | `restrict` | não impõe | `NOT NULL` | ✅ |
| FK-03 | M1 `technical_sheet_version_id` | `restrict` | não impõe | `NOT NULL` | ✅ |
| FK-04 | M1 `created_by` | **`set null`** | **exige `NULL`** | **`NULL`** | ✅ |
| FK-05 | M1 `updated_by` | **`set null`** | **exige `NULL`** | **`NULL`** | ✅ |
| FK-06 | M2 `company_id` | `cascade` | não impõe | `NOT NULL` | ✅ |
| FK-07 | M2 `quote_item_configuration_id` | `cascade` | não impõe | `NOT NULL` | ✅ |
| FK-08 | M2 `catalog_item_attribute_id` | `restrict` | não impõe | `NOT NULL` | ✅ |
| FK-09 | M2 `catalog_attribute_option_id` | `restrict` | não impõe | **`NULL`** | ⚠️ A |
| FK-10 | M3 `company_id` | `cascade` | não impõe | `NOT NULL` | ✅ |
| FK-11 | M3 `catalog_item_id` | `restrict` | não impõe | `NOT NULL` | ✅ |
| FK-12 | M3 `technical_sheet_version_id` | `cascade` | não impõe | `NOT NULL` | ✅ |
| FK-13 | M3 `catalog_item_attribute_id` | `restrict` | não impõe | **`NULL`** | ⚠️ A |
| FK-14 | M3 `compare_option_id` | `restrict` | não impõe | **`NULL`** | ⚠️ A |
| FK-15 | M3 `target_stage_id` | `restrict` | não impõe | **`NULL`** | ⚠️ A |
| FK-16 | M3 `target_material_link_id` | `restrict` | não impõe | **`NULL`** | ⚠️ A |
| FK-17 | M3 `value_material_id` | `restrict` | não impõe | **`NULL`** | ⚠️ A |
| FK-18 | M3 `value_resource_id` | `restrict` | não impõe | **`NULL`** | ⚠️ A |
| FK-19 | M3 `created_by` | **`set null`** | **exige `NULL`** | **`NULL`** | ✅ |
| FK-20 | M3 `updated_by` | **`set null`** | **exige `NULL`** | **`NULL`** | ✅ |
| FK-21 | M4 `company_id` | `cascade` | não impõe | `NOT NULL` | ✅ |
| FK-22 | M4 `item_cost_effect_rule_id` | `cascade` | não impõe | `NOT NULL` | ✅ |
| FK-23 | M4 `catalog_attribute_option_id` | `restrict` | não impõe | `NOT NULL` | ✅ |
| FK-24 | M5 `company_id` | `cascade` | não impõe | `NOT NULL` | ✅ |
| FK-25 | M5 `quote_item_configuration_id` | `restrict` | não impõe | `NOT NULL` | ✅ |
| FK-26 | M5 `catalog_item_id` | `restrict` | não impõe | `NOT NULL` | ✅ |
| FK-27 | M5 `technical_sheet_id` | `restrict` | não impõe | `NOT NULL` | ✅ |
| FK-28 | M5 `technical_sheet_version_id` | `restrict` | não impõe | `NOT NULL` | ✅ |
| FK-29 | M5 `created_by` | **`set null`** | **exige `NULL`** | **`NULL`** | ✅ |
| FK-30 | M5 `supersedes_id` | **`set null`** | **exige `NULL`** | **`NULL`** | ✅ |

**Resultado: 30/30 compatíveis.** As **6** FKs `set null` (FK-04, 05, 19, 20, 29, 30) caem **exatamente** nas 6 colunas `NULL` da matriz (§2.6), e nenhuma coluna `NOT NULL` é alvo de `set null`. Nas linhas “não impõe” a nulabilidade vem de §2–§4 (nunca da política): `cascade` e `restrict` funcionam tanto com `NULL` quanto com `NOT NULL`.

### 5.2 As 7 linhas “⚠️ A” **não** são incompatibilidade

[FATO] `restrict` **não** exige coluna `NOT NULL`: o MySQL aplica a restrição apenas quando há **valor**; em linha com `NULL` não há referência a proteger. As 7 colunas são `NULL` **porque a R2 escreve `null`** (M2 §9.3 e M3 §9.4) e porque a condicionalidade é contrato (§2.3). A marca ⚠️ A apenas registra que **a política é inerte nessas linhas** — o que é a consequência correta e prevista: uma regra `attribute_option_is` não tem `target_stage_id`, e o `restrict` de FK-15 só passa a valer quando alguém o preenche.

[INFERÊNCIA] Consequência prática para F4: ao **editar** uma regra existente trocando de efeito (ex.: `set_run_time` → `replace_material`), o serviço precisa **limpar** as colunas que deixaram de se aplicar. Se apenas gravar as novas, sobra um `target_stage_id` "fantasma" que ativa o `restrict`. Registrado em §6 (R-04).

### 5.3 O que mudaria se uma política `ON DELETE` fosse revista

| Se o Gerente mudasse… | Efeito na nulabilidade |
| --- | --- |
| `restrict`/`cascade` → `set null` em qualquer das 7 colunas A ou nas FKs de identidade | a coluna teria de virar `NULL` (contradiria a matriz) — mudança de **duas** decisões, não de uma |
| `set null` → `restrict` na autoria | as 5 colunas **poderiam** continuar `NULL` (restrict convive com nulo), mas a F2-03 já rejeitou o bloqueio de exclusão de usuário (§3.3) |
| qualquer política da M4 | nada muda: as 4 colunas já são `NOT NULL` — nenhuma outra nulabilidade é compatível com o `unique` do conjunto (§2.4) |

---

## 6. Riscos de integridade, histórico e manutenção

| ID | Risco | Prob. | Impacto | Mitigação proposta |
| --- | --- | --- | --- | --- |
| **R-01** | `result`/`cost_hash` `NULL` lidos como "total zero" por consumidor descuidado (B2/B3/`drift`) | média | alto (preço errado) | Contrato explícito em F5: `result IS NULL` ⇒ **não há dinheiro congelado**; nunca somar. Teste de F5 obrigatório para o caso bloqueado |
| **R-02** | 23 colunas `NULL` na M3 permitem, no schema, uma regra "sem efeito" (todos os campos de valor nulos) | média | médio | Validação de domínio obrigatória em F4 por `effect_type` (9 × 7), reaplicada no cálculo (§4.4 da R2). O banco **não** tenta substituir o serviço |
| **R-03** | M2 permite linha com **zero** ou com **duas** colunas de valor preenchidas | média | médio | Serviço + teste por `value_type` (§9.3 “exatamente uma”, §4.2). Sem `CHECK` (padrão do projeto) |
| **R-04** | **(novo)** Regra editada trocando de efeito deixa coluna condicional "fantasma" que ativa `restrict` (FK-15…FK-18) ou altera a composição | **alta** se F4 não tratar | médio | `ItemCostEffectRuleService` grava o **conjunto completo** de colunas do novo `effect_type`, zerando as demais (§5.2). Coberto por T-RL |
| **R-05** | **(novo)** M5 tem `created_by` **sem** `updated_by`; o trait `TracksUserAudit` grava **as duas** ⇒ `Unknown column 'updated_by'` no `INSERT` | **alta** se o model da M5 usar o trait sem ajuste | **alto** (quebra a F5 em runtime) | ou o model da M5 **não** usa o trait (grava `created_by` no serviço, que já é L2 e tem `auth()`), ou o trait passa a respeitar colunas existentes. **Decisão de F5** — §9 P-04. Nenhum dos 12 models atuais tem esse formato (§0.5-C) |
| **R-06** | `precedence` `NOT NULL` **sem `default`**: qualquer `INSERT` que a omita falha com erro 1364 | média | médio | F4 calcula/valida `precedence` **antes** de inserir (§9 P-03). O banco não inventa número (seria regra de negócio) |
| **R-07** | Estreitar `NULL` → `NOT NULL` **depois** que a F5 gravar exigiria backfill | baixa | médio | A M5 nasce **vazia** e a primeira escrita é da F5: qualquer revisão de nulabilidade (§9 P-01) é feita **antes** disso, sem dado a migrar |
| **R-08** | `set null` na autoria apaga o vínculo com o usuário removido | baixa (não há exclusão de usuário no fluxo) | baixo | O `AuditLogService` (com `origin`, B0.1) guarda quem criou/alterou; a linha comercial sobrevive. É o **inverso** do risco de `restrict` (bloquear exclusão) |

### 6.1 Perda de histórico: verificação explícita

| Vetor de perda | Efeito desta matriz |
| --- | --- |
| `cascade` apagar snapshot ao remover configuração | **impedido** pela F2-D02 (FK-25 `restrict`), mantido |
| `NULL` em `insumos`/`applied_rules` escondendo o que foi congelado | **impedido**: os cinco arrays são `NOT NULL` |
| `NULL` em `result` apagando a prova de um orçamento com número | **não ocorre**: `result NULL` significa exatamente "não havia número" |
| `NULL` em `created_by` apagando a autoria | mitigado pelo `AuditLogService` (R-08) |
| Sobrescrita (`UPDATE`) do snapshot | fora do escopo: append-only é R2 §6.5 / F2-D07 |

[INFERÊNCIA] **Nenhum vetor de perda de histórico é introduzido por esta decisão.** O único `NULL` “novo” que poderia sugerir perda (`result`) é justamente o que **preserva** o registro de um momento sem número, que `NOT NULL` **impediria** de existir.

---

## 7. Divergências e mudanças de rumo

### 7.1 O que **não** mudou

[FATO] **Toda** nulabilidade escrita literalmente na R2 foi mantida **sem exceção**: `company_id` das cinco tabelas, `created_by`/`updated_by` de M1/M3, `catalog_attribute_option_id` e as 3 colunas de valor da M2, as 23 colunas condicionais e `created_by`/`updated_by` da M3, `supersedes_id` da M5, `precedence` da M3 (`NOT NULL` na §9.4) e as 6 colunas da M4. **Nenhuma** coluna `nullable` da R2 foi convertida em `NOT NULL` e **nenhuma** `NOT NULL` foi convertida em `NULL`. As **15** colunas não declaradas da M5 são as **únicas** decisões novas (§4).

### 7.2 Divergência **resolvida** com a F2-01

A F2-01 registrou **15** colunas da M5 como “não declarado”. Esta rodada **fecha as 15** (§4.1), sem sobra: **11 `NOT NULL`** (itens 3–8 e 10–14) e **4 `NULL`** (itens 9, 15, 16 e 17 = `cost_hash`, `result`, `calculated_at`, `created_by`). A **F2-01 não precisa ser reescrita**: a F2-04 é a fonte da decisão e a F2-01 passa a referenciá-la.

### 7.3 Reconciliação de contagem com a F2-03

A F2-03 (§5.8) cita **37** ocorrências de `nullOnDelete`. A medição desta rodada: **35 chamadas** de método + **2 menções** em comentário = 37 tokens. **Não há divergência de substância**; apenas duas métricas diferentes do mesmo dado (§3.1). Nenhuma decisão da F2-03 é afetada.

### 7.4 Mudança de rumo: `result`, `cost_hash` e `calculated_at` ⇒ `NULL`

| Pergunta | Resposta |
| --- | --- |
| Qual era a leitura inicial? | "snapshot = prova de custo" ⇒ as 3 colunas `NOT NULL` (como as demais do bloco financeiro) |
| O que fez mudar? | O motor **sempre** devolve `result`, com `null` quando bloqueado (`TechnicalSheetCostService.php:111-162, :389`), e a M5 tem coluna `blockers` "vazio quando `ready`" — que **só existe** para registrar momento bloqueado (§4.2) |
| Isso estava previsto na R2? | Não literalmente — a R2 diz "envelope de `result` do motor", sem dizer se pode ser `null`. É a **única** decisão desta rodada que **não** decorre de texto literal |
| Consequência se o Gerente discordar | Voltar as 3 para `NOT NULL` = 3 palavras numa migration **vazia** (§9 P-01). Nenhum dado, nenhum teste, nenhum código de produto depende disso |
| Por que não decidir `NOT NULL` por precaução? | Porque proibiria a F5 de registrar um orçamento bloqueado — e a F5 **não** pode ser restringida por uma decisão de schema tomada em F2 (SPEC §7: "não iniciar F5") |

[INFERÊNCIA] Esta é a **única** divergência de substância do relatório e está isolada de propósito: um único ponto, com reversão de custo zero, para que a ratificação do Gerente seja uma decisão de **uma** linha.

### 7.5 Divergências com a **F2-02** (M4)

**Nenhuma.** As 6 colunas da M4 são `NOT NULL` na F2-02 e continuam `NOT NULL` aqui (§2.4); as 4 FKs (FK-21…FK-23 + a de conjunto) com `cascade`/`restrict` seguem compatíveis (§5.1). A M4 é a tabela de menor risco da F2.

---

## 8. Texto normativo (fecha a F2-D03)

[FATO] As 12 regras abaixo são **normativas** para a implementação da F2. Cada uma é verificável por inspeção da migration ou por asserção de teste, sem interpretação.

| ID | Regra normativa (obrigatória) | Como verificar |
| --- | --- | --- |
| **NUL-00** | `NOT NULL` **somente** para: (1) valor sempre presente; (2) componente de chave/índice `unique` cuja unicidade aprovada quebra com `NULL`; (3) `company_id` de isolamento; (4) PK e `timestamps()`. Em todos os outros casos, `NULL` quando a R2 o escreve, quando há estado legitimamente ausente ou quando a obrigação é **condicional ao tipo**. | Revisão de cada `nullable()` contra esta seção |
| **NUL-01** | `company_id` é **`NOT NULL`** nas cinco tabelas (M1…M5), **sem** `default`, com FK `cascade` (FK-01/06/10/21/24). | `grep -n "company_id" migration \| grep -c nullable` = **0** |
| **NUL-02** | As **5** colunas de autoria (`M1.created_by`, `M1.updated_by`, `M3.created_by`, `M3.updated_by`, `M5.created_by`) são **`NULL`** + `->nullOnDelete()` (FK-04/05/19/20/29), **sem** `default` e **sem** backfill. | 5 declarações `nullable()->constrained('users')->nullOnDelete()` |
| **NUL-03** | Toda coluna que a R2 §9.2–§9.6 lista **com** o sufixo `null` permanece `nullable()`. **Nenhuma** exceção. | Conferência linha a linha (§2.1–§2.5) |
| **NUL-04** | As **23** colunas condicionais da M3 são **`NULL`** (9 `effect_type` e 7 `condition_type` compartilham uma única forma de linha) e **não** recebem `default`. | 23 `nullable()`; **0** `->default(` na M3 |
| **NUL-05** | `M3.precedence` é **`NOT NULL`**, **sem** `default`, componente do `unique (company_id, catalog_item_id, technical_sheet_version_id, precedence)` (`D-B1-05`). Valor é responsabilidade do serviço (F4). | 1 declaração sem `nullable`; índice `unique` presente |
| **NUL-06** | Na M2, `catalog_attribute_option_id` e as **3** colunas de valor são **`NULL`**; a invariante “**exatamente uma** coluna de valor por `value_type`” é **do serviço** (F4), não do schema. | 4 `nullable()`; nenhum `CHECK` na M2 |
| **NUL-07** | As **6** colunas da M4 são **todas `NOT NULL`** (matriz `unique`) — nenhuma `nullable`. | `grep -c nullable` = **0** na M4 |
| **NUL-08** | Na M5, `quote_item_configuration_id`, `catalog_item_id`, `technical_sheet_id`, `technical_sheet_version_id`, `quantity` e `composition_hash` são **`NOT NULL`**. | 6 declarações sem `nullable()` |
| **NUL-09** | Na M5, `applied_rules`, `substitutions`, `measures`, `insumos` e `blockers` são **`NOT NULL`**, **sem** `default` (o escritor envia `[]`/objeto). | 5 declarações JSON sem `nullable()` e sem `default(` |
| **NUL-10** | Na M5, `result`, `cost_hash` e `calculated_at` são **`NULL`** e **coerentes entre si**: os três nulos **ou** os três preenchidos (invariante de F5, verificável por teste). | 3 `nullable()`; teste de F5 cobre os dois estados |
| **NUL-11** | **Proibido**: `CHECK`, `DEFAULT` em coluna `NULL`/JSON, valor fictício (`0`, `''`, data arbitrária) para contornar ausência e backfill em tabela nova. | Varredura: 0 `check(`, 0 `default(` nas 5 migrations |

### 8.1 Checklist de conformidade da implementação

| Item | Critério de aceite |
| --- | --- |
| 1 | Contagem da matriz: **82** colunas = **45 `NOT NULL`** + **37 `NULL`** (§2.6), sem divergência por tabela (M1 8/5, M2 6/4, M3 12/23, M4 6/0, M5 13/5) |
| 2 | Exatamente **5** colunas de autoria `nullable` + `nullOnDelete` |
| 3 | Exatamente **5** `company_id` `NOT NULL` + `cascade` |
| 4 | Exatamente **6** FKs `set null` (FK-04/05/19/20/29/30) e **nenhuma** delas sobre coluna `NOT NULL` |
| 5 | Zero `CHECK`, zero `DEFAULT` em JSON/`NULL`, zero backfill (§8 NUL-11) |
| 6 | As 5 migrations rodam `up()` **e** `down()` limpas em banco vazio (`migrate` + `migrate:rollback --step=5`) |
| 7 | `php -l` limpo nos 5 arquivos e suíte oficial verde (`infrastructure/tests/run-suites.sh suites`) |

---

## 9. Pendências para o Gerente

[FATO] Nenhuma das seis **bloqueia** esta rodada: todas são decisões **de outro dono** (Gerente ou fase posterior) que o relatório recomenda e não toma. A F2-D03 fica fechada tecnicamente com elas registradas.

| ID | Pendência | Recomendação desta rodada | Decide | Bloqueia a F2? |
| --- | --- | --- | --- | --- |
| **P-01** | Ratificar (ou reverter) `result`, `cost_hash` e `calculated_at` como **`NULL`** na M5 — única decisão que **não** decorre de texto literal da R2 (§4.2, §7.4) | **Ratificar.** Reverter custa 3 `nullable()` removidos numa tabela **vazia**, sem dado a migrar | Gerente | **Sim, se não ratificada** — é a única dúvida de substância aberta |
| **P-02** | Ratificar a forma **única** da M3 (35 colunas para 9 efeitos × 7 condições) com **23 `NULL`**, aceitando que a obrigação por `effect_type` é validada **no serviço** (F4), não no schema (R-02) | **Ratificar.** A alternativa (9 tabelas de efeito) mudaria o contrato da R2 §9.4 e as 11 FKs | Gerente | Não, se aceita: já é o que a R2 escreve literalmente |
| **P-03** | Qual **valor** de `precedence` quando o payload da F4 não o informa | Deixar para a **F4** (regra de negócio). Esta rodada só fixou `NOT NULL` + `unique` (`D-B1-05`) | F4 | Não |
| **P-04** | Model da M5 × trait `TracksUserAudit`: o trait grava `created_by` **e** `updated_by`, e a M5 **não tem** `updated_by` (R-05) | O model da M5 **não** usa o trait; o serviço grava `created_by` (já tem `auth()`). Alternativa: adaptar o trait — **proibido nesta fase** (§7: não alterar código de produto) | F5 | Não — decidir antes da primeira escrita da F5 |
| **P-05** | Onde a invariante “**exatamente uma** das quatro colunas de valor” da M2 é aplicada (o schema permite 0 ou 2) | Serviço da F4 + teste por `value_type`; manter **zero `CHECK`** (§8 NUL-11) | F4 | Não |
| **P-06** | `created_at`/`updated_at` na M5 **existem ou não** (lacuna **L-07**) | Escalonar para **F2-D07**. A nulabilidade **já está resolvida**: `NOT NULL` (`timestamps()`), qualquer que seja a decisão (§2.5 nota) | Gerente / F2-D07 | Não |

---

## 10. Veredito

### 10.1 Resultado

| Item | Situação |
| --- | --- |
| **F2-D03** — nulabilidade das 5 migrations | **APTA PARA APROVAÇÃO** |
| Colunas decididas | **82/82** — M1 13, M2 10, M3 35, M4 6, M5 18 |
| Distribuição | **45 `NOT NULL`** · **37 `NULL`** (§2.6) |
| Colunas sem decisão | **0**; as **15** antes “não declaradas” da M5 fechadas uma a uma (§4) |
| Compatibilidade com as **30** FKs e as políticas `ON DELETE` da F2-03 | **30/30**; nenhuma coluna `NOT NULL` é alvo de `set null` (§5) |
| Divergências de substância | **1** (`result`/`cost_hash`/`calculated_at` ⇒ `NULL`), isolada e reversível a custo zero (§7.4) |
| Texto normativo | **NUL-00…NUL-11** + checklist de 7 itens (§8) |
| Riscos novos | **2** (R-04, R-05) + **6** de integridade/manutenção (§6) |

### 10.2 Condições de aceite (C-1…C-3)

| ID | Condição | Verificação |
| --- | --- | --- |
| **C-1** | A implementação da F2 respeita a matriz **sem reinterpretar**: **45** `NOT NULL` / **37** `nullable()`, com as 5 de autoria `nullable()->nullOnDelete()` e os 5 `company_id` `NOT NULL` `cascade` | Asserções de teste da F2 sobre `Schema::getColumns()` + `getForeignKeys()`, ou inspeção das 5 migrations contra §8.1 |
| **C-2** | **Zero** `CHECK`, **zero** `DEFAULT` em coluna `NULL`/JSON e **zero** backfill (NUL-11); nenhuma coluna desta matriz pertence a tabela existente (§2.6-iii) | `grep -c 'check(\|default('` nas 5 migrations |
| **C-3** | Se o Gerente ratificar **P-01** e **P-02**, este relatório passa a ser a **fonte única** da nulabilidade da F2 (F2-01/F2-03 referenciam a F2-04) e a regra **NUL-00** deve ser registrada como convenção permanente para migrations futuras | Ata de aceite do Gerente + registro em `AGENTS.md` (se aprovado) |

### 10.3 O que esta rodada **não** fez

[FATO] **Zero** arquivos de produto criados ou alterados: nenhuma migration, model, controller, request, service, rota, seeder, factory, presenter, arquivo de `frontend/`, dependência ou configuração. Nenhum banco foi tocado.**Nenhum** comando de escrita foi executado — só leitura (`read_files`, `grep`, `wc`, `git status`). O **único** arquivo criado é este relatório. As **186** entradas pré-existentes de `git status` permanecem como estavam (§0).

### 10.4 Próximo passo

| Passo | Dono | Depende de |
| --- | --- | --- |
| Aprovar **P-01** e **P-02** (e tomar ciência de P-03…P-06) | Gerente | Este relatório |
| Implementar a F2 (5 migrations + models + testes) com a matriz desta rodada | Dev | Aprovação da F2-D03 **e** das demais decisões abertas: **F2-D04** (`unique (company_id, id)`), **F2-D05** (fase do seeder), **F2-D06** (presenter/factories), **F2-D07** (`timestamps` da M5), **DD-01** e **DD-03** |
| **STOP** em qualquer implementação | — | Enquanto a F2-D03 não for aceita e os demais gates não forem liberados |

**Veredito final: F2-D03 APTA PARA APROVAÇÃO** — 82 colunas decididas, texto normativo pronto (§8), 30/30 FKs compatíveis (§5), riscos registrados (§6) e uma única inversão de rumo isolada e reversível (§7.4). A **F2 permanece bloqueada** para implementação até a ratificação do Gerente e a liberação dos gates **F2-D04…F2-D07**, **DD-01** e **DD-03**.














