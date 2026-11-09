# GRAF-COM-B1-F2-03 — Política `ON DELETE` das FKs da F2

| Campo | Valor |
| --- | --- |
| **SPEC** | GRAF-COM-B1-F2-03 |
| **Objetivo** | Resolver **exclusivamente F2-D02** — política `ON DELETE` das FKs das cinco migrations da F2 |
| **Projeto** | Agiliza — GPROS Gráfica |
| **Natureza** | **Análise arquitetural, somente leitura** |
| **Revisão** | **R0** (4 de novembro de 2026) |
| **Skill aplicada** | `senior-fullstack-developer` |
| **Referências** | `GRAF-COM-B1-ARQ-02.md` (R2), `GRAF-COM-B1-F2-01-preparacao.md`, `GRAF-COM-B1-F2-02-decisao-m4.md`, migrations e services existentes |
| **FKs inventariadas** | **30** (M1: 5 · M2: 4 · M3: 11 · M4: 3 · M5: 7) |
| **Política já fixada antes desta rodada** | **1 FK** (M2 → configuração, `cascade`, literal na R2 §9.3) |
| **Política decidida na F2-02 (direção aprovada, pendente de ratificação)** | **3 FKs** (M4) |
| **Propostas novas desta rodada** | **26 FKs** — inclui **2 divergências** de recomendação anterior e **1 dependência nova** (§6) |
| **Veredito** | **F2-D02 APTA PARA APROVAÇÃO**, com **4 condições** (§13) |
| **Implementação** | **NÃO INICIADA.** Nenhuma migration, model, seeder, teste, rota ou arquivo de produto foi criado ou alterado |

---

## 0. Escopo, método e limites

### 0.1 O que esta rodada faz e o que não faz

| Faz | Não faz |
| --- | --- |
| Inventaria **todas** as FKs das cinco migrations (M1–M5) | Não cria migrations, models, presenters ou factories |
| Define a política `ON DELETE` de cada uma, com justificativa e consequências | Não executa `php artisan migrate`, seeders ou testes |
| Confronta as políticas com os fluxos de exclusão **já existentes** no código | Não altera tabelas existentes nem o contrato da R2 |
| Registra riscos de perda de dados e de bloqueio operacional | Não resolve F2-D03…D07 |
| Registra pontos de concorrência que a F4 precisará proteger | Não implementa locks, serviços ou testes |
| Declara o veredito de **F2-D02** | Não decide unilateralmente o que é decisão de Gerente (§12) |

### 0.2 Método de descoberta (ordem obrigatória do `AGENTS.md`)

| Ordem | Ferramenta | Consulta | Retorno usado |
| --- | --- | --- | --- |
| 1ª ação de descoberta | `codegraph_explore` | `"Commercial catalog migrations commercial_items commercial_item_options commercial_settings cost rules attribute_option_in"` | `CatalogItem`, `CatalogCategory`, `CatalogAttributeOption`, `CatalogItemController`, `UpdateCatalogItemRequest` (verbatim) |
| 2ª | `codegraph_explore` | `"TechnicalSheetService discardVersion delete version destroy TechnicalSheetVersionController destroy"` | `TechnicalSheetService::delete` (`:442-470`) e `discardVersion` (`:911-964`), `technicalSheetService.ts` |
| Complemento | leitura direta / `grep` | migrations de `migrations-core`, `CatalogItemService`, contagens de política no schema, §4.1/§4.2/§5.1–§5.6/§6.5/§9 da R2 | evidências citadas linha a linha abaixo |

**Estado do índice CodeGraph:** as consultas retornaram fonte verbatim lida do disco na própria chamada (`"re-read from disk on this call"`), sem indicativo de índice desatualizado; **não** foi necessário `codegraph sync`.

### 0.3 Ambiente preservado

`git status --porcelain` mede **185** entradas (`M` + `??`) **preexistentes** — 14 `M` de fases anteriores (incluindo `AuditLogService.php`, telas de ficha técnica, `ui-kit.css`, `superAgent*`) e 171 `??` de entregas não commitadas. Nenhuma foi tocada. Esta rodada **cria um único arquivo**: este relatório.

---

## 1. Sumário executivo

1. **São 30 FKs**, não 26: a contagem de **26** de [F2-01, L-04, `:515`] mede "26 das **27** FKs das cinco tabelas" — as 27 das M1/M2/M3/M5 menos o `cascade` já declarado na M2 — e **não inclui as 3 FKs do M4** propostas na F2-02. Total real: **27 + 3 = 30** (§2).
2. **A R2 não declara `ON DELETE` em nenhum ponto**: `grep -c 'ON DELETE'` no `GRAF-COM-B1-ARQ-02.md` = **0**. A única exceção é a palavra `(cascade)` no desenho textual da M2 (§9.3), que é o que fixa **FK-07**. Portanto **F2-D02 decide 29 das 30**.
3. **A decisão não pode ser uniforme.** O código existente apaga fisicamente **cinco** classes de registros que as novas FKs vão referenciar: etapas, vínculos de material e recursos de etapa (`sync*` da versão), variáveis, atributos e opções do catálogo (`CatalogItemService::syncAttributes`/`syncOptions`), **versões de ficha** (`discardVersion`) e **fichas** (`TechnicalSheetService::delete`). Cada uma produz consequência diferente (§3, §5).
4. **Achado principal — o grupo `technical_sheet_version_id` precisa ser dividido.** [F2-01 §2.7] recomenda `restrict` para **M1, M3 e M5** em bloco. A análise do código mostra a política **correta em M1 e M5** e **incompatível em M3**: como a R2 §5.6 **não expõe `DELETE` de regra** (só `PATCH /status`), `restrict` em `M3.technical_sheet_version_id` cria **impasse permanente** — um rascunho com regra nunca poderia ser descartado, e a ficha desse rascunho nunca poderia ser excluída, porque o descarte (`TechnicalSheetService.php:951`) e a exclusão da ficha (`:457`) são **físicos**. **Proposta: `cascade` em M3, `restrict` em M1 e M5** (§6.1).
5. **Segundo achado — `restrict` nos alvos da regra (`target_stage_id`, `target_material_link_id`) é a única política compatível com a decisão aprovada `D-B1-04`** ("bloqueio de referências removidas ou substituídas"; §4.1 da R2: "`422 configuration.rule_target_missing` — nunca *ignora a regra*"): `cascade` apagaria a regra em silêncio e `set null` disfarçaria o alvo removido de "sem alvo". Em contrapartida, essa combinação (`cascade` na versão + `restrict` nos alvos) **cria risco de ordem de cascata do InnoDB** no descarte da versão — registrado como **DD-03**, obrigatório **antes da F4** (§11.2, R-01).
6. **Terceiro achado — `M2.catalog_item_attribute_id` colide com uma observação da R2.** §4.2 da R2 afirma "escolha órfã não ocorre (`cascade`)". A invariante (*não existe escolha órfã*) é **preservada** por `restrict`, mas o **mecanismo** muda. Não é contradição material (a R2 não declara política), mas é **divergência textual** que precisa de ratificação (§6.2, C-3).
7. **Não há STOP.** Toda política tem evidência suficiente; nenhuma exige `ALTER TABLE` em tabela existente (todas as 30 FKs vivem nas tabelas **novas**); nenhuma destrói snapshot; a M4 é preservada exatamente como decidida na F2-02.


---

## 2. Inventário completo das FKs (30)

**Legenda.** `Nul.` = nulabilidade **atual** do contrato — a nulabilidade **final** é **F2-D03**, fora desta rodada. `R2` = política declarada na arquitetura (`—` = ausente). `Aprov.` = origem da política: **`R2`** (literal no contrato) · **`F2-02`** (direção aprovada para o M4) · **`CONV`** (convenção consolidada do schema) · **`NOVA`** (proposta desta rodada).

