# GRAF-COM-B1-F2-02 — DECISÃO ARQUITETURAL DA M4 (`item_cost_effect_rule_options`)

**Projeto:** Agiliza — GPROS Gráfica · **Módulo:** Comercial (B1) / F2
**Contrato de origem:** `docs/reports/GRAF-COM-B1-ARQ-02.md` **R2** (§§4.5, 4.6, 4.13, 5.6, 6.2, 8.2, 8.6, 9.1–9.5, 10.1, 10.3, 13.6, 15.4)
**Lacuna tratada:** **F2-D01** (aberta em `docs/reports/GRAF-COM-B1-F2-01-preparacao.md`, §2.4 / §6, como **L-01** + **L-02** + **L-13**)
**Natureza desta entrega:** **análise arquitetural, somente leitura** — nenhum código, migration, model, presenter, seeder, dado, dependência, container ou banco foi criado/alterado/executado
**Ambiente:** macOS (Darwin) · leitura do repositório local · **nenhum** `php`, `phpunit`, `artisan`, `node`, `docker` executado
**Data:** 4 de novembro de 2026
**Idioma:** pt-BR

---

## 0. Controle do documento

| Campo | Valor |
| --- | --- |
| Documento entregue | `docs/reports/GRAF-COM-B1-F2-02-decisao-m4.md` (este arquivo) |
| Escopo | resolver **exclusivamente F2-D01**: contrato completo da tabela **M4** `item_cost_effect_rule_options`, preservando a arquitetura R2 |
| Fora de escopo | F2-D02–D07; implementação de migrations/models; F2, F3–F7; alteração de `GRAF-COM-B1-ARQ-02.md`; alteração de tabela existente; execução de migration/seeder/teste; Docker/banco; `git add`/commit/push/deploy |
| Ferramentas de descoberta | `codegraph_explore` (**obrigatório por `AGENTS.md`**, 2 consultas + 1 `grep` de confirmação — §0.1) + leituras dirigidas + comandos `git`/`grep`/`sed`/`ls`/contagem |
| **NÃO executado** | nenhum `php`/`phpunit`/`artisan`/`node`/`tsc`/`docker`; nenhuma escrita em banco; nenhuma criação de arquivo de `backend/` ou `frontend/`; nenhum `git add`/commit/push |
| Parecer | **F2-D01 APTA PARA APROVAÇÃO** — com a alternativa **B** (FKs convencionais + validação transacional) e **3 condições** de ratificação (§9.3). A alternativa **A** (FKs compostas) é **incompatível** com as restrições desta fase (§3.5) |

### 0.1 Descoberta de código (CodeGraph)

Conforme `AGENTS.md` (“Ordem obrigatória de análise”), a **primeira** ação de descoberta foi o índice de código, **antes** de qualquer `grep`/`find`/leitura:

| # | Consulta | Objetivo | Resultado |
| --- | --- | --- | --- |
| 1 | `codegraph_explore` — `"item_cost_effect_rules migration ItemCostEffectRule catalog_attribute_options CatalogAttributeOption model"` | localizar o agregado M3/M4 e a tabela referenciada | **27 símbolos / 5 arquivos**. Trouxe `CatalogAttributeOption` (`backend/app/Modules/Commercial/Models/CatalogAttributeOption.php:11`) e **nenhum** símbolo `ItemCostEffectRule`, `ItemCostEffectRuleOption` ou `QuoteItemConfiguration` — confirmando que **a F2 não existe no código** |
| 2 | `codegraph_explore` — `"CatalogItemService syncAttributes syncOptions delete cascade attributes options"` | entender o fluxo que **apaga** opções do catálogo (§4.1) | `CatalogItemService` verbatim: `syncAttributes` (`:381`) e `syncOptions` (`:470`) com `->delete()` em `:463` e `:524`; `create`/`update` em `:88`/`:145` chamando os dois dentro de `DB::transaction` (`:118`, `:172`) |
| 3 | complemento obrigatório — `grep -rn 'item_cost_effect' backend` | confirmar ausência material | **0 ocorrências** em `backend/` (as únicas ocorrências do repositório estão nos documentos R2 e F2-01) |

**Indicador de atualização:** as consultas **releram o disco** e devolveram fonte verbatim com números de linha; **não** houve aviso de índice defasado, logo `codegraph sync` **não** foi necessário.

**Limite conhecido e registrado:** o índice **não** cobre migrations nem o conteúdo dos documentos de contrato; por isso o schema das tabelas referenciadas e as regras R2 foram obtidos por **leitura dirigida**, complementando (nunca substituindo) o CodeGraph.

### 0.2 Convenção de leitura

| Marca | Significado |
| --- | --- |
| **[R2 §x]** | afirmação extraída do contrato `GRAF-COM-B1-ARQ-02.md` R2, com a seção |
| **[CÓDIGO]** | fato verificado no repositório, com `arquivo:linha` |
| **[LACUNA]** | o contrato **não** define — não preenchido por inferência |
| **[RECOMENDAÇÃO]** | proposta técnica **não aprovada** — depende do Gerente |
| **[STOP]** | condição de parada (§6 do encargo) |
| **[DECISÃO PROPOSTA]** | texto normativo pronto para ratificação (§8) |

### 0.3 Estado do Git (preservado)

| Verificação | Resultado |
| --- | --- |
| Branch / HEAD | `main` / `be65f6c` |
| Working tree | **184** itens pré-existentes (`14` modificados + `170` não rastreados) — herdados de entregas anteriores (**F1** e fases do `GRAF-BASE-04.R13`), **não** tocados por esta rodada; **185** contando este relatório |
| Arquivos tocados por esta entrega | **1** — este relatório (novo, `??`). Nenhum arquivo pré-existente alterado (`git status --porcelain` → `?? docs/reports/GRAF-COM-B1-F2-02-decisao-m4.md`) |

### 0.4 Limite de prova desta rodada

Esta é uma **decisão documental**. O que ela pode provar: (a) existência/ausência de tabelas, colunas, índices e FKs por **leitura de migrations e código**; (b) o comportamento do código que **exclui** opções do catálogo (`CatalogItemService`); (c) contagem de padrões no repositório. O que ela **não** prova — e por isso **não afirma** — é o comportamento de `SHOW CREATE TABLE`, `information_schema` ou de uma migration executada: nada foi migrado, nada foi consultado em banco. A prova de schema pertence à validação da F2 (V-01…V-03 da F2-01), que exige execução — proibida nesta rodada.

---

## 1. Diagnóstico da lacuna F2-D01

### 1.1 O que falta, exatamente

| ID (F2-01) | Lacuna | Evidência | Efeito |
| --- | --- | --- | --- |
| **L-01** | A M4 `item_cost_effect_rule_options` **não tem estrutura**: 0 colunas, 0 PK, 0 FK, 0 `company_id`, 0 índices, 0 `ON DELETE` | [CÓDIGO] `grep -n 'item_cost_effect_rule_options' docs/reports/GRAF-COM-B1-ARQ-02.md` → **2 linhas**, ambas de **nome**: `:908` (§4.5 — “tabela de apoio `item_cost_effect_rule_options`”, finalidade “escolha ∈ conjunto”) e `:1595` (§9.1 — “apoio de `attribute_option_in`”). O §9 documenta **quatro** das cinco tabelas (§9.2 M1, §9.3 M2, §9.4 M3, §9.5 M5); **a M4 não tem seção** | implementar a M4 exigiria **inventar schema** → **[STOP]** |
| **L-02** | A M4 **não tem model** previsto — nem nome sugerido | [R2 §10.1] lista 4 models (`QuoteItemConfiguration`, `QuoteItemConfigurationChoice`, `ItemCostEffectRule`, `QuoteItemCostSnapshot`) e **nenhum** para a M4 | tabela órfã no código; escrita em F4 por `DB::table()` |
| **L-13** | [R2 §10.1] **não lista os arquivos da M4** entre os “criados” da F2 (lista “5 migrations” genéricas + 4 models), divergindo da própria tabela do [R2 §9.1], que inclui a M4 | [R2 §9.1] × [R2 §10.1] | dúvida sobre **o que** a F2 entrega |

**Conclusão do diagnóstico:** a lacuna é **de material de contrato**, não de código. Não há nada a “descobrir” no repositório — há uma decisão a tomar. A F2-01 registrou a proposta mínima e a submeteu ao Gerente; esta rodada **avalia** essa proposta, encontra **3 furos** nela (§1.3) e devolve um contrato completo.

### 1.2 O que a R2 já decidiu e restringe esta decisão

