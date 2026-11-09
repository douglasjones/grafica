# GRAF-COM-B1-F2-05 — `(company_id, id)` nas tabelas da F2: `unique`, `index` ou nenhum

**Produto:** GPROS Gráfica · **Módulo:** Comercial (B1) — fase **F2** (migrations M1–M5)
**SPEC de origem:** GRAF-COM-B1-F2-05 (decisão **F2-D04** — necessidade e comportamento de `unique (company_id, id)`)
**Documentos de entrada:** `GRAF-COM-B1-ARQ-02.md` **R2** (§0, §5.2, §6.2, §9.1–§9.6, §15.2, §15.4, §16.1, §20.1, §21) · `GRAF-COM-B1-F2-01-preparacao.md` (§2.0, §2.1, L-05, §4.3) · `GRAF-COM-B1-F2-02-decisao-m4.md` (§2.3, §3.1 A-1/A-2, §11 DD-05) · `GRAF-COM-B1-F2-03-politica-fks.md` (§2, §3.1, §3.2) · `GRAF-COM-B1-F2-04-nulabilidade.md`
**Natureza desta entrega:** **decisão documental somente leitura** — nenhum código, migration, schema, dependência ou dado é alterado
**Data:** 4 de novembro de 2026

> **Veredito deste documento:** 🟩 **F2-D04 APTA PARA APROVAÇÃO** — recomendação **C (não criar nem `unique`, nem `index`) nas cinco tabelas**, com **uniformidade** provada por regra, e **uma** correção de texto na R2 §9.2 a ser ratificada na homologação (**F2-D04-P01**). Nenhuma tabela existente precisa ser alterada (§11.1). **A implementação da F2 não foi iniciada.**

---

## 0. Escopo, método e limites

### 0.1 O que esta rodada faz e o que não faz

| Faz | Não faz |
| --- | --- |
| Decide **F2-D04** com evidência medida: `unique (company_id, id)`, `index (company_id, id)` ou nada, em M1–M5 | **Não** escreve migration, model, presenter ou qualquer arquivo de `backend/`/`frontend/` |
| Prova quem **consome** (ou não consome) o par `(company_id, id)` no contrato da R2 e no código real | **Não** altera a R2 (`docs/reports/GRAF-COM-B1-ARQ-02.md` fica byte a byte intacto) |
| Entrega a matriz **A × B × C** por critério e o inventário de índices das cinco tabelas | **Não** abre F2-D01/D02/D03/D05/D06/D07 (seeder, FKs `ON DELETE`, nulabilidade, presenters, `updated_at`) |
| Entrega o **texto normativo** pronto para aprovação e um checklist verificável da implementação | **Não** executa `migrate`, suíte, build, roteiro, seed, commit, push ou deploy |
| Registra divergências com as rodadas F2-01/F2-02 e as pendências residuais | **Não** inicia nenhuma fase do B1 (§10.3 da R2) |

### 0.2 Método de descoberta (ordem obrigatória do `AGENTS.md`)

| Etapa | Ferramenta | Resultado |
| --- | --- | --- |
| 1 | `mcp__codegraph.codegraph_explore` — “`quote_item_configurations item_cost_effect_rules migrations unique company_id`” | retornou **despacho de interface** (rotas/controllers comerciais), **sinal baixo** para DDL de migration |
| 2 | `mcp__codegraph.codegraph_explore` — “`Schema create unique index composite foreign key migrations-core`” | idem: **sinal baixo**; o índice não modela o conteúdo de `database/migrations*` como símbolos consultáveis |
| 3 | **Contingência** (permitida pelo `AGENTS.md` quando o índice não cobre o objeto) | `grep -rn --include='*.php'` direcionado em `backend/database/migrations-core`, `backend/database/migrations`, `backend/app` + `sed` na R2 e nas rodadas F2-01…F2-04 |
| 4 | Medição complementar | `grep -c`/`wc` para contagens, `printf` para comprimentos de identificador, `read_files` na migration de reparo de `contracts` e no `Builder.php` do framework |

**[FATO]** As duas consultas ao CodeGraph **executaram** (o MCP não falhou); o que houve foi **baixa densidade de sinal** para um objeto que é *DDL dentro de migrations*, não símbolo de aplicação. A contingência está registrada aqui e **nenhuma** conclusão do documento depende exclusivamente dela: cada número tem comando reproduzível no **Anexo A**.

### 0.3 Ambiente preservado

| Item | Estado |
| --- | --- |
| Arquivos de produto alterados (`backend/`, `frontend/`) | **nenhum** |
| Migrations criadas | **nenhuma** |
| Schema, seed ou dado tocado | **nenhum** |
| Suíte, build, `migrate`, roteiro | **nenhum** |
| Commit / push / deploy | **nenhum** |
| Arquivo entregue | `docs/reports/GRAF-COM-B1-F2-05-indices-multiempresa.md` (este) |

### 0.4 Convenção de classificação (herdada da R2 §0.3)

| Marca | Significado |
| --- | --- |
| **[CÓDIGO]** | lido no repositório, com arquivo e linha |
| **[FATO]** | verdade lógica ou decorrência direta de definição (ex.: PK ⇒ `(company_id, id)` único) |
| **[INFERÊNCIA]** | conclusão sobre comportamento não executado nesta rodada (não houve banco, migration ou `EXPLAIN`) |
| **[RECOMENDAÇÃO]** | proposta desta rodada, pendente de aprovação do Gerente |

### 0.5 O que muda no estado do contrato

**[FATO]** A R2 está em **`AGUARDANDO HOMOLOGAÇÃO DO GERENTE`** ([R2 §0, linha 19]) e o conjunto **aprovado** é `D-B1-01`…`D-B1-09` ([R2 §16.1, :2139-2147]) — **nenhuma** delas trata de índice, `unique` ou schema. A única linha do contrato que declara `unique (company_id, id)` é **[R2 §9.2, :1607]**, dentro da descrição de uma tabela **nova** (M1). Logo: fechar F2-D04 **não** reabre decisão aprovada; **corrige texto de uma revisão ainda não homologada** — e essa correção é justamente o que o Gerente ratifica ao homologar (§11.2 e **F2-D04-P01**).

---

## 1. A lacuna F2-D04

### 1.1 O que ela cobria

A F2-01 levantou a contradição e a registrou — citação literal:

| Origem | Texto |
| --- | --- |
| [F2-01 :128] | “**Constraints declaradas:** `unique (company_id, id)` [R2 §9.2] · ‘índices: só `(company_id, catalog_item_id)` e `(company_id, status)`’ [R2 §9.2].” |
| [F2-01 :129] | “**Contradição detectada → L-05:** um `unique (company_id, id)` **é** um índice; a frase ‘só …’ colide com a constraint listada na mesma seção. O `unique` também é **funcionalmente nulo** (o `id` já é único globalmente) e serve apenas como índice de cobertura para consultas por empresa.” |
| [F2-01 :516] | “**L-05** · `unique (company_id, id)` (M1) contradiz ‘índices: **só** …’ · §9.2 · dúvida sobre criar 2 ou 3 índices · **F2-D04**” |
| [F2-01 :632] | “`unique (company_id, id)` existe ou vira índice? · **não** criar o `unique` (redundante com a PK); **criar `index (company_id, id)`** · não (cosmético de índice)” |
| [F2-02 :485] | “O `unique (company_id, id)` da M1 continua **sem uso** e a pendência **F2-D04** (criar ou não) permanece **independente**” |