### 2.1 M1 — `quote_item_configurations` (5 FKs)

| # | Coluna | Alvo | Nul. | R2 | Proposta | Aprov. |
| --- | --- | --- | --- | --- | --- | --- |
| **FK-01** | `company_id` | `companies.id` | NOT NULL | — | **`cascade`** | CONV |
| **FK-02** | `catalog_item_id` | `catalog_items.id` | NOT NULL | — | **`restrict`** | NOVA |
| **FK-03** | `technical_sheet_version_id` | `technical_sheet_versions.id` | NOT NULL | — | **`restrict`** | NOVA |
| **FK-04** | `created_by` | `users.id` | não declarado → F2-D03 | — | **`set null`** (exige `nullable`) | CONV |
| **FK-05** | `updated_by` | `users.id` | não declarado → F2-D03 | — | **`set null`** (exige `nullable`) | CONV |

### 2.2 M2 — `quote_item_configuration_choices` (4 FKs)

| # | Coluna | Alvo | Nul. | R2 | Proposta | Aprov. |
| --- | --- | --- | --- | --- | --- | --- |
| **FK-06** | `company_id` | `companies.id` | NOT NULL (F2-D03) | — | **`cascade`** | CONV |
| **FK-07** | `quote_item_configuration_id` | `quote_item_configurations.id` | NOT NULL | **`cascade`** (§9.3, literal) | **`cascade`** | **R2** |
| **FK-08** | `catalog_item_attribute_id` | `catalog_item_attributes.id` | NOT NULL | — | **`restrict`** | NOVA (divergência §6.2) |
| **FK-09** | `catalog_attribute_option_id` | `catalog_attribute_options.id` | **sim** (§9.3) | — | **`restrict`** | NOVA |

### 2.3 M3 — `item_cost_effect_rules` (11 FKs)

| # | Coluna | Alvo | Nul. | R2 | Proposta | Aprov. |
| --- | --- | --- | --- | --- | --- | --- |
| **FK-10** | `company_id` | `companies.id` | NOT NULL | — | **`cascade`** | CONV |
| **FK-11** | `catalog_item_id` | `catalog_items.id` | NOT NULL | — | **`restrict`** | NOVA |
| **FK-12** | `technical_sheet_version_id` | `technical_sheet_versions.id` | NOT NULL | — | **`cascade`** | **NOVA (divergência §6.1)** |
| **FK-13** | `catalog_item_attribute_id` | `catalog_item_attributes.id` | **sim** | — | **`restrict`** | NOVA (divergência §6.2) |
| **FK-14** | `compare_option_id` | `catalog_attribute_options.id` | **sim** | — | **`restrict`** | NOVA |
| **FK-15** | `target_stage_id` | `technical_sheet_stages.id` | **sim** | — | **`restrict`** | NOVA (+ DD-03) |
| **FK-16** | `target_material_link_id` | `technical_sheet_stage_materials.id` | **sim** | — | **`restrict`** | NOVA (+ DD-03) |
| **FK-17** | `value_material_id` | `materials.id` | **sim** | — | **`restrict`** | NOVA |
| **FK-18** | `value_resource_id` | `productive_resources.id` | **sim** | — | **`restrict`** | NOVA |
| **FK-19** | `created_by` | `users.id` | não declarado | — | **`set null`** (exige `nullable`) | CONV |
| **FK-20** | `updated_by` | `users.id` | não declarado | — | **`set null`** (exige `nullable`) | CONV |

### 2.4 M4 — `item_cost_effect_rule_options` (3 FKs — estrutura da F2-02)

| # | Coluna | Alvo | Nul. | R2 | Proposta | Aprov. |
| --- | --- | --- | --- | --- | --- | --- |
| **FK-21** | `company_id` | `companies.id` | NOT NULL | ausente | **`cascade`** | **F2-02** |
| **FK-22** | `item_cost_effect_rule_id` | `item_cost_effect_rules.id` | NOT NULL | ausente | **`cascade`** | **F2-02** |
| **FK-23** | `catalog_attribute_option_id` | `catalog_attribute_options.id` | NOT NULL | ausente | **`restrict`** (+ DD-01) | **F2-02** |

### 2.5 M5 — `quote_item_cost_snapshots` (7 FKs)

| # | Coluna | Alvo | Nul. | R2 | Proposta | Aprov. |
| --- | --- | --- | --- | --- | --- | --- |
| **FK-24** | `company_id` | `companies.id` | NOT NULL | — | **`cascade`** | CONV |
| **FK-25** | `quote_item_configuration_id` | `quote_item_configurations.id` | não declarado | — | **`restrict`** | NOVA |
| **FK-26** | `catalog_item_id` | `catalog_items.id` | não declarado | — | **`restrict`** | NOVA |
| **FK-27** | `technical_sheet_id` | `technical_sheets.id` | não declarado | — | **`restrict`** | NOVA |
| **FK-28** | `technical_sheet_version_id` | `technical_sheet_versions.id` | não declarado | — | **`restrict`** | NOVA |
| **FK-29** | `created_by` | `users.id` | não declarado | — | **`set null`** (exige `nullable`) | CONV |
| **FK-30** | `supersedes_id` | `quote_item_cost_snapshots.id` | **sim** | — | **`set null`** | CONV |

### 2.6 Fechamento da contagem

| Política | FKs | IDs | Total |
| --- | --- | --- | --- |
| `cascade` | 8 | FK-01, FK-06, FK-07, FK-10, FK-12, FK-21, FK-22, FK-24 | **8** |
| `restrict` | 16 | FK-02, FK-03, FK-08, FK-09, FK-11, FK-13, FK-14, FK-15, FK-16, FK-17, FK-18, FK-23, FK-25, FK-26, FK-27, FK-28 | **16** |
| `set null` | 6 | FK-04, FK-05, FK-19, FK-20, FK-29, FK-30 | **6** |
| **Soma** | | | **30** |

**Conferência por tabela:** M1 = 5 (1 `cascade` + 2 `restrict` + 2 `set null`) · M2 = 4 (2 `cascade` + 2 `restrict`) · M3 = 11 (2 `cascade` + 7 `restrict` + 2 `set null`) · M4 = 3 (2 `cascade` + 1 `restrict`) · M5 = 7 (1 `cascade` + 4 `restrict` + 2 `set null`). **Nenhuma FK fica sem política** — condição de aceite do encargo §6.

**Nota de nomenclatura (constraint C-02, complementar à C-01 da F2-01).** Além dos **8 nomes de índice** acima de 64 caracteres medidos em [F2-01 §2.0], **três nomes automáticos de FK da M2 estouram o limite de identificador do MySQL 8.0 (64)**: `quote_item_configuration_choices` (32) + `_quote_item_configuration_id` (27) + `_foreign` (8) = **68**; `…_catalog_attribute_option_id_foreign` = **68**; `…_catalog_item_attribute_id_foreign` = **66**. As demais 27 cabem (maior: M1 `…_technical_sheet_version_id_foreign` = **60**; M5 = **60**). ⇒ **nome explícito obrigatório em FK-07, FK-08 e FK-09**, como a F2-02 já fez na M4 (`item_cost_effect_rule_options_option_foreign`, 44 caracteres).

---

## 3. Fatos do código que governam a decisão

A política `ON DELETE` não é uma preferência de estilo: ela só tem efeito quando **algo apaga fisicamente** a linha referenciada. O levantamento abaixo distingue, para cada tabela-alvo, se o produto a **apaga fisicamente** ou **apenas logicamente** (`SoftDeletes`). Essa distinção decide se uma política `restrict` é **ativa** (pode bloquear) ou **inerte** (proteção latente).

### 3.1 Tabelas-alvo — física × lógica