| Decisão vigente | Consequência para a M4 |
| --- | --- |
| [R2 §9.1] **cinco** migrations, **100% `Schema::create`**, todas em `migrations-core`, “**nenhuma** migration toca tabela existente de ficha, material, recurso ou catálogo” | a M4 pode **criar** tudo o que precisar em si mesma, mas **não** pode alterar `catalog_attribute_options` |
| [R2 §9.2] M1 declara `unique (company_id, id)` com a observação literal **“apoio a FKs compostas não usado; só index”** | o próprio autor do contrato **considerou e descartou** FKs compostas — a alternativa A contraria uma decisão já escrita |
| [R2 §8.6] isolamento por `company_id` + `forCompany($companyId)` em **toda** consulta | isolamento tem de valer **de fato** na leitura, não só no schema |
| [R2 §4.13.1] resposta **uniforme** para referência não resolvida (inexistente **ou** de outra empresa) e `404` genérico na L2 | a violação de isolamento **não** pode vazar existência nem empresa |
| [R2 §4.5] `attribute_option_in` = “escolha ∈ conjunto”; `attribute_option_is` = `catalog_item_attribute_id` + `compare_option_id` | o **mesmo** atributo governa as duas condições → o conjunto da M4 é **de um atributo**, não “de qualquer opção” |
| [R2 §11.2] códigos herdados **congelados**; §11.1 catálogo fechado | **não** criar código de erro novo para validar a M4 |
| [R2 §10.3] F1–F4 não bloqueadas por `D-B1-10/11/12`; F2 exige **autorização específica** | esta decisão **não** libera a F2: remove apenas **B-2** |
| [CÓDIGO] `AGENTS.md` (migrations) + `CoreMigrationPaths` | arquivo em `backend/database/migrations-core`; jamais em `database/migrations` |
| [F2-01 §2.0] **C-01** — nomes de índice/constraint **explícitos** (MySQL 8.0: identificador ≤ **64**) | 3 dos nomes automáticos da M4 estouram o limite (§2.3) |

### 1.3 Os três furos da proposta inicial (que esta decisão fecha)

A proposta do [F2-01 §2.4] é `id` · `company_id` · `item_cost_effect_rule_id` (cascade) · `catalog_attribute_option_id` (restrict) · `timestamps` · 1 `unique` · 1 `index`. Ela está **direcionalmente correta**, mas tem três furos materiais:

| # | Furo | Por que é furo | Onde é tratado |
| --- | --- | --- | --- |
| **F-1** | **Não diz como o isolamento é garantido.** `company_id` + índice **não isolam** nada: um índice não impede `INSERT ... VALUES (1, <regra da empresa 2>, <opção da empresa 2>)` | o encargo §3.1 exige comparar A × B e proíbe presumir que índices resolvem | §3 |
| **F-2** | **Ignora a invariante de domínio** “opção ∈ atributo da regra ∈ item da regra”. Nem A nem B a garantem no banco; ela **precisa** ser declarada como validação de L2, senão “escolha ∈ conjunto” fica semântica e operacionalmente falso | [R2 §4.5] dá ao `attribute_option_in` **um** `catalog_item_attribute_id`; um conjunto com opção de **outro** atributo seria aceito pela proposta | §2.6 (I-3) + §8 |
| **F-3** | **A política `restrictOnDelete` na opção colide com um fluxo existente que apaga opções fisicamente** e com o `cascadeOnDelete` de `catalog_attribute_options` | [CÓDIGO] `CatalogItemService::syncOptions` apaga opções removidas (`:524`) e `syncAttributes` apaga atributos (`:463`), na criação (`:118`) e na edição (`:172`) de item; a opção tem `cascadeOnDelete` para o atributo (`:22-24`) → `restrict` da M4 faria **a edição do catálogo falhar** | §4 |


---

## 2. Schema proposto completo da M4

### 2.1 As três referências — tabelas e colunas **efetivas**

| Referência | Tabela efetiva | PK | Coluna alvo | Tipo efetivo | Existe hoje? | Evidência |
| --- | --- | --- | --- | --- | --- | --- |
| M4 → M3 | `item_cost_effect_rules` | `id` | `id` | `bigint unsigned` AI | **não** — criada pela F2 (migration nº 3, [R2 §9.1]/[R2 §9.4]) | [R2 §9.4] + [CÓDIGO] 0 ocorrências de `item_cost_effect` |
| M4 → catálogo | `catalog_attribute_options` | `id` | `id` | `bigint unsigned` AI | **sim** (GRAF-COM-02) | [CÓDIGO] `2026_10_20_140300_create_catalog_attribute_options_table.php:19` |
| M4 → empresa | `companies` | `id` | `id` | `bigint unsigned` AI | **sim** | [CÓDIGO] `2026_04_22_160000_create_companies_table.php:13` |

**Compatibilidade de chaves:** as três são `bigint unsigned` (`$table->id()`), logo `$table->foreignId(...)` produz coluna do **mesmo** tipo — nenhuma conversão, nenhum `unsignedInteger` legado. **Zero** incompatibilidade.

**Colunas efetivas de `catalog_attribute_options`** ([CÓDIGO] `:19-37`): `id`, `company_id` (FK `companies`, **cascade**), `catalog_item_attribute_id` (FK `catalog_item_attributes`, **cascade**), `value` `varchar(120)`, `position` `unsignedInteger` default `1`, `timestamps`. **Não existe** `status`, `is_active` nem `deleted_at` → a opção **não tem inativação lógica**: ela existe ou foi apagada fisicamente. Esse fato governa toda a §4.

**Índice-chave já existente:** `catalog_attribute_options_attribute_value_unique` = `unique (catalog_item_attribute_id, value)` — a **mesma opção não se repete** dentro do atributo; junto com o `unique` da M4, é a resposta ao requisito de **ausência de duplicação** (encargo §3.2).

**Colunas efetivas de `catalog_item_attributes`** ([CÓDIGO] `2026_10_20_140200_…:19-38`): `id`, `company_id` (cascade), `catalog_item_id` (cascade), `name`, `is_required`, `position`, `value_type` → é a **ponte** `opção → atributo → item`, e o que torna a invariante I-3 verificável por **consulta** (§3.3).

### 2.2 Colunas, tipos e nulabilidade

| # | Coluna | Tipo (Laravel) | Tipo (MySQL 8.0) | Nulo | Default | Papel |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `id` | `$table->id()` | `bigint unsigned NOT NULL AUTO_INCREMENT` | não | — | PK (convenção: 100% das tabelas de `migrations-core` usam `id()`) |
| 2 | `company_id` | `foreignId()` | `bigint unsigned NOT NULL` | **não** | — | isolamento + FK; **sempre derivado da regra**, nunca do cliente |
| 3 | `item_cost_effect_rule_id` | `foreignId()` | `bigint unsigned NOT NULL` | **não** | — | dono do conjunto |
| 4 | `catalog_attribute_option_id` | `foreignId()` | `bigint unsigned NOT NULL` | **não** | — | membro do conjunto |
| 5 | `created_at` | `timestamps()` | `timestamp NULL` | sim | `NULL` | [R2 §9.1] “timestamps”; mesma forma do M2 ([R2 §9.3]) |
| 6 | `updated_at` | `timestamps()` | `timestamp NULL` | sim | `NULL` | idem |

As três colunas de FK são declaradas com `$table->foreignId('…')` **sem** `->constrained()` (o atalho gera nome automático de 65 caracteres na terceira) e recebem `$table->foreign('…', '<nome curto>')->references('id')->on('…')` — forma já existente no repositório ([CÓDIGO] `2026_04_22_160015_create_contracts_table.php:46`, `2026_04_22_160009_create_clients_table.php:45`). Detalhe completo em §2.3/§2.4.

**Nenhuma coluna de valor, ordem ou dinheiro.** Justificativa: [R2 §4.5] define a condição como **conjunto** (pertinência), não como lista ordenada; e [R2 §4.9] proíbe valor monetário em regra. `position` foi **deliberadamente omitido** — não há decisão de produto que peça ordem de exibição do conjunto, e criá-la “por precaução” seria campo não especificado (proibido pelo encargo §5).

**Sem `created_by`/`updated_by`:** a M4 é tabela de **apoio** (o M2, também apoio, não os tem — [R2 §9.3]). A auditoria da alteração do conjunto pertence ao fato “regra alterada”, registrado por `AuditLogService` no nível da regra ([R2 §5.6]), não linha a linha. **Sem `SoftDeletes`:** [R2 §9.5]/[R2 §6.1] e a convenção das cinco tabelas (F2-01 §2.0).


### 2.3 Chaves, índices e nomes medidos (C-01)

| Objeto | Definição | Nome **explícito** proposto | Compr. proposto | Compr. **automático** | Situação do automático |
| --- | --- | --- | --- | --- | --- |
| PK | `(id)` | — | — | — | OK |
| FK empresa | `company_id → companies.id`, `ON DELETE CASCADE` | `item_cost_effect_rule_options_company_foreign` | **45** | 48 | OK |
| FK regra | `item_cost_effect_rule_id → item_cost_effect_rules.id`, `ON DELETE CASCADE` | `item_cost_effect_rule_options_rule_foreign` | **42** | 62 | OK |
| FK opção | `catalog_attribute_option_id → catalog_attribute_options.id`, `ON DELETE RESTRICT` | `item_cost_effect_rule_options_option_foreign` | **44** | **65** | **estoura 64** → explícito **obrigatório** |
| UNIQUE do conjunto | `(item_cost_effect_rule_id, catalog_attribute_option_id)` | `item_cost_effect_rule_options_rule_option_unique` | **48** | **89** | **estoura 64** → **obrigatório** |
| INDEX de consulta | `(company_id, catalog_attribute_option_id)` | `item_cost_effect_rule_options_company_option_index` | **50** | **74** | **estoura 64** → **obrigatório** |