**[FATO]** A pergunta da lacuna tem **três** respostas possíveis, não duas: (A) manter o `unique`; (B) trocar por `index` — o que a F2-01 recomendou; (C) **não criar nenhum dos dois**. A F2-01 não considerou (C) porque ainda não havia medido **quem consome** o par. Esta rodada mede (§2) e por isso pode concluir (C) — a divergência está declarada e explicada em **§10.2**, não silenciada.

### 1.2 Por que é decisão de banco e não de serviço

| Camada | O que ela garante | Dá para “resolver no serviço”? |
| --- | --- | --- |
| Constraint `unique` | recusa `INSERT`/`UPDATE` que duplique a tupla — **estrutural**, vale para qualquer cliente do banco (artisan, seeder, job futuro) | **não**: é garantia do SGBD |
| Índice `index` | apenas caminho de acesso (leitura); **não** garante integridade nenhuma | — |
| Ausência de ambos | nada muda em integridade (a PK continua sendo a chave) | — |

**[FATO]** Como `id` é `PRIMARY KEY` nas cinco tabelas ([R2 §9.2–§9.5]), a tupla `(company_id, id)` **nunca** pode se repetir: se `id` é único, qualquer par que o contenha também é. O `unique` composto **não pode ser violado** nem por bug — logo **não protege contra nada que a PK já não proteja**. É por isso que a decisão é de banco: escolhe-se se um objeto **redundante por construção** entra no schema, e quem paga é a **escrita**.

### 1.3 O que **não** é decisão desta rodada

| Assunto | Onde está | Por que não aqui |
| --- | --- | --- |
| `unique` de **negócio** (`uq_clients_company_cpf`, M2 por `(configuration, attribute)`, M3 por `code`/`precedence`) | [R2 §9.3/§9.4] | são regras de domínio, não o par `(company_id, id)` |
| Política `ON DELETE` das 30 FKs | **F2-D03** (F2-03) | decisão fechada em outra rodada |
| Nulabilidade das colunas | **F2-D05** (F2-04) | idem |
| Nomes explícitos dos outros 8 nomes acima de 64 caracteres | **C-01/C-02** (F2-01 :404, F2-03 :133) | já decidido; esta rodada só confere o nome **deste** índice (§7) |
| Criar FK composta em B1 | **A-1/A-2** (F2-02 :296-297) | já **[STOP]** e reafirmado em §2.5 |

### 1.4 Números desta rodada (fechamento)

| Medida | Valor | Fonte |
| --- | --- | --- |
| Tabelas com `unique (company_id, id)` no repositório | **15** distintas — **3** em `migrations-core` + **12** no diretório congelado | Anexo A, comandos 1–2 |
| Tabelas da F2 (M1–M5) com o padrão | **1** — só a M1, declarada em [R2 §9.2 :1607] | §2.3 |
| FKs compostas no repositório | **46** linhas em SQL cru — **7** em `migrations-core` (5 constraints, 6 arquivos), **39** no congelado (23 arquivos), **0** pelo builder | Anexo A, comandos 3–5 |
| FKs pelo builder (`foreignId`/`foreign`) | **196** linhas — **0** compostas (`foreign([` e `references([` = **0**) | Anexo A, comando 5 |
| FKs simples declaradas na F2 | **30** (FK-01…FK-30) | [F2-03 §2.6] |
| Consumidores de `(company_id, id)` entre as cinco tabelas da F2 | **0** | §6.2 |
| Nome automático deste índice × limite de 64 | `unique` = **46**, `index` = **45** → **cabem** (não é caso de C-01/C-02) | §7.3 |

---

## 2. Fatos medidos

### 2.1 O padrão existe em 15 tabelas — e é o **pré-requisito de FK composta**

**[CÓDIGO]** `unique (company_id, id)` aparece sempre no mesmo formato: nome curto explícito `uq_<tabela>_company_id`, declarado no fim do `Schema::create`.

**Em `migrations-core` (o caminho que este produto executa) — 3 tabelas:**

| Tabela | Arquivo:linha | Constraint |
| --- | --- | --- |
| `clients` | `2026_04_22_160009_create_clients_table.php:38` | `uq_clients_company_id` |
| `client_groups` | `2026_05_07_170010_create_client_groups_table.php:24` | `uq_client_groups_company_id` |
| `roles` | `2026_04_22_160014_create_roles_table.php:22` | `uq_roles_company_id` |

**No diretório congelado `database/migrations` — 12 tabelas** (e cópias idênticas das 3 acima): `posts:36`, `implantation_areas:39`, `shift_types:22`, `scale_types:21`, `implantation_tasks:42`, `operational_implantations:38`, `employees:28`, `supervisors:24`, `work_sites:32`, `work_scales:26`, `site_shifts:30` e `contracts` (por **migration de reparo**, ver abaixo).

**[CÓDIGO] Por que o padrão existe — a própria migration diz.** `database/migrations/2026_09_15_090000_add_company_id_id_unique_to_contracts_table.php:10-24`:

> “Migration nº 1 de T3.1 §X.1 — **PRÉ-REQUISITO TÉCNICO (D1)**. Adiciona SOMENTE o índice único UNIQUE(company_id, id) em `contracts`, **necessário para a FK composta** `operational_implantations(company_id, contract_id) → contracts(company_id, id)`.”
> … “A duplicidade de (company_id, id) é **impossível porque `id` é PRIMARY KEY**; a contagem abaixo é mantida apenas como checagem documental”.

Três conclusões que valem para a F2:

1. **A finalidade declarada é uma só:** satisfazer a FK composta. Não é isolamento, não é desempenho de consulta.
2. **O próprio autor reconhece a redundância** com a PK — exatamente o que [F2-01 :129] detectou.
3. **Quando o `unique` faltou, entrou por `ALTER TABLE … ADD UNIQUE KEY …, ALGORITHM=INPLACE, LOCK=NONE` (:45)** — ou seja, criar isso **depois** é uma operação *online* de uma linha, não uma migração de dados.

### 2.2 As FKs compostas do repositório: 46, e **nenhuma** entre as tabelas da F2