| Tabela-alvo | Exclusão no produto | Evidência | Consequência para a política |
| --- | --- | --- | --- |
| `companies` | **lógica** (`SoftDeletes`) | [CÓDIGO] `2026_04_22_160000_create_companies_table.php:22`; sem rota de exclusão de empresa (`Route::delete` de Cpanel só para `group-templates` e `documents`, cf. F2-02 §4.4) | `cascade` da empresa é **latente** |
| `users` | não há exclusão física no fluxo; contrato admite `set null` | convenção: **37** `nullOnDelete` em `migrations-core` | `set null` é a política natural |
| `catalog_items` | **lógica** | [CÓDIGO] `app/Modules/Commercial/Models/CatalogItem.php:22` (`use SoftDeletes`) | `restrict` **inerte** (proteção) |
| `catalog_item_attributes` | **física** | [CÓDIGO] `CatalogItemService.php:460-463` (`->delete()` no `sync`); model **sem** `SoftDeletes` | `restrict` **ativa** → pode bloquear o editor de catálogo |
| `catalog_attribute_options` | **física** | [CÓDIGO] `CatalogItemService.php:520-524`; model **sem** `SoftDeletes` | `restrict` **ativa** → idem |
| `materials` / `material_categories` | **lógica** | [CÓDIGO] `Material.php:23`, `MaterialCategory.php:22` | `restrict` **inerte** |
| `productive_resources` | **lógica** | [CÓDIGO] `ProductiveResource.php:35` | `restrict` **inerte** |
| `technical_sheets` | **lógica** | [CÓDIGO] `TechnicalSheet.php:25` + `2026_10_21_100000_create_technical_sheets_table.php:42` (`softDeletes()`); `TechnicalSheetService::delete()` (`:457`) chama `$sheet->delete()` após recusar ficha com versão já ativada (`:449-455`) | `restrict` **inerte** |
| `technical_sheet_versions` | **física** | [CÓDIGO] `TechnicalSheetService::discardVersion` (`:951` `$version->delete()`), com `lockForUpdate` na ficha (`:922`) e recusa de descartar a única versão (`:935-942`); model **sem** `SoftDeletes` | qualquer política é **ativa** |
| `technical_sheet_stages` | **física** | [CÓDIGO] `TechnicalSheetService.php:1185-1188` (`whereIn(...)->delete()` no `syncStages`) | `restrict` **ativa** |
| `technical_sheet_stage_materials` | **física** | [CÓDIGO] `TechnicalSheetService.php:1541-1545` | `restrict` **ativa** |
| `technical_sheet_stage_resources` | **física** | [CÓDIGO] `TechnicalSheetService.php:1349-1352` | — |
| `quote_item_configurations` | **inexistente** | R2 §5.1 ("Sem `DELETE` — encerramento é `PATCH …/status` ou `discard`") e §5.2 (nenhuma rota `DELETE`) | `restrict` e `cascade` **inertes** |
| `item_cost_effect_rules` | **inexistente** | R2 §5.6 ("Sem `DELETE` — inativação") | `restrict` nos alvos é **ativa** (a regra existe) |

### 3.2 Convenção consolidada do schema (medida)

| Medida | Valor | Como foi medida |
| --- | --- | --- |
| `cascadeOnDelete()` em `migrations-core` | **47** (31 arquivos) | `grep -rc` agregado |
| `restrictOnDelete()` | **9** | idem |
| `nullOnDelete()` | **37** | idem |

**Leitura:** o corpus é **`cascade`-majoritário**, mas as nove ocorrências de `restrict` são precisamente as que protegem **referências de negócio entre módulos** — exatamente o padrão que as novas FKs repetem:

| Precedente | FK | Evidência |
| --- | --- | --- |
| Item de catálogo → categoria | `restrictOnDelete` | `2026_10_20_140100_create_catalog_items_table.php:29-31` |
| Etapa → operação produtiva | `restrictOnDelete` | `2026_10_21_100200_create_technical_sheet_stages_table.php:34-35` |
| Recurso de etapa → recurso produtivo | `restrictOnDelete` | `2026_10_21_100300_create_technical_sheet_stage_resources_table.php:27-29` |
| Vínculo de material → material | `restrictOnDelete` | `2026_10_21_100400_create_technical_sheet_stage_materials_table.php:32-33` |
| **Variável da ficha → atributo do catálogo** | `nullable` + **`restrictOnDelete`** | `2026_10_21_100500_create_technical_sheet_variables_table.php:31-34` |
| Versão → versão de origem | `nullable` + `nullOnDelete` | `2026_10_21_100100_create_technical_sheet_versions_table.php:43-46` |

**Precedente decisivo (FK transfronteiriça com atributo do catálogo):** `technical_sheet_variables.catalog_item_attribute_id` já é, desde a 04.B, **`nullable` + `restrict`** — e o `CatalogItemService` **não** tem guarda (`grep 'technical_sheet_variables\|attribute'` no service não retorna nenhuma checagem de referência). Ou seja: **remover um atributo usado por variável de ficha já falha com erro de banco hoje**, comportamento aceito e entregue. `restrict` em FK-08/FK-13 **reproduz o precedente**, não inaugura um comportamento novo.

---

## 4. Matriz consolidada — efeito **hoje** × efeito **depois da F4**

| Grupo | FKs | Política | Efeito **hoje** (F2, tabelas vazias) | Efeito **depois** (F3/F4 em uso) |
| --- | --- | --- | --- | --- |
| Empresa | 01, 06, 10, 21, 24 | `cascade` | nenhum (empresa é soft-deleted) | nenhum; só em purga física de tenant |
| Pai da configuração | 07 | `cascade` (R2) | nenhum | apagar a configuração (se um dia houver `DELETE`) leva as escolhas — é o que a R2 §9.3 fixa |
| Configuração vista pelo snapshot | 25 | `restrict` | nenhum | `DELETE` de configuração é **bloqueado** se houver snapshot — histórico preservado |
| Item de catálogo | 02, 11, 26 | `restrict` | nenhum | **nunca bloqueia** na prática (item é soft-deleted) → proteção latente |
| Atributo do catálogo | 08, 13 | `restrict` | nenhum | **bloqueia** a remoção de atributo usado, com erro de banco até a guarda existir (DD-01) |
| Opção do catálogo | 09, 14, 23 | `restrict` | nenhum | **bloqueia** a remoção de opção usada (DD-01, já exigida pela F2-02) |
| Versão da ficha | 03 | `restrict` | nenhum | **inerte**: a versão de uma configuração é a **ativa**, e versão ativada nunca é descartada (`:931-933`) |
| Versão da ficha (regra) | 12 | **`cascade`** | nenhum | descartar rascunho leva as regras dele — **sem impasse** (§6.1) |
| Versão da ficha (histórico) | 28 | `restrict` | nenhum | **inerte**: snapshot só existe para versão ativa |
| Alvo da regra | 15, 16 | `restrict` | nenhum | **bloqueia** a remoção de etapa/vínculo alvo (D-B1-04) — exige guarda + ordem (DD-03) |
| Material / recurso valorado | 17, 18 | `restrict` | nenhum | **inerte** (ambos soft-deleted) |
| Ficha no snapshot | 27 | `restrict` | nenhum | **inerte**: ficha com versão ativada não é excluída |
| Autoria | 04, 05, 19, 20, 29 | `set null` | nenhum | perda de autoria só em purga de usuário — convenção de 37 casos |
| Correção de snapshot | 30 | `set null` | nenhum | apagar um snapshot antigo desliga a cadeia (`supersedes_id` = `null`), sem apagar o sucessor |