Medição executada (`for n in ...; do echo ${#n}; done`), saída literal:

```
89  item_cost_effect_rule_options_item_cost_effect_rule_id_catalog_attribute_option_id_unique
74  item_cost_effect_rule_options_company_id_catalog_attribute_option_id_index
65  item_cost_effect_rule_options_catalog_attribute_option_id_foreign
62  item_cost_effect_rule_options_item_cost_effect_rule_id_foreign
48  item_cost_effect_rule_options_company_id_foreign
48  item_cost_effect_rule_options_rule_option_unique
50  item_cost_effect_rule_options_company_option_index
42  item_cost_effect_rule_options_rule_foreign
44  item_cost_effect_rule_options_option_foreign
45  item_cost_effect_rule_options_company_foreign
```

**Cobertura de consulta — por que estes índices, e não outros:**

| Consulta que existirá (F4/F5) | Índice que a atende |
| --- | --- |
| “opções do conjunto da regra X” (montar a condição ao avaliar cada regra) | `unique (item_cost_effect_rule_id, catalog_attribute_option_id)` — prefixo `item_cost_effect_rule_id` |
| “esta opção é usada por alguma regra?” (guarda de remoção no catálogo — §4.6) e “regras da empresa que usam esta opção” | `index (company_id, catalog_attribute_option_id)` |
| “o conjunto pertence à empresa do contexto” (revalidação transacional) | o mesmo `index (company_id, …)` |

**Não** se propõe `index (company_id, item_cost_effect_rule_id)`: a FK `item_cost_effect_rule_id` já é prefixo do `unique`, e todo acesso à M4 parte de uma **regra** já resolvida com escopo de empresa — não existe consulta “todas as opções da empresa” sem regra. **Não** se propõe `unique (company_id, id)` (o que a F2-01 abriu como **F2-D04** para a M1): sob a alternativa **B** ele não tem uso, e índice sem consumidor só custa escrita.


### 2.4 Schema final — forma completa

```
item_cost_effect_rule_options
  id                          bigint unsigned NOT NULL AUTO_INCREMENT   -- PK
  company_id                  bigint unsigned NOT NULL                 -- FK companies(id)                 ON DELETE CASCADE
  item_cost_effect_rule_id    bigint unsigned NOT NULL                 -- FK item_cost_effect_rules(id)    ON DELETE CASCADE
  catalog_attribute_option_id bigint unsigned NOT NULL                 -- FK catalog_attribute_options(id) ON DELETE RESTRICT
  created_at                  timestamp NULL
  updated_at                  timestamp NULL

  PRIMARY KEY (id)
  UNIQUE KEY item_cost_effect_rule_options_rule_option_unique (item_cost_effect_rule_id, catalog_attribute_option_id)
  KEY        item_cost_effect_rule_options_company_option_index (company_id, catalog_attribute_option_id)
```

**Equivalente DDL (ilustrativo, MySQL 8.0 — NÃO executado nesta rodada):**

```sql
CREATE TABLE `item_cost_effect_rule_options` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `company_id` bigint unsigned NOT NULL,
  `item_cost_effect_rule_id` bigint unsigned NOT NULL,
  `catalog_attribute_option_id` bigint unsigned NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `item_cost_effect_rule_options_rule_option_unique`
    (`item_cost_effect_rule_id`, `catalog_attribute_option_id`),
  KEY `item_cost_effect_rule_options_company_option_index`
    (`company_id`, `catalog_attribute_option_id`),
  CONSTRAINT `item_cost_effect_rule_options_company_foreign`
    FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`) ON DELETE CASCADE,
  CONSTRAINT `item_cost_effect_rule_options_rule_foreign`
    FOREIGN KEY (`item_cost_effect_rule_id`) REFERENCES `item_cost_effect_rules` (`id`) ON DELETE CASCADE,
  CONSTRAINT `item_cost_effect_rule_options_option_foreign`
    FOREIGN KEY (`catalog_attribute_option_id`) REFERENCES `catalog_attribute_options` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Ordem de dependência:** a M4 é a **4ª** migration e **exige** a M3 já criada (`item_cost_effect_rules`) — coerente com a ordem da F2-01 (§5, itens 3 e 4) e com [R2 §9.1]. `catalog_attribute_options` (2026-10-20) e `companies` (2026-04-22) são anteriores → **nenhum** ajuste de ordem é necessário.

**Forma da migration (Blueprint) — referência para a F2, NÃO criada:**

```php
Schema::create('item_cost_effect_rule_options', function (Blueprint $table) {
    $table->id();
    $table->foreignId('company_id');
    $table->foreignId('item_cost_effect_rule_id');
    $table->foreignId('catalog_attribute_option_id');
    $table->timestamps();

    $table->foreign('company_id', 'item_cost_effect_rule_options_company_foreign')
        ->references('id')->on('companies')->cascadeOnDelete();
    $table->foreign('item_cost_effect_rule_id', 'item_cost_effect_rule_options_rule_foreign')
        ->references('id')->on('item_cost_effect_rules')->cascadeOnDelete();
    $table->foreign('catalog_attribute_option_id', 'item_cost_effect_rule_options_option_foreign')
        ->references('id')->on('catalog_attribute_options')->restrictOnDelete();

    $table->unique(
        ['item_cost_effect_rule_id', 'catalog_attribute_option_id'],
        'item_cost_effect_rule_options_rule_option_unique'
    );
    $table->index(
        ['company_id', 'catalog_attribute_option_id'],
        'item_cost_effect_rule_options_company_option_index'
    );
});
```

### 2.5 Unicidade da escolha dentro da regra e ausência de duplicação (encargo §3.2)

| Requisito | Como é garantido | Camada |
| --- | --- | --- |
| A **mesma opção** não entra duas vezes na mesma regra | `UNIQUE (item_cost_effect_rule_id, catalog_attribute_option_id)` | **banco** |
| A mesma **regra** não tem dois conjuntos | não se aplica: o conjunto **é** o conjunto de linhas da regra | — |
| A opção existe | FK `catalog_attribute_option_id` | **banco** |
| A regra existe | FK `item_cost_effect_rule_id` | **banco** |
| A opção **e** a regra são da empresa da linha | **não** garantido no banco sob B → validação transacional (§3.3/§3.6) | L2 (F4) |
| A opção pertence ao **atributo** da regra e ao **item** da regra | **não** garantido no banco (nem sob A) → validação de L2 (§2.6 I-3) | L2 (F4) |
| O conjunto tem **≥ 1** opção quando `condition_type = attribute_option_in` | validação de L2 | L2 (F4) |
| Não há linha no conjunto quando `condition_type ≠ attribute_option_in` | validação de L2 | L2 (F4) |

### 2.6 Invariantes que o schema **não** garante (lista fechada)

| ID | Invariante | Por que o banco não garante | Onde será garantida |
| --- | --- | --- | --- |
| **I-1** | `M4.company_id = M3.company_id` da regra referenciada | exige FK composta (alternativa A) ou validação | L2 (F4) — §3.3 |
| **I-2** | `M4.company_id = catalog_attribute_options.company_id` da opção | idem | L2 (F4) |
| **I-3** | `option.catalog_item_attribute_id = regra.catalog_item_attribute_id` **e** `attribute.catalog_item_id = regra.catalog_item_id` | invariante de **dois saltos** (`opção → atributo → item`); nenhuma FK, simples ou composta, a expressa; exigiria `CHECK`/trigger — **não** é padrão do projeto (F2-01 §2.0: nenhuma das cinco tabelas recebe `CHECK` de domínio) | L2 (F4) |
| **I-4** | `condition_type = 'attribute_option_in'` ⇔ existe conjunto | relação entre tabelas distintas com semântica de vocabulário | L2 (F4) |
| **I-5** | conjunto **não vazio** | idem | L2 (F4) |
| **I-6** | `company_id` nunca aceito do cliente | derivado da regra/contexto | L2 (F4) + `forCompany` |

**Regra de ouro desta decisão:** o banco garante **existência e unicidade** (integridade referencial clássica); a L2 garante **coerência de empresa e de condição**. É a mesma divisão de camadas que a R2 já usa em todo o documento ([R2 §8.1] “três camadas, sem sobreposição”).


---

## 3. Comparação A × B de isolamento multiempresa (encargo §3.1)

### 3.1 Alternativa A — FKs compostas com `company_id`

**Forma exigida:**

```php
// lado referenciado: as DUAS tabelas precisam de chave única que contenha company_id
$table->unique(['company_id', 'id'], 'uq_..._company_id');  // 1) em item_cost_effect_rules  (nova, M3)
                                                            // 2) em catalog_attribute_options (EXISTENTE — GRAF-COM-02)

// lado M4
$table->foreign(['company_id', 'item_cost_effect_rule_id'])
      ->references(['company_id', 'id'])->on('item_cost_effect_rules')->cascadeOnDelete();
$table->foreign(['company_id', 'catalog_attribute_option_id'])
      ->references(['company_id', 'id'])->on('catalog_attribute_options')->restrictOnDelete();
```