| Medida | Valor | Forma de declaração |
| --- | --- | --- |
| FKs compostas (2 colunas) no repositório | **46** | sempre `DB::statement('ALTER TABLE … FOREIGN KEY (company_id, x_id) REFERENCES pai(company_id, id) …')` |
| … em `migrations-core` | **5** constraints distintas em **7** linhas (6 arquivos) | `client_addresses`, `client_contacts`, `client_proposals` → `clients`; `contract_services` → `roles` (3 linhas: criação + *drop* + *re-add*); `clients` → `client_groups` |
| … no diretório congelado | **39** linhas (23 arquivos) | implantação/escala/contratos do CRM de facilities |
| FKs compostas pelo **builder** (`foreign([...])`, `references([...])`) | **0** | o projeto **nunca** usa o builder para FK composta |
| FKs pelo builder (`foreignId(` **186** + `foreign(` **10**) | **196** linhas, todas de **1 coluna** | padrão consolidado |
| `->constrained(` | **0** | o projeto sempre escreve `->references()->on()` |

**Pais citados por FK composta (14) e todos cobertos pelo padrão:** `clients` (10 referências), `roles` (8), `work_sites` (7), `shift_types` (4), `site_shifts` (3), `supervisors` (2), `posts` (2), `client_groups` (2), `operational_implantations` (2), `implantation_areas` (2), `work_scales` (1), `employees` (1), `implantation_tasks` (1), `contracts` (1). A 15ª tabela com o padrão, `scale_types`, **não** é citada por nenhuma FK composta — precedente de que o padrão também foi aplicado “por simetria”, sem consumidor.

**[FATO] A regra que o repositório pratica é mecânica:** *toda tabela que é pai de FK composta carrega `unique (company_id, id)`*. Entre M1–M5 da F2, **nenhuma** é pai de FK composta — [F2-03 §2.6] fecha **30 FKs simples** (FK-01…FK-30) e [R2 §9.2–§9.5] não declara nenhuma FK composta. Logo o padrão, se copiado para a M1, viria **sem** a razão que o justifica — o que a própria [R2 §9.2 :1607] admite no comentário: *“apoio a FKs compostas **não usado**; só index”*.

### 2.3 Inventário dos índices das cinco tabelas da F2 (estado declarado)

| Tabela | PK | `unique` declarados | `index` declarados | Algum índice **começa** por `company_id`? |
| --- | --- | --- | --- | --- |
| **M1** `quote_item_configurations` | `id` | `(company_id, id)` ← **objeto desta decisão** | `(company_id, catalog_item_id)`, `(company_id, status)` [R2 §9.2] | **sim** (dois) |
| **M2** `quote_item_configuration_choices` | `id` | `(quote_item_configuration_id, catalog_item_attribute_id)` [R2 §9.3] | `(company_id, catalog_item_attribute_id)` | **sim** |
| **M3** `item_cost_effect_rules` | `id` | `(company_id, catalog_item_id, technical_sheet_version_id, code)`, `(…precedence)` [R2 §9.4] | `(company_id, catalog_item_id, technical_sheet_version_id, is_active)` | **sim** (três) |
| **M4** `item_cost_effect_rule_options` | `id` | `(item_cost_effect_rule_id, catalog_attribute_option_id)` [F2-02 §2.3] | `(company_id, catalog_attribute_option_id)` | **sim** |
| **M5** `quote_item_cost_snapshots` | `id` | — | `(company_id, quote_item_configuration_id)`, `(company_id, catalog_item_id)`, `(company_id, composition_hash)` [R2 §6.2 / F2-01 :248] | **sim** (três) |

### 2.4 O que a R2 diz, literalmente

**[CÓDIGO]** `docs/reports/GRAF-COM-B1-ARQ-02.md:1598-1609` (§9.2), sem edição:

```
id, company_id → companies, catalog_item_id → catalog_items,
technical_sheet_version_id → technical_sheet_versions,
status (varchar 20, default 'draft')          -- draft | ready | archived
width_m decimal(10,4) null, height_m decimal(10,4) null,
linked_to_quote_item boolean default false,
created_by → users, updated_by → users, archived_at nullable, timestamps
unique (company_id, id)                        -- apoio a FKs compostas não usado; só index
index (company_id, catalog_item_id), index (company_id, status)
```

| Fato sobre esse bloco | Consequência |
| --- | --- |
| O **comentário do próprio autor** diz “não usado; **só index**” | a intenção registrada era **índice**, não constraint |
| `unique` está na linha 1607 e é a **única** ocorrência do documento (§2.4.1) | corrigir ou manter é decisão de **uma linha** |
| As tabelas seguintes (§9.3, §9.4) **não** repetem o padrão | a M1 é o **único** ponto de aplicação na F2 |
| [R2 §9.1 :1588] diz que **nenhuma** migration toca tabela existente | a decisão vale só para tabelas **novas** |
| [R2 §10.3 :1727] exige homologação **e** autorização por fase | aprovar F2-D04 **não** autoriza a F2 |

**§2.4.1 Confirmação por varredura:** `grep -n 'company_id, id' docs/reports/GRAF-COM-B1-ARQ-02.md` → **1 ocorrência**, a linha 1607. Não existe segunda menção que obrigue a manter o `unique` (nem em §4, §6, §8, §13, §18).

### 2.5 As tabelas-alvo da B1 **não** têm o padrão — e não podem ter FK composta sem `ALTER`

| Tabela (alvo de FK da F2) | Tem `unique (company_id, id)`? | FK composta da F2 para ela exigiria |
| --- | --- | --- |
| `catalog_items` | **não** | `ALTER TABLE` em tabela **existente** ⇒ **[STOP A-1]** ([F2-02 :296]; [R2 §9.1 “nenhuma migration toca tabela existente”]) |
| `technical_sheet_versions` | **não** | idem |
| `catalog_item_attributes` / `catalog_attribute_options` | **não** | idem |
| `technical_sheet_stages` / `technical_sheet_stage_materials` | **não** | idem |
| `materials` / `productive_resources` / `companies` / `users` | **não** | idem |

**[FATO]** Este é o argumento de duas mãos: (a) o `unique (company_id, id)` da M1 **não serve** para FK composta alguma, porque a M1 **não tem filhos por FK composta** (nem a M2, que a referencia por FK simples); e (b) o caminho inverso — FK composta da F2 para catálogo/ficha — está **bloqueado de qualquer forma**, porque essas tabelas **não** têm o `unique` e adquiri-lo exigiria `ALTER` em tabela existente. Ou seja: **em B1, o `unique (company_id, id)` não habilita nada** — nem hoje, nem como preparação para algo que o contrato permita.

### 2.6 Compatibilidade MySQL 8.0 / Laravel 11 (medida)

| Item | Valor | Fonte |
| --- | --- | --- |
| Imagem do banco | `mysql:8.0` | `docker-compose.yml:46`, `infrastructure/dev/docker-compose.dev.yml:149`, `infrastructure/tests/docker-compose.tests.yml:29`, `infrastructure/sanitization/docker-compose.sanit.yml:30` |
| Framework | `laravel/framework v11.51.0` | `backend/composer.lock` |
| `Schema::getIndexes($table)` | **existe** (`Illuminate/Database/Schema/Builder.php:336`) | permite verificação automatizada de índice (§9.2, V-02) |
| `Schema::getForeignKeys($table)` | **existe** (`Builder.php:388`) | permite provar ausência de FK composta por teste |
| Chave do índice `(company_id, id)` | **16 bytes** (`bigint unsigned` × 2), 2 colunas | muito abaixo dos limites InnoDB (3072 bytes / 16 colunas) — **[INFERÊNCIA]**: não há impedimento físico de criação |
---