**Regra de bolso que emerge da matriz:** `restrict` só tem valor onde a linha-alvo é apagada **fisicamente** (§3.1). Nas outras, ele é **proteção latente e gratuita** — não bloqueia nada hoje e impede perda acidental se o produto mudar de estratégia de exclusão. As **únicas** políticas com efeito bloqueante real são: **FK-08, FK-09, FK-13, FK-14, FK-15, FK-16, FK-23** — e todas as sete exigem guarda de domínio **antes da F4** (§11).

---

## 5. Justificativa por grupo

### 5.1 `company_id` — `cascade` (FK-01, 06, 10, 21, 24)

| Aspecto | Análise |
| --- | --- |
| Convenção | `company_id` é a coluna de isolamento multiempresa; nas tabelas equivalentes é sempre `cascade` (F2-02 §4.4). Divergir criaria a única tabela do produto com `restrict` na empresa |
| Risco | **R-04**: numa purga física de tenant (`DELETE FROM companies`), M1–M5 são atingidas por caminho **direto** (`company_id`) e **indireto** (catálogo; versões). O MySQL **não garante** ordem entre cascatas independentes (§11.3). Materialmente **não ocorre**: `companies` é soft-deleted e não há rota de exclusão |
| Alternativa rejeitada | `restrict` na empresa: transformaria a (inexistente) purga de tenant em erro, mas deixaria **cinco** tabelas do B1 divergentes de todo o schema |
| Isolamento | A política **não** substitui `forCompany`: o `cascade` é rede de segurança de tenant, não controle de acesso |

### 5.2 `quote_item_configuration_id` — `cascade` na M2 (FK-07) × `restrict` na M5 (FK-25)

| Tabela | Política | Motivo |
| --- | --- | --- |
| M2 `…configuration_choices` | **`cascade`** | literal na R2 §9.3 ("a escolha não existe sem a configuração" — é composição, como M4 sob a regra, F2-02 §4.3) |
| M5 `…cost_snapshots` | **`restrict`** | o snapshot é **prova histórica** do que foi orçado. Se um dia houver `DELETE` de configuração (hoje não há, R2 §5.1), o histórico **não pode** cair junto. Assimétrico **de propósito**: composição × histórico |

### 5.3 `catalog_item_id` — `restrict` (FK-02, 11, 26)

`catalog_items` é soft-deleted (`CatalogItem.php:22`) ⇒ a política **nunca** bloqueia. O valor de declará-la é impedir, no futuro, que uma migração de estratégia de exclusão (purga física de catálogo) apague silenciosamente configurações, regras e snapshots. Precedente direto: `catalog_items.catalog_category_id` `restrict` (`:31`).

### 5.4 Atributo e opção do catálogo — `restrict` (FK-08, 09, 13, 14, 23)

| Fato | Consequência |
| --- | --- |
| Atributos e opções são apagados **fisicamente** por `syncAttributes`/`syncOptions` (`:460-463`, `:520-524`) | `restrict` é **ativo**: remover opção usada **falha** |
| Precedente `technical_sheet_variables.catalog_item_attribute_id` já é `nullable` + `restrict` **sem guarda** | o comportamento "falha com erro de banco" **já existe e foi aceito** na 04.B |
| `cascade` na opção | encolheria o conjunto da regra **em silêncio** (o snapshot não registra a mudança — F2-02 §4.5) ⇒ rejeitado |
| `set null` na opção | na M4 a coluna é **NOT NULL** (F2-02) ⇒ inaplicável; na M2/NULL criaria escolha sem opção, ambígua |
| **DD-01** | guarda em `CatalogItemService::syncOptions`/`syncAttributes` devolvendo `422` em vez de `SQLSTATE 23000`; a F2-02 já a declarou obrigatória para a M4 — esta rodada **estende** a mesma guarda a FK-08 e FK-13 |

### 5.5 `technical_sheet_version_id` — o grupo que **precisa** ser dividido (FK-03, 12, 28)

| Tabela | Política | Justificativa |
| --- | --- | --- |
| M1 `quote_item_configurations` | **`restrict`** | a configuração nasce apontando para a **versão ativa**; versão ativada nunca é descartada (`discardVersion` recusa `!$version->isEditable()`, `:931-933`) ⇒ **inerte na prática** e protetor se a regra de ciclo de vida mudar |
| M3 `item_cost_effect_rules` | **`cascade`** | ver abaixo — a única política que **não** cria impasse |
| M5 `quote_item_cost_snapshots` | **`restrict`** | snapshot só é gerado a partir de versão ativa (D-5, R2 §6.5) ⇒ **inerte**; mas histórico nunca deve cair por cascata |

**Por que `restrict` na M3 seria um impasse permanente (evidência):**

1. Regras podem ser cadastradas para **qualquer** versão do item — a R2 §5.6 exige apenas "alvo pertencente à versão"; **não** exige versão ativa. Logo existe o estado "rascunho com regras".
2. A R2 §5.6 **não expõe `DELETE` de regra** ("Sem `DELETE` — inativação"). Inativar **não** remove a FK.
3. O descarte de versão é **físico** (`TechnicalSheetService.php:951`).
4. A única saída alternativa seria excluir a ficha — e `TechnicalSheetService::delete` só aceita ficha **sem versão ativada** (`:449-455`) e faz **soft delete** (`TechnicalSheet.php:25`), portanto **não** remove a linha da versão nem a regra.

⇒ Com `restrict`: **o rascunho ficaria no banco para sempre**, a ficha não poderia ser reaberta com outra versão (a trava de "única versão" em `:935-942` continuaria valendo) e o usuário não teria nenhum caminho de saída pela API. **`cascade` resolve sem destruir história:** as regras de uma versão **descartada** nunca foram aplicadas a snapshot algum (snapshot exige versão ativa); a versão que foi ativada **não pode** ser descartada, então o `cascade` **nunca** alcança regras de versão ativada.

**Alternativa registrada (não recomendada):** `restrict` em FK-12 **e** prever `DELETE` de regra na F4. Isso exigiria **mudar a R2 §5.6**, que hoje proíbe a rota — e a decisão de contrato não é desta rodada (§12, P-01).

### 5.6 Alvos da regra — `restrict` (FK-15, 16)

| Política | Consequência | Compatível com `D-B1-04`? |
| --- | --- | --- |
| **`restrict`** (recomendada) | remover a etapa/vínculo alvo **falha**; o estado inválido **não chega a existir** | ✔ é literalmente o "bloqueio de referências removidas" |
| `cascade` | remover a etapa **apaga a regra em silêncio**; ninguém é avisado e o custo do item muda sem rastro | ✘ viola D-B1-04 |
| `set null` | a regra sobrevive com alvo `null`; o erro só aparece quando alguém usa a regra (`422 rule_target_missing`) | parcial — "nunca ignora", mas **disfarça** a remoção: um `remove_stage` sem alvo é indistinguível de regra mal cadastrada |

**Duas consequências obrigatórias:**

- **Escape hatch.** Como não há `DELETE` de regra, a saída do usuário é **reapontar** a regra (`PUT`, permitido pela R2 §5.6) para outro alvo antes de remover a etapa. É uma saída **real**, porém trabalhosa — registrada como risco **R-02** e como pendência **P-06** (confirmar que "reapontar" é o caminho aceito).
- **DD-03 (ordem de cascata).** `cascade` na versão (FK-12) + `restrict` nos alvos (FK-15/16) convivem sob o **mesmo** `DELETE` de versão: o MySQL apaga regras (pela versão) **e** etapas (pela versão); se as etapas caírem primeiro, o `restrict` da regra **ainda existente** faz o descarte falhar. A ordem **não é garantida** pelo InnoDB ⇒ a F4 precisa **apagar/neutralizar as regras da versão antes** de apagar a versão (`§11.2`). Diferente do R-05 da F2-02 (teórico, purga de tenant), este cenário é **rotineiro**.