**O que ela realmente exigiria:**

| # | Exigência | Situação frente ao contrato e ao encargo |
| --- | --- | --- |
| **A-1** | `unique (company_id, id)` em **`catalog_attribute_options`** — tabela **existente** | **[STOP]** encargo §5 (“não modificar tabelas existentes”) e [R2 §9.1] (“nenhuma migration toca tabela existente de … catálogo”). Exigiria `ALTER TABLE` na tabela do **GRAF-COM-02**, com migration corretiva **fora** da F2 |
| **A-2** | `unique (company_id, id)` em `item_cost_effect_rules` (M3) | é tabela **nova** (não viola A-1), mas **não está** em [R2 §9.4] → altera o contrato da M3, já especificado. [R2 §9.2] registra que o padrão foi **considerado e descartado** (“apoio a FKs compostas não usado; só index”) |
| **A-3** | +2 índices únicos, +2 FKs compostas, +4 constraints nomeadas | custo de DDL e de escrita: 2 índices únicos sobre tabelas quentes (catálogo) |
| **A-4** | Relações Eloquent com **chave composta** | o Eloquent **não** suporta chave composta em `belongsTo`/`hasMany`: toda relação precisaria carregar `->where('company_id', …)` à mão — mais código, mais chance de erro, **nenhum** ganho na leitura (que continua precisando do filtro) |
| **A-5** | Ainda assim **não** garante I-3 (opção ∈ atributo ∈ item) | a integridade obtida é **parcial**: só a empresa |

**Ganho efetivo de A:** impede, **no banco**, que uma linha da M4 relacione regra e opção de empresas diferentes. **Custo:** `ALTER` em tabela existente + mudança de contrato da M3 + incompatibilidade com o ORM + 2 índices novos.

### 3.2 Alternativa A2 — levar `catalog_item_attribute_id` para a M4 e usar FK composta `(atributo, opção)`

Avaliada e **descartada**: exigiria `unique (catalog_item_attribute_id, id)` em `catalog_attribute_options` — a tabela tem `unique (catalog_item_attribute_id, value)`, **não** `(…, id)`. Cai no mesmo **ALTER proibitivo** de A-1 e ainda **piora** o schema (denormaliza o atributo e cria uma terceira referência para manter coerente). Registro aqui para que a ideia não retorne como “novidade”.

### 3.3 Alternativa B — FKs convencionais + validação transacional

**Forma:** schema do §2.4 (3 FKs simples) + validação em **três pontos**, todos dentro da transação que grava o conjunto:

| Ponto | Papel | Precedente no projeto |
| --- | --- | --- |
| **1. Transporte** (`*Request`, camada 1 de [R2 §8.1]) | `Rule::exists('item_cost_effect_rules','id')->where('company_id', $companyId)` e `Rule::exists('catalog_attribute_options','id')->where('company_id', $companyId)` | [CÓDIGO] `backend/app/Modules/Auth/Requests/UpdateUserRequest.php:29` usa exatamente `Rule::exists('groups','id')->where('company_id', $companyId)` |
| **2. Domínio L2** (`CostRuleValidator`, F4) | carrega a regra com `forCompany($companyId)`; resolve **todas** as opções do payload em **uma** consulta com `where company_id` **e** junção a `catalog_item_attributes` (`where catalog_item_id = regra.catalog_item_id`, `where id = regra.catalog_item_attribute_id`); recusa qualquer opção fora desse conjunto | [CÓDIGO] `TechnicalSheetCostInsumoResolver::resolve()` faz exatamente isso em 3 consultas em lote, todas com `where('company_id', $companyId)` (`:57`, `:65`, `:73`) — padrão **já validado** pela F1 |
| **3. Escrita** | `company_id` **derivado** de `$rule->company_id` (nunca do payload) e `insertOrIgnore`/`upsert` do conjunto dentro de `DB::transaction` | [CÓDIGO] `CatalogItemService::create/update` usam `DB::transaction` + `sync*` (`:88`, `:145`, `:118`, `:172`) |

**Respostas externas (uniformidade [R2 §4.13.1]):**

| Situação | Resposta | Código |
| --- | --- | --- |
| opção inexistente **ou** de outra empresa | **idêntica** — `422`, mesma mensagem, mesmo corpo | `configuration.rule_condition_invalid` ([R2 §8.2] item 12 — **já existe**) |
| regra de outra empresa (edição do conjunto) | `404` genérico | `configuration.not_found` ([R2 §8.2] item 8) |
| opção existe, mas é de **outro atributo/item** da mesma empresa | `422` com `path` do campo | `configuration.rule_condition_invalid` |
| `attribute_option_in` com conjunto vazio, ou conjunto com outro `condition_type` | `422` | `configuration.rule_condition_invalid` |

**Nenhum código de erro novo** — o catálogo de [R2 §11] fica intacto.


### 3.4 Comparação por critério (encargo §3.1)

| Critério | **A — FKs compostas** | **B — FKs simples + validação** |
| --- | --- | --- |
| **Integridade efetiva** | empresa de **ambas** as referências garantida **no banco**; I-3…I-6 **continuam** na L2 | empresa garantida **na L2** (3 pontos) + leitura sempre filtrada; I-1…I-6 na L2 |
| **Impacto em tabela existente** | **sim, obrigatório**: `ALTER` em `catalog_attribute_options` → **[STOP]** | **nenhum**: 100% `Schema::create` |
| **Custo de implementação** | 2 índices únicos novos (um em tabela quente de catálogo) + 2 FKs compostas + 4 constraints nomeadas | 3 FKs simples + ~1 método de validação em F4 (que já precisa validar alvo, conflito e precedência) |
| **Complexidade** | alta na modelagem (chave composta no ORM, relação sem suporte nativo) e **invisível** na leitura | baixa e **uniforme** com as outras 4 tabelas da F2 |
| **Manutenção** | 2 padrões de FK no mesmo agregado (M2 usa FK simples para a **mesma** tabela de opções — [R2 §9.3]) → divergência permanente | 1 padrão em todo o B1 e em todo o repositório |
| **Aderência ao repositório** | **0** FKs compostas em `migrations-core` ([CÓDIGO] 117 `foreignId(` + 5 `foreign(` = **122** declarações, **0** com `references([...])`); os 3 `unique (company_id, id)` existentes (`clients:38`, `client_groups:24`, `roles:22`) têm nome curto explícito e **não** são usados por nenhuma FK composta | **122/122** FKs no formato simples; validação com escopo de empresa já é padrão (`UpdateUserRequest:29`, `CostInsumoResolver`); nome curto explícito de constraint também já é padrão (`uq_clients_company_id`) |
| **Contrato R2** | contraria [R2 §9.2] (“apoio a FKs compostas não usado”) e altera [R2 §9.4] (M3) | **preserva** §§9.2–9.4 sem uma vírgula de mudança |
| **Prova possível na F2** | exigiria migration extra e mudaria o aceite | a F2 prova `SHOW CREATE TABLE` (colunas/índices/FKs); a prova **funcional** de isolamento já está prevista em [R2 §13.6] (T-IS-01…06) e é **da F3/F4** |
| **Risco de vazamento de dado** | menor no banco, mas a leitura continua precisando do filtro | **igual na prática**: toda leitura filtra por empresa (§3.6); uma linha corrompida por SQL manual seria **invisível** aos caminhos de leitura |
| **Veredito** | **incompatível** com as restrições desta fase | **recomendada** |

### 3.5 Veredito A × B

**B, sem ambiguidade.** Razões, em ordem de força:

1. **A exige alteração de tabela existente** — proibida pelo encargo §5 e por [R2 §9.1]. Isso acionaria a condição de **STOP** do encargo §6 *se* a integridade **exigisse** A; como B atende ao requisito sem `ALTER`, **não** há STOP: há **incompatibilidade de A** a registrar (§3.6/§9.2) e alternativa viável.
2. **A contraria decisão já escrita** ([R2 §9.2]) e cria dois padrões de FK no mesmo agregado (M2 × M4 apontam para a **mesma** tabela de opções).
3. **A não resolve a invariante mais forte** (I-3) — logo **não elimina** a validação de L2, apenas acrescenta DDL a ela.
4. **B é o padrão do produto** (122/122 FKs simples; `Rule::exists(...)->where('company_id')`; `forCompany`; resolvedor em lote com `where company_id`).

### 3.6 Por que índices por `company_id` **não** resolvem o isolamento (e o que resolve)

Um índice é **estrutura de acesso**, não regra: acelera `WHERE company_id = ?` e **não impede** que exista linha apontando para registro de outra empresa. O isolamento efetivo vem de **três** mecanismos, todos já vigentes no projeto:

| Mecanismo | O que impede | Evidência |
| --- | --- | --- |
| `company_id` **NOT NULL** + FKs de existência | linha **sem** empresa ou apontando para id inexistente | schema §2.2 |
| **Toda** leitura com escopo de empresa (`forCompany` / `where('company_id', …)`) | que uma linha eventualmente corrompida **participe** de cálculo, listagem ou resposta | [R2 §8.6]; `TechnicalSheetCostInsumoResolver:57/65/73` |
| Validação transacional de escrita + resposta uniforme | que a escrita **crie** a linha cruzada — e que a recusa **revele** existência alheia | [R2 §8.1/§4.13.1] |