## 3. As três alternativas

### 3.1 A — manter `unique (company_id, id)` como está na R2

| O que compra | O que custa |
| --- | --- |
| **Zero desvio textual** da R2 | Constraint que **nunca pode ser violada** (PK) ⇒ proteção = 0 (§1.2) |
| Precedente do repositório (15 tabelas) | Aquelas 15 tinham **pai com FK composta**; a M1 **não** (§2.2) |
| Se um dia houver FK composta para a M1, já está pronto | Esse dia custaria **uma linha** de `ALTER`, como a migration de reparo de `contracts` fez (§2.1) |
| Mantém a linha 1607 sem discussão | **Todo `INSERT`** na M1 paga checagem de unicidade sobre tupla já única, e um índice a mais para manter (buffer pool, redo, backup) |
| — | Mantém viva a contradição **L-05** com a frase “índices: só …” da mesma seção — defeito documental registrado |

### 3.2 B — trocar por `index (company_id, id)` (a recomendação da F2-01)

| O que compra | O que custa |
| --- | --- |
| Elimina a redundância de **integridade** (vira caminho de acesso) | Continua sendo índice **sem consumidor** (§6.2) ⇒ custo de escrita **sem** retorno de leitura |
| Realiza literalmente o comentário “só index” da :1607 | Ainda exige **correção textual** da R2 (trocar a palavra) — o desvio **não é menor** que em C, é o mesmo |
| Útil se a B2 criar listagem por empresa ordenada por `id` | [R2 §9.6 :1673] diz que a configuração é aberta **a partir do item de catálogo** (sem item de menu), logo a listagem nasce **por item**, servida por `(company_id, catalog_item_id)` |
| — | Contraria o critério que a própria F2-02 aplicou à M4: “índice sem consumidor só custa escrita” ([F2-02 :172]) |

### 3.3 C — **não criar nem `unique`, nem `index`** (recomendação desta rodada)

| O que compra | O que custa |
| --- | --- |
| PK `id` já garante a unicidade da tupla; nenhuma integridade se perde | **Correção textual** obrigatória na R2 §9.2 (o mesmo desvio de B, **sem** o custo de escrita de B) |
| Zero objeto sem consumidor; escrita na M1 com **um índice menos** | Se a B2 declarar listagem por empresa ordenada por `id`, será preciso **acrescentar** o índice depois (1 `ALTER … ADD INDEX` *online*, §6.4) |
| Uniforme para M1–M5 e coerente com [F2-02 :172] e com o comentário [R2 :1607] | Nada mais: não toca tabela existente, não muda contrato de fase, não muda API |
| Decisão **reversível a custo mínimo** (acrescentar depois > remover depois) | — |

---

## 4. Comparação A × B × C

### 4.1 Matriz por critério

| Critério | **A** `unique` | **B** `index` | **C** nada |
| --- | --- | --- | --- |
| **1. Integridade** | ganho **0** — a PK já garante (§1.2) | ganho **0** — índice não restringe | ganho **0** — nada se perde |
| **2. Isolamento multiempresa** | **0** — não isola nada (§6.3) | **0** | **0** |
| **3. Desempenho de leitura** | como índice de cobertura, atenderia `WHERE company_id=? ORDER BY id` — consulta **inexistente** no contrato (§6.2) | idem a A | nenhum prejuízo: as consultas declaradas têm índice próprio (§2.3) |
| **4. Desempenho de escrita** | pior: checagem de unicidade + 1 árvore a manter | médio: 1 árvore a manter, sem checagem | **melhor** |
| **5. Armazenamento** | 1 índice redundante (16 B de chave + overhead por linha) | 1 índice redundante (idem) | nenhum |
| **6. Manutenção / DDL** | herda `uq_…` do padrão da casa; remover depois exige `ALTER` | idem | adicionar depois exige `ALTER` — **mais barato** (§6.4) |
| **7. Compatibilidade MySQL 8.0 / Laravel 11** | total | total | total |
| **8. Coerência documental** | mantém L-05 aberto | fecha L-05, corrige a linha | **fecha L-05** e a linha 1607 fica **autoexplicativa** |
| **9. Aderência ao critério da F2-02** (“índice sem consumidor só custa escrita”) | viola (cria constraint sem consumidor) | viola (cria índice sem consumidor) | **cumpre** |
| **Veredito** | **rejeitada** | **aceitável, não recomendada** | **RECOMENDADA** |

### 4.2 Por que o critério 2 (isolamento) é zero nas três alternativas — e precisa ser dito

**[FATO]** Nenhuma das três alternativas isola empresas. `unique (company_id, id)` impede que **a mesma** empresa tenha dois registros com o mesmo `id` — o que a PK já impede — e **não** impede que a empresa A leia a linha da empresa B: quem impede isso é o **filtro `company_id` na consulta**. A crença de que “índice composto = isolamento” é o erro que este parágrafo elimina:

| Camada que **realmente** isola | Evidência no produto |
| --- | --- |
| Escopo obrigatório na consulta | `forCompany($companyId)` — **68** pontos de uso ([R2 :362], citando o `GRAF-COM-B0`); convenção em [R2 §8.6 :1571-1575] |
| `company_id` nunca vem do cliente | [R2 §8.6 :1576] “`company_id` do cliente é **ignorado**; vem do `company.context`” |
| Validação de referência com escopo | `Rule::exists(...)->where('company_id', …)`; resposta **uniforme** para insumo de outra empresa ([R2 §4.13], `D-B1-01`) |
| Prova automatizada | `tests/Support/VerifiesCompanyIsolation.php` (B0.3), aplicado a `/commercial/configurations` e `/commercial/cost-rules` ([R2 §8.6 :1579], §13.6) |
| FK simples + `company_id NOT NULL` | 30 FKs da F2 ([F2-03 §2.6]); `company_id` obrigatório na M1–M5 ([F2-04 §3.4]) |

---

## 5. Aplicação às cinco tabelas

### 5.0 Legenda

Para cada tabela: **(a)** PK; **(b)** índices declarados; **(c)** FK composta que a referencia (consumidor do par); **(d)** consulta declarada que usaria `(company_id, id)`; **(e)** veredito.

### 5.1 M1 — `quote_item_configurations`