**Sobre `target_material_link_id` (FK-16):** o `syncStageMaterials` **atualiza a linha no lugar** quando o payload traz `id` e apaga **apenas** o que foi removido do payload (`:1499-1538` para o `fill/save`; `:1541-1545` para o `delete` do diff). Logo o vínculo é **estável** — editar quantidade/perda **não** troca o `id` —, e a fragilidade se reduz a uma ação **intencional** (remover o material da etapa ou trocá-lo). Registro como observação **O-01**, **sem** alterar a política: se a F4 preferir desacoplar a regra do vínculo (apontando para `stage_id` + `material_id`), isso é decisão de modelagem da F4, e `restrict` continua correto em qualquer um dos desenhos.

### 5.7 `value_material_id` / `value_resource_id` — `restrict` (FK-17, 18)

Ambos os alvos usam `SoftDeletes` (`Material.php:23`, `ProductiveResource.php:35`) ⇒ **nunca** são apagados fisicamente pelo produto, logo `restrict` é **inerte**. Precedentes idênticos: `technical_sheet_stage_materials.material_id` (`:32-33`) e `technical_sheet_stage_resources.productive_resource_id` (`:27-29`) — a M3 usa as **mesmas** tabelas-alvo das FKs da ficha, então repetir a política é coerência, não escolha nova. `set null` seria pior: uma regra de valor sem valor é regra inválida disfarçada.

### 5.8 Autoria — `set null` (FK-04, 05, 19, 20, 29)

| Aspecto | Análise |
| --- | --- |
| Convenção | **37** `nullOnDelete` em `migrations-core`; o padrão do produto para `created_by`/`updated_by` é `nullOnDelete` |
| Implicação para F2-D03 | as cinco colunas **precisam** ser `nullable` — se a F2-D03 as declarar `NOT NULL`, esta política fica **inaplicável** e a alternativa seria `restrict`, que bloquearia purga de usuário (efeito colateral indesejado num cadastro de RH/usuário) |
| Alternativa rejeitada | `restrict`: excluir um usuário passaria a exigir varrer cinco tabelas comerciais |

### 5.9 `technical_sheet_id` no snapshot — `restrict` (FK-27)

`TechnicalSheet` é soft-deleted e `delete()` já recusa ficha com versão ativada (`:449-455`). Snapshot só existe para versão **ativa** ⇒ no instante em que existe snapshot, a exclusão da ficha **já está** recusada por regra de domínio. `restrict` é **inerte** e serve de segunda barreira caso a regra de domínio mude.

### 5.10 `supersedes_id` — `set null` (FK-30)

Auto-referência opcional (`nullable`). Precedente exato: `technical_sheet_versions.origin_version_id` `nullable` + `nullOnDelete` (`:43-46`). Apagar um snapshot **antigo** (operação que a R2 §6.5 não expõe) não deve apagar o **sucessor**: `set null` desliga o elo e preserva o mais novo. `cascade` seria destrutivo (apagaria a cadeia inteira para frente) e `restrict` impediria qualquer limpeza futura.

---

## 6. Divergências e dependências novas (3 itens)

### 6.1 FK-12 — `M3.technical_sheet_version_id`: `restrict` (F2-01) → **`cascade`**

| Item | Descrição |
| --- | --- |
| O que a F2-01 dizia | §2.7, linha 279: "`technical_sheet_version_id` em M1/M3/M5 → `restrictOnDelete`" |
| Premissa da F2-01 que **não se sustenta** | a justificativa escrita foi "versões **nunca são excluídas** (inativação)". Isso vale para versões **ativadas**, não para **rascunhos**: `discardVersion` (`TechnicalSheetService.php:951`) apaga a versão **fisicamente** e é a operação normal do editor |
| Por que muda | §5.5: `restrict` cria **impasse permanente** (rascunho com regra nunca descartável, sem `DELETE` de regra na API, sem exclusão física de ficha) |
| Gravidade | **média-alta** — bloqueio operacional sem saída pela API |
| O que se preserva | nenhuma regra de versão **ativada** pode ser apagada por cascata (versão ativa não é descartável); nenhum snapshot é afetado |
| Ratificação | **P-01** |

### 6.2 FK-08 e FK-13 — atributo do catálogo: observação "(cascade)" da R2 §4.2 → **`restrict`**

| Item | Descrição |
| --- | --- |
| O que a R2 dizia | §4.2: "escolha órfã **não ocorre** (`cascade`)" — afirmação sobre o desenho, **não** sobre `ON DELETE` da tabela |
| Por que muda | `cascade` faria a escolha **desaparecer em silêncio** quando um atributo fosse removido do catálogo, e a configuração passaria a falhar depois com `required_choice_missing` sem rastro da causa. `restrict` **também** garante "escolha órfã não ocorre" — a invariante da R2 é **preservada**; muda o mecanismo |
| Gravidade | **baixa** para a invariante; **média** para a operação (bloqueia edição de catálogo — mitigado por DD-01) |
| Ratificação | **P-02** |

### 6.3 FK-15/FK-16 + DD-03 — consequência nova, não divergência

A F2-01 e a R2 **não** previram a combinação `cascade` (versão) + `restrict` (alvos) sob o mesmo `DELETE`. Não é mudança de política: é **dependência de implementação** descoberta por esta rodada (§11.2). Ratificação: **P-03**.

---

## 7. Impacto nos módulos existentes

Todas as 30 FKs vivem nas tabelas **novas** — nenhuma exige `ALTER TABLE` em tabela existente. O impacto, portanto, é **de comportamento no momento do `DELETE` da linha antiga**, não de schema.

### 7.1 Módulo Fichas Técnicas (`TechnicalSheets`)

| Fluxo existente | Evidência | FKs envolvidas | Resultado com a política proposta |
| --- | --- | --- | --- |
| Excluir ficha (com versão ativada) | `:449-455` (409 de domínio) | 27 | **inalterado** — a recusa acontece antes do `DELETE` |
| Excluir ficha (só rascunhos) | `:457` `$sheet->delete()` → **soft delete** | 27, 28 | **inalterado** — nada é removido fisicamente |
| Descartar versão | `:951` `$version->delete()` (**físico**) | 03, 12, 15, 16, 28 | com **`cascade`** em FK-12 as regras do rascunho caem junto (**precisa de DD-03** para a ordem); com `restrict` em FK-15/16 a remoção de etapa alvo pela regra **falha** |
| Salvar versão removendo etapas | `:1185-1188` | 15 | sob `restrict`: **QueryException** se alguma regra apontar para etapa removida ⇒ exige a guarda de DD-03 (converter em `409/422` legível) |
| Salvar versão removendo vínculo de material | `:1541-1545` | 16 | idem |
| Salvar versão removendo recurso de etapa | `:1349-1352` | — | sem FK nova apontando para `technical_sheet_stage_resources` **nesta rodada** (observação **O-01**: a F4 pode preferir apontar a regra para o recurso) |

**Risco novo e mensurável:** os dois fluxos de `sync` (`:1185-1188`, `:1541-1545`) são `whereIn(...)->delete()` em massa **dentro** de `DB::transaction` ⇒ sob `restrict` o erro reverte a transação inteira e o usuário recebe **500** até DD-03 existir. É o mesmo padrão já aceito para variáveis/atributos (§3.2), mas aqui é **mais frequente** (toda edição de etapa pode remover vínculos).

### 7.2 Módulo Catálogo (`Commercial`)

| Fluxo existente | Evidência | FKs | Resultado |
| --- | --- | --- | --- |
| `syncAttributes` removendo atributo | `CatalogItemService.php:460-463` (**físico**) | 08, 13 | **falha** se houver escolha/regra usando o atributo (DD-01) |
| `syncOptions` removendo opção | `:520-524` (**físico**) | 09, 14, 23 | **falha** se houver escolha/regra usando a opção (DD-01, já exigida pela F2-02) |
| Excluir item | soft delete (`CatalogItem.php:22`) | 02, 11, 26 | **inalterado** |