**Defesa em profundidade recomendada (barata, fora do schema):**

| Medida | Fase | Natureza |
| --- | --- | --- |
| `SHOW CREATE TABLE` congelando colunas/índices/FKs no relatório da F2 | F2 | prova documental (já prevista: F2-01 V-01…V-03) |
| Teste de arquitetura: nenhuma query da M4 sem `company_id` | F4 | teste (padrão já usado: `CoreContractStructureTest` lê fontes e afere invariantes) |
| Consulta de **auditoria** de inconsistência (`M4.company_id <> regra.company_id OR <> opção.company_id`) — leitura, sem tabela nova | F4/F7 | observabilidade; **não** é pré-requisito |
| T-IS-05 de [R2 §13.6] (regra/alvo de outra empresa ⇒ recusa) estendido ao conjunto de opções | F4 | prova funcional |


---

## 4. Política de exclusão recomendada (encargo §3.3)

### 4.1 Fato decisivo: o catálogo **apaga opções fisicamente**

| Evidência | O que mostra |
| --- | --- |
| [CÓDIGO] `CatalogItemService.php:118` (`create`) e `:172` (`update`) | **toda** criação/edição de item sincroniza características e opções |
| [CÓDIGO] `CatalogItemService.php:463` | atributos removidos do payload são **apagados** (`CatalogItemAttribute::query()->…->delete()`) |
| [CÓDIGO] `CatalogItemService.php:524` | opções removidas/trocadas de valor são **apagadas** (`CatalogAttributeOption::query()->…->delete()`) |
| [CÓDIGO] `…140300_create_catalog_attribute_options_table.php:22-24` | a opção tem `cascadeOnDelete` para o atributo → apagar o atributo **cascateia** para as opções |
| [CÓDIGO] idem `:19-37` | **não** existe `status`, `is_active` nem `deleted_at` → **não há** inativação lógica de opção |
| [CÓDIGO] `CatalogItemService.php:27` (docblock) | o módulo declara “preservando ids existentes (histórico e **referências futuras**)” — a intenção existe, a garantia **não**: a remoção **física** acontece quando o valor sai do payload |

**Consequência direta:** uma FK `restrictOnDelete` da M4 para a opção transforma “remover uma opção usada por uma regra” em **`SQLSTATE 23000` (erro 1451)**, isto é, **500** na edição do item de catálogo — um fluxo de **outro módulo**, hoje verde. Isso **não** é motivo para escolher `cascade`; é motivo para escolher `restrict` **com uma dependência explícita** (§4.6).

### 4.2 Matriz de alternativas para `catalog_attribute_option_id`

| Política | Efeito quando a opção é removida do catálogo | Veredito |
| --- | --- | --- |
| **`restrictOnDelete`** (recomendada) | a remoção **falha** → a regra **não** muda sozinha. O erro é **visível** (fail-closed), porém **cru** (500) até existir a guarda de §4.6 | ✔ **recomendada** — coerente com [R2 §4.6] “conflito explícito, nunca silencioso” |
| `cascadeOnDelete` | a remoção **passa** e o conjunto da regra **encolhe em silêncio**; a regra pode deixar de se aplicar e **mudar o custo** de um item sem aviso nem trilha; pode ainda deixar o conjunto **vazio** (violando I-5) | ✘ rejeitada — é o “último vence silencioso” que `D-B1-05` proíbe |
| `nullOnDelete` + coluna nullable | a remoção passa e a linha fica **sem opção** (lixo semântico); o `unique` passaria a admitir N linhas nulas; “escolha ∈ conjunto” perde sentido | ✘ rejeitada — schema mentiroso, e contaminaria I-1/I-2 |
| Sem FK (só validação) | a opção pode ser apagada e o id fica **pendurado**, invisível e silencioso | ✘ rejeitada — pior que `cascade` |
| **`restrict` + guarda de aplicação** (alvo) | a remoção falha com **422 legível** (“esta opção é usada por regra do item X”) | ✔ **alvo** — exige alteração em `CatalogItemService` (§4.6, **fora** da F2) |

### 4.3 Matriz de alternativas para `item_cost_effect_rule_id`

| Política | Efeito | Veredito |
| --- | --- | --- |
| **`cascadeOnDelete`** (recomendada) | apagar a regra apaga o seu conjunto — o conjunto **não existe** sem a regra (é apoio, como o M2 sob a configuração, já `cascade` — [R2 §9.3]) | ✔ **recomendada** |
| `restrictOnDelete` | apagar a regra exigiria apagar o conjunto antes; como [R2 §5.6] **não expõe `DELETE`** de regra (“sem `DELETE` — inativação”), a política só seria exercida em limpeza manual | ~ aceitável, mas cria dependência de ordem em scripts |
| `nullOnDelete` | proibido na prática: `item_cost_effect_rule_id` é **NOT NULL** (linha órfã não teria significado) | ✘ |

**Por que `cascade` aqui não destrói histórico:** o snapshot ([R2 §6.2]) guarda `applied_rules` em **JSON** (`[{id, code, name, precedence}]`) e os insumos/custos congelados — **não** há FK do snapshot para a M4. Apagar a regra remove a M4 e **preserva** o snapshot (§4.5).


### 4.4 Exclusão de empresa

| Fato | Evidência | Consequência |
| --- | --- | --- |
| `companies` tem `softDeletes()` | [CÓDIGO] `2026_04_22_160000_create_companies_table.php:22` | a exclusão de empresa **não** é física no fluxo do produto → a cadeia de cascata da empresa **não** é exercida rotineiramente |
| Não existe rota de exclusão de empresa | [CÓDIGO] `CompanyController` só tem `destroyDocument` (`:647`); `Route::delete` do Cpanel só existe para `group-templates` e `documents` | idem |
| `company_id` de `catalog_attribute_options` é `cascadeOnDelete` | [CÓDIGO] `:21` | se a empresa fosse apagada fisicamente, as opções cairiam por cascata |

**`company_id` da M4 = `cascadeOnDelete`**, igual às outras quatro tabelas da F2 (F2-01 §2.7) e à convenção do produto. **Risco teórico documentado (R-05, §7):** numa hipotética `DELETE FROM companies` física, a M4 seria atingida por **dois** caminhos (direto: `company_id`; indireto: opções via cascata do catálogo) e o `restrict` da opção poderia fazer a instrução falhar conforme a ordem de aplicação das ações referenciais — o MySQL **não garante** ordem entre cascatas independentes. Como a empresa é **soft-deleted** e não há rota de exclusão, o risco é **não material**; fica registrado para o dia em que houver purga física de tenant.

### 4.5 Snapshots históricos — consequências, sem alterar a política

| Cenário | Efeito sobre o histórico | Situação |
| --- | --- | --- |
| Regra **inativada** (`is_active = false`, [R2 §5.6]) | nada é apagado; o conjunto permanece; snapshots intactos | ✔ seguro |
| Regra apagada fisicamente (fora da API, ou limpeza) | M4 cai por **cascade**; o snapshot **preserva** `applied_rules` (JSON) e os custos congelados | ✔ histórico **não** é destruído |
| Opção removida do catálogo | sob `restrict`: **impedido**; sob `cascade`: o conjunto encolhe e o snapshot **não** registra a mudança | ✘ → por isso `restrict` |
| **Lacuna real encontrada** | o snapshot de [R2 §6.2] registra **quais regras** foram aplicadas, mas **não** qual **conjunto de opções** cada regra cobria → não é possível reconstruir *por que* a regra aplicou (ou deixou de aplicar) | **dependência de F5** (§7, DD-02) |

**[RECOMENDAÇÃO — fora do escopo desta decisão, registrada para F5/`D-B1-10`]** o registro de regras do snapshot deve incluir a **condição efetiva** de cada regra aplicada (por exemplo `applied_rules[].condition = {type, attribute_id, option_ids[]}`). Isso **não** muda a M4 nem o schema; muda o **conteúdo do JSON** do snapshot — território da **F5** e da decisão **`D-B1-10`**, hoje **PENDENTE**. Esta decisão **não** altera a política de snapshots, conforme o encargo §3.3.

### 4.6 Dependência obrigatória criada pela política `restrict` (DD-01)