| Item | Conteúdo |
| --- | --- |
| (a) PK | `id` — [R2 §9.2 :1601] |
| (b) Índices declarados | `(company_id, catalog_item_id)`, `(company_id, status)` — [:1608] |
| (c) FK composta que a referencia | **nenhuma**. M2 referencia M1 por FK **simples** (`quote_item_configuration_id`, `cascade` — FK-07); M5 por FK simples (`restrict` — FK-25). Nenhuma das 30 FKs da F2 é composta ([F2-03 §2.6]) |
| (d) Consulta que exigiria o par | **não existe**. Endpoints de M1: `POST /configurations`, `GET /configurations/{id}`, `PUT /configurations/{id}`, `POST /configurations/{id}/preview` ([R2 §5.2 :1154-1157]) — **todos por `id`** (PK). Não há `GET /configurations` (listagem) no contrato |
| (e) **Veredito** | **C** — remover a linha `unique (company_id, id)` da :1607; **não** colocar `index` no lugar |

### 5.2 M2 — `quote_item_configuration_choices`

| Item | Conteúdo |
| --- | --- |
| (a) PK | `id` |
| (b) Índices declarados | `unique (quote_item_configuration_id, catalog_item_attribute_id)`, `index (company_id, catalog_item_attribute_id)` — [R2 §9.3 :1626-1627] |
| (c) FK composta que a referencia | **nenhuma**. Nada referencia M2 (não há tabela filha da escolha na F2) |
| (d) Consulta que exigiria o par | “escolhas da configuração X” → servida pelo `unique (quote_item_configuration_id, …)` (prefixo) e, no caminho por empresa, pelo `index (company_id, catalog_item_attribute_id)` |
| (e) **Veredito** | **C** — nada a criar; **manter** exatamente o que a R2 §9.3 declara |

### 5.3 M3 — `item_cost_effect_rules`

| Item | Conteúdo |
| --- | --- |
| (a) PK | `id` |
| (b) Índices declarados | 2 `unique` (por `code` e por `precedence`, ambos com `company_id, catalog_item_id, technical_sheet_version_id`) + `index (company_id, catalog_item_id, technical_sheet_version_id, is_active)` — [R2 §9.4 :1652-1654] |
| (c) FK composta que a referencia | **nenhuma**. M4 referencia M3 por FK simples (`item_cost_effect_rule_id`, `cascade` — **FK-22**) |
| (d) Consulta que exigiria o par | `GET /commercial/cost-rules` (lista por **item/versão**, [R2 §5.2 :1158]) → servida pelo índice de quatro colunas já declarado |
| (e) **Veredito** | **C** — nada a criar (a R2 já não declara o par na M3) |

### 5.4 M4 — `item_cost_effect_rule_options`

| Item | Conteúdo |
| --- | --- |
| (a) PK | `id` |
| (b) Índices declarados | `unique (item_cost_effect_rule_id, catalog_attribute_option_id)`, `index (company_id, catalog_attribute_option_id)` — [F2-02 §2.3] |
| (c) FK composta que a referencia | **nenhuma** |
| (d) Consulta que exigiria o par | “opções da regra X” (prefixo do `unique`); “esta opção é usada por alguma regra?” / “o conjunto é da empresa do contexto” (`index (company_id, catalog_attribute_option_id)`) — [F2-02 §2.3] |
| (e) **Veredito** | **C** — já é o estado decidido na F2-02 ([F2-02 :172]: “**Não** se propõe `unique (company_id, id)` … índice sem consumidor só custa escrita”). Esta rodada **estende o mesmo critério à M1** (§10.3) |

### 5.5 M5 — `quote_item_cost_snapshots`

| Item | Conteúdo |
| --- | --- |
| (a) PK | `id` |
| (b) Índices declarados | `(company_id, quote_item_configuration_id)`, `(company_id, catalog_item_id)`, `(company_id, composition_hash)` — [R2 §6.2], [F2-01 :248] |
| (c) FK composta que a referencia | **nenhuma** (M5 é folha; tem `supersedes_id` apontando para si mesma por FK simples — FK-30) |
| (d) Consulta que exigiria o par | “snapshots da configuração” → servida por `(company_id, quote_item_configuration_id)` |
| (e) **Veredito** | **C** — nada a criar |

### 5.6 Regra de decisão (reproduzível)

**[RECOMENDAÇÃO]** A uniformidade não é “o mesmo comando nas cinco”: é **a mesma regra**, aplicada a cada uma — e ela dá o mesmo resultado:

> **Regra F2-D04.** Em tabela da F2, o par `(company_id, id)` **só** entra no schema quando existir **consumidor declarado**, que só pode ser de dois tipos: **(i)** FK composta que referencie `pai(company_id, id)`; **(ii)** consulta declarada no contrato com filtro por `company_id` **e** ordenação/igualdade por `id` **sem** índice que a atenda. **Com consumidor do tipo (i)** ⇒ `unique` (é requisito do SGBD; a redundância com a PK é o preço). **Com apenas (ii)** ⇒ `index`. **Sem consumidor** ⇒ **nada**.

Aplicação: (i) **0** casos (§2.2); (ii) **0** casos (§5.1(d)–§5.5(d); [R2 §5.2] sem listagem de configurações; [R2 §9.6 :1673] navegação a partir do item de catálogo) ⇒ **C nas cinco**.

### 5.7 Uniforme × por tabela — resposta explícita

| Pergunta do encargo | Resposta |
| --- | --- |
| A recomendação é uniforme ou varia por tabela? | **Uniforme em resultado** (C nas cinco) e **uniforme em critério** (§5.6). Não há exceção a justificar |
| Existe tentação de exceção na M1? | Sim: é a única em que a R2 declara o par. Mas a M1 é justamente a que **não** tem consumidor — a exceção seria manter um objeto por fidelidade textual, não por engenharia |
| Existe tentação de exceção na M3? | Sim, inversa: é a única com **listagem** por endpoint (`/cost-rules`) — e essa listagem é **por item/versão**, já coberta por índice de quatro colunas |

---

## 6. Impacto em FKs, consultas e isolamento

### 6.1 FKs — nenhuma depende do par

| Verificação | Resultado |
| --- | --- |
| FK composta que referencie qualquer das cinco tabelas | **0** ([F2-03 §2.6]: as 30 FKs da F2 são simples; §2.2: as 46 compostas do repositório apontam para 14 tabelas de **outros** módulos) |
| FK composta declarada **entre** M1–M5 | **0** |
| FK composta da F2 para tabela **existente** | **0** e, se tentada, seria **[STOP A-1]** (§2.5) |
| Consequência de remover a linha 1607 | **nenhuma** FK fica sem índice no pai; **nenhuma** fica sem índice no filho |

### 6.2 Consultas — nenhum consumidor declarado

| Fonte de consulta | Precisa de `(company_id, id)`? |
| --- | --- |
| `GET`, `PUT` e `POST …/preview` por `{id}` | **não** — igualdade pela PK |
| Listagem de configurações por empresa | **não existe** no contrato: [R2 §5.2 :1148-1163] lista 9 endpoints e nenhum é `GET /configurations` |
| Listagem de regras (`GET /commercial/cost-rules`, CB1-13) | **não** — é por item/versão ([R2 §5.2 :1158]) |
| Revalidação transacional “a linha é da empresa X?” | **não** — resolve por PK + `where company_id`, coberto pelo índice `(company_id, …)` de cada tabela (§2.3) |
| Navegação na UI | **não** — [R2 §9.6 :1673]: configuração aberta **a partir do item**, sem item de menu |
| Ordenação por `id` com filtro de empresa | **não declarada** em nenhum ponto da R2 |