### 7.3 Materiais e Recursos Produtivos

`Material`, `MaterialCategory` e `ProductiveResource` são soft-deleted ⇒ FK-17/FK-18 **não bloqueiam nada**. Nenhuma alteração de comportamento.

### 7.4 Cpanel / Empresa

Sem rota de exclusão de empresa e com `SoftDeletes` ⇒ FK-01/06/10/21/24 **não são exercidas**. Risco **R-04** apenas teórico (§11.3).

### 7.5 Módulo Comercial novo (M1, M2, M3, M5)

| Situação | Política | Resultado |
| --- | --- | --- |
| Configuração sem rota de `DELETE` (R2 §5.1) | FK-07 `cascade` / FK-25 `restrict` **inertes hoje** | escolhas e snapshots só cairiam se um dia houver `DELETE` |
| Regra sem rota de `DELETE` (R2 §5.6) | FK-12 `cascade` (versão) / FK-15/16 `restrict` (alvos) | `cascade` só via descarte de versão; `restrict` **protege** a etapa alvo |

### 7.6 Snapshots históricos — a política **não** os destrói

| Cenário | Efeito | Situação |
| --- | --- | --- |
| Regra inativada | nada apagado | ✔ |
| Regra apagada por descarte da **versão de rascunho** que a continha | o snapshot **não** a registrava (nunca foram aplicadas) | ✔ |
| Regra de versão **ativada** | versão ativa não é descartável ⇒ `cascade` **nunca** a alcança | ✔ |
| Etapa/vínculo alvo removido | **bloqueado** por `restrict` — o snapshot que dependeu da regra continua coerente | ✔ |
| Snapshot sob `DELETE` de configuração | **bloqueado** por FK-25 | ✔ |
| Snapshot antigo apagado | `supersedes_id` do sucessor vira `NULL`; o sucessor **permanece** | ✔ |

**Nenhuma política desta rodada apaga um snapshot.** A única ação destrutiva admitida é `supersedes_id = NULL` no sucessor (FK-30), que **não** perde dados de custo.

---

## 8. Compatibilidade com a R2 e preservação da M4

### 8.1 Cada política contra cada afirmação da arquitetura

| Afirmação da R2 | Política que a cumpre | Compatível? |
| --- | --- | --- |
| §4.1 / **D-B1-04**: referência removida ⇒ `422 configuration.rule_target_missing`, "nunca ignora a regra" | FK-15/16 **`restrict`** (o estado inválido não chega a existir) | ✔ |
| §4.2: escolha órfã **não ocorre** | FK-08/09 **`restrict`** | ✔ invariante; mecanismo difere (§6.2) |
| §5.1: "Sem `DELETE` — encerramento é `PATCH …/status` ou `discard`" | torna FK-07/25 inertes hoje | ✔ |
| §5.6: regra "Sem `DELETE` — inativação" | é a **razão** de FK-12 ser `cascade` (§5.5) | ✔ |
| §6.2: snapshot guarda `applied_rules` em JSON — **sem FK para a M4** | FK-22 `cascade` não toca snapshot | ✔ |
| §6.5 / D-5: só versão **ativa** calcula | FK-03/27/28 **inertes** | ✔ |
| §9.3: M2 `quote_item_configuration_id` **`cascade`** | FK-07 = `cascade` (literal) | ✔ idêntico |
| §11 / §4.13: isolamento por `company_id` + `forCompany` | FK-01/06/10/21/24 `cascade` (rede de tenant, não controle de acesso) | ✔ |
| §8.2: erro de domínio, nunca erro de banco exposto | exige **DD-01** e **DD-03** | ⚠ dependência (§11) |

**Nenhuma política exige alterar texto da R2.** As duas divergências são sobre **observações/recomendações**, não sobre decisões aprovadas do Gerente — e ambas preservam a invariante que a R2 declara.

### 8.2 M4 preservada exatamente como decidida na F2-02

| FK da M4 | Política da F2-02 | Esta rodada |
| --- | --- | --- |
| FK-21 `company_id` | `cascade` | **mantida** |
| FK-22 `item_cost_effect_rule_id` | `cascade` | **mantida** |
| FK-23 `catalog_attribute_option_id` | `restrict` | **mantida** (e agora **reforçada**: a opção é apagada fisicamente, §3.1) |

**F2-D01 não é reaberta.** A F2-02 já registrou que `restrict` na M4 pressupõe a política `restrict` na opção; esta rodada apenas **confirma** essa premissa com a evidência de exclusão física (§3.1) e estende a guarda DD-01 ao atributo (FK-08/13).

---

## 9. Concorrência — onde a validação transacional da F4 precisará de proteção

Esta seção **não implementa** nada; registra os pontos em que a política `ON DELETE` **não basta** e a F4 precisa de transação/serialização. Cada item tem a evidência do código atual que já usa o padrão recomendado.

| # | Ponto | Risco sem proteção | Proteção indicada | Precedente no código |
| --- | --- | --- | --- | --- |
| **C-01** | Derivação da versão ativa ao criar a configuração (FK-03) | entre a leitura da versão ativa e o `INSERT`, outra transação ativa uma nova versão ⇒ configuração nasce apontando para versão que deixou de ser a vigente | ler a ficha com `lockForUpdate` **e** inserir na mesma transação; `active_guard`/`draft_guard` são o árbitro final | `discardVersion` já trava a ficha: `:919-922` |
| **C-02** | Guarda de opção/atributo (DD-01) × `INSERT` da M4/M2 | TOCTOU: a guarda vê "sem uso", o catálogo remove a opção, o `INSERT` grava referência morta (ou estoura 23000) | guarda **e** `INSERT` na mesma transação, com leitura `FOR UPDATE` das linhas de `catalog_attribute_options`/`catalog_item_attributes` | nenhum hoje — `CatalogItemService` não tem guarda |
| **C-03** | Validação do alvo da regra (FK-15/16) × `sync` da versão | regra é validada contra etapa que está sendo removida na mesma janela | validar + inserir na mesma transação, travando as linhas de `technical_sheet_stages`/`…stage_materials`; o `restrict` é a **rede final** | `syncStages` já roda em `DB::transaction` |
| **C-04** | Escolha duplicada por atributo (M2) na mesma configuração | dois `POST` simultâneos criam duas escolhas para o mesmo atributo | **`unique (configuration_id, catalog_item_attribute_id)`** como árbitro; mapear `23000` para `422/409` de domínio | padrão de `unique` por versão (`draft_guard`/`active_guard`) |
| **C-05** | Precedência da regra (M3) | dois `POST` com a mesma precedência no mesmo escopo | `unique` proposto na F2-01 + tradução do `23000` em erro de domínio | — |
| **C-06** | Correção de snapshot (M5, FK-30) | duas correções simultâneas do mesmo snapshot geram **dois** sucessores (`supersedes_id` iguais) | regra de serviço: só um sucessor por pai; sem `unique` proposta ⇒ validar com `lockForUpdate` no pai | — |
| **C-07** | Descarte de versão × uso (DD-03) | ordem de cascata (§11.2) e remoção concorrente de etapa alvo | apagar/neutralizar regras **antes** da versão, na mesma transação | `discardVersion` já é transacional (`:916`) |

**Observação transversal:** nenhum desses pontos pode ser resolvido por `ON DELETE` — a política só atua **depois** que a linha já pode ser apagada. Sem C-01…C-07, a F4 produziria estados válidos para o banco e inválidos para o negócio.

---

## 10. Riscos