| Item | Descrição |
| --- | --- |
| **O que falta** | uma guarda em `CatalogItemService::syncOptions` (`:470`) e `syncAttributes` (`:381`) que **recuse** remover opção (ou atributo cujas opções) usada por regra da mesma empresa, com `422` legível em vez de `SQLSTATE 23000` |
| **Onde** | `backend/app/Modules/Commercial/Services/CatalogItemService.php` — arquivo **existente**, de **outro** escopo (GRAF-COM-02) |
| **Query que a guarda usa** | `item_cost_effect_rule_options` por `index (company_id, catalog_attribute_option_id)` — **este** é o consumidor que justifica o índice proposto (§2.3) |
| **Quando é obrigatória** | **antes** de a F4 permitir a primeira regra `attribute_option_in` em produção. Na F2 a tabela nasce **vazia** → o risco é **latente**, não ativo |
| **Por que não se implementa agora** | alterar `CatalogItemService` na F2 violaria “F2 100% aditiva” (F2-01 §1.3/§2.0) e anteciparia comportamento de F3/F4 (encargo §5/§6) |
| **Comportamento até lá** | **fail-closed**: a remoção de opção usada falha (erro de banco, 500). É feio, **não** é silencioso — e essa é a escolha deliberada |
| **Alternativa, se o Gerente não quiser a guarda** | trocar a política para `cascade` na opção e aceitar o encolhimento silencioso (§4.2, rejeitada tecnicamente) **ou** declarar `attribute_option_in` desabilitado no B1 (como `add_stage` sob `D-B1-11`) |


---

## 5. Decisão recomendada sobre o quinto model (encargo §3.4)

### 5.1 Recomendação: **sim** — `ItemCostEffectRuleOption` entra na F2

| Item | Definição recomendada |
| --- | --- |
| Arquivo | `backend/app/Modules/Commercial/Models/ItemCostEffectRuleOption.php` (**não criado nesta rodada**) |
| Classe | `ItemCostEffectRuleOption extends Model` |
| `$fillable` | `['company_id', 'item_cost_effect_rule_id', 'catalog_attribute_option_id']` |
| `casts()` | **não necessário** (só chaves estrangeiras e timestamps) — omitido, evitando método vazio |
| Relações | `rule(): BelongsTo` → `ItemCostEffectRule` (`item_cost_effect_rule_id`); `option(): BelongsTo` → `CatalogAttributeOption` (`catalog_attribute_option_id`) |
| Escopo | `scopeForCompany(Builder $query, int $companyId): Builder` — escopo **próprio**, no formato de `CatalogItem` (`:88-91`); o trait `BelongsToCompany` existe e é usado por **0** models (fato herdado do B0) |
| Auditoria | **sem** `TracksUserAudit` (não há `created_by`/`updated_by` na M4 — §2.2) |
| Soft deletes | **sem** |
| Relação inversa | `ItemCostEffectRule::options(): HasMany` ordenada por `id` — **incluída** ao criar o model da M3 (também previsto na F2), sem alterar o schema da M3 |

**Justificativa (4 razões):**

1. **A F2 declara “models” como entrega** ([R2 §10] linha da F2: “Migrations M1-M5, models, presenters, factories”). Entregar 4 de 5 deixa a **única** tabela do bloco sem representação — a assimetria que a F2-01 chamou de **L-02**.
2. **A F4 escreveria SQL cru sem ele.** Sem model, o validador/serviço de regras usaria `DB::table('item_cost_effect_rule_options')`, perdendo `$fillable`, cast e o ponto único onde pendurar `scopeForCompany` — contra o padrão dos services do módulo ([CÓDIGO] `CatalogItemService` só usa models do módulo).
3. **Custo real:** 1 arquivo de ~35 linhas, **zero** migration, **zero** rota, **zero** tempo de execução. Não é código morto: a F4 é a fase imediatamente seguinte e **só** existe para escrever regras — que é a única coisa que a M4 serve.
4. **Fecha L-02 e L-13** numa única linha de [R2 §10.1], sem tocar em M1/M2/M3/M5.

### 5.2 Alternativa aceitável (sem retrabalho)

Criar o model na **F4**. Impacto: **nenhum** de migration (a tabela já existe), apenas adiar 1 arquivo. O preço é a F2 fechar com uma tabela órfã e a F4 ganhar um arquivo de persistência (mistura de fases). **Se o Gerente preferir o escopo mínimo, esta é a alternativa registrada.**

### 5.3 Consequência de **não** criar (e não adiar)

Se a M4 ficar **sem model e sem previsão**, a lacuna L-02 permanece aberta **indefinidamente** e a F4 terá de decidir sozinha — repetindo exatamente o problema que esta rodada resolve.

---

## 6. Impactos sobre M1, M2, M3 e M5 (encargo §6)

| Tabela | Impacto do contrato proposto | Mudou algo? |
| --- | --- | --- |
| **M1** `quote_item_configurations` | **nenhum**. A M4 não referencia configuração (o conjunto é da **regra**, e a regra é escopada por `(company_id, catalog_item_id, technical_sheet_version_id)` — [R2 §5.6]). O `unique (company_id, id)` da M1 continua **sem uso** e a pendência **F2-D04** (criar ou não) permanece **independente** | **não** |
| **M2** `quote_item_configuration_choices` | **nenhum no schema**; ganha **coerência**: as duas tabelas apontam para `catalog_attribute_options` com FK **simples**, agora com o mesmo padrão (B). Se A fosse aprovada, M2 e M4 ficariam com padrões diferentes para a **mesma** tabela referenciada (razão adicional contra A) | **não** |
| **M3** `item_cost_effect_rules` | **nenhuma coluna nova** e **nenhum índice novo** (sob B — sob A seria preciso `unique (company_id, id)`, §3.1 A-2). Acrescenta-se **apenas**: (a) a relação `options()` no model; (b) **validações de L2** em F4 já previstas por [R2 §8.2] item 12; (c) a obrigação nova de **revalidar o conjunto** ao copiar regras entre versões ([R2 §5.6]) — as opções são do **catálogo**, não da versão, logo **não** precisam ser recriadas na cópia, apenas revalidadas quanto a empresa/atributo | **não** (schema) |
| **M5** `quote_item_cost_snapshots` | **nenhum no schema**. Duas consequências de **conteúdo**: (a) `applied_rules` (JSON) por si só **não permite** reconstruir a condição `attribute_option_in` → **dependência DD-02** para F5/`D-B1-10` (§4.5); (b) `cascade` na regra **não** apaga snapshot (não há FK) — o histórico é preservado | **não** |

**Impacto agregado na F2:** continua com **5 migrations** (inalterado), passa a **5 models** (era 4 — §5), **0** arquivos existentes alterados (inalterado) e **0** migrations corretivas. O item **B-2** da F2-01 fica **fechado** por esta decisão; **B-1** (gate de autorização, [R2 §10.3]) **permanece** e não é tratado aqui.


---

## 7. Riscos residuais e dependências (encargo §7)

### 7.1 Riscos

| ID | Risco | Probab. | Impacto | Mitigação / estado |
| --- | --- | --- | --- | --- |
| **R-01** | Escrita da M4 (F4) aceitar opção de outra empresa por **falta de validação** (o banco não impede sob B) | baixa | **alto** (isolamento) | §3.3 ponto 2 + teste de arquitetura (§3.6) + T-IS-05 estendido |
| **R-02** | Linha cruzada criada por SQL manual/script futuro ficar **invisível** na leitura (o que é bom) mas nunca ser **detectada** | média | baixo | consulta de auditoria (§3.6) em F4/F7 |
| **R-03** | Conjunto de opções sem coerência com o **atributo** da regra (I-3) por validação incompleta em F4 | média | médio (regra aplica em casos errados) | I-3 explícita no texto normativo (§8) + teste T-M4-04 (§8.4) |
| **R-04** | `restrict` + remoção física de opção no catálogo ⇒ **500** na edição do item (fail-closed) | **alta** (quando houver regra) | médio (UX) | **DD-01** (§4.6) obrigatória antes da F4 |
| **R-05** | Hipótese teórica: purga **física** de empresa com `cascade` (M4) × `restrict` (opção) → falha dependente da ordem de cascatas do InnoDB | **muito baixa** (`companies` é soft-delete, sem rota de exclusão) | médio | registrado; revisar se houver purga de tenant |
| **R-06** | Nomes automáticos de constraint > 64 caracteres quebrarem a migration | **baixa** (medido e documentado — §2.3) | baixo | nomes explícitos **obrigatórios** (C-01) |
| **R-07** | Snapshot não registrar o conjunto de opções ⇒ auditoria histórica incompleta | média | médio | **DD-02** (F5/`D-B1-10`, pendente) |
| **R-08** | O quinto model ser criado e ficar “morto” se a F4 mudar de rumo | baixa | baixo | §5.1 (é o objeto da F4 por definição; alternativa §5.2) |

### 7.2 Dependências (fora desta decisão)

| ID | Dependência | Dono | Bloqueia |
| --- | --- | --- | --- |
| **DD-01** | Guarda em `CatalogItemService::syncOptions`/`syncAttributes` para remoção de opção/atributo usados por regra (422 legível) | F4 (ou fase própria) | produção de regras `attribute_option_in` |
| **DD-02** | Registro da **condição efetiva** no `applied_rules` do snapshot (incluir `option_ids`) | F5 + **`D-B1-10`** (PENDENTE) | auditoria de B3 |
| **DD-03** | **B-1** da F2-01 — gate de autorização [R2 §10.3] (homologação da R2 + autorização específica da F2) | Gerente | **início da F2** |
| **DD-04** | Ratificação das **3 condições** de §9.3 | Gerente | fechar **B-2** |
| **DD-05** | **F2-D02–D07** (política `ON DELETE` das 26 FKs abertas, nulabilidade do M5, `unique (company_id, id)`, seeder, presenters/factories, `updated_at` do M5) | Gerente | escrita das outras 4 migrations |