**[FATO]** “Sem consumidor” aqui **não** é opinião: é a ausência da consulta no contrato, verificável pela lista fechada de [R2 §5.2 :1148-1163]. E há medição possível **depois** da F3, se o Gerente quiser confirmar (§9.2, V-06).

### 6.3 Isolamento — índice não isola (declaração obrigatória)

**[FATO]** Criar, manter ou remover `unique (company_id, id)` **não muda em nada** o isolamento entre empresas: a alternativa C **não enfraquece** a segurança multiempresa e a alternativa A **não a fortalece**. As cinco camadas que isolam estão em §4.2. A prova de isolamento da F2 continua sendo a mesma já exigida — `VerifiesCompanyIsolation` em `/commercial/configurations` e `/commercial/cost-rules` ([R2 §8.6 :1579], §13.6) — e **não** depende desta decisão.

### 6.4 Se e quando o índice passar a ter consumidor

| Cenário futuro | O que fazer | Custo |
| --- | --- | --- |
| B2 cria listagem “minhas configurações” com `WHERE company_id = ? ORDER BY id` | `ALTER TABLE quote_item_configurations ADD INDEX … (company_id, id)` | 1 migration aditiva, `ALGORITHM=INPLACE, LOCK=NONE` — mesmo padrão da migration de reparo de `contracts` (§2.1) |
| Fase futura quiser FK composta **para** a M1 | `ADD UNIQUE KEY … (company_id, id)` **antes** da FK (o pai primeiro) | idem |
| Nenhum dos dois | nada a fazer | zero |

---

## 7. Nomes exatos e limite de 64 caracteres

### 7.1 O padrão de nome do repositório (confirmado por varredura)

**[CÓDIGO]** Todo índice desta família é declarado pelo **builder** com **nome explícito**:

```php
// backend/database/migrations-core/2026_04_22_160009_create_clients_table.php:38
$table->unique(['company_id', 'id'], 'uq_clients_company_id');
$table->index(['company_id', 'status'], 'idx_clients_status');   // :43
```

| Convenção | Prefixo | Ocorrências |
| --- | --- | --- |
| `unique` | `uq_` | **15** arquivos (`3` em `migrations-core` + `12` no congelado) |
| `index` | `idx_` | idem (ex.: `idx_clients_company`, `idx_clients_status`, `idx_clients_parent`) |
| Nome **automático** do Laravel | — | **0** nesta família |

### 7.2 Nomes possíveis para a M1 (medidos caractere a caractere)

| Objeto | Nome no padrão da casa | Nome automático do Laravel | Caracteres (explícito / automático) |
| --- | --- | --- | --- |
| `unique` | `uq_quote_item_configurations_company_id` | `quote_item_configurations_company_id_id_unique` | **39** / **46** |
| `index` | `idx_quote_item_configurations_company_id` | `quote_item_configurations_company_id_id_index` | **40** / **45** |

### 7.3 Conferência contra o limite

| Critério | Valor | Situação |
| --- | --- | --- |
| Limite MySQL de identificador | **64** | — |
| Maior nome envolvido (automático do `unique`) | **46** | **cabe**, com folga de **18** |
| É caso de C-01/C-02 (nomes > 64 que exigiram decisão)? | **não** | C-01 trata dos **3 índices da M5** (nomes automáticos medidos em **70/58/59** — [F2-01 :248]) e C-02 dos **3 nomes de FK da M2** (**68/68/66** — [F2-03 :133]). Este par (45/46) está **fora** dessa lista |
| Nome recomendado | **irrelevante em C** — nenhum dos dois é criado. Se um dia for criado, usar `uq_…`/`idx_…` (padrão da casa) | — |

**[FATO]** Remover a linha 1607 **elimina** um objeto do schema e, com ele, a única dúvida de nomenclatura desta tabela. Nenhum dos quatro nomes chega perto de 64 caracteres — o que **descarta** o argumento “pode truncar e colidir”.

---

## 8. Riscos residuais

| ID | Risco | Prob. | Impacto | Mitigação |
| --- | --- | --- | --- | --- |
| **F2-D04-R1** | A B2 declarar listagem por empresa ordenada por `id` e precisar do índice | **baixa** ([R2 §9.6 :1673] navega a partir do item; não há tela de “todas as configurações”) | baixo — `ALTER … ADD INDEX` *online* | §6.4 registra o procedimento; V-06 mede depois da F3 |
| **F2-D04-R2** | Alguém interpretar C como “não precisamos de `company_id`” | **baixa** | **alto** se ocorrer | §6.3 e §9.1 dizem, em texto, que o isolamento é de aplicação; `company_id NOT NULL` + as 30 FKs continuam obrigatórios ([F2-03], [F2-04]) |
| **F2-D04-R3** | Divergência com a recomendação da F2-01 (B) lida como erro ou retrabalho | **média** | baixo | §10.2 declara a divergência, o motivo (medição nova) e o que mudaria a conclusão |
| **F2-D04-R4** | Emenda textual na R2 §9.2 feita sem ratificação | **média** | médio (documento normativo divergente da implementação) | **F2-D04-P01**: a emenda **só** vale após homologação; até lá o texto fica como está e a implementação **não** começa (F2 não autorizada, [R2 §10.3 :1727]) |
| **F2-D04-R5** | O precedente “por simetria” das 15 tabelas pressionar por A | **média** | baixo | §2.1 mostra que o padrão nasceu como pré-requisito de FK composta; `scale_types` é o único caso sem consumidor — precedente **contra** copiar por simetria |
---

## 9. Texto normativo proposto e como verificar

### 9.1 Emenda proposta à R2 §9.2 (uma linha substituída)

**Antes** (`docs/reports/GRAF-COM-B1-ARQ-02.md:1607`):

```
unique (company_id, id)                        -- apoio a FKs compostas não usado; só index
```

**Depois** (proposta — **só** entra com a homologação de **F2-D04-P01**):

```
-- (company_id, id) NÃO é criado: nenhuma FK composta referencia esta tabela e a PK já
-- garante a unicidade da tupla. Índice composto não isola empresas — o isolamento vem do
-- filtro company_id na consulta (+ forCompany / Rule::exists com escopo).
index (company_id, catalog_item_id), index (company_id, status)
```

E, para as **outras quatro**, a emenda é **declaratória** — nenhuma linha muda; registra-se a regra em §9.2 (nota única abaixo das cinco tabelas):

```
Regra F2-D04 (índices): o par (company_id, id) só entra em tabela da F2 com consumidor
declarado — FK composta que o referencie (⇒ unique, requisito do SGBD) ou consulta
declarada com filtro por company_id e ordenação/igualdade por id sem índice que a atenda
(⇒ index). Sem consumidor: nada. Estado atual: 0 consumidores ⇒ M1–M5 sem o par.
```