| # | Risco | Gravidade | Probabilidade | Mitigação / decisão |
| --- | --- | --- | --- | --- |
| **R-01** | **Ordem de cascata no descarte de versão**: `cascade` (FK-12) + `restrict` (FK-15/16) sob o mesmo `DELETE`; o MySQL não garante ordem entre ações referenciais independentes ⇒ descarte pode falhar com erro de FK | **alta** (bloqueia operação rotineira) | média (depende da ordem interna do InnoDB) | **DD-03** (§11.2): a F4 apaga/neutraliza as regras da versão **antes** do `DELETE` da versão, na mesma transação; teste dedicado **T-FK-03** |
| **R-02** | **Bloqueio sem escape barato**: remover etapa/vínculo alvo exige **reapontar** a regra antes (não há `DELETE` de regra na R2 §5.6) | média | alta (é o comportamento desejado por D-B1-04) | aceitar como decisão de produto (**P-06**); a F4 devolve `409/422` legível indicando **qual** regra bloqueia |
| **R-03** | **`500` na edição de catálogo** enquanto DD-01 não existir (remover atributo/opção usada) | média | alta na edição | DD-01; até lá, **fail-closed** (não é silencioso) — mesmo padrão já aceito em variáveis de ficha (§3.2) |
| **R-04** | **Purga física de tenant** com `cascade` + `restrict` mistos (mesma classe do R-05 da F2-02) | baixa | **teórica** (`companies` soft-deleted, sem rota de exclusão) | registrado para o dia em que houver purga; nada a fazer na F2 |
| **R-05** | **Perda de autoria** por `set null` se um usuário for purgado | baixa | baixa | convenção de **37** casos; `audit_logs` preserva o histórico |
| **R-06** | **Perda silenciosa de regras de rascunho** ao descartar versão (FK-12 `cascade`) | baixa | inerente à operação | aceito: regras de rascunho nunca foram aplicadas a snapshot; o descarte já é auditado com `before` (`:943-949`) |
| **R-07** | **Regra apontando para vínculo de material removido** na recompilação da etapa | baixa | média | `restrict` bloqueia (comportamento correto); observação **O-01** sobre modelagem |

**Nenhum risco apaga histórico.** O risco mais grave é **operacional** (R-01), não de dados — e tem mitigação determinística.

---

## 11. Dependências obrigatórias

### 11.1 DD-01 — guarda de catálogo (**herdada da F2-02, agora estendida**)

| Item | Descrição |
| --- | --- |
| O que é | guarda em `CatalogItemService::syncOptions` (`:520-524`) **e** `syncAttributes` (`:460-463`) que recusa remover opção/atributo em uso **na mesma empresa**, devolvendo `422` legível em vez de `SQLSTATE 23000` |
| Escopo nesta rodada | a F2-02 a exigia para **FK-23** (opção, M4). Esta rodada **estende** a exigência a **FK-08, FK-09, FK-13, FK-14** (atributo e opção em M2/M3) |
| Consumidores | `item_cost_effect_rule_options`, `item_cost_effect_rules` (`catalog_item_attribute_id`, `compare_option_id`), `quote_item_configuration_choices` |
| Quando é obrigatória | **antes** da F4 permitir a primeira escolha/regra em produção; na F2 as tabelas nascem **vazias** ⇒ risco **latente** |
| Por que não se implementa agora | alterar `CatalogItemService` na F2 violaria "F2 100% aditiva" (F2-01 §1.3/§2.0) |
| Bônus | a guarda também corrige o `500` **pré-existente** de remover atributo usado por `technical_sheet_variables` (§3.2) — ganho fora do escopo do B1, a registrar na F3/F4 |

### 11.2 DD-03 — ordem determinística no descarte de versão (**nova**)

| Item | Descrição |
| --- | --- |
| O que falta | no descarte de versão (`TechnicalSheetService::discardVersion`, `:911-964`), **apagar as regras da versão antes** de apagar a versão (ou antes do `sync` que remove etapas), na **mesma** transação, convertendo colisão de `restrict` em `409/422` de domínio |
| Por que | R-01: `cascade` (FK-12) e `restrict` (FK-15/16) sob o mesmo `DELETE` dependem de ordem **não garantida** pelo InnoDB |
| Onde | `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetService.php` (arquivo **existente**, de outro módulo) — e, no `syncStages`/`syncStageMaterials`, a checagem prévia das regras que apontam para as linhas removidas |
| Quando é obrigatória | **antes** da F4 liberar o cadastro de regra com alvo (efeitos `remove_stage`/`set_consumption` etc.) |
| Alternativa se o Gerente recusar DD-03 | trocar FK-15/16 para `set null` (degrada em silêncio, §5.6) **ou** desabilitar no B1 os efeitos com alvo (como `add_stage` sob `D-B1-11`) |
| Comportamento até lá | **fail-closed**: o descarte/`sync` falha com erro de banco (500) — feio, **não** silencioso |

### 11.3 Nota técnica sobre ordem de cascata

O InnoDB aplica as ações referenciais de um `DELETE` **percorrendo as FKs da tabela-pai**, sem contrato público de ordenação entre FKs de tabelas-filhas distintas. Por isso a regra de projeto adotada é: **uma tabela não pode depender de ordem entre `cascade` e `restrict` sob o mesmo `DELETE`**. É exatamente a razão de DD-03 existir — e a razão de a F2-02 ter registrado R-05 (mesma classe, cenário teórico).

---

## 12. Pendências que dependem do Gerente

| # | Pendência | Por que não é decisão técnica | Bloqueia a F3? |
| --- | --- | --- | --- |
| **P-01** | Ratificar **FK-12 = `cascade`** (divergência §6.1 em relação ao bloco `restrict` da F2-01) | muda o comportamento de descarte de versão com regras | **sim** (a M3 não deve ser escrita sem isso) |
| **P-02** | Ratificar **FK-08/13 = `restrict`** e a **extensão da DD-01** ao atributo (divergência §6.2) | escolhe entre "bloquear edição de catálogo" e "encolher escolha em silêncio" | sim |
| **P-03** | Ratificar **DD-03** e escolher entre **`restrict`** (recomendado) e **`set null`** nos alvos da regra (FK-15/16) | é a leitura de `D-B1-04`: bloquear na remoção × detectar no uso | sim |
| **P-04** | **F2-D03** deve declarar `nullable` em FK-04, FK-05, FK-19, FK-20, FK-29 (autoria) | sem `nullable`, `set null` é inaplicável e a alternativa seria `restrict` (bloquearia purga de usuário) | não (mas invalida §5.8) |
| **P-05** | **F2-02, C-1/C-2/C-3** continuam abertas (ratificação da M4) | pré-requisito para FK-23 valer como política aprovada | não |
| **P-06** | Confirmar que **reapontar a regra** é o escape aceito para o bloqueio de alvo | decisão de produto sobre a UX do bloqueio | não |

**Registro de status das decisões da F2** (nenhuma além de D02 é tocada nesta rodada):

| Decisão | Assunto | Status após esta rodada |
| --- | --- | --- |
| **F2-D01** | Existência da M4 | **intocada** (ratificação C-1…C-3 pendente na F2-02) |
| **F2-D02** | Política `ON DELETE` | **RESOLVIDA como proposta** — veredito **APTA PARA APROVAÇÃO** |
| **F2-D03** | Nulabilidade das FKs | **intocada** — recebe insumo em **P-04** |
| **F2-D04…D07** | índices, nomes, escopo, ordem de migrations | **intocadas** |

---

## 13. Recomendação consolidada e veredito

### 13.1 Regra de decisão adotada (reproduzível)