---

## 8. Proposta de texto normativo para a arquitetura R2 (encargo §8)

> **Como usar:** os blocos abaixo são **texto pronto** para incorporação numa futura **R3** do `GRAF-COM-B1-ARQ-02.md`. **Nada foi alterado neste documento** — a R2 permanece intacta. Numeração sugerida **sem renumerar** o existente: **§9.1.1** e **§9.1.2** (novas subseções após §9.1) e **§13.11** (nova linha da matriz de testes); ajustes pontuais em §9.1, §10.1, §8.2 e §15.2.

### 8.1 Texto novo — `§9.1.1 item_cost_effect_rule_options` (M4)

```
### 9.1.1 `item_cost_effect_rule_options` (M4)

id, company_id → companies (cascade),
item_cost_effect_rule_id → item_cost_effect_rules (cascade),
catalog_attribute_option_id → catalog_attribute_options (restrict),
timestamps
unique (item_cost_effect_rule_id, catalog_attribute_option_id)
index  (company_id, catalog_attribute_option_id)

| Regra | Detalhe |
| --- | --- |
| Finalidade | apoio exclusivo da condição `attribute_option_in` (§4.5): a escolha do cliente pertence a este conjunto |
| Sem valor, sem ordem, sem dinheiro | a condição é pertinência; `position` e colunas monetárias são proibidas (§4.9) |
| Um conjunto por regra | o conjunto é o **conjunto de linhas** da regra; não existe segunda tabela de "conjunto" |
| `company_id` | obrigatório, **derivado** da regra; nunca aceito do cliente |
| Isolamento | FKs **simples** + validação transacional (§9.1.2); índices por `company_id` **não** isolam por si |
| Nomes de constraint | explícitos (MySQL 8.0: ≤ 64). Os automáticos têm 65, 74 e 89 caracteres e **quebrariam** a migration |
| Sem `created_by`/`updated_by` | a auditoria é do fato "regra alterada" (§5.6), não da linha de apoio |
| Sem `SoftDeletes` | o conjunto é substituído por substituição de linhas na mesma transação da regra |
```

### 8.2 Texto novo — `§9.1.2 Isolamento da M4 (validação obrigatória)`

```
### 9.1.2 Isolamento da M4 — validação obrigatória

O banco garante **existência** e **unicidade** do conjunto; **não** garante coerência de empresa
nem de atributo. Ao gravar o conjunto, dentro da **mesma transação** da regra:

1. a regra é carregada com escopo de empresa (`forCompany($companyId)`); fora da empresa ⇒ `404`;
2. todas as opções do payload são resolvidas **em uma consulta**, com `where company_id` e
   junção a `catalog_item_attributes` filtrando `catalog_item_id` e `catalog_item_attribute_id`
   da regra;
3. opção inexistente, de outra empresa ou de outro atributo/item ⇒ `422
   configuration.rule_condition_invalid`, com corpo **idêntico** nos três casos (§4.13.1);
4. `condition_type = attribute_option_in` exige **≥ 1** opção; qualquer outro `condition_type`
   proíbe linhas no conjunto;
5. `company_id` gravado é sempre o da regra (§9.1.1).

Nenhum código de erro novo é criado: reusa-se `configuration.rule_condition_invalid`
(§8.2 item 12) e `configuration.not_found` (§8.2 item 8).
```


### 8.3 Ajustes pontuais em seções existentes

| Seção | Ajuste proposto (uma linha cada) |
| --- | --- |
| **§9.1** | na linha do M4, substituir “apoio de `attribute_option_in`” por “apoio de `attribute_option_in` — contrato em §9.1.1” |
| **§10.1**, linha da F2 | acrescentar `Models/ItemCostEffectRuleOption.php` à lista de **criados** (fecha **L-13**) |
| **§8.2** | acrescentar, após o item 15: item **16** — “conjunto de opções com opção de outra empresa/atributo/item \| 422 \| `configuration.rule_condition_invalid`” e item **17** — “conjunto vazio com `attribute_option_in`, ou conjunto com outro `condition_type` \| 422 \| `configuration.rule_condition_invalid`” |
| **§15.2** | registrar como decisão aprovada: **`D-B1-13` — contrato da M4** (schema §9.1.1 + validação §9.1.2 + quinto model) |

### 8.4 Texto novo — `§13.11 Testes da M4`

```
### 13.11 M4 — schema e conjunto de opções

| ID | Teste | Fase | Asserção |
| --- | --- | --- | --- |
| T-M4-01 | `SHOW CREATE TABLE item_cost_effect_rule_options` | F2 | 6 colunas, PK, 1 unique, 1 index, 3 FKs com as ações de §9.1.1 |
| T-M4-02 | nomes de constraint medidos | F2 | todos ≤ 64 caracteres |
| T-M4-03 | `ON DELETE` em `information_schema.referential_constraints` | F2 | `companies` CASCADE, regra CASCADE, opção RESTRICT |
| T-M4-04 | conjunto com opção de outro atributo/item ⇒ 422 | F4 | `configuration.rule_condition_invalid` |
| T-M4-05 | conjunto com opção de outra empresa ⇒ corpo idêntico ao caso "inexistente" | F4 | §4.13.1 (comparação literal) |
| T-M4-06 | duplicar opção no payload ⇒ 422/ignorado, nunca 2 linhas | F4 | `unique` + validação |
| T-M4-07 | `attribute_option_in` sem opções ⇒ 422; conjunto com `always` ⇒ 422 | F4 | §9.1.2 item 4 |
```

### 8.5 O que a R2 **não** precisa mudar

| Seção | Por quê |
| --- | --- |
| §4.5 (vocabulário de condições) | a finalidade “escolha ∈ conjunto” continua correta |
| §5.6 (CRUD de regras) | o conjunto é payload da **regra**; nenhum endpoint novo |
| §6.2/§6.3 (snapshot e hashes) | nenhuma coluna nova; o conteúdo do JSON é **DD-02** (F5/`D-B1-10`) |
| §9.2/§9.3/§9.4/§9.5 (M1/M2/M3/M5) | a decisão **B** não toca as quatro |
| §10.3 (gate) | esta decisão não libera a F2 (**DD-03** permanece) |
| §11 (catálogo de erros) | nenhum código novo |
| §19/§20 | contagem de aceite inalterada; os 7 testes de §8.4 são **acréscimo** de fase, como T-EQ-06/T-PR-06 no F1 (a **F1-R03** registrou esse mesmo tipo de acréscimo) |

---

## 9. Parecer final

### 9.1 Recomendação consolidada

| Objeto | Decisão recomendada |
| --- | --- |
| **Schema da M4** | `id` · `company_id` (FK `companies`, cascade) · `item_cost_effect_rule_id` (FK `item_cost_effect_rules`, cascade) · `catalog_attribute_option_id` (FK `catalog_attribute_options`, **restrict**) · `timestamps()` · `unique (rule, option)` · `index (company_id, option)`, **todos com nome explícito** (§2.2–§2.4) |
| **Isolamento multiempresa** | **alternativa B** — FKs simples + validação transacional em 3 pontos + resposta uniforme (§3.3); **A recusada** por exigir `ALTER` em tabela existente (§3.5) |
| **Política de exclusão** | `cascade` na regra e em `company_id`; **`restrict` na opção** + **DD-01** (guarda no catálogo) antes da F4 (§4) |
| **Quinto model** | **sim**, `ItemCostEffectRuleOption` na F2, com `scopeForCompany` próprio e sem auditoria/soft-delete (§5) |
| **Invariantes de L2** | I-1…I-6 declaradas como **validação obrigatória** (§2.6/§8.2), **não** como schema |
| **Códigos de erro** | **nenhum novo** — reusa `configuration.rule_condition_invalid` e `configuration.not_found` |

### 9.2 Por que **não** é STOP

O encargo §6 manda interromper se a integridade multiempresa exigir **(a)** mudança incompatível com a arquitetura aprovada, **(b)** alteração de tabelas existentes ou **(c)** antecipação de serviços de F3/F4.

| Condição | Situação |
| --- | --- |
| (a) | **não** — a alternativa B preserva §§9.2–9.5 sem uma vírgula; a A é que seria incompatível |
| (b) | **não** — B é 100% `Schema::create`; a exigência de `ALTER` existe **apenas** em A, que por isso foi **recusada** |
| (c) | **não** — a guarda do catálogo (**DD-01**) e o conteúdo do `applied_rules` (**DD-02**) ficam **registrados como dependências**, não implementados |

**Registro de incompatibilidade (exigido pelo §6):** a **alternativa A não é viável** nesta fase, porque a integridade que ela promete exigiria `ALTER TABLE catalog_attribute_options` (tabela do GRAF-COM-02), proibida pelo encargo §5 e por [R2 §9.1]. Se o Gerente **exigir** integridade de empresa garantida no banco, a decisão deixa de ser “F2-D01” e passa a ser **decisão de arquitetura nova** (migration corretiva em tabela de catálogo) — e, nesse caso, o parecer muda para **BLOQUEADA**, sem que esta rodada decida por conta própria.