### 9.2 Como verificar (V-01 … V-06) — para o aceite da F3

| # | Verificação | Comando / método | Critério |
| --- | --- | --- | --- |
| **V-01** | A M1 **não** tem o par como `unique` **nem** como `index` | teste de feature com `Schema::getIndexes('quote_item_configurations')` | nenhum índice cujo `columns` seja exatamente `['company_id','id']` |
| **V-02** | As cinco tabelas continuam com **pelo menos um** índice iniciado por `company_id` | `Schema::getIndexes()` das cinco | `>= 1` em cada (prova que C não removeu cobertura existente) |
| **V-03** | Nenhuma FK composta foi criada na F2 | `Schema::getForeignKeys()` das cinco | `count(columns) === 1` em **todas** (30 FKs simples) |
| **V-04** | `company_id` continua obrigatório | teste de inserção sem `company_id` | falha de constraint (`NOT NULL`) |
| **V-05** | Isolamento continua provado por aplicação | `VerifiesCompanyIsolation` em `/commercial/configurations` e `/commercial/cost-rules` ([R2 §8.6 :1579]) | **404** para registro de outra empresa |
| **V-06** | (opcional, pós-F3) Nenhuma consulta real pede o par | `SHOW STATUS LIKE 'Com_select'` + `performance_schema.events_statements_summary_by_digest` durante o roteiro CDP | **0** digests com `ORDER BY id` sob filtro de `company_id` **sem** índice adequado (`Using filesort` inesperado) |

**[RECOMENDAÇÃO]** V-01 a V-05 entram no aceite da **F3** junto com os testes já previstos ([R2 §13.6]); custam **um** teste de feature e não dependem de dados de produção. V-06 é evidência de apoio, não bloqueio.

---

## 10. Divergências declaradas

### 10.1 Com a F2-02 (M4) — **nenhuma**

[F2-02 :172] já decidiu “sem `unique (company_id, id)`; índice sem consumidor só custa escrita”. Esta rodada **aplica o mesmo critério à M1** e chega à mesma conclusão. **Coerência total.**

### 10.2 Com a F2-01 — **divergência real, declarada**

| Ponto | F2-01 (:632) | Esta rodada (F2-05) | Por quê |
| --- | --- | --- | --- |
| Criação | “**criar `index (company_id, id)`**” (alternativa **B**) | **não criar nada** (alternativa **C**) | A F2-01 **não** mediu consumidores; concluiu pela **intenção** do comentário (“só index”). Medido agora: **0 consumidores** (§6.2) ⇒ B também é objeto sem uso, só que de leitura |
| `unique` | rejeitado — **acordo** | rejeitado — **acordo** | ambos: redundante com a PK |
| Natureza | “cosmético de índice” | “**não** é cosmético: é custo de escrita sem retorno + objeto a manter” | Com 0 consumidores, o custo é **maior** que o ganho — o oposto de cosmético |

**O que mudaria a conclusão:** se a B2 declarar listagem por empresa com `ORDER BY id` (ou se uma fase futura criar FK composta para a M1), **B passa a ser correta** e C deixa de valer — §6.4 já traz o procedimento. Ou seja, a divergência é **de estado do contrato**, não de critério: com consumidor, B seria a resposta.

### 10.3 Com a R2 — **uma linha**

A R2 §9.2 **declara** um objeto que esta rodada recomenda **não criar**. A divergência é resolvida por **emenda textual** (§9.1), condicionada a **F2-D04-P01**. Enquanto não homologada, o estado é: *documento diz A; recomendação diz C; implementação não começou* — situação **sem risco de schema divergente**, porque a F2 depende de autorização por fase ([R2 §10.3 :1727]).

### 10.4 Com a prática do repositório — **sim, e é intencional**

15 tabelas carregam o padrão (§2.1). Esta rodada **não** o replica na F2 porque o padrão nasceu para FK composta e a F2 não tem nenhuma. **Não** se propõe remover o padrão das 15 tabelas existentes — elas têm FK composta de verdade (14 são pais reais) e mexer nelas seria `ALTER` em tabela existente (**[STOP]**, [R2 §9.1 :1588]).

---

## 11. Decisão, pendência e regra de parada

### 11.1 Nenhuma tabela existente precisa ser alterada — verificação da regra de parada

| Condição da regra de parada | Ocorre? | Evidência |
| --- | --- | --- |
| A recomendação **altera tabela existente**? | **não** | todos os objetos em discussão estão em tabelas **novas** (`Schema::create`); as 15 tabelas com o padrão **não** são tocadas (§10.4) |
| A recomendação **contradiz decisão aprovada** (`D-B1-01`…`D-B1-09`)? | **não** | nenhuma das 9 decisões aprovadas trata de índice/schema ([R2 §16.1 :2139-2147], §0.5) |
| A recomendação **contradiz a R2 vigente**? | **sim, em uma linha** | [R2 §9.2 :1607] — resolvida por emenda textual sujeita a **F2-D04-P01** (§10.3) |
| A recomendação **exige rodar** banco, migration ou suíte? | **não** | é decisão de schema a ser **implementada na F3**; esta rodada não executa nada (§0.3) |

**[FATO]** Como a única contradição é com um **texto ainda não homologado** e a correção está explicitamente condicionada à ratificação, **não há conflito que exija `[STOP]`**; o que existe é uma **pendência de ratificação** (§11.2). Se o Gerente **não** ratificar a emenda, o resultado é: a R2 permanece com A (texto atual) e a F3 implementa o que a R2 disser — decisão dele, sem retrabalho escondido. **Não há terceira via silenciosa.**

### 11.2 F2-D04-P01 — a pendência única desta decisão

> **F2-D04-P01 · Emenda textual na R2 §9.2 (:1607).**
> **O que se pede:** aprovar a substituição da linha `unique (company_id, id)` pelo comentário normativo de §9.1 (que registra *por que* o par não é criado e que índice composto não isola empresa), mantendo `index (company_id, catalog_item_id)` e `index (company_id, status)`.
> **Quem decide:** Gerente. **Quando:** junto da homologação da R2 (§0.5) ou na autorização da F3 — o que vier primeiro.
> **Estado se NÃO ratificar:** a R2 fica como está e a F3 deve implementar `unique (company_id, id)` na M1 (alternativa **A**), com as consequências de §3.1 registradas e **L-05** permanecendo aberto.
> **Estado se ratificar:** alternativa **C** aprovada; a F3 implementa M1–M5 **sem** o par e inclui V-01…V-05 no próprio aceite (§9.2).

### 11.3 Resumo executivo da recomendação