1. **Quem apaga fisicamente?** (§3.1) — só essas FKs têm política **ativa**.
2. **A linha-filha existe sem o pai?** — se **não**, `cascade` (composição); se **sim**, `restrict` (referência) ou `set null` (vínculo opcional).
3. **A linha-filha é história?** — se **sim**, nunca `cascade` (FK-25, FK-27, FK-28).
4. **`restrict` cria impasse sem `DELETE` do filho?** — se **sim**, `cascade` (FK-12).
5. **O produto já apaga essa linha hoje?** — se **sim**, a política precisa de guarda de domínio antes da F4 (DD-01, DD-03).

### 13.2 Política final

`cascade` **8** · `restrict` **16** · `set null` **6** — conforme §2.6, sem exceção, e **sem `NO ACTION`** em nenhuma FK (o MySQL o trata como `restrict`, mas declarar a intenção é obrigatório para o teste de arquitetura da F4).

### 13.3 Critérios de aceite do encargo

| Critério | Situação |
| --- | --- |
| Todas as FKs identificadas e contabilizadas | ✔ 30, §2.6 |
| Política definida para **cada** uma | ✔ §2.1–2.5 |
| Justificativa técnica | ✔ §5.1–5.10 |
| Distinção entre decisão aprovada e proposta nova | ✔ coluna `Aprov.` (§2) + §6 + §8.2 |
| Impacto nos módulos existentes | ✔ §7.1–7.6 |
| Riscos de perda de dados / bloqueio operacional | ✔ §10 (R-01…R-07) |
| Pontos de concorrência da F4 | ✔ §9 (C-01…C-07) |
| Veredito explícito | ✔ §13.4 |
| Nenhuma implementação | ✔ §14 |

### 13.4 **Veredito: F2-D02 APTA PARA APROVAÇÃO**, com 4 condições

| Condição | Conteúdo |
| --- | --- |
| **C-1** | Ratificar **FK-12 = `cascade`** (§6.1) — única forma de não criar impasse sem `DELETE` de regra |
| **C-2** | Ratificar **FK-08/13 = `restrict`** e a **extensão da DD-01** ao atributo (§6.2) |
| **C-3** | Ratificar **DD-03** (ordem determinística) e a escolha **`restrict`** nos alvos (FK-15/16) |
| **C-4** | Alinhar com **F2-D03** o `nullable` das cinco colunas de autoria (P-04) |

**Não há STOP.** Nenhuma condição do encargo §7 foi atingida: (i) não há risco de perda de snapshot (§7.6); (ii) não há contradição com decisão aprovada do Gerente — as duas divergências são com **recomendações/observações**, não com `D-B1-04`/`D-B1-11`, e ambas preservam a invariante declarada; (iii) a evidência é suficiente para as 30 FKs.

**A F2 continua bloqueada por outros motivos** (gate do §10.3 do `GRAF-COM-01-B`, índice `attribute_option_in` de DD-01 e demais decisões D03…D07) — esta rodada **não** libera a implementação.

---

## 14. O que **não** foi feito (declaração explícita)

| Item | Estado |
| --- | --- |
| Migrations criadas/alteradas | **nenhuma** |
| Models, presenters, controllers, rotas, requests | **nenhum** |
| `CatalogItemService` / `TechnicalSheetService` | **intocados** (0 linha alterada) |
| `php artisan migrate`, seeders | **não executados** |
| Testes (`phpunit`) e suítes | **não executados** (nada executável mudou) |
| Composer/npm, dependências, `.env` | **intocados** |
| `frontend/` | **intocado** |
| Commit, push, deploy, build | **nenhum** |
| F3 ou F4 iniciadas | **não** |
| Working tree | **preservada** — 185 entradas `M`/`??` preexistentes (§0.3), nenhuma tocada |

**Arquivo criado:** apenas este relatório.

---

## 15. Anexo — evidências e comandos

### 15.1 Verificações executadas (somente leitura)

| Comando | Para que serviu |
| --- | --- |
| `grep -n "->delete()" TechnicalSheetService.php` | localizar exclusões físicas na ficha/versão/etapas |
| `grep -n "->delete()" CatalogItemService.php` | localizar exclusões físicas de atributos/opções |
| `grep -rn "use SoftDeletes" app/Modules/{Materials,ProductiveResources,TechnicalSheets,Commercial}/Models` | separar exclusão lógica × física por tabela-alvo |
| `grep -rc "cascadeOnDelete\|restrictOnDelete\|nullOnDelete" database/migrations-core` | medir a convenção do schema (47 / 9 / 37) |
| `grep -n -A3 "foreignId('…')" <migrations>` | ler a política **literal** de cada precedente |
| contagem de caracteres dos nomes de FK | provar o estouro do limite de 64 na M2 (constraint C-02) |
| `git status --porcelain` | provar que a working tree não foi tocada (185 entradas) |

### 15.2 Índice de evidências citadas

| Ref. | Arquivo | Linhas |
| --- | --- | --- |
| Exclusão de ficha | `TechnicalSheetService.php` | 442-470 (`:449-455` guarda, `:457` `delete()`) |
| Descarte de versão | `TechnicalSheetService.php` | 911-964 (`:919-922` transação + `lockForUpdate`, `:931-933` editabilidade, `:935-942` única versão, `:951` `delete()`) |
| `sync` de etapas / recursos / materiais | `TechnicalSheetService.php` | 1185-1188 · 1349-1352 · 1499-1555 |
| `sync` de variáveis | `TechnicalSheetService.php` | 1760-1764 |
| `sync` de atributos / opções | `CatalogItemService.php` | 460-463 · 520-524 |
| `SoftDeletes` por model | `CatalogItem.php:22` · `Material.php:23` · `MaterialCategory.php:22` · `ProductiveResource.php:35` · `TechnicalSheet.php:25` | — |
| `softDeletes()` na tabela | `2026_10_21_100000_create_technical_sheets_table.php` | 42 |
| Precedentes `restrict` | `…catalog_items:29-31` · `…stages:34-35` · `…stage_resources:27-29` · `…stage_materials:32-33` · `…variables:31-34` | — |
| Precedente `set null` | `2026_10_21_100100_create_technical_sheet_versions_table.php` | 43-46 (`origin_version_id`) |
| Empresa sem exclusão | `2026_04_22_160000_create_companies_table.php:22` + `CompanyController` sem `destroy` | — |
| R2 — D-B1-04 / §4.1 / §4.2 | `GRAF-COM-B1-ARQ-02.md` | §4.1, §4.2 |
| R2 — contrato HTTP sem `DELETE` | `GRAF-COM-B1-ARQ-02.md` | §5.1, §5.2, §5.6 |
| R2 — snapshots e D-5 | `GRAF-COM-B1-ARQ-02.md` | §6.2, §6.5 |
| R2 — desenho da M2 (`cascade`) | `GRAF-COM-B1-ARQ-02.md` | §9.3 |
| M4 (DD-01, R-05) | `GRAF-COM-B1-F2-02-decisao-m4.md` | §4.3, §4.4, §4.6 |
| FKs sem política (26) | `GRAF-COM-B1-F2-01-preparacao.md` | §2.7, §7 (L-04, `:515`) |
| Recomendação original `restrict` (M1/M3/M5) | `GRAF-COM-B1-F2-01-preparacao.md` | `:279` |
| Risco original de `cascade` na versão | `GRAF-COM-B1-F2-01-preparacao.md` | F2-R02 (`:532`) |

### 15.3 Encerramento

Esta rodada entrega **uma decisão e nenhuma linha de produto**: 30 FKs com política, justificativa, consequência, risco e dependência declaradas; **3 divergências explícitas** com recomendação anterior, todas com evidência de código; **2 dependências** (DD-01 estendida, DD-03 nova) e **6 pendências** ao Gerente. A implementação da F2 permanece **bloqueada** até a ratificação de C-1…C-4 e a liberação do gate do §10.3 do `GRAF-COM-01-B`.