### 9.3 Condições de aprovação (3)

| # | Condição | Efeito se recusada |
| --- | --- | --- |
| **C-1** | Ratificar **`restrict` na opção** + **DD-01** (guarda no catálogo antes da F4), aceitando o comportamento **fail-closed** interino | a alternativa é `cascade` na opção (encolhimento silencioso) ou `attribute_option_in` desabilitado no B1 — §4.2 |
| **C-2** | Autorizar o **quinto model** `ItemCostEffectRuleOption` **na F2** (fecha L-02) — ou determinar sua criação na F4, sem impacto de migration | sem C-2, a F2 entrega 4 models para 5 tabelas |
| **C-3** | Confirmar que **I-1…I-6** são validação **de L2 (F4)** e **não** exigem mecanismo de banco (`CHECK`/trigger/evento) | se exigir banco, a decisão vira **STOP** (mecanismo inexistente no padrão do projeto) |

### 9.4 Parecer

> ## **F2-D01 APTA PARA APROVAÇÃO**
>
> **Não implementar.** Esta rodada decide o contrato e **para**. A F2 continua **bloqueada** pelo item **B-1** da F2-01 (gate de autorização [R2 §10.3], **DD-03**), que **não** foi tratado aqui por estar fora do escopo autorizado. Nada foi criado, alterado, migrado, semeado, testado, commitado ou implantado.


---

## Anexo A — Evidências verificáveis

### A.1 Descoberta (CodeGraph primeiro, conforme `AGENTS.md`)

| Comando / ferramenta | Saída |
| --- | --- |
| `codegraph_explore` “item_cost_effect_rules migration ItemCostEffectRule catalog_attribute_options CatalogAttributeOption model” | 27 símbolos / 5 arquivos; `CatalogAttributeOption` em `backend/app/Modules/Commercial/Models/CatalogAttributeOption.php:11`; **nenhum** símbolo da F2 |
| `codegraph_explore` “CatalogItemService syncAttributes syncOptions delete cascade attributes options” | `syncAttributes` `:381`, `syncOptions` `:470`, `delete()` em `:463` e `:524`, `create`/`update` `:88`/`:145` com sync em `:118`/`:172` |
| `grep -rn 'item_cost_effect' backend` | **0** linhas |

### A.2 Contrato e lacuna

| Comando | Saída |
| --- | --- |
| `grep -n 'item_cost_effect' docs/reports/GRAF-COM-B1-ARQ-02.md` | `:200`, `:773`, `:908`, `:1096`, `:1594`, `:1595`, `:1632` — **nenhuma** linha descreve colunas da M4 |
| `grep -n 'item_cost_effect_rule_options' …ARQ-02.md` | **2** linhas (`:908`, `:1595`), ambas de nome |
| `grep -n 'F2-D0' docs/reports/GRAF-COM-B1-F2-01-preparacao.md` | F2-D01 na linha **629** (“**SIM — B-2**”); L-01/L-02 nas linhas **512–513** |
| `wc -l` | F2-01 = **691** linhas; R2 = **2321** linhas |

### A.3 Tabelas referenciadas (código)

| Fato | Evidência |
| --- | --- |
| `catalog_attribute_options`: `id`, `company_id` (cascade), `catalog_item_attribute_id` (cascade), `value varchar(120)`, `position`, `timestamps`; `unique (attribute, value)`; `index (company_id, attribute)` | `backend/database/migrations-core/2026_10_20_140300_create_catalog_attribute_options_table.php:19-37` |
| `catalog_item_attributes`: `id`, `company_id` (cascade), `catalog_item_id` (cascade), `name`, `is_required`, `position`, `value_type` (`2026_10_20_150000`) | `2026_10_20_140200_create_catalog_item_attributes_table.php:19-38` |
| `companies`: `id`; `softDeletes()` na linha **22** | `2026_04_22_160000_create_companies_table.php:13-23` |
| `catalog_items`: `id`, `company_id` cascade, `unique (company_id, code)` | `2026_10_20_140100_create_catalog_items_table.php:24-48` |

### A.4 Padrão de FKs no repositório

| Comando | Saída |
| --- | --- |
| `grep -rho 'foreignId(' backend/database/migrations-core \| wc -l` | **117** |
| `grep -rho 'foreign(' backend/database/migrations-core \| wc -l` | **5** |
| `grep -rn 'references(\[' backend/database/migrations-core \| wc -l` | **0** → **nenhuma FK composta** |
| `grep -rn "'company_id', 'id'" backend/database/migrations-core` | **3** — `clients:38` (`uq_clients_company_id`), `client_groups:24` (`uq_client_groups_company_id`), `roles:22` (`uq_roles_company_id`) — todas com **nome curto explícito** e **nenhuma** usada por FK composta (`references([` = 0), logo são **precedente de C-01**, não de alternativa A |
| `grep -rn "unique(\['company_id'" …` | `materials`, `catalog_items`, `technical_sheets`, `productive_processes`, `catalog_categories`, `customers`, `material_categories`, `productive_resources` → padrão de unicidade **por empresa**, não de FK composta |

### A.5 Exclusão física de opções (decisiva para §4)

| Fato | Evidência |
| --- | --- |
| `create()`/`update()` sincronizam atributos e opções | `CatalogItemService.php:118`, `:172` |
| atributos removidos são **apagados** | `CatalogItemService.php:463` |
| opções removidas são **apagadas** | `CatalogItemService.php:524` |
| docblock: “preservando ids existentes (histórico e referências futuras)” | `CatalogItemService.php:27` |
| opção **não** tem inativação lógica | `2026_10_20_140300_create_catalog_attribute_options_table.php:19-37` |

### A.6 Medição de nomes (C-01)

Comando e saída literal em §2.3 — 10 nomes medidos; **3** automáticos acima de 64 caracteres (65, 74, 89).

### A.7 Estado do repositório

| Comando | Saída |
| --- | --- |
| `git rev-parse --abbrev-ref HEAD` / `git rev-parse --short HEAD` | `main` / `be65f6c` |
| `git status --porcelain \| wc -l` | **185** = **184** pré-existentes (`14` `M` + `170` `??`) + **1** `??` desta entrega |
| `git status --porcelain docs/reports/GRAF-COM-B1-F2-02-decisao-m4.md` | `?? docs/reports/GRAF-COM-B1-F2-02-decisao-m4.md` (único item novo) |
| `grep -rn 'item_cost_effect' backend \| wc -l` | **0** |


---

## Anexo B — Pendências abertas por esta rodada

| ID | Pendência | Precisa de | Bloqueia |
| --- | --- | --- | --- |
| **F2-D01-C1** | Ratificar `restrict` + **DD-01** (guarda no catálogo), aceitando o fail-closed interino | Gerente | regras `attribute_option_in` em produção |
| **F2-D01-C2** | Autorizar o quinto model **na F2** (ou na F4) | Gerente | fechar L-02 |
| **F2-D01-C3** | Confirmar I-1…I-6 como validação de **L2**, sem mecanismo de banco | Gerente | texto normativo §9.1.2 |
| **F2-D01-P01** | `applied_rules` do snapshot não registra o conjunto de opções (auditoria histórica incompleta) | F5 + `D-B1-10` | auditoria de B3 (**não** bloqueia F2/F4) |
| **F2-D01-P02** | Purga física de empresa × `restrict` (ordem de cascatas do InnoDB) — teórico | hipótese futura | nada hoje (`companies` é soft-delete) |
| **F2-D01-P03** | Verificação por `SHOW CREATE TABLE`/`information_schema` (T-M4-01…03) **não** executada nesta rodada | F2 (com autorização) | aceite da F2 |
| **F2-D01-P04** | **B-1** da F2-01 (autorização [R2 §10.3]) continua aberto | Gerente | **início da F2** |
| **F2-D01-P05** | **F2-D02–D07** continuam abertas (política das 26 FKs, nulabilidade do M5, `unique (company_id, id)`, seeder, presenters/factories, `updated_at` do M5) | Gerente | escrita das outras 4 migrations |

---

## Anexo C — Declaração de ausência de implementação

| Verificação | Resultado |
| --- | --- |
| Arquivos de produto criados/alterados (`backend/`, `frontend/`, `infrastructure/`) | **nenhum** |
| Migrations criadas | **nenhuma** |
| Models criados | **nenhum** (o quinto model é **recomendação**, §5) |
| Tabelas existentes alteradas | **nenhuma** |
| Migrations / seeders / testes executados | **nenhum** |
| Docker / containers / bancos | **não tocados** |
| `GRAF-COM-B1-ARQ-02.md` | **não alterado** (texto normativo proposto em §8) |
| `git add` / commit / push / deploy | **nenhum** |
| F2-D02–D07 / F2 / F3–F7 | **não iniciados** |
| Arquivo entregue | **1** — `docs/reports/GRAF-COM-B1-F2-02-decisao-m4.md` |

**Aguardando homologação do Gerente. A recomendação não foi implementada.**