| Pergunta do encargo | Resposta |
| --- | --- |
| As cinco tabelas precisam de `unique (company_id, id)`? | **Não.** Redundante com a PK; nenhuma FK composta as referencia; a integridade não muda |
| Precisam de `index (company_id, id)`? | **Não.** Nenhum consumidor declarado; as consultas reais já têm índice iniciado por `company_id` nas cinco tabelas |
| Então o que se cria? | **Nada** (alternativa **C**), com a linha [R2 §9.2 :1607] substituída por comentário normativo |
| É uniforme ou varia por tabela? | **Uniforme em resultado e em critério** (§5.6, §5.7) |
| Isso enfraquece o isolamento multiempresa? | **Não.** Índice não isola; o isolamento é de aplicação (§4.2, §6.3) |
| Existe custo em não criar? | Só o de **acrescentar depois**, se a B2 criar listagem por `id` — 1 `ALTER … ADD INDEX` *online* (§6.4) |
| Precisa alterar tabela existente? | **Não** (§11.1) |
| Diverge de rodadas anteriores? | Da **F2-01** sim, declarado e justificado (§10.2); da **F2-02** e do critério da casa, **não** (§10.1, §10.4) |
| O que fica pendente? | **F2-D04-P01** (ratificação da emenda) — **única** pendência |

---

## 12. Declaração de escopo cumprido

| Item do encargo | Situação |
| --- | --- |
| Decidir `unique` × `index` × nada para M1–M5 | **feito** — C nas cinco (§3, §5), com matriz por critério (§4) |
| Provar quem consome o par | **feito** — 0 FKs compostas para a F2, 0 consultas declaradas (§2.2, §6.1, §6.2) |
| Responder explicitamente sobre uniformidade | **feito** — §5.6, §5.7, §11.3 |
| Definir nomes exatos ≤ 64 caracteres (caso se crie) | **feito** — 39/40 explícitos, 46/45 automáticos, todos cabendo (§7) |
| Declarar que índice **não** isola empresa | **feito** — §4.2, §6.3 e no próprio texto normativo (§9.1) |
| Não alterar R2, código, schema ou dados | **cumprido** — §0.3; nenhum arquivo além deste relatório foi escrito |
| Registrar divergências em vez de silenciá-las | **feito** — §10.1–§10.4, com o que mudaria a conclusão (§10.2) |
| Entregar texto normativo + verificação | **feito** — §9.1 (emenda) e §9.2 (V-01…V-06) |
| Não iniciar a F2 | **cumprido** — nenhuma fase autorizada; V-01…V-05 são **proposta** de aceite |

**[FATO]** Nada foi executado contra banco, migration, suíte ou build nesta rodada; portanto **não há resultado de teste a reportar** — apenas leitura medida (§0.2 e Anexo A). A ausência de evidência de execução **não** é omissão: é o escopo declarado (decisão documental somente leitura).

---

## Anexo A — Comandos reproduzíveis

Todos executados na raiz do produto (`/Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica`), somente leitura.

| # | Objetivo | Comando |
| --- | --- | --- |
| 1 | Tabelas de `migrations-core` com o padrão | `grep -rn "uq_.*_company_id'" backend/database/migrations-core/` |
| 2 | Arquivos do diretório congelado com o padrão | `grep -rln 'uq_.*_company_id' backend/database/migrations/ \| wc -l` |
| 3 | FK composta em SQL cru — total e pais | ver **§A.1** (regex aceita as duas formas de escrita) → **46** linhas, **14** pais |
| 4 | … separadas por diretório | o mesmo `grep`, um diretório por vez → `migrations-core` **7** linhas · `migrations` **39** linhas |
| 5 | FK composta pelo builder (prova de ausência) | `grep -rn "foreign(\[" backend/` e `grep -rn "references(\[" backend/` → **0** nos dois |
| 6 | FK pelo builder (total, todas simples) | `grep -rn 'foreignId(\|foreign(' backend/database/migrations*/ \| wc -l` |
| 7 | Unicidade do termo na R2 | `grep -n 'company_id, id' docs/reports/GRAF-COM-B1-ARQ-02.md` → **1** (linha 1607) |
| 8 | Comprimento dos identificadores | `for n in quote_item_configurations_company_id_id_unique quote_item_configurations_company_id_id_index uq_quote_item_configurations_company_id idx_quote_item_configurations_company_id; do printf '%s = %s\n' "$n" "${#n}"; done` |
| 9 | Migration de reparo de `contracts` (finalidade e forma) | `grep -n 'ADD UNIQUE\|ALGORITHM\|PRÉ-REQUISITO\|impossível porque' backend/database/migrations/2026_09_15_090000_add_company_id_id_unique_to_contracts_table.php` |
| 10 | APIs de introspecção disponíveis | `grep -n 'function getIndexes\|function getForeignKeys' backend/vendor/laravel/framework/src/Illuminate/Database/Schema/Builder.php` |
| 11 | Endpoints de M1/M3 (prova de ausência de listagem por empresa) | `sed -n '1148,1163p' docs/reports/GRAF-COM-B1-ARQ-02.md` |
| 12 | Navegação sem item de menu | `sed -n '1668,1676p' docs/reports/GRAF-COM-B1-ARQ-02.md` |
| 13 | Declaração real do padrão numa migration | `sed -n '30,45p' backend/database/migrations-core/2026_04_22_160009_create_clients_table.php` |

**[FATO]** Os comandos 1–13 são de leitura (`grep`, `sed`, `printf`, `wc`) e nenhum altera arquivo, banco ou estado. Os números de §1.4, §2.1, §2.2 e §7.2 saíram deles.

### A.1 Comando 3 — regex usada (aceita as duas formas de escrita do `REFERENCES`)

```bash
grep -rhoE 'REFERENCES `?[a-z_]+`? *\(`?company_id`?, *`?id`?\)' \
  backend/database/migrations/ backend/database/migrations-core/ \
  | sed -E 's/REFERENCES `?//; s/`? *\(.*//' | sort | uniq -c | sort -rn
```

**Saída medida (46 linhas, 14 pais):** `clients` 10 · `roles` 8 · `work_sites` 7 · `shift_types` 4 · `site_shifts` 3 · `supervisors` 2 · `posts` 2 · `operational_implantations` 2 · `implantation_areas` 2 · `client_groups` 2 · `work_scales` 1 · `implantation_tasks` 1 · `employees` 1 · `contracts` 1. **Nenhum** pai pertence à F2 (M1–M5) e `scale_types` **não** aparece — §2.1 e §2.2.

**[FATO]** A primeira tentativa de medir isso com a regex `[a-z_]*(company_id, id)` devolveu **38** linhas / **11** pais, porque as **8** linhas escritas com **backticks** (`REFERENCES \`pai\`(\`company_id\`, \`id\`)`, todas no diretório congelado) não casavam — o congelado tem **31** linhas sem backtick + **8** com backtick = **39**; `migrations-core` tem **7**, todas sem backtick. O erro foi **detectado e corrigido** nesta rodada, e é a razão de a regex definitiva ser publicada aqui em vez de apenas citada: quem repetir a medição com a forma mais frouxa obtém **38** em vez de **46** e conclui errado.
