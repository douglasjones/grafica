# GRAF-BASE-04.B0 — Contrato técnico de fichas técnicas e roteiros produtivos

**Produto:** GPROS Gráfica
**SPEC:** GRAF-BASE-04.B0 (contrato técnico, sem implementação)
**Documento de entrada:** `docs/reports/GRAF-BASE-04A-definicao-funcional.md`
**Documentos predecessores:** GRAF-BASE-01 (materiais), GRAF-BASE-02 (recursos produtivos), GRAF-BASE-03 (processos e operações)
**Data:** 20/10/2026
**Status:** contrato fechado para execução da GRAF-BASE-04.B — **nenhuma pendência bloqueante**
**Natureza da entrega:** documento de engenharia. **Nenhum** arquivo de código, migration, seeder, teste ou
commit foi criado/alterado nesta SPEC.

---

## 0. Resumo executivo

Este documento converte a definição funcional da GRAF-BASE-04.A em um contrato técnico executável:
modelo físico, chaves, invariantes, máquina de estados, contratos de API, validações com mensagens,
fluxo de interface, critérios de aceite e fronteira com o motor de custo (04.C).

**Decisões consolidadas (fecham as ambiguidades que a 04.A deixou em aberto):**

| # | Ambiguidade da 04.A | Fechamento neste contrato | Seção |
|---|---|---|---|
| C-01 | P-3/P-4 — variáveis com ou sem efeito | Variáveis **descritivas**; **nenhuma** tabela de efeitos; nenhum motor de avaliação | §3.8, §9.3 |
| C-02 | P-5 — versionar na 04.B? | **Sim**: versão ativa **imutável**; edição só em `draft`; histórico preservado | §4 |
| C-03 | P-6 — precedência de setup | Setup **só na etapa** (`setup_time_minutes` + `setup_cost`); sem `setup_source`; sem soma com a origem | §3.5, §9.2 |
| C-04 | P-7 — conversão de unidades | **Fatores explícitos** (versão + vínculo de material); **proibida** equivalência presumida; sem fator → **não apta ao cálculo** | §3.9, §3.11, Anexos A/B |
| C-05 | P-1 — política de perda | `waste_percent` decimal(5,2), `0..100`, default `0`, **declarado por material da etapa**; a 04.B **não calcula** perda | §3.7, §9.3 |
| C-06 | P-2 — terceirização | Custo declarado por `per_unit` ou `per_batch`; **sem** cadastro de fornecedores; nome do fornecedor é texto informativo | §3.5 |
| C-07 | Identidade x variante x versão (D2) | **3 níveis**: produto = `catalog_items` (FK), variante = `technical_sheets`, versão = `technical_sheet_versions` | §3.3, §3.4 |
| C-08 | Log de versão (04.A §13.3, item 1) | **Não** haverá tabela de log dedicada: versões + `audit_log` + colunas de ativação entregam a trilha | §4.8 |
| C-09 | Prefixo de rota (04.A §13.3, item 6) | `/api/v1/technical-sheets` (convenção real do produto), não `/api/v1/productive/technical-sheets` | §5.1, I-01 |
| C-10 | Edição de ficha ativa (04.A §13.4, item 9) | `PUT` em versão ativa devolve **409**; a interface **cria a nova versão** ao clicar em "Editar" — sem mutação implícita | §4.5, I-04 |

**Inconsistências da 04.A identificadas e tratadas (sem sobrescrita silenciosa):** 14 (I-01 a I-14, §10).
**Pendências residuais:** 10 (P-B0-01 a P-B0-10, §11) — **nenhuma bloqueante**.

---

## 1. Contexto, escopo e método

### 1.1 Objetivo

Resolver as ambiguidades da definição funcional (GRAF-BASE-04.A) e fixar o contrato técnico que a
GRAF-BASE-04.B deve implementar:

1. modelo físico completo (tabelas, colunas, tipos, chaves, índices, integridade referencial);
2. separação formal entre identidade do produto, variante produtiva e versão;
3. unidades, dimensões e conversões explícitas (sem equivalência presumida);
4. semântica única de quantidade base, consumo por unidade e consumo por lote;
5. máquina de estados, ativação, imutabilidade e reativação;
6. compatibilidade com operações, materiais, recursos e itens inativados;
7. contratos de API e validações com mensagens em pt-BR;
8. fluxo de interface compatível com `DataGrid`, navegação e permissões existentes;
9. fronteira explícita entre parâmetro produtivo (04.B) e cálculo de custo (04.C).

### 1.2 Fora do escopo (explícito)

- Cálculo de custo, markup, margem, preço, snapshot de orçamento (04.C).
- Motor de avaliação de variáveis, tabelas de decisão, fórmulas, multiplicadores.
- Cadastro de fornecedores, ordens de compra, lead time, prazo de terceiro.
- Estoque, apontamento de produção, ordem de produção, capacidade finita, sequenciamento.
- Qualquer alteração de schema, constante, rota, tela ou teste **existente**.
- Qualquer alteração no comportamento das telas de materiais, recursos produtivos, processos e operações.

### 1.3 Método e ferramentas

| Etapa | Ferramenta | Resultado |
|---|---|---|
| Descoberta de arquitetura/dependências | **CodeGraph CLI 1.4.1** (`codegraph explore`, `codegraph status`) — contingência | Índice local com 348 arquivos, 4.604 nós e 9.191 arestas; `codegraph explore "ProductiveOperationService"` confirmado, com código relido do disco |
| Verificação de contratos existentes | Leitura direta (`read_files`) | migrations, models, services, controllers, testes, frontend |
| Verificação de convenções | `grep`/`ls` no repositório | rotas, seeders, navegação, precisões decimais, motor de banco |

**Contingência registrada (obrigatória):** a ferramenta MCP `codegraph_explore` **não está disponível**
neste ambiente. Conforme `AGENTS.md`, a descoberta foi executada pela CLI `codegraph` (v1.4.1) e o
indicador do índice foi verificado antes do uso (`codegraph status`: 348 arquivos indexados; a exploração
releu o código do disco, sem cache obsoleto). Nenhuma conclusão depende exclusivamente do índice: todas as
afirmações de schema/contrato foram conferidas por leitura direta dos arquivos de §1.4.

### 1.4 Base de código inspecionada (CONFIRMADO)

| Arquivo | Uso no contrato |
|---|---|
| `backend/database/migrations-core/2026_10_20_140100_create_catalog_items_table.php` | unidades do item comercial, unicidade de código, FK de empresa |
| `backend/database/migrations-core/2026_10_20_160100_create_materials_table.php` | unidades e precisões de material |
| `backend/database/migrations-core/2026_10_20_170000_create_productive_resources_table.php` | custo/hora, unidade de capacidade |
| `backend/database/migrations-core/2026_10_20_180000_add_capacity_and_setup_cost_to_productive_resources.php` | `nominal_speed`, `speed_unit`, `setup_time_minutes`, `fixed_setup_cost` |
| `backend/database/migrations-core/2026_10_20_190200_create_productive_operations_table.php` | setup/tempo de execução da operação (sem base declarada) |
| `backend/database/migrations-core/2026_10_20_190300_create_productive_operation_resources_table.php` | convenção de vínculo N:N com `company_id` redundante |
| `backend/database/migrations-core/2026_10_20_190400_create_productive_operation_materials_table.php` | `quantity`/`unit` da operação (default, não herança) |
| `backend/database/migrations-core/2026_10_20_190500_provision_productive_processes_navigation.php` | padrão de provisionamento idempotente de menu e replicação de permissões |
| `backend/app/Modules/ProductiveProcesses/Services/ProductiveOperationService.php` | transações, auditoria, unicidade e bloqueio de vínculo inativo |
| `backend/app/Modules/ProductiveProcesses/Controllers/ProductiveOperationController.php` | envelope de resposta, `permissions()`, `companyId()` |
| `backend/app/Services/Audit/AuditLogService.php` | contrato de auditoria (`action`, `entity`, `entity_id`, `before`, `after`) |
| `backend/app/Support/Models/TracksUserAudit.php` | preenchimento automático de `created_by`/`updated_by` |
| `backend/app/Modules/*/Models/{CatalogItem,Material,ProductiveResource,ProductiveOperation}.php` | constantes de status e vocabulários de unidade |
| `backend/database/seeders/CoreModuleSeeder.php` | slugs e ordem de menu do agrupador `productive` |
| `backend/tests/Feature/ProductiveProcessesModuleTest.php` | padrão de teste de feature (tenant, permissões, auditoria) |
| `frontend/app/(main)/operacoes-produtivas/page.tsx` + `frontend/components/ui/DataGrid.tsx` | padrão real de listagem (paginação de servidor com `DataGrid` em modo apresentação) |

**Convenções confirmadas que este contrato respeita:**

- PHP 8 / Laravel com módulos em `app/Modules/<Modulo>/{Controllers,Models,Requests,Services,Presenters}`.
- Migrations **exclusivamente** em `backend/database/migrations-core` (o diretório `database/migrations`
  está congelado, conforme `AGENTS.md`).
- `company_id` redundante em tabelas de vínculo, com `foreignId()->constrained('companies')->cascadeOnDelete()`.
- `TracksUserAudit` + `AuditLogService` para rastreabilidade.
- Decimais serializados como **string** nos presenters.
- Envelope `{ "data": ..., "message": ... }`; erros `422` com `{ "message": ..., "errors": {...} }`.
- MySQL 8.0 em desenvolvimento, homologação e testes (`phpunit.xml` sem SQLite; `docker-compose` com `mysql:8.0`).

---

## 2. Decisões aprovadas e regras derivadas

### 2.1 Decisões aprovadas (entrada normativa)

As decisões abaixo foram aprovadas pelo Product Owner após a GRAF-BASE-04.A e **prevalecem** sobre
qualquer proposta daquele documento. Elas fecham P-1, P-2, P-3, P-4, P-5, P-6 e P-7.

| # | Decisão aprovada | Consequência normativa neste contrato |
|---|---|---|
| **DA-01** | O roteiro produtivo **pertence à versão da ficha**. Não existe roteiro global reutilizável. | Etapas, recursos de etapa, materiais de etapa e variáveis são filhos de `technical_sheet_versions` (§3.3–§3.8). Nenhuma tabela de roteiro independente. |
| **DA-02** | Separar conceitualmente **identidade**, **variante produtiva** e **número da versão**; definir chaves, unicidade e ativação. | Três níveis (§3.2): produto = `catalog_items.id`; variante = `technical_sheets` com `UNIQUE (company_id, code)`; versão = `technical_sheet_versions` com `UNIQUE (technical_sheet_id, version)`. |
| **DA-03** | Tempo, material e recurso **declarados na etapa são autoritativos**; não há herança dinâmica da operação. | Nenhuma FK de parâmetro aponta para `productive_operations`, `productive_operation_resources` ou `productive_operation_materials`. A operação é referência de catálogo; nenhum parâmetro é herdado, copiado ou sugerido automaticamente nesta fase (§3.5; pré-preenchimento adiado em P-B0-10). |
| **DA-04** | O versionamento entra já na GRAF-BASE-04.B, com **versão ativa imutável**. | Máquina de estados de §4.2/§4.3; `PUT` só em `draft`; nenhuma escrita em versão `active` ou `inactive`. |
| **DA-05** | Variáveis produtivas são **descritivas**, sem motor de avaliação. | `technical_sheet_variables` sem tabela de efeitos, sem fórmula, sem multiplicador, sem tabela de decisão (§3.8, §9.3). |
| **DA-06** | `setup_time_minutes` e `setup_cost` existem **apenas no nível da etapa**. | Um único par de colunas em `technical_sheet_stages`; **sem** `setup_source`; proibida soma com `productive_operations.setup_time_minutes` ou `productive_resources.fixed_setup_cost` (§9.2). |
| **DA-07** | **Não presumir equivalência** entre unidade, milheiro, folha, resma, área ou qualquer grandeza; conversões **explícitas no vínculo**. | Fatores obrigatórios e declarados (§3.9); nenhum fator default diferente de 1; ausência de fator bloqueia a aptidão ao cálculo (§4.6). |
| **DA-08** | `waste_percent` de `0` a `100`, default `0`, **sem cálculo de perda nesta fase**. | Coluna em `technical_sheet_stage_materials` com validação de faixa; a 04.B apenas armazena e devolve (§9.3). |
| **DA-09** | Custo terceirizado **declarado por etapa**, com base **por unidade ou por lote**; **sem** cadastro de fornecedor. | `is_outsourced`, `outsourced_cost`, `outsourced_cost_basis`; nome do fornecedor apenas como texto informativo, sem FK e sem uso em cálculo (§3.5). |
| **DA-10** | Preservar integralmente os módulos existentes (catálogo, materiais, recursos, processos/operações). | Somente migrations **aditivas** novas; nenhuma coluna, índice ou constante alterada em tabelas existentes (§3.10). |

### 2.2 Regras derivadas (obrigatórias na implementação)

Regras que **não** são decisões de negócio novas: são consequências diretas das DA-xx, de regras já
aprovadas na 04.A (§4.7, §5.7, §7.3, §8.x) ou de restrições técnicas do produto. Cada regra indica a
justificativa e onde é aplicada.

| # | Regra derivada | Justificativa | Aplicação |
|---|---|---|---|
| **R-01** | A identidade do produto **não** é duplicada: `technical_sheets.catalog_item_id` referencia `catalog_items`, e nome/unidade comercial são lidos da origem (somente leitura). | Evita divergência item ↔ ficha (04.A §6.6) sem criar tabela de identidade paralela. | §3.3, §5.3.1 |
| **R-02** | No máximo **uma versão `active`** e no máximo **um `draft`** por variante, garantidos por índice único com coluna-guarda. | DA-02 exige regra de ativação determinística; MySQL 8.0 não possui índice único parcial. | §3.4, §4.4 |
| **R-03** | Várias variantes do mesmo produto podem estar ativas ao mesmo tempo; escolher a variante é responsabilidade do motor de custo (04.C), que recebe a ficha explicitamente. | Não confundir variante com versão (DA-02); a 04.B não elege "ficha padrão". | §4.4, P-B0-05 |
| **R-04** | Toda grandeza numérica tem semântica fixa: `base_quantity`/`base_unit` definem o **lote base**; material `per_unit` = por 1 unidade-base; material `per_batch` = por 1 lote; tempo de execução = por 1 unidade-base; setup = por lote. | Elimina a ambiguidade de `quantity` apontada em 04.A §6.2. | §3.11, Anexo B |
| **R-05** | Nenhuma conversão é inferida. Fator ausente quando as unidades diferem → bloqueio de aptidão; fator presente quando as unidades são iguais → deve ser `1` ou nulo. | DA-07. | §3.9, §3.11, §4.6 |
| **R-06** | Versão `active` é imutável: qualquer alteração exige nova versão `draft`, criada por endpoint explícito. | DA-04; evita versões acidentais criadas a cada `PUT`. | §4.5 |
| **R-07** | Reativação é permitida **somente para a versão corrente** (maior `version` da variante); versões históricas não voltam a ser ativas. | Evita "rollback silencioso" de parâmetros sem rastro de nova versão. | §4.3, P-B0-09 |
| **R-08** | Ativação exige que **todas** as referências (item, operações, recursos, materiais, atributos) estejam ativas e da mesma empresa. | 04.A §5.7 e §13.4 (itens 3 e 6). | §4.6 |
| **R-09** | Inativação posterior de material/recurso/operação/item **não** invalida versão já ativa; o detalhe passa a exibir aviso. Nova ativação exige referências válidas. | 04.A §8.4; evita quebrar fichas históricas. | §4.6, §6.3, §6.7 |
| **R-10** | Versão ativa nunca é excluída; exclusão só existe para ficha **nunca ativada** (soft delete), com permissão `delete`. | 04.A §8.4; sem exclusão física em nenhum caso. | §4.7 |
| **R-11** | O `PUT` da versão **sincroniza** filhos por `id` (atualiza, cria, remove ausentes), preservando ids quando enviados — não é substituição cega do documento. | 04.A §13.4 item 8; reduz ruído de auditoria e mantém estabilidade de referência na UI. | §5.6 |
| **R-12** | Toda leitura/escrita é filtrada pelo `company_id` da sessão; registro de outra empresa responde `404`. | 04.A §8.1; padrão dos módulos existentes. | §3.12, §5.10 |
| **R-13** | Nenhum registro é excluído fisicamente; filhos só desaparecem por sincronização de rascunho ou exclusão de ficha nunca ativada. | Padrão do produto + R-10. | §4.7 |
| **R-14** | Auditoria em criação/edição/ativação/inativação/nova versão/exclusão, com `before`/`after` resumidos (sem despejo integral do documento). | 04.A §8.3; volume controlado. | §4.8 |
| **R-15** | Variáveis do tipo `catalog_attribute` validam o valor contra as opções do atributo referenciado (leitura), sem criar lista de valores própria. | Reuso de `catalog_item_attributes`/`catalog_attribute_options` (04.A §4.4); nenhuma estrutura nova. | §3.8, §5.9 |
| **R-16** | Toda validação de aptidão ao cálculo é **derivada** (calculada na leitura), nunca persistida como flag editável. | Evita divergência entre flag e dados (§5.6). | §4.6, §5.8 |

### 2.3 Precedência normativa

Em caso de conflito, vale esta ordem: **(1)** decisões aprovadas (DA-01…DA-10) → **(2)** este contrato →
**(3)** GRAF-BASE-04.A → **(4)** comportamento atual do código. Conflito não resolvido por esta ordem deve
ser registrado como pendência (§11) e **não** decidido silenciosamente na implementação.

---

## 3. Modelo de dados

### 3.1 Convenções de schema

| Item | Convenção | Origem |
|---|---|---|
| Nomes | `snake_case`, plural, prefixo `technical_sheet_*` | padrão do repositório |
| Chave primária | `$table->id()` (`bigIncrements`) | migrations existentes |
| Empresa | `foreignId('company_id')->constrained('companies')->cascadeOnDelete()` em **todas** as tabelas | `190300`/`190400` |
| FK de conteúdo | `cascadeOnDelete()` quando o pai é a própria ficha (versão/etapa/vínculo) | `190300`/`190400` |
| FK de referência | `restrictOnDelete()` para item, operação, recurso, material e atributo de catálogo (diferença deliberada em relação à BASE-03 — §3.12) | DA-10 / R-01 |
| Auditoria | `TracksUserAudit` (`created_by`, `updated_by`) nas tabelas raiz (ficha, versão) | `TracksUserAudit` |
| Timestamps | `$table->timestamps()` em todas as tabelas | padrão |
| Exclusão lógica | `softDeletes()` **apenas** em `technical_sheets` | R-10 / R-13 |
| Dinheiro | `decimal(15,4)` — igual a `materials.reference_cost`, `productive_resources.hourly_cost` e `fixed_setup_cost` | §10 (I-03) |
| Quantidade | `decimal(12,4)` (materiais) e `decimal(10,4)` (multiplicidade de recurso) | `190300`/`190400` |
| Fatores de conversão | `decimal(16,6)` | precisão necessária para imposição/rendimento (Anexo B) |
| Percentual | `decimal(5,2)` com validação `0..100` | DA-08 |
| Tempo | `decimal(10,4)` (execução por unidade-base, igual a `190200`) e `decimal(10,2)` (setup, minutos — folga sobre o `(8,2)` de `productive_operations.setup_time_minutes`) | `180000`/`190200` |
| Serialização | presenter devolve decimal como **string** e datas em ISO-8601 | presenters existentes |
| Enums | `string(20)` + constantes no model (não `enum` nativo do MySQL) | padrão dos módulos existentes |

> **Por que `string` + constantes e não `enum` nativo:** o produto usa `status` como `string(20)` com
> `STATUSES`/`LABELS` no model (confirmado em `CatalogItem`, `Material`, `ProductiveResource`,
> `ProductiveOperation`). Manter o padrão evita migrations destrutivas para incluir valores.

### 3.2 Três níveis: identidade, variante e versão (DA-02)

| Nível | Conceito | Materialização | Chave de unicidade | O que muda ao evoluir |
|---|---|---|---|---|
| **1 — Identidade do produto** | Qual item do catálogo é produzido | `catalog_items.id` (tabela existente, **sem alteração**) | já existente | nunca muda por causa da ficha |
| **2 — Variante produtiva** | Uma alternativa produtiva do item (ex.: offset x digital, 4x0 x 4x4) | `technical_sheets` (linha) | `UNIQUE (company_id, code)` | nome/notas; o `code` é imutável após a primeira ativação |
| **3 — Versão** | Fotografia imutável dos parâmetros da variante | `technical_sheet_versions` (linha) | `UNIQUE (technical_sheet_id, version)` | nada: versão ativa é imutável; evolui-se criando a próxima versão |

**Regras de chave e unicidade (fechamento de DA-02):**

1. `technical_sheets.code` identifica a **variante** dentro da empresa (`UNIQUE (company_id, code)`), com
   normalização `trim` + `strtoupper` (mesmo padrão de `CatalogItem`/`Material`).
2. `technical_sheets.catalog_item_id` **não** é único: um item pode ter várias variantes ativas (R-03).
3. `technical_sheet_versions.version` é inteiro sequencial **por variante**, começando em `1`, nunca
   reaproveitado (nem após exclusão de rascunho — ver §4.7, nota sobre numeração).
4. "Versão corrente" = maior `version` da variante (não necessariamente a ativa).
5. No máximo **uma ativa** e **um rascunho** por variante (R-02), garantidos por
   `UNIQUE (technical_sheet_id, active_guard)` e `UNIQUE (technical_sheet_id, draft_guard)`, onde as
   guardas são `TINYINT NULL` preenchidas pelo service (`1` quando o status correspondente, `NULL` caso
   contrário). Em MySQL, valores `NULL` não colidem em índice único — é o substituto determinístico do
   índice parcial, inexistente no MySQL 8.0.
6. Alternativa **não** é versão: criar uma variante nova é criar outra linha em `technical_sheets`
   (novo `code`); criar uma versão nova é `POST /versions` na mesma variante. Nenhum dos dois caminhos
   aceita "reaproveitar" o outro.

**Diagrama das relações:**

```text
catalog_items (existente)                     productive_operations (existente)
      │ 1                                              │ 1
      │                                                │
      │ N                                              │ N
technical_sheets ──1:N── technical_sheet_versions ──1:N── technical_sheet_stages
   (softDelete)              (imutável quando active)         │        │
      │                                                       │        │
      │                                                  1:N  │        │ 1:N
      │                                                       ▼        ▼
      │                                   technical_sheet_stage_resources
      │                                   technical_sheet_stage_materials
      │                                                       │
      │                                                       └── FK → productive_resources / materials
      │
      └── technical_sheet_versions ──1:N── technical_sheet_variables
                                                   │
                                                   └── FK (opcional) → catalog_item_attributes
```

Cardinalidades fechadas:

| Relação | Cardinalidade | Regra |
|---|---|---|
| `catalog_items` → `technical_sheets` | 1 : N | várias variantes por item; nenhuma órfã |
| `technical_sheets` → `technical_sheet_versions` | 1 : N | ≥ 1 versão sempre que a ficha existir (a criação já gera a versão 1) |
| `technical_sheet_versions` → `technical_sheet_stages` | 1 : N | 0..N em rascunho; ≥ 1 para ativar |
| `technical_sheet_stages` → `technical_sheet_stage_resources` | 1 : N | 0..N; no máximo 1 `is_primary = true` |
| `technical_sheet_stages` → `technical_sheet_stage_materials` | 1 : N | 0..N; no máximo 1 linha por material (§3.7) |
| `technical_sheet_versions` → `technical_sheet_variables` | 1 : N | 0..N; nome único por versão |

### 3.3 `technical_sheets` — identidade/variante (nível 2)

Representa **uma variante produtiva** de um item de catálogo. É a raiz do agregado e o alvo de todas as
listagens e permissões.

| Coluna | Tipo | Nulo | Default | Regra |
|---|---|---|---|---|
| `id` | `bigIncrements` | não | — | PK |
| `company_id` | FK `companies` | não | — | `cascadeOnDelete`; define o tenant de toda a árvore |
| `catalog_item_id` | FK `catalog_items` | não | — | `restrictOnDelete`; nível 1 (R-01); item de outra empresa → `422`; **imutável após a primeira ativação** (troca de produto exige ficha nova — I-07) |
| `code` | `string(40)` | não | — | `trim` + `strtoupper`; regex `^[A-Z0-9][A-Z0-9._-]{1,39}$`; `UNIQUE (company_id, code)`; **imutável após a primeira ativação** |
| `name` | `string(160)` | não | — | 2..160 caracteres; unicidade por `(company_id, catalog_item_id)` validada na aplicação entre fichas não excluídas |
| `notes` | `text` | sim | `null` | até 2.000 caracteres |
| `last_version_number` | `unsignedSmallInteger` | não | `1` | maior número de versão **já emitido** pela ficha; monotônico, nunca reduzido (§4.4, §4.7) |
| `created_by` | FK `users` | sim | `null` | `TracksUserAudit` |
| `updated_by` | FK `users` | sim | `null` | `TracksUserAudit` |
| `created_at`/`updated_at` | `timestamps` | sim | — | padrão |
| `deleted_at` | `softDeletes` | sim | `null` | só preenchido em ficha **nunca ativada** (R-10) |

Índices: `UNIQUE technical_sheets_company_code_unique (company_id, code)`;
`INDEX technical_sheets_company_item_index (company_id, catalog_item_id)`.

> **Decisão técnica documentada:** não existe coluna de status na ficha. O status exibido é **derivado** da
> versão corrente (ativa → `active`; rascunho existente → `draft`; senão → `inactive`), evitando dois
> estados independentes que poderiam divergir (DA-02). Ver §5.8.

> **Limite conhecido:** a unicidade de `name` por item é validação de aplicação, não índice único, para
> não bloquear nomes de fichas excluídas logicamente (o `code` é a chave real). Registrado em P-B0-07.

### 3.4 `technical_sheet_versions` — versão (nível 3)

Fotografia imutável dos parâmetros produtivos de uma variante. Reúne o rendimento de referência, a base de
unidade e o estado do ciclo de vida.

| Coluna | Tipo | Nulo | Default | Regra |
|---|---|---|---|---|
| `id` | `bigIncrements` | não | — | PK |
| `company_id` | FK `companies` | não | — | `cascadeOnDelete` |
| `technical_sheet_id` | FK `technical_sheets` | não | — | `cascadeOnDelete` |
| `version` | `unsignedSmallInteger` | não | — | ≥ 1; sequencial por variante (`last_version_number + 1`); nunca reaproveitado |
| `status` | `string(20)` | não | `draft` | `draft` / `active` / `inactive` (§4.2) |
| `active_guard` | `tinyint` | sim | `null` | `1` somente quando `status = active`; senão `null` |
| `draft_guard` | `tinyint` | sim | `null` | `1` somente quando `status = draft`; senão `null` |
| `base_quantity` | `decimal(12,4)` | não | — | `> 0`; tamanho do lote base (R-04) |
| `base_unit` | `string(20)` | não | — | vocabulário unificado (§3.9); unidade de saída do lote |
| `commercial_unit_factor` | `decimal(16,6)` | sim | `null` | quantas `base_unit` existem em **1 unidade comercial** do item; obrigatório quando `base_unit ≠ catalog_items.unit`; deve ser `1`/`null` quando iguais (R-05) |
| `effective_from` | `date` | sim | `null` | data de vigência informada pelo usuário (informativa; não afeta seleção de versão) |
| `notes` | `text` | sim | `null` | até 2.000 caracteres |
| `origin_version_id` | FK `technical_sheet_versions` | sim | `null` | versão que serviu de base ao clone (`nullOnDelete`); rastreabilidade da evolução |
| `activated_at` | `timestamp` | sim | `null` | preenchido na ativação |
| `activated_by` | FK `users` | sim | `null` | usuário da ativação |
| `inactivated_at` | `timestamp` | sim | `null` | preenchido na inativação/substituição |
| `inactivated_by` | FK `users` | sim | `null` | usuário da inativação |
| `created_by`/`updated_by` | FK `users` | sim | `null` | `TracksUserAudit` |
| `created_at`/`updated_at` | `timestamps` | sim | — | padrão |

Índices:
`UNIQUE technical_sheet_versions_sheet_version_unique (technical_sheet_id, version)`;
`UNIQUE technical_sheet_versions_sheet_active_unique (technical_sheet_id, active_guard)`;
`UNIQUE technical_sheet_versions_sheet_draft_unique (technical_sheet_id, draft_guard)`;
`INDEX technical_sheet_versions_company_status_index (company_id, status)`.

> **Não existe coluna `run_time_basis`.** A base do tempo de execução é **sempre** "por 1 unidade-base"
> (R-04). Reintroduzir uma coluna de base reproduziria a ambiguidade da `productive_operations`
> (04.A §6.2). O mesmo vale para `setup_source`: não existe (DA-06).

> **Não existe coluna `calculation_ready`.** A aptidão é derivada em leitura (§4.6, R-16), para não haver
> flag persistida divergente dos dados.

### 3.5 `technical_sheet_stages` — etapa do roteiro

Cada linha é uma etapa do roteiro **daquela versão**. Os parâmetros aqui declarados são **autoritativos**
(DA-03, DA-06): nada é herdado da operação em tempo de execução.

| Coluna | Tipo | Nulo | Default | Regra |
|---|---|---|---|---|
| `id` | `bigIncrements` | não | — | PK |
| `company_id` | FK `companies` | não | — | `cascadeOnDelete` |
| `technical_sheet_version_id` | FK `technical_sheet_versions` | não | — | `cascadeOnDelete` |
| `sequence` | `unsignedSmallInteger` | não | — | `1..999`, único por versão; define a ordem de execução |
| `productive_operation_id` | FK `productive_operations` | não | — | `restrictOnDelete`; mesma empresa e ativa na ativação (R-08) |
| `label` | `string(120)` | sim | `null` | rótulo livre da etapa (ex.: "Impressão 4x4"); quando nulo, exibe o nome da operação |
| `setup_time_minutes` | `decimal(10,2)` | sim | `null` | `≥ 0`; **por lote**; `null` = não declarado (bloqueia aptidão); `0` = declarado zero |
| `setup_cost` | `decimal(15,4)` | sim | `null` | `≥ 0`; **por lote**; `null` = não declarado (bloqueia aptidão) |
| `run_time_minutes` | `decimal(10,4)` | sim | `null` | `≥ 0`; **por 1 unidade-base**; `null` = não declarado (bloqueia aptidão) |
| `is_parallelizable` | `boolean` | não | `false` | descritivo; **sem efeito** de cálculo nesta fase (I-10) |
| `is_outsourced` | `boolean` | não | `false` | DA-09 |
| `outsourced_cost` | `decimal(15,4)` | sim | `null` | obrigatório (`> 0`) quando `is_outsourced = true`; proibido quando falso |
| `outsourced_cost_basis` | `string(20)` | sim | `null` | `per_unit` ou `per_batch`; obrigatório quando `is_outsourced = true`; proibido quando falso |
| `outsourced_supplier_name` | `string(160)` | sim | `null` | **texto informativo**, sem FK e sem uso em cálculo; não é cadastro de fornecedor (DA-09) |
| `notes` | `text` | sim | `null` | até 2.000 caracteres |
| `created_at`/`updated_at` | `timestamps` | sim | — | padrão |

Índices: `UNIQUE technical_sheet_stages_version_sequence_unique (technical_sheet_version_id, sequence)`;
`INDEX technical_sheet_stages_operation_index (productive_operation_id)`;
`INDEX technical_sheet_stages_company_operation_index (company_id, productive_operation_id)`.

> **Não** há unicidade por operação dentro da versão: a mesma operação pode aparecer em mais de uma etapa
> (ex.: duas passagens de impressão). A unicidade é apenas de `sequence`.

### 3.6 `technical_sheet_stage_resources` — recursos exigidos pela etapa

| Coluna | Tipo | Nulo | Default | Regra |
|---|---|---|---|---|
| `id` | `bigIncrements` | não | — | PK |
| `company_id` | FK `companies` | não | — | `cascadeOnDelete` |
| `technical_sheet_stage_id` | FK `technical_sheet_stages` | não | — | `cascadeOnDelete` |
| `productive_resource_id` | FK `productive_resources` | não | — | `restrictOnDelete`; mesma empresa e ativo na ativação (R-08) |
| `quantity` | `decimal(10,4)` | não | `1` | `> 0`; **multiplicidade simultânea** do recurso na etapa (não é consumo por unidade) |
| `is_primary` | `boolean` | não | `false` | no máximo **um** por etapa (validação de aplicação; §5.9) |
| `notes` | `text` | sim | `null` | até 2.000 caracteres |
| `created_at`/`updated_at` | `timestamps` | sim | — | padrão |

Índices: `UNIQUE technical_sheet_stage_resources_stage_resource_unique (technical_sheet_stage_id, productive_resource_id)`;
`INDEX technical_sheet_stage_resources_company_resource_index (company_id, productive_resource_id)`.

> **Semântica de `quantity` fechada (R-04):** aqui é multiplicidade (quantas máquinas/pessoas operam em
> paralelo), exatamente como em `productive_operation_resources`. Consumo de material **nunca** é
> expresso nesta tabela.

### 3.7 `technical_sheet_stage_materials` — consumo de material por etapa

| Coluna | Tipo | Nulo | Default | Regra |
|---|---|---|---|---|
| `id` | `bigIncrements` | não | — | PK |
| `company_id` | FK `companies` | não | — | `cascadeOnDelete` |
| `technical_sheet_stage_id` | FK `technical_sheet_stages` | não | — | `cascadeOnDelete` |
| `material_id` | FK `materials` | não | — | `restrictOnDelete`; mesma empresa e ativo na ativação (R-08) |
| `consumption_mode` | `string(20)` | não | `per_unit` | `per_unit` = consumo por **1 unidade-base**; `per_batch` = consumo por **1 lote** (`base_quantity`) |
| `quantity` | `decimal(12,4)` | não | — | `> 0`; quantidade declarada na unidade de consumo `unit` |
| `unit` | `string(20)` | não | — | unidade de consumo, do vocabulário de §3.9; **congelada no vínculo** (não herda de `materials.unit`) |
| `material_unit_factor` | `decimal(16,6)` | sim | `null` | quantas `unit` existem em **1 unidade cadastrada** do material (`materials.unit`). Obrigatório quando `unit ≠ materials.unit` (ex.: 1 resma = 500 folhas → `500`); deve ser `1`/`null` quando iguais |
| `base_unit_factor` | `decimal(16,6)` | sim | `null` | quantas `base_unit` (unidades de produto) são produzidas por **1 `unit` consumida** — rendimento/imposição, **declarativo** (§3.11). Obrigatório quando `unit ≠ base_unit` **e** as duas unidades têm a **mesma dimensão** (ex.: 1 folha rende 4 unidades → `4`); aceita `null`/`1` quando `unit = base_unit` e deve ser **`null`** quando as dimensões diferem (relação de consumo, não de rendimento) |
| `waste_percent` | `decimal(5,2)` | não | `0` | `0..100` (DA-08); armazenado, **não aplicado** nesta fase |
| `notes` | `text` | sim | `null` | até 2.000 caracteres |
| `created_at`/`updated_at` | `timestamps` | sim | — | padrão |

Índices: `UNIQUE technical_sheet_stage_materials_stage_material_unique (technical_sheet_stage_id, material_id)`;
`INDEX technical_sheet_stage_materials_company_material_index (company_id, material_id)`.

> **Restrição deliberada (I-05):** a 04.A §5.7 admitia o mesmo material duas vezes na mesma etapa "com
> justificativa". Este contrato **proíbe** duas linhas do mesmo material na mesma etapa (índice único),
> porque duas linhas com bases diferentes (`per_unit` + `per_batch`) são a forma mais direta de dupla
> contagem e não há, na 04.B, nenhuma regra de consolidação. Necessidades legítimas (ex.: papel em folhas
> e em resmas) se resolvem declarando **uma** linha e o fator correspondente. Registrado em P-B0-02.

### 3.8 `technical_sheet_variables` — variáveis produtivas descritivas

| Coluna | Tipo | Nulo | Default | Regra |
|---|---|---|---|---|
| `id` | `bigIncrements` | não | — | PK |
| `company_id` | FK `companies` | não | — | `cascadeOnDelete` |
| `technical_sheet_version_id` | FK `technical_sheet_versions` | não | — | `cascadeOnDelete` |
| `name` | `string(80)` | não | — | 2..80 caracteres; único por versão |
| `source` | `string(20)` | não | `manual` | `manual` (digitada) ou `catalog_attribute` (referência a característica do item) |
| `catalog_item_attribute_id` | FK `catalog_item_attributes` | sim | `null` | obrigatório quando `source = catalog_attribute`; proibido quando `manual` |
| `value_type` | `string(20)` | não | `text` | `text`, `number`, `boolean`, `single_select` |
| `value` | `string(255)` | não | — | valor **retido na versão**; para `number` aceita sinal, casas decimais e vírgula/ponto (normalizado com ponto); para `boolean` apenas `true`/`false`/`1`/`0` |
| `unit` | `string(20)` | sim | `null` | unidade do valor numérico, do vocabulário de §3.9; apenas quando `value_type = number` |
| `position` | `unsignedSmallInteger` | não | `0` | ordem de exibição; empates resolvidos por `name` |
| `notes` | `string(255)` | sim | `null` | observação livre |
| `created_at`/`updated_at` | `timestamps` | sim | — | padrão |

Índices: `UNIQUE technical_sheet_variables_version_name_unique (technical_sheet_version_id, name)`;
`INDEX technical_sheet_variables_company_attribute_index (company_id, catalog_item_attribute_id)`.

**Regras de conteúdo (R-15, DA-05):**

1. `source = catalog_attribute` → o atributo deve pertencer ao **mesmo** `catalog_item_id` da ficha e à
   mesma empresa; `value_type` deve ser **igual** ao `value_type` do atributo.
2. `source = catalog_attribute` e `value_type = single_select` → `value` deve ser uma das opções ativas do
   atributo (validação em leitura sobre `catalog_attribute_options`; **nenhuma** tabela de opções nova).
3. `source = manual` → `catalog_item_attribute_id` deve ser `null`; `value_type` limitado a `text`,
   `number` e `boolean` (não há lista fechada para validar `single_select` manual). Registrado em P-B0-04.
4. Variável **não** altera etapa, material, recurso, tempo ou custo; é apenas dado descritivo retido por
   versão (DA-05). Nenhuma coluna de efeito, alvo, operador ou prioridade existe.
5. O mesmo atributo não pode ser referenciado duas vezes na mesma versão (validação de aplicação).

### 3.9 Vocabulário único de unidades e dimensões (DA-07)

O produto tem hoje **três** vocabulários distintos (confirmado): `CatalogItem::UNITS` (5 valores),
`Material::UNITS` (9 valores) e `ProductiveResource::CAPACITY_UNITS` (5 valores, **plurais**). A ficha
técnica usa **um vocabulário unificado de consumo/saída**, definido no próprio módulo, sem alterar os
existentes (DA-10).

| Código | Rótulo de exibição | Dimensão | Origem no produto |
|---|---|---|---|
| `unit` | Unidade (un) | contagem | `CatalogItem`, `Material` |
| `thousand` | Milheiro | contagem | `CatalogItem` |
| `sheet` | Folha | contagem | `Material` |
| `ream` | Resma | contagem | `Material` |
| `kilogram` | Quilograma (kg) | massa | `Material` |
| `gram` | Grama (g) | massa | `Material` |
| `liter` | Litro (L) | volume | `Material` |
| `milliliter` | Mililitro (mL) | volume | `Material` |
| `linear_meter` | Metro linear (m) | comprimento | `CatalogItem`, `Material` |
| `square_meter` | Metro quadrado (m²) | área | `CatalogItem`, `Material` |
| `service` | Serviço | serviço | `CatalogItem` |

**Regras de uso do vocabulário:**

1. `technical_sheet_versions.base_unit` aceita qualquer código da tabela acima.
2. `technical_sheet_stage_materials.unit` aceita qualquer código da tabela acima.
3. `technical_sheet_variables.unit` aceita qualquer código da tabela acima (apenas `value_type = number`).
4. `productive_resources.CAPACITY_UNITS` (`sheets`, `impressions`, `linear_meters`, `square_meters`,
   `units`) **não** pertence a este vocabulário: descreve velocidade de máquina (BASE-02) e **não** pode
   ser usado como unidade de consumo ou de saída. Misturar os dois é exatamente a divergência D da 04.A
   (§6.4).
5. `material_unit_factor` só é aceito quando `unit` e `materials.unit` pertencem à **mesma dimensão**;
   `base_unit_factor` descreve **rendimento** (não conversão de unidade) e só se aplica quando `unit` e
   `base_unit` têm a mesma dimensão — se as dimensões diferem, o vínculo declara apenas o consumo (§3.11).
6. O vocabulário é implementado por uma classe de apoio do módulo
   (`app/Modules/TechnicalSheets/Support/UnitVocabulary.php`) com `LABELS`, `DIMENSIONS` e constantes de
   dimensão (`count`, `mass`, `volume`, `length`, `area`, `service`). A duplicação em relação às constantes
   dos outros módulos é **intencional** (desacoplamento, DA-10) e é protegida por teste que garante que
   todo valor de `CatalogItem::UNITS` e `Material::UNITS` existe no vocabulário (CA-27).

> **Por que não reutilizar `Material::UNITS` como fonte única:** alterar/expandir constantes de módulos
> existentes violaria DA-10; além disso, o catálogo usa `thousand`/`service`, que não existem em
> `Material`. O vocabulário do módulo é a união tipada, com dimensão explícita.

### 3.10 Migrations previstas (aditivas, em `migrations-core`)

Todas em `backend/database/migrations-core`, seguindo o padrão do produto (docblock com a SPEC, `up()` e
`down()` simétricos, índices nomeados). **Nenhuma** migration altera tabela existente.

| # | Arquivo | Conteúdo |
|---|---|---|
| 1 | `2026_10_21_100000_create_technical_sheets_table.php` | tabela `technical_sheets` + FKs + únicos de §3.3 |
| 2 | `2026_10_21_100100_create_technical_sheet_versions_table.php` | tabela `technical_sheet_versions` + guardas + FKs (§3.4) |
| 3 | `2026_10_21_100200_create_technical_sheet_stages_table.php` | tabela `technical_sheet_stages` (§3.5) |
| 4 | `2026_10_21_100300_create_technical_sheet_stage_resources_table.php` | tabela de recursos por etapa (§3.6) |
| 5 | `2026_10_21_100400_create_technical_sheet_stage_materials_table.php` | tabela de materiais por etapa (§3.7) |
| 6 | `2026_10_21_100500_create_technical_sheet_variables_table.php` | tabela de variáveis (§3.8) |
| 7 | `2026_10_21_100600_provision_technical_sheets_navigation.php` | funcionalidade `productive.technical_sheets`, rota `/fichas-tecnicas`, ordem 6, replicação de permissões (§6.1) |

**Ordem obrigatória:** 1 → 2 → 3 → 4 → 5 → 6 → 7. `down()` na ordem inversa com `dropIfExists`.
A migration 7 é **idempotente** (`updateOrInsert` por `slug`), replica as permissões do escopo produtivo
(`productive.processes`, fonte preferencial; fallback `productive.resources`, `productive.materials`,
`commercial.catalog`, `commercial.customers`) no mesmo formato de
`2026_10_20_190500_provision_productive_processes_navigation.php` e grava o módulo com
`parent_id` do agrupador `productive`, `level = 3`, `is_permissionable = true`, `icon = null`, `role_required = null`.

> **Diferença deliberada em relação à migration de BASE-03:** lá o `can_delete` é forçado a `false` porque
> aqueles módulos não expõem exclusão. A ficha técnica **expõe** `DELETE /{id}` (soft delete de ficha nunca
> ativada), então a migration replica o `can_delete` da fonte (em vez de forçar `false`); sem isso a habilidade
> `delete` de §5.2 nasceria negada para todos os grupos e a ação "Excluir" ficaria inacessível após o
> provisionamento.

> Não há migration de seed de dados de ficha: nenhuma ficha, etapa ou variável é pré-carregada.

### 3.11 Semântica numérica e conversões explícitas (fechamento de R-04/R-05)

**Símbolos usados:**

| Símbolo | Significado |
|---|---|
| `Q` | quantidade de **unidades-base** do produto em análise (pedido/consulta) |
| `BQ` | `technical_sheet_versions.base_quantity` (tamanho do lote base) |
| `b` | `technical_sheet_versions.base_unit` (unidade de saída) |
| `u` | `technical_sheet_stage_materials.unit` (unidade de consumo declarada) |
| `m` | `materials.unit` (unidade cadastrada do material) |
| `cu` | `catalog_items.unit` (unidade **comercial**) |
| `f_b` | `base_unit_factor` — quantas unidades-base (`b`) são produzidas por 1 `u` consumida |
| `f_m` | `material_unit_factor` — quantas `u` existem em 1 `m` (unidade cadastrada do material) |
| `f_c` | `commercial_unit_factor` — quantas `b` existem em 1 `cu` |
| `q` | `technical_sheet_stage_materials.quantity` (consumo declarado, na unidade `u`) |

**Semântica fixa (R-04):**

| Grandeza | Base | Fórmula de leitura |
|---|---|---|
| Lote base | `BQ` unidades-base | `BQ` + `b` definem o "lote de referência" da versão |
| Tempo de execução da etapa | por **1 unidade-base** | `T_run(Q) = run_time_minutes × Q` |
| Tempo de setup da etapa | por **1 lote** | `T_setup = setup_time_minutes` (uma vez por lote; P-B0-03) |
| Custo de setup da etapa | por **1 lote** | `C_setup = setup_cost` (uma vez por lote; DA-06) |
| Material `per_unit` | por **1 unidade-base** | consumo de `u` para `Q` = `q × Q` |
| Material `per_batch` | por **1 lote** (`BQ` unidades-base) | consumo de `u` para `Q` = `q × (Q / BQ)` |
| Rendimento declarado (`f_b`) | — | **não** entra na multiplicação (evita dupla contagem): declara a relação física `b ↔ u` e permite conferir o consumo |
| Consumo em unidades do material | — | `u_consumidas / f_m` |
| Recurso da etapa | multiplicidade **simultânea** | não escala com `Q` |
| Terceirizado `per_unit` | por **1 unidade-base** | `C_terc(Q) = outsourced_cost × Q` |
| Terceirizado `per_batch` | por **1 lote** | `C_terc(Q) = outsourced_cost × (Q / BQ)` |
| Unidade comercial | 1 `cu` = `f_c` unidades-base | `Q_em_cu = Q / f_c` |

**Regras de obrigatoriedade dos fatores (R-05):**

| Situação | Exigência | Se violada |
|---|---|---|
| `b ≠ cu` | `f_c` obrigatório (`> 0`) e unidades da **mesma dimensão** | `422` em `base_unit`/`commercial_unit_factor` + bloqueio de aptidão |
| `b = cu` | `f_c` deve ser `null` ou `1` | `422` em `commercial_unit_factor` |
| `u ≠ m` | `f_m` obrigatório (`> 0`), mesma dimensão entre `u` e `m` | `422` em `material_unit_factor` + bloqueio |
| `u = m` | `f_m` deve ser `null` ou `1` | `422` |
| `u ≠ b`, **mesma dimensão** | `f_b` obrigatório (`> 0`) — relação de rendimento | `422` em `base_unit_factor` + bloqueio |
| `u = b` | `f_b` deve ser `null` ou `1` | `422` |
| `u ≠ b`, **dimensões diferentes** | `f_b` deve ser `null` (relação é de consumo, não de rendimento) | `422` em `base_unit_factor` |

> **Nenhum fator tem default diferente de 1 e nenhum é derivado automaticamente.** Exemplo do que este
> contrato **proíbe**: supor que 1 milheiro = 1.000 unidades; supor que 1 resma = 500 folhas sem declarar;
> supor que 1 folha = 1 unidade de produto. Toda relação precisa ser **declarada** no vínculo (DA-07).
> Exemplos numéricos completos no Anexo B.

**Zero x nulo (regra semântica obrigatória):**

| Campo | `null` | `0` |
|---|---|---|
| `setup_time_minutes`, `setup_cost`, `run_time_minutes` | **não declarado** → bloqueia aptidão | declarado zero → aceito |
| `outsourced_cost` | não declarado → bloqueia quando terceirizado | inválido quando terceirizado (`> 0` obrigatório) |
| `waste_percent` | não se aplica (coluna `NOT NULL`, default `0`) | perda zero declarada |

**Arredondamento:** a 04.B **não arredonda** nada. Persiste com as precisões de §3.1 e devolve string com
as mesmas casas. Arredondamento monetário, rateio de setup e consolidação de lote pertencem à 04.C (§9.1).

### 3.12 Integridade referencial, multiempresa e exclusão

**Cascatas e restrições:**

| FK | Comportamento | Justificativa |
|---|---|---|
| `technical_sheets.catalog_item_id` → `catalog_items` | `restrictOnDelete` | item é a identidade do produto (R-01); itens são inativados, não excluídos |
| `technical_sheet_versions.technical_sheet_id` → `technical_sheets` | `cascadeOnDelete` | versão não existe sem variante |
| `technical_sheet_stages.technical_sheet_version_id` → `technical_sheet_versions` | `cascadeOnDelete` | etapa pertence à versão (DA-01) |
| `technical_sheet_stage_resources.technical_sheet_stage_id` → `technical_sheet_stages` | `cascadeOnDelete` | vínculo pertence à etapa |
| `technical_sheet_stage_resources.productive_resource_id` → `productive_resources` | `restrictOnDelete` | referência de outro módulo (DA-10) |
| `technical_sheet_stage_materials.material_id` → `materials` | `restrictOnDelete` | referência de outro módulo |
| `technical_sheet_stages.productive_operation_id` → `productive_operations` | `restrictOnDelete` | referência de outro módulo |
| `technical_sheet_variables.catalog_item_attribute_id` → `catalog_item_attributes` | `restrictOnDelete` | referência de outro módulo |
| `*.company_id` → `companies` | `cascadeOnDelete` | padrão do produto |

> **Diferença deliberada em relação à BASE-03:** os vínculos de `productive_operation_resources`/
> `productive_operation_materials` usam `cascadeOnDelete()` também nas FKs de referência
> (`190300`/`190400`). Aqui as referências externas usam `restrictOnDelete()`: apagar o material, o recurso
> ou a operação **não** pode destruir silenciosamente o roteiro de uma ficha (R-08, R-09). Na prática esses
> cadastros são **inativados**, não excluídos (nenhum deles expõe `DELETE`).

**Multiempresa (R-12):**

1. O `company_id` é gravado **sempre** a partir de `$request->attributes->get('company_id')`, nunca do corpo
   da requisição.
2. Nenhuma FK impede vínculo cruzado entre empresas (as FKs são por `id` simples, como nas migrations
   existentes). A barreira é: validação de request (`Rule::exists` com `where company_id`) + `forCompany()`
   no service + `404` em `show`/`update`/`status` de registro de outra empresa.
3. Testes obrigatórios de isolamento em `show`, `update`, `status`, `versions` e nas referências de etapa
   (CA-09, CA-10).

**Exclusão (R-10/R-13):**

| Situação | Ação permitida | Efeito |
|---|---|---|
| Ficha com versão já ativada (ativa ou inativa) | **nenhuma exclusão** | `409`: "Ficha com versão já ativada não pode ser excluída." |
| Ficha nunca ativada (somente rascunhos) | `DELETE` com soft delete | `deleted_at` preenchido; versões/filhos **permanecem** no banco |
| Versão `draft` nunca ativada, **quando existe outra versão** | `DELETE /versions/{id}` (permissão `update`) | rascunho e filhos removidos; numeração **não** é reaproveitada |
| Versão `draft` **única** da ficha | `409`: "Esta é a única versão da ficha. Exclua a ficha ou ative a versão." | excluir a ficha (se nunca ativada) ou ativar |

> **Numeração de versão:** ao descartar o único rascunho de uma ficha, a próxima versão **continua** a
> sequência (não reutiliza número). Isso evita que uma versão histórica e uma nova compartilhem o mesmo
> `version`, o que confundiria auditoria e relatórios.

### 3.13 Models, constantes e relacionamentos previstos

| Classe | Constantes / casts | Relacionamentos |
|---|---|---|
| `TechnicalSheet` | normalização de `code` no service; sem coluna de status (derivado) | `belongsTo(CatalogItem, Company, User)`, `hasMany(TechnicalSheetVersion)`, `scopeForCompany` |
| `TechnicalSheetVersion` | `STATUS_DRAFT/ACTIVE/INACTIVE`, `STATUSES`, `STATUS_LABELS`; casts `base_quantity`→`decimal:4`, `commercial_unit_factor`→`decimal:6`, `effective_from`→`date`, `activated_at`/`inactivated_at`→`datetime` | `belongsTo(TechnicalSheet)`, `hasMany(TechnicalSheetStage)`, `hasMany(TechnicalSheetVariable)`, `belongsTo(TechnicalSheetVersion, 'origin_version_id')` |
| `TechnicalSheetStage` | `OUTSOURCED_BASIS_PER_UNIT/PER_BATCH`, `BASIS_LABELS`; casts `setup_time_minutes`→`decimal:2`, `setup_cost`→`decimal:4`, `run_time_minutes`→`decimal:4` | `belongsTo(TechnicalSheetVersion, ProductiveOperation)`, `hasMany(StageResource, StageMaterial)` |
| `TechnicalSheetStageResource` | casts `quantity`→`decimal:4` | `belongsTo(TechnicalSheetStage, ProductiveResource)` |
| `TechnicalSheetStageMaterial` | `MODE_PER_UNIT/PER_BATCH`, `MODE_LABELS`; casts `quantity`→`decimal:4`, `waste_percent`→`decimal:2`, fatores→`decimal:6` | `belongsTo(TechnicalSheetStage, Material)` |
| `TechnicalSheetVariable` | `SOURCE_MANUAL/CATALOG_ATTRIBUTE`, `VALUE_TYPE_TEXT/NUMBER/BOOLEAN/SINGLE_SELECT` | `belongsTo(TechnicalSheetVersion, CatalogItemAttribute)` |

Todos os models usam `App\Support\Models\TracksUserAudit` quando a tabela tem `created_by`/`updated_by` (ficha e versão) e
`SoftDeletes` **apenas** em `TechnicalSheet`.

---

## 4. Integridade, versionamento e transições de estado

### 4.1 Invariantes

| # | Invariante | Onde é garantida | Teste |
|---|---|---|---|
| **INV-01** | Toda ficha tem ≥ 1 versão (a versão `1` nasce na mesma transação da ficha) | service `create` | CA-01 |
| **INV-02** | No máximo 1 versão `active` por variante | índice `UNIQUE (technical_sheet_id, active_guard)` + service | CA-12 |
| **INV-03** | No máximo 1 versão `draft` por variante | índice `UNIQUE (technical_sheet_id, draft_guard)` + service | CA-13 |
| **INV-04** | `version` é sequencial por variante e nunca reutilizado | service (MAX + 1 com lock) + índice único | CA-14 |
| **INV-05** | `active_guard = 1` ⇔ `status = active`; `draft_guard = 1` ⇔ `status = draft` | service (único ponto que altera status) | CA-12/13 |
| **INV-06** | Filho sempre pertence à mesma empresa e à mesma árvore (etapa → versão → ficha) | FKs + validação de `id` de filho no `PUT` (§5.6) | CA-08, CA-20 |
| **INV-07** | `sequence` única por versão | índice único + validação | CA-17 |
| **INV-08** | No máximo 1 recurso `is_primary` por etapa | validação de request/serviço | CA-18 |
| **INV-09** | No máximo 1 linha por material em cada etapa | índice único | CA-19 |
| **INV-10** | Nenhum fator pode ser `≤ 0`; presença/ausência segue §3.11 | validação de request + serviço | CA-06 |
| **INV-11** | `is_outsourced = false` ⇒ `outsourced_cost`, `outsourced_cost_basis` e fornecedor nulos | validação + normalização no serviço | CA-21 |
| **INV-12** | Versão `active`/`inactive` não é alterável (dados e filhos congelados) | serviço (`409` em `PUT`) | CA-15 |
| **INV-13** | `name` de variável é único por versão | índice único | CA-22 |
| **INV-14** | `company_id` idêntico na ficha, versões, etapas, vínculos e variáveis | serviço (herda do pai) + testes de isolamento | CA-09 |
| **INV-15** | Ficha com `deleted_at` não possui versão `active` | regra de exclusão (R-10) | CA-24 |

### 4.2 Máquina de estados da versão

```text
            POST /technical-sheets (v1)  ou  POST /{id}/versions (vN)
                              │
                              ▼
                        ┌──────────┐   PUT (sincroniza conteúdo)
                        │  draft   │◄──────────────────────────┐
                        └────┬─────┘                           │
   DELETE /versions/{id}     │      PATCH status=active        │ (continua draft)
   (se houver outra versão)  │              │                  │
              ┌──────────────┘              ▼                  │
              ▼                      ┌─────────────┐            │
          (removida)                 │   active    │  imutável  │
                                     └──────┬──────┘            │
                   PATCH status=inactive    │  ativação de nova versão
                                            ▼   (substituição)
                                     ┌─────────────┐
                                     │  inactive   │  imutável
                                     └──────┬──────┘
                          PATCH status=active (somente versão corrente)
                                            └──────────► active
```

**Regras da máquina:**

- `draft` é o **único** estado editável.
- `active` e `inactive` são **imutáveis**: nenhuma coluna de conteúdo, nenhum filho, nenhum fator e nenhum
  status de filho pode ser alterado.
- Uma versão `inactive` só volta a `active` se for a **versão corrente** (maior `version`) da variante
  (R-07).
- Ativar uma versão `draft` quando já existe outra `active` **substitui** a anterior (ela vira `inactive`
  na mesma transação).
- Não existe transição `inactive → draft` nem `active → draft`.

### 4.3 Transições permitidas

| # | De | Para | Endpoint | Pré-condições | Efeitos | Auditoria |
|---|---|---|---|---|---|---|
| T-01 | — | `draft` (v1) | `POST /technical-sheets` | código único na empresa, item ativo e da empresa, payload válido | cria ficha + versão 1 com conteúdo | `technical_sheet.created` |
| T-02 | — | `draft` (vN) | `POST /technical-sheets/{id}/versions` | nenhum `draft` existente; existe versão corrente | clona a versão corrente (etapas, recursos, materiais, variáveis) e grava `origin_version_id` | `technical_sheet_version.created` |
| T-03 | `draft` | `draft` | `PUT /technical-sheets/{id}/versions/{vid}` | versão `draft`; payload válido | sincroniza conteúdo (R-11) | `technical_sheet_version.updated` |
| T-04 | `draft` | `active` | `PATCH .../versions/{vid}/status` (`status=active`) | §4.6 satisfeito; nenhuma referência inativa; item ativo | `active_guard=1`, `draft_guard=null`, `activated_at/by`; `active` anterior → `inactive` | `technical_sheet_version.activated` (+ `technical_sheet_version.inactivated` na substituição) |
| T-05 | `active` | `inactive` | `PATCH .../status` (`status=inactive`) | versão é a ativa | `active_guard=null`, `inactivated_at/by`; ficha fica sem versão ativa | `technical_sheet_version.inactivated` |
| T-06 | `inactive` | `active` | `PATCH .../status` (`status=active`) | versão é a **corrente**; §4.6 satisfeito | igual a T-04 | `technical_sheet_version.activated` |
| T-07 | `draft` | — (removida) | `DELETE /technical-sheets/{id}/versions/{vid}` | existe outra versão na ficha | remove versão e filhos | `technical_sheet_version.discarded` |
| T-08 | qualquer | — (excluída) | `DELETE /technical-sheets/{id}` | nenhuma versão **jamais ativada** | `deleted_at`; filhos preservados | `technical_sheet.deleted` |
| T-09 | `draft` | `draft` (falha) | `PATCH .../status` | aptidão incompleta | **nada é alterado**; `422` com `calculation_blockers` | — (tentativa negada não é auditada) |

**Conflitos de estado → `409`:**

| Situação | Mensagem |
|---|---|
| `PUT` em versão não `draft` | "Versão ativa ou inativa não pode ser alterada. Crie uma nova versão." |
| `POST /versions` com rascunho existente | "Já existe uma versão em rascunho para esta ficha. Edite ou descarte o rascunho atual." |
| `DELETE /versions/{id}` na única versão | "Esta é a única versão da ficha. Exclua a ficha ou ative a versão." |
| `DELETE /technical-sheets/{id}` com versão já ativada | `409` — "Ficha com versão já ativada não pode ser excluída." |
| Reativar versão que não é a corrente | "Somente a versão mais recente da ficha pode ser reativada. Crie uma nova versão." |
| `PATCH status=active` em versão já ativa | "A versão já está ativa." |
| `PATCH status=inactive` em versão já inativa | "A versão já está inativa." |

### 4.4 Criação e clonagem de versão

`POST /technical-sheets/{id}/versions` recebe corpo **opcional**:

```json
{ "origin_version_id": 3 }
```

| Valor | Comportamento |
|---|---|
| **omitido** | clona a **versão corrente** (maior `version`) da ficha |
| `null` | cria versão **em branco** (sem etapas, materiais ou variáveis) |
| `id` existente | clona a versão indicada; precisa pertencer à mesma ficha |

**O que é clonado** (sempre por cópia profunda, com novos `id`):

- `base_quantity`, `base_unit`, `commercial_unit_factor`;
- todas as etapas (ordem, operação, tempos, setup, terceirização, observações);
- todos os recursos de cada etapa (multiplicidade, principal, observações);
- todos os materiais de cada etapa (modo, quantidade, unidade, fatores, perda, observações);
- todas as variáveis (nome, origem, atributo, tipo, valor, unidade, posição, observações).

**O que NÃO é clonado:** `id`, `version` (recebe `MAX + 1`), `status` (sempre `draft`), `active_guard`/
`draft_guard` (`null`), `activated_at/by`, `inactivated_at/by` (nulos), `effective_from` (nulo: a nova
vigência é uma decisão da ativação) e `notes` da versão (nulo: as observações descrevem **aquela** versão).
`origin_version_id` recebe o `id` da versão clonada.

**Garantias:**

1. Tudo em uma única transação; falha em qualquer filho desfaz a versão inteira.
2. `version` é calculado com `lockForUpdate` na linha da ficha (evita duas versões com o mesmo número).
3. O clone **não** herda referências a registros de outro módulo que tenham sido excluídos fisicamente —
   como esses registros só podem ser inativados (FK `restrict`), o clone sempre encontra as referências
   originais.

### 4.5 Imutabilidade, concorrência e integridade transacional

| Cenário | Regra | Mecanismo |
|---|---|---|
| Dois usuários editam o mesmo rascunho | **última escrita vence** (sem lock otimista nesta fase) | documentado em P-B0-06 |
| Duas ativações simultâneas da mesma ficha | só uma vence | `lockForUpdate` na ficha + índice único de `active_guard` |
| Criação simultânea de versão | números distintos | `lockForUpdate` na ficha + índice único `(technical_sheet_id, version)` |
| Criação simultânea de dois rascunhos | o segundo recebe `409` | índice único de `draft_guard` |
| Escrita em versão não `draft` | bloqueada | verificação de status no serviço **antes** de qualquer escrita |
| Falha de validação no meio da sincronia | nenhuma escrita parcial | transação + `DB::transaction` |
| Registro de outro tenant | `404` | `forCompany()` + validação de `Rule::exists` com `company_id` |

**Imutabilidade de versão ativada** é garantida por **serviço**, não por trigger de banco: qualquer
`PUT`, `POST` de filho dentro da versão ou `PATCH` de filho retorna `409` se a versão não for `draft`.
Testes de CA-15 cobrem as quatro portas de escrita (versão, etapas, vínculos, variáveis).

### 4.6 Aptidão ao cálculo e compatibilidade com registros inativos

**Aptidão é derivada na leitura (R-16); não existe coluna `calculation_ready`.** O payload de versão
sempre retorna `calculation_ready` (bool) e `calculation_blockers` (array de `{code, message, path}`).

| Código | Condição | Mensagem (pt-BR) |
|---|---|---|
| `version.no_stages` | versão sem etapas | "A versão não possui etapas." |
| `version.commercial_unit_factor_missing` | `base_unit ≠ catalog_items.unit` e `commercial_unit_factor` nulo | "Informe o fator entre a unidade de saída e a unidade comercial do item." |
| `version.base_unit_mismatch` | `base_unit` de **dimensão diferente** de `catalog_items.unit` (nenhum fator resolve) | "A unidade de saída é incompatível com a unidade comercial do item." |
| `item.inactive` | item do catálogo inativo | "O item do catálogo está inativo." |
| `stage.operation_inactive` | operação produtiva inativa | "Etapa {seq}: a operação '{nome}' está inativa." |
| `stage.setup_time_missing` | `setup_time_minutes` nulo | "Etapa {seq}: informe o tempo de preparação." |
| `stage.setup_cost_missing` | `setup_cost` nulo | "Etapa {seq}: informe o custo fixo de preparação." |
| `stage.run_time_missing` | `run_time_minutes` nulo | "Etapa {seq}: informe o tempo de execução por unidade." |
| `stage.primary_resource_missing` | etapa **não terceirizada** sem recurso `is_primary` | "Etapa {seq}: defina o recurso principal." |
| `stage.resource_inactive` | recurso inativo vinculado | "Etapa {seq}: o recurso '{nome}' está inativo." |
| `stage.material_inactive` | material inativo vinculado | "Etapa {seq}: o material '{nome}' está inativo." |
| `material.material_unit_factor_missing` | `unit ≠ materials.unit` e `material_unit_factor` nulo | "Etapa {seq}: informe a conversão entre '{u}' e '{m}' do material '{nome}'." |
| `material.base_unit_factor_missing` | `unit ≠ base_unit`, **mesma dimensão**, e `base_unit_factor` nulo | "Etapa {seq}: informe o rendimento entre '{u}' e '{base_unit}'." |
| `outsourced.cost_missing` | `is_outsourced` com `outsourced_cost` nulo | "Etapa {seq}: informe o custo do serviço terceirizado." |
| `outsourced.basis_missing` | `is_outsourced` sem `outsourced_cost_basis` | "Etapa {seq}: informe a base de cobrança do serviço terceirizado." |

Os *blockers* são **calculados**, nunca persistidos, e não são gravados na auditoria. Variáveis e
observações **não** geram blocker.

**Compatibilidade com registros inativados depois da ativação:**

| Registro inativado | Versão já ativa | Nova ativação / nova versão |
|---|---|---|
| Operação produtiva | permanece válida e legível; consumo continua usando os dados congelados | **bloqueada** (`stage.operation_inactive`) |
| Recurso produtivo | idem | **bloqueada** (`stage.resource_inactive`) |
| Material | idem | **bloqueada** (`stage.material_inactive`) |
| Item do catálogo | idem | **bloqueada** (`item.inactive`), inclusive `POST /versions` |
| Atributo do catálogo referenciado por variável | idem (valor retido na versão) | não bloqueia (variável é descritiva) |

> Inativar um recurso/material/operação **não** invalida fichas já ativas — o congelamento protege o
> histórico. A inativação só impede **novas** ativações, evitando que uma ficha nova nasça já obsoleta.

### 4.7 Descarte de rascunho

- Só é permitido excluir versão em `draft`.
- É obrigatório existir **outra** versão na ficha; se o rascunho for a única versão, a resposta é `409` e o
  caminho é excluir a ficha (permitido apenas se nenhuma versão foi ativada) ou ativar o rascunho.
- A exclusão é **física** (versão + etapas + vínculos + variáveis), pois rascunho não tem valor histórico e
  não é referenciado por nenhum outro módulo.
- A numeração **não** é reaproveitada. A ficha mantém `last_version_number` (`unsignedSmallInteger`),
  atualizada a cada criação de versão e **nunca reduzida**; a próxima versão usa `last_version_number + 1`.
  Assim a numeração é monotônica mesmo depois de descartar o rascunho mais recente (§3.3, §4.4).
- A ação é auditada (`technical_sheet_version.discarded`) com `before_json` contendo número, status e
  `origin_version_id` da versão removida.

### 4.8 Auditoria

A auditoria usa `App\Services\Audit\AuditLogService::log($userId, $companyId, $action, $request, $entity,
$entityId, $before, $after)`, exatamente como os módulos existentes. Toda escrita relevante gera **uma**
linha de auditoria, dentro da mesma transação.

| Ação (`action`) | Entidade (`entity`) | Quando | `before_json` / `after_json` |
|---|---|---|---|
| `technical_sheet.created` | `technical_sheet` | T-01 | `null` / ficha + número da versão inicial |
| `technical_sheet.updated` | `technical_sheet` | alteração de `code`, `name`, `catalog_item_id` ou `notes` da ficha | campos alterados |
| `technical_sheet.deleted` | `technical_sheet` | T-08 | ficha / `null` |
| `technical_sheet_version.created` | `technical_sheet_version` | T-02 | `null` / `{version, origin_version_id}` |
| `technical_sheet_version.updated` | `technical_sheet_version` | T-03 | resumo (`stages_count`, `materials_count`, `resources_count`, `variables_count`) antes/depois |
| `technical_sheet_version.activated` | `technical_sheet_version` | T-04/T-06 | `{status, activated_at}` antes/depois |
| `technical_sheet_version.inactivated` | `technical_sheet_version` | T-04 (substituição) e T-05 | `{status, inactivated_at}` antes/depois |
| `technical_sheet_version.discarded` | `technical_sheet_version` | T-07 | versão removida / `null` |

Regras:

1. **Nunca** auditar leitura, tentativa negada, *blockers* ou pré-visualização de custo.
2. `entity_id` é o `id` da ficha ou da versão afetada; `company_id` vem do contexto da requisição.
3. `after_json` de ativação grava o status resultante e os timestamps; **não** grava a cópia integral do
   conteúdo (o conteúdo congelado já está nas tabelas).
4. Exclusão de versão (física) mantém o rastro em `audit_log`, que é a única fonte histórica do rascunho
   descartado.
5. A auditoria do módulo **não** substitui `created_by`/`updated_by` das tabelas (rastreio leve por linha).

---

## 5. Contratos de API

### 5.1 Rotas

Prefixo: `/api/v1/technical-sheets`. Middleware padrão do produto, na mesma ordem dos módulos
existentes: `token.expiration`, `auth:sanctum`, `company.context`, `password.changed`, e
`module.permission:productive.technical_sheets,{ability}` por rota.

| Método | URI | Ação | Permissão | Sucesso |
|---|---|---|---|---|
| `GET` | `/permissions` | habilidades do usuário no módulo | `view` | `200 {data:{view,create,update,delete}}` |
| `GET` | `/options` | seletores do formulário | `view` | `200 {data:{...}}` |
| `GET` | `/` | listagem paginada de fichas | `view` | `200 {data:[], meta:{}}` |
| `POST` | `/` | cria ficha + versão 1 | `create` | `201 {data, message}` |
| `GET` | `/{id}` | ficha + versão corrente resumida | `view` | `200 {data}` |
| `PUT` | `/{id}` | atualiza dados da ficha | `update` | `200 {data, message}` |
| `DELETE` | `/{id}` | soft delete (somente nunca ativada) | `delete` | `200 {message}` |
| `GET` | `/{id}/versions` | histórico de versões | `view` | `200 {data:[], meta:{}}` |
| `POST` | `/{id}/versions` | cria nova versão (clone) | `update` | `201 {data, message}` |
| `GET` | `/{id}/versions/{versionId}` | versão completa (etapas, vínculos, variáveis) | `view` | `200 {data}` |
| `PUT` | `/{id}/versions/{versionId}` | sincroniza conteúdo da versão `draft` | `update` | `200 {data, message}` |
| `PATCH` | `/{id}/versions/{versionId}/status` | ativa / inativa / reativa | `update` | `200 {data, message}` |
| `DELETE` | `/{id}/versions/{versionId}` | descarta rascunho | `update` | `200 {message}` |

`/permissions` e `/options` são declarados **antes** de `/{id}`; todos os `{id}`/`{versionId}` usam
`whereNumber`. Não há rota de exclusão de versão ativa nem restauração de ficha.

### 5.2 Permissões

Slug do módulo: **`productive.technical_sheets`**. Habilidades: `view`, `create`, `update`, `delete`.

| Operação | `view` | `create` | `update` | `delete` |
|---|---|---|---|---|
| Listar, ver ficha, ver versão, histórico, opções | ✔ | — | — | — |
| Criar ficha (com versão 1) | — | ✔ | — | — |
| Editar ficha | — | — | ✔ | — |
| Criar versão, editar rascunho, descartar rascunho | — | — | ✔ | — |
| Ativar / inativar / reativar | — | — | ✔ | — |
| Excluir ficha | — | — | — | ✔ |

> **Decisão:** ativar/inativar versão usa `update` (é transição de estado do agregado, como em BASE-02 e
> BASE-03, onde `PATCH .../status` exige `update`). Não há habilidade `activate` separada nesta fase —
> registrado como pendência evolutiva em P-B0-08.

### 5.3 `POST /technical-sheets` — criação

```json
{
  "catalog_item_id": 42,
  "code": "FT-CARTAZ-4X4",
  "name": "Cartaz 4x4 — padrão",
  "notes": "Variante para tiragens acima de 1.000 unidades.",
  "version": {
    "base_quantity": "1000",
    "base_unit": "unit",
    "commercial_unit_factor": "1",
    "notes": "Versão inicial.",
    "effective_from": null,
    "stages": [
      {
        "sequence": 1,
        "label": null,
        "productive_operation_id": 7,
        "setup_time_minutes": "15.00",
        "setup_cost": "35.0000",
        "run_time_minutes": "0.0200",
        "is_outsourced": false,
        "is_parallelizable": false,
        "outsourced_supplier_name": null,
        "outsourced_cost": null,
        "outsourced_cost_basis": null,
        "notes": null,
        "resources": [
          { "productive_resource_id": 3, "quantity": "1", "is_primary": true, "notes": null }
        ],
        "materials": [
          {
            "material_id": 11,
            "consumption_mode": "per_unit",
            "quantity": "0.25",
            "unit": "sheet",
            "material_unit_factor": "500",
            "base_unit_factor": "4",
            "waste_percent": "3.00",
            "notes": null
          }
        ]
      }
    ],
    "variables": [
      {
        "name": "Formato final",
        "source": "catalog_attribute",
        "catalog_item_attribute_id": 15,
        "value_type": "single_select",
        "value": "A3",
        "unit": null,
        "position": 1,
        "notes": null
      }
    ]
  }
}
```

Regras do payload:

1. `version` é **obrigatório** na criação (a ficha nasce com a versão `1`); pode vir com `stages: []` e
   `variables: []`, mas a versão existe desde o primeiro instante (INV-01).
2. `code` é normalizado no serviço (`trim` + `strtoupper`); colisão → `422` no campo `code`.
3. `catalog_item_id` precisa ser de item **ativo** da empresa.
4. `sequence` das etapas é **explícita** e única no payload; o serviço não reordena.
5. O payload aceito é idêntico ao de `PUT /{id}/versions/{versionId}` (§5.6), **sem** `id` nos filhos.

### 5.3.1 `PUT /technical-sheets/{id}` — atualização dos dados da ficha

Corpo (apenas campos da identidade/variante):

```json
{
  "code": "FT-CARTAO-9X5",
  "name": "Cartão de visita 9x5 — 4x4 cores",
  "catalog_item_id": 42,
  "notes": "Variante com laminação fosca."
}
```

| Regra | Comportamento |
|---|---|
| `code` | normalizado; único por empresa; **imutável após a primeira ativação** → `422` "O código da ficha não pode ser alterado após a ativação." |
| `catalog_item_id` | pode mudar apenas enquanto a ficha **nunca foi ativada**; depois → `422` "O produto da ficha não pode ser alterado após a ativação. Crie outra ficha." Ao trocar, o novo item precisa estar ativo e as variáveis `catalog_attribute` existentes precisam pertencer a ele (`422` caso contrário) |
| `name` | unicidade por `(company_id, catalog_item_id)` entre fichas não excluídas → `422` |
| `notes` | até 2.000 caracteres |
| Sem `version` no corpo | conteúdo da versão é alterado **somente** por `PUT /{id}/versions/{versionId}` |
| Sem mudança de status | ativar/inativar é `PATCH .../versions/{versionId}/status` |
| Concorrência | sem lock otimista nesta fase (última escrita vence — P-B0-06) |

Resposta `200 {data, message}` com a ficha atualizada e a versão corrente resumida (mesmo formato de
`GET /{id}`). Auditoria: `technical_sheet.updated`.



### 5.4 `POST /technical-sheets/{id}/versions` — criação/clonagem de versão

Cria a próxima versão da ficha (`version = last_version_number + 1`), sempre em `draft`. Corpo opcional de
§4.4 (`origin_version_id`). Resposta `201` com a versão criada já completa (clone).
`409` se já existir rascunho; `422` se o item do catálogo estiver inativo.

### 5.5 `GET /technical-sheets` — listagem

**Filtros (query string):**

| Parâmetro | Regra | Observação |
|---|---|---|
| `q` | até 120 caracteres | busca em `code`, `name` e `catalog_items.name` (`LIKE %termo%`) |
| `catalog_item_id` | inteiro existente na empresa | filtra variantes de um produto |
| `status` | `active`, `draft`, `inactive` | aplicado sobre o status **derivado** (§5.8) |
| `sort` | `code`, `name`, `updated_at`, `created_at` | default `updated_at` |
| `direction` | `asc`, `desc` | default `desc` |
| `page` / `per_page` | `per_page` entre 1 e 100, default 15 | paginação por offset |

**Resposta:** `{ data: TechnicalSheetSummary[], meta: {current_page, per_page, total, last_page, from, to} }`
— mesmo formato de `ProductiveOperationPresenter::paginated`.

`TechnicalSheetSummary`:

```json
{
  "id": 8,
  "code": "FT-CARTAZ-4X4",
  "name": "Cartaz 4x4 — padrão",
  "catalog_item_id": 42,
  "catalog_item_code": "CART-0001",
  "catalog_item_name": "Cartaz 4x4",
  "catalog_item_unit": "unit",
  "status": "active",
  "status_label": "Ativa",
  "current_version": {
    "id": 15,
    "version": 3,
    "status": "active",
    "base_quantity": "1000.0000",
    "base_unit": "unit",
    "base_unit_label": "Unidade (un)",
    "stages_count": 4,
    "calculation_ready": true
  },
  "draft_version": { "id": 17, "version": 4 },
  "versions_count": 4,
  "updated_at": "2026-10-20T18:12:03+00:00"
}
```

- `current_version` é a versão de maior `version` (pode ser rascunho). `draft_version` só aparece quando há
  rascunho em edição.
- `stages_count` e `calculation_ready` da versão corrente são calculados por *subquery*/agregação; não há
  coluna persistida (R-16).
- `status`/`status_label`: `active` → "Ativa"; `draft` → "Rascunho"; `inactive` → "Sem versão ativa".
- Fichas excluídas logicamente **não** aparecem (`SoftDeletes`).
- Não há filtro por `calculation_ready` nesta fase (P-B0-05).

### 5.6 `PUT /technical-sheets/{id}/versions/{versionId}` — sincronização do rascunho

A edição da versão é **sincronização de documento inteiro**, não *patch* de campos. O corpo tem o mesmo
formato de §5.3 (`version` sem o envelope da ficha) e é aplicado em uma transação.

**Semântica de identidade dos filhos (R-11):**

| No payload | Significado |
|---|---|
| item **sem** `id` | cria registro novo |
| item **com** `id` existente na versão | atualiza o registro |
| `id` inexistente na versão (ou de outra versão/empresa) | `422` imediato, sem escrita |
| registro existente **ausente** do payload | removido (e seus filhos, em cascata) |

- A remoção é **física** dentro do rascunho (não há soft delete de etapa/vínculo).
- `sequence` das etapas e `position` das variáveis vêm do payload; duplicidade → `422`.
- Recursos e materiais são sincronizados **por etapa**, com a mesma regra de `id`.
- O retorno é o payload completo da versão, já com `calculation_ready` e `calculation_blockers`
  recalculados.

**Validações específicas (além das de §5.9):**

| Regra | Mensagem |
|---|---|
| `stages[].sequence` duplicada | "A ordem {n} está repetida entre as etapas." |
| Etapa sem recurso principal e não terceirizada | aceito no rascunho, mas gera *blocker* na ativação |
| Dois `is_primary = true` na mesma etapa | "Cada etapa pode ter apenas um recurso principal." |
| Material repetido na etapa | "O material já está vinculado a esta etapa." |
| `id` de filho de outra versão | "Registro informado não pertence a esta versão." |
| `id` de filho de outra empresa | `404` (não revela existência) |

**Regras de campo da versão:**

- `base_quantity > 0` e `base_unit` no vocabulário (§3.9).
- `commercial_unit_factor` conforme §3.11 (obrigatório apenas quando `base_unit ≠ catalog_items.unit`).
- `effective_from` opcional; quando nulo, a data de vigência é a data da **ativação**.
- `notes` até 2.000 caracteres.
- `stages[].label` opcional (até 120 caracteres); quando nulo, a interface exibe o nome da operação.
- `stages[].is_parallelizable` booleano, default `false`: aceito e devolvido, **sem** efeito de cálculo (I-10).

### 5.7 `PATCH /technical-sheets/{id}/versions/{versionId}/status`

```json
{ "status": "active" }
```

| `status` | Transição | Resposta `data` |
|---|---|---|
| `active` | T-04 (rascunho) ou T-06 (reativação) | versão ativa + `calculation_ready: true` |
| `inactive` | T-05 | versão inativa |

- Qualquer outro valor → `422`: "Status inválido. Use 'active' ou 'inactive'."
- Ativação com *blockers* → `422` com `errors.calculation_blockers` (§5.10) e **nenhuma** alteração de
  estado.
- Mensagens de sucesso: "Versão ativada com sucesso.", "Versão inativada com sucesso.",
  "Versão reativada com sucesso."

### 5.8 `GET /{id}` e `GET /{id}/versions/{versionId}` — representação

`GET /{id}` devolve a ficha (campos de §5.5, sem paginação) + `versions[]` resumidas + a versão corrente
completa em `current_version` (mesmo objeto de `GET /{id}/versions/{versionId}`).

`GET /{id}/versions/{versionId}` devolve a **versão completa**:

```json
{
  "data": {
    "id": 17,
    "technical_sheet_id": 8,
    "version": 4,
    "origin_version_id": 15,
    "status": "draft",
    "status_label": "Rascunho",
    "is_editable": true,
    "base_quantity": "1000.0000",
    "base_unit": "unit",
    "base_unit_label": "Unidade (un)",
    "commercial_unit": "unit",
    "commercial_unit_label": "Unidade (un)",
    "commercial_unit_factor": "1.000000",
    "notes": null,
    "effective_from": null,
    "activated_at": null,
    "inactivated_at": null,
    "calculation_ready": false,
    "calculation_blockers": [
      { "code": "stage.setup_cost_missing", "message": "Etapa 2: informe o custo fixo de preparação.", "path": "stages.1.setup_cost" }
    ],
    "stages": [
      {
        "id": 51,
        "sequence": 1,
        "label": null,
        "productive_operation_id": 7,
        "operation_code": "OP-IMP",
        "operation_name": "Impressão 4x4",
        "operation_is_active": true,
        "setup_time_minutes": "15.00",
        "setup_cost": "35.0000",
        "run_time_minutes": "0.0200",
        "is_outsourced": false,
        "is_parallelizable": false,
        "outsourced_supplier_name": null,
        "outsourced_cost": null,
        "outsourced_cost_basis": null,
        "outsourced_cost_basis_label": null,
        "notes": null,
        "resources": [
          {
            "id": 91,
            "productive_resource_id": 3,
            "resource_code": "IMP-01",
            "resource_name": "Impressora offset 4 cores",
            "resource_type": "offset_printing",
            "resource_is_active": true,
            "quantity": "1.0000",
            "is_primary": true,
            "notes": null
          }
        ],
        "materials": [
          {
            "id": 77,
            "material_id": 11,
            "material_code": "PAP-COU-300",
            "material_name": "Papel couché 300g",
            "material_unit": "ream",
            "material_unit_label": "Resma",
            "material_is_active": true,
            "consumption_mode": "per_unit",
            "consumption_mode_label": "Por unidade produzida",
            "quantity": "0.2500",
            "unit": "sheet",
            "unit_label": "Folha",
            "material_unit_factor": "500.000000",
            "base_unit_factor": "4.000000",
            "waste_percent": "3.00",
            "notes": null
          }
        ]
      }
    ],
    "variables": [
      {
        "id": 33,
        "name": "Formato final",
        "source": "catalog_attribute",
        "source_label": "Característica do item",
        "catalog_item_attribute_id": 15,
        "attribute_name": "Formato",
        "attribute_value_type": "single_select",
        "value_type": "single_select",
        "value_type_label": "Seleção única",
        "value": "A3",
        "unit": null,
        "unit_label": null,
        "position": 1,
        "notes": null
      }
    ],
    "created_at": "2026-10-20T19:40:00+00:00",
    "updated_at": "2026-10-20T19:40:00+00:00"
  }
}
```

**Regras do presenter (mesmo padrão de `ProductiveOperationPresenter`):**

1. Decimais sempre como **string** com a escala da coluna (`base_quantity` 4, fatores 6, `waste_percent` 2,
   dinheiro 4, tempos 2/4).
2. `null` é preservado como `null` — **nunca** convertido em `"0.0000"` (a distinção de §3.11 depende disso).
3. Rótulos de unidade, modo, base e status acompanham o payload; o frontend **não** duplica dicionário.
   Fontes reais: `UnitVocabulary::LABELS` (unidades da ficha, §3.9), `Material::UNIT_LABELS`,
   `ProductiveResource::TYPE_LABELS`/`CAPACITY_UNIT_LABELS` e `CatalogItemAttribute::valueTypeLabel()`.
4. `company_id`, `created_by`, `updated_by` e `deleted_at` **não** são expostos.
5. `is_editable` é `true` somente quando `status = draft`.
6. `calculation_ready`/`calculation_blockers` são calculados a cada resposta (R-16).

**Status derivado da ficha (usado em `GET /` e `GET /{id}`):**

| Condição (avaliada nesta ordem) | `status` | `status_label` |
|---|---|---|
| existe versão `active` | `active` | "Ativa" |
| não existe `active`, mas existe `draft` | `draft` | "Rascunho" |
| nenhuma das anteriores | `inactive` | "Sem versão ativa" |

`GET /{id}/versions` devolve a lista **sem paginação real** (máximo histórico por ficha é pequeno), no
formato `{data: VersionSummary[], meta: {total}}`, ordenada por `version` desc:

```json
{ "id": 17, "version": 4, "status": "draft", "status_label": "Rascunho", "origin_version_id": 15,
  "base_quantity": "1000.0000", "base_unit": "unit", "base_unit_label": "Unidade (un)",
  "stages_count": 4, "calculation_ready": false, "activated_at": null, "inactivated_at": null,
  "created_at": "2026-10-20T19:40:00+00:00", "created_by_name": "Ana Souza" }
```

### 5.9 Validações e mensagens (pt-BR)

Todos os `FormRequest` seguem o padrão existente: `rules()`, `messages()`, `attributes()` e
`prepareForValidation()` (normalização de `code` para maiúsculas, `trim` de textos, string vazia → `null`,
links vazios descartados).

**Ficha**

| Campo | Regras | Mensagem |
|---|---|---|
| `catalog_item_id` | `required`, `integer`, existe em `catalog_items` da empresa | "Informe o item do catálogo." / "O item informado não pertence à empresa." |
| `code` | `required`, `string`, `max:40`, `regex:/^[A-Z0-9][A-Z0-9._-]{1,39}$/`, único por empresa | "Informe o código da ficha." / "Use apenas letras, números, ponto, hífen e sublinhado." / "Já existe uma ficha com este código." |
| `name` | `required`, `string`, `2..160` | "Informe o nome da ficha." |
| `notes` | `nullable`, `string`, `max:2000` | "As observações devem ter no máximo 2.000 caracteres." |

> A ficha **não** tem campo de status editável: ativar/inativar é sempre uma ação da versão (§5.7).

**Versão**

| Campo | Regras | Mensagem |
|---|---|---|
| `base_quantity` | `required`, `numeric`, `gt:0`, `max:99999999.9999` | "Informe a quantidade do lote base." |
| `base_unit` | `required`, `Rule::in(array_keys(UnitVocabulary::LABELS))` | "Informe a unidade de saída." |
| `commercial_unit_factor` | `nullable`, `numeric`, `gt:0`, `max:9999999999.999999`; obrigatório se `base_unit ≠ item.unit`; `null/1` se iguais | "Informe o fator entre a unidade de saída e a unidade comercial do item." |
| `effective_from` | `nullable`, `date` | "A data de vigência é inválida." |
| `notes` | `nullable`, `string`, `max:2000` | "As observações da versão devem ter no máximo 2.000 caracteres." |

**Etapa**

| Campo | Regras | Mensagem |
|---|---|---|
| `sequence` | `required`, `integer`, `1..999`, `distinct` no payload | "A ordem da etapa é obrigatória." / "A ordem {n} está repetida entre as etapas." |
| `productive_operation_id` | `required`, `integer`, existe/ativa na empresa | "Informe a operação da etapa." |
| `label` | `nullable`, `string`, `max:120`; vazio → `null` | "O rótulo da etapa deve ter no máximo 120 caracteres." |
| `is_parallelizable` | `boolean` (default `false`); descritivo, sem efeito de cálculo (I-10) | — |
| `setup_time_minutes` | `nullable`, `numeric`, `min:0`, `max:999999.99` | "O tempo de preparação não pode ser negativo." |
| `setup_cost` | `nullable`, `numeric`, `min:0`, `max:99999999999.9999` | "O custo de preparação não pode ser negativo." |
| `run_time_minutes` | `nullable`, `numeric`, `min:0`, `max:999999.9999` | "O tempo de execução não pode ser negativo." |
| `is_outsourced` | `boolean` | — |
| `outsourced_supplier_name` | `nullable`, `string`, `max:160`; proibido quando `is_outsourced = false` | "O fornecedor só pode ser informado em etapa terceirizada." |
| `outsourced_cost` | `nullable`, `numeric`, `gt:0`; obrigatório quando `is_outsourced = true` | "Informe o custo do serviço terceirizado." |
| `outsourced_cost_basis` | `nullable`, `in:per_unit,per_batch`; obrigatório quando `is_outsourced = true` | "Informe a base de cobrança do serviço terceirizado." |
| `resources` | `array`, `max:50` | "Informe no máximo 50 recursos por etapa." |
| `resources.*.productive_resource_id` | `required`, `integer`, `distinct`, existe/ativo na empresa | "Informe o recurso produtivo." |
| `resources.*.quantity` | `nullable`, `numeric`, `gt:0`, `max:999999.9999` (default `1`) | "A quantidade do recurso deve ser maior que zero." |
| `resources.*.is_primary` | `boolean`; no máximo um `true` por etapa | "Cada etapa pode ter apenas um recurso principal." |
| `resources.*.notes` | `nullable`, `string`, `max:2000` | "As observações do recurso devem ter no máximo 2.000 caracteres." |
| `materials` | `array`, `max:100` | "Informe no máximo 100 materiais por etapa." |
| `materials.*.material_id` | `required`, `integer`, `distinct`, existe/ativo na empresa | "Informe o material." |
| `materials.*.consumption_mode` | `required`, `in:per_unit,per_batch` | "Informe a base de consumo do material." |
| `materials.*.quantity` | `required`, `numeric`, `gt:0`, `max:99999999.9999` | "A quantidade consumida deve ser maior que zero." |
| `materials.*.unit` | `required`, `Rule::in(array_keys(UnitVocabulary::LABELS))` | "Informe a unidade de consumo." |
| `materials.*.material_unit_factor` | `nullable`, `numeric`, `gt:0`, `max:9999999999.999999`; obrigatório se `unit ≠ materials.unit` | "Informe a conversão entre a unidade de consumo e a unidade do material." |
| `materials.*.base_unit_factor` | `nullable`, `numeric`, `gt:0`, `max:9999999999.999999`; obrigatório se `unit ≠ base_unit` e as unidades têm a mesma dimensão; proibido se as dimensões diferem | "Informe o rendimento entre a unidade de consumo e a unidade de saída." |
| `materials.*.waste_percent` | `nullable`, `numeric`, `0..100` | "A perda deve estar entre 0 e 100%." |
| `materials.*.notes` | `nullable`, `string`, `max:2000` | "As observações do material devem ter no máximo 2.000 caracteres." |
| `variables` | `array`, `max:50` | "Informe no máximo 50 variáveis por versão." |
| `variables.*.name` | `required`, `string`, `2..80`, `distinct` | "Informe o nome da variável." / "O nome da variável está repetido." |
| `variables.*.source` | `required`, `in:manual,catalog_attribute` | "Informe a origem da variável." |
| `variables.*.catalog_item_attribute_id` | `required_if source=catalog_attribute`, existe no item da ficha; `prohibited` se `manual` | "Selecione a característica do item." |
| `variables.*.value_type` | `required`, `in:text,number,boolean,single_select`; igual ao do atributo quando `source = catalog_attribute` | "O tipo da variável não corresponde ao tipo da característica." |
| `variables.*.value` | `required`, `string`, `max:255`; numérico válido se `number`; `true/false` se `boolean`; opção válida se `single_select` de atributo | "Informe o valor da variável." / "O valor informado não é válido para esta característica." |
| `variables.*.unit` | `nullable`, `Rule::in(array_keys(UnitVocabulary::LABELS))`; apenas com `value_type = number` | "A unidade só se aplica a variáveis numéricas." |
| `variables.*.position` | `nullable`, `integer`, `0..65535` | — |

**Validações de domínio no serviço (não no request):** empresa/tenant das referências, item ativo, existência
e vínculo dos `id` de filhos à versão, regras de fator de §3.11, dimensão das unidades, status da versão
(`draft`), unicidade de versão ativa/rascunho e aptidão de ativação.

### 5.10 Erros e códigos de resposta

| HTTP | Quando | Corpo |
|---|---|---|
| `401` | token ausente/expirado | padrão do middleware |
| `403` | sem permissão no módulo (`EnsureModulePermission`) | `{message: "Você não possui permissão para acessar esta funcionalidade."}` (habilidade negada) ou `{message: "Forbidden"}` (módulo inativo/inexistente, `group_id` ausente ou `role_required` não atendido) |
| `404` | ficha/versão inexistente, excluída logicamente ou de outra empresa | `{message: "Ficha técnica não encontrada."}` |
| `409` | conflito de estado (§4.3) | `{message: "...", errors: {status: ["..."]}}` |
| `422` | validação de campo/domínio | `{message: "The given data was invalid.", errors: {campo: ["..."]}}` — `message` continua sendo o padrão do framework (o produto não sobrescreve, como em BASE-02/03); as mensagens por campo são pt-BR dos `FormRequest` |
| `422` | ativação bloqueada | `{message: "A versão não está pronta para ser ativada.", errors: {calculation_blockers: [{code, message, path}]}}` |

> **Divergência deliberada em relação a BASE-02/BASE-03:** os módulos de processos e recursos
> devolvem `422` (`ValidationException::withMessages`) para conflito de estado. A ficha técnica usa
> **`409`** para conflito de estado do agregado (C-10, INV-12, §4.3) e reserva `422` para campo/domínio.
> O frontend deve tratar `409` como conflito recuperável (oferecer "criar nova versão" / "descartar
> rascunho"), não como erro de formulário.

**Formato estendido de `422` de ativação (único caso com `errors` não-string):**

```json
{
  "message": "A versão não está pronta para ser ativada.",
  "errors": {
    "calculation_blockers": [
      { "code": "version.no_stages", "message": "A versão não possui etapas.", "path": "stages" },
      { "code": "stage.setup_time_missing", "message": "Etapa 1: informe o tempo de preparação.", "path": "stages.0.setup_time_minutes" }
    ]
  }
}
```

> **Justificativa:** o frontend precisa apontar o campo exato; uma lista de strings obrigaria a parsear
> mensagens. O `path` segue a notação do payload (`stages.0.setup_time_minutes`), permitindo destacar o
> campo no formulário. Este formato é o mesmo usado em `calculation_blockers` na leitura (§5.8).

**Idempotência:** `PATCH status` repetido devolve `409` (não é idempotente por definição de estado); `DELETE`
de ficha já excluída devolve `404`.

### 5.11 `GET /technical-sheets/options`

Entrega todos os seletores em **uma** chamada, no mesmo padrão de `ProductiveOperationController::options`
(`GET /api/v1/productive-operations/options`, que devolve `processes`/`resources`/`materials` ativos da
empresa). Diferente daquele endpoint, aqui **não** há `processes` nem `hourly_cost` — a etapa referencia a
operação e o custo/hora é assunto da 04.C —, e são acrescentados `items`, `units` e `attributes`, com
filtro opcional por item para as características:

```json
{
  "data": {
    "items": [
      { "id": 42, "code": "CART-0001", "name": "Cartaz 4x4", "unit": "unit", "unit_label": "Unidade (un)" }
    ],
    "operations": [
      { "id": 7, "code": "OP-IMP", "name": "Impressão 4x4", "process_id": 2, "process_name": "Offset" }
    ],
    "resources": [
      { "id": 3, "code": "IMP-01", "name": "Impressora offset 4 cores", "type": "offset_printing",
        "type_label": "Impressão offset", "capacity_unit": "sheets", "capacity_unit_label": "Folhas por hora" }
    ],
    "materials": [
      { "id": 11, "code": "PAP-COU-300", "name": "Papel couché 300g", "unit": "ream", "unit_label": "Resma" }
    ],
    "units": [ { "code": "unit", "label": "Unidade (un)", "dimension": "count" } ],
    "attributes": [
      { "id": 15, "name": "Formato", "value_type": "single_select", "value_type_label": "Seleção única",
        "options": [ { "id": 4, "value": "A3" } ] }
    ]
  }
}
```

- `items`, `operations`, `resources` e `materials` trazem **apenas ativos** da empresa.
- `attributes` só vem preenchido quando `?catalog_item_id=` é informado; `options` só para `single_select`
  e trazem apenas `{id, value}` (a tabela `catalog_attribute_options` não possui coluna de rótulo).
- `units` vem do `UnitVocabulary` (§3.9), com `dimension` para o frontend filtrar combinações válidas.
- O endpoint é `view` e **não** cria registros; pode ser chamado a cada abertura de formulário.

### 5.12 Estrutura de backend prevista

```text
backend/app/Modules/TechnicalSheets/
├── Controllers/TechnicalSheetController.php
├── Controllers/TechnicalSheetVersionController.php
├── Models/{TechnicalSheet,TechnicalSheetVersion,TechnicalSheetStage,
│           TechnicalSheetStageResource,TechnicalSheetStageMaterial,TechnicalSheetVariable}.php
├── Presenters/{TechnicalSheetPresenter,TechnicalSheetVersionPresenter}.php
├── Requests/{TechnicalSheetIndexRequest,StoreTechnicalSheetRequest,UpdateTechnicalSheetRequest,
│            StoreTechnicalSheetVersionRequest,UpdateTechnicalSheetVersionRequest,
│            UpdateTechnicalSheetVersionStatusRequest}.php
├── Routes/api.php
├── Services/TechnicalSheetService.php
├── Services/TechnicalSheetReadinessService.php
└── Support/UnitVocabulary.php
```

> As 7 migrations de §3.10 ficam em `backend/database/migrations-core` (não dentro do módulo).

- `TechnicalSheetService`: criação, atualização, exclusão, numeração de versão, clonagem, sincronização e
  transições de estado — **único** ponto que escreve `status`/guardas.
- `TechnicalSheetReadinessService`: calcula `calculation_ready` e `calculation_blockers` (puro, sem escrita;
  reutilizado por `GET`, `PUT` e `PATCH status`).
- Presenters espelham `ProductiveOperationPresenter` (strings decimais, rótulos, sem `company_id`).
- Rotas descobertas automaticamente: `bootstrap/app.php` registra todos os `app/Modules/*/Routes/api.php` por
  `glob`, então `TechnicalSheets/Routes/api.php` entra sem alteração de provider (mesmo caminho de
  `ProductiveProcesses\Routes\api.php`).

---

## 6. Fluxo funcional e interface

### 6.1 Navegação e acesso

| Item | Definição |
|---|---|
| Menu | grupo `Recursos produtivos` (`productive`, ordem 3 no menu principal) → **Fichas técnicas** (ordem 6 entre os filhos) |
| Slug da funcionalidade | `productive.technical_sheets` |
| Rota | `/fichas-tecnicas` |
| Ordem | `6` (depois de Recursos `3`, Processos `4`, Operações `5`) |
| Permissão de menu | `productive.technical_sheets` (`view`) |
| Título | "Fichas técnicas" + `ContextualBreadcrumbBar` com `breadcrumb="Fichas técnicas / Cadastros técnicos"` (mesmo padrão de `processos-produtivos`) |
| Acesso negado | `ForbiddenAccess` (mesmo padrão de `processos-produtivos` e `recursos-produtivos`) |

A página libera conteúdo somente quando o menu do usuário contém a funcionalidade (ou um descendente dela),
usando a mesma função de varredura recursiva de `MenuItem[]` já usada no módulo de processos.

A migration de provisionamento (§3.10, item 7) espelha `CoreModuleSeeder` e **replica** as permissões de
`productive.processes` para `productive.technical_sheets` (fonte preferencial por ser o cadastro técnico mais
próximo; fallback `productive.resources`, depois `productive.materials`, `commercial.catalog` e
`commercial.customers`, na mesma ordem de `sourceModuleIds()` de
`2026_10_20_190500_provision_productive_processes_navigation.php`), de forma idempotente e com `down()`
removendo permissões + módulo.

> O `can_delete` é **replicado da fonte** (e não forçado a `false` como em BASE-03), porque a ficha tem
> `DELETE /{id}`. Ver a nota em §3.10.

### 6.2 Tela de listagem

`DataGrid` (**obrigatório**, `components/ui/DataGrid.tsx`) com paginação **do servidor**
(`paginate={false}`, `showToolbar={false}`) e barra de filtros própria, como em `processos-produtivos`.

**Colunas:**

| Coluna | Conteúdo |
|---|---|
| Ficha | `name` (forte) + `code` (secundário) |
| Produto | `catalog_item_name` + `catalog_item_code` |
| Situação | badge de `status` (`Ativa` verde, `Rascunho` âmbar, `Sem versão ativa` cinza) |
| Versão | `current_version.version` + `current_version.status_label`; quando existir rascunho distinto da versão corrente, exibir "Rascunho v{draft_version.version} em edição" |
| Etapas | `current_version.stages_count` |
| Cálculo | `Pronto` / `Pendente` (ícone + tooltip com a contagem de blockers) |
| Atualização | `updated_at` formatado pt-BR |
| Ações | `Abrir` (sempre), `Editar ficha` (update), `Nova versão` (update, se aplicável), `Excluir` (delete) |

**Filtros:** `q` (busca com `MagnifyingGlassIcon`), produto (select alimentado por `/options`), situação
(select com as três opções), `per_page` (`10/25/50/100`).

**Regras de UX:**

- Linha clicável abre o detalhe; ações usam `IconActionButton` com `title`/`aria-label`.
- "Nova versão" fica desabilitado quando já existe rascunho (tooltip: "Já existe um rascunho em edição.").
- "Excluir" só aparece para fichas nunca ativadas; confirmação por `AlertDialog` com o texto de R-10.
- Estado vazio: "Nenhuma ficha técnica encontrada com os filtros atuais."
- Rodapé no padrão `table-footer` ("Mostrando X–Y de Z registro(s)").
- Erros de carregamento em bloco inline (`pageError`/`listError`, como em `processos-produtivos`), sem `alert()` nativo; `AlertDialog` apenas para confirmações.

### 6.3 Detalhe da ficha

Cabeçalho: código + nome, produto vinculado, situação, versão corrente e botão primário contextual
("Ativar versão", "Editar rascunho", "Nova versão").

Navegação interna com o componente oficial `components/ui/Tabs` (o mesmo usado nas telas internas já
existentes). **Contingência registrada:** o padrão `cpanel-tabs`/`cpanel-tab` prescrito nas diretrizes do
workspace **não existe** em `frontend/styles/ui-kit.css` (verificado: nenhuma classe `cpanel-tab*` no
repositório), portanto a 04.B usa `Tabs` — que já entrega estado ativo preenchido, `role="tablist"` e
`aria-selected` — em vez de criar estilos paralelos. Criar o padrão `cpanel-tab` é uma iniciativa de
UI-Kit transversal, fora do escopo desta SPEC:

| Aba | Conteúdo |
|---|---|
| **Visão geral** | dados da ficha, produto, versão corrente (quantidade/lote, unidade base, fator comercial), contagem de etapas/recursos/materiais/variáveis e o painel de aptidão |
| **Versão** | editor do rascunho em edição (quando existir) **ou** leitura da versão corrente, conforme `is_editable` (§6.4) |
| **Histórico** | lista de versões com status, datas, autor, origem e ação "Visualizar" (§6.5) |

**Painel de aptidão:** lista `calculation_blockers` com mensagem e link que leva ao campo (via `path`);
quando vazio, mostra "Pronto para cálculo" com `CheckCircleIcon`. É o mesmo dado de `GET /versions/{id}` —
não há cálculo no frontend.

### 6.4 Editor da versão

O editor é uma **página de formulário único** com seções empilhadas (sem wizard), porque a versão é um
documento e o usuário precisa ver o conjunto. Estrutura:

**A. Lote base**

| Campo | Controle | Regra de UI |
|---|---|---|
| `base_quantity` | input decimal | obrigatório, `> 0`; sufixo com o rótulo de `base_unit` |
| `base_unit` | select do vocabulário | obrigatório |
| `commercial_unit_factor` | input decimal | **exibido apenas** quando `base_unit ≠ catalog_item.unit`; legenda "1 {unidade comercial} = {fator} {base_unit}"; sem auto-preenchimento |
| `notes`, `effective_from` | textarea / date | opcionais |

**B. Etapas**

Lista de cartões ordenáveis (botões ↑/↓ alteram `sequence`). Cada cartão contém:

1. Operação produtiva (select de `/options.operations`, exibindo `code · name`).
2. `setup_time_minutes`, `setup_cost`, `run_time_minutes` (rótulos: "Preparação (min)", "Custo fixo de
   preparação (R$)", "Execução por unidade (min)"). Campos vazios são enviados como `null` — **não** como
   `0` — para preservar a semântica de §3.11.
3. "Serviço terceirizado" (switch). Quando ligado, exibe fornecedor, custo e base (`per_unit`/`per_batch`);
   quando desligado, os três campos são limpos no estado e enviados como `null`.
4. Recursos: linhas com select de recurso, quantidade, rádio "Principal" e botão remover. O rádio é
   exclusivo por etapa (INV-08).
5. Materiais: linhas com select de material, modo de consumo, quantidade, unidade de consumo, perda (%),
   `material_unit_factor` e `base_unit_factor`.
   - Os fatores aparecem **somente** quando a unidade escolhida difere da unidade do material / da unidade
     base, com legenda explicativa ("Quantas folhas existem em 1 resma" / "Quantas unidades do produto saem
     de 1 folha").
   - O sistema **não** sugere, converte ou arredonda valores (DA-07).
   - Se o material escolhido tiver unidade igual à de consumo, o fator é ocultado e enviado como `null`.

**C. Variáveis**

Linhas com nome, origem (`manual` / `catalog_attribute`), atributo (select de `/options?catalog_item_id=`),
tipo (somente leitura quando origem é atributo), valor (select para `single_select`, número para `number`,
switch para `boolean`, texto para `text`), unidade (apenas `number`) e posição. Variável manual
`single_select` não é oferecida (P-B0-04).

**D. Barra de ações**

| Ação | Endpoint | Habilitação |
|---|---|---|
| Salvar rascunho | `PUT /{id}/versions/{vid}` | `is_editable` e `update` |
| Ativar versão | `PATCH .../status` (`active`) | `calculation_ready === true` e `update`; desabilitado com tooltip "Resolva as pendências para ativar." |
| Descartar rascunho | `DELETE /{id}/versions/{vid}` | existe outra versão; confirmação em `AlertDialog` |
| Nova versão | `POST /{id}/versions` | não existe rascunho |

**Comportamentos obrigatórios:**

1. **Somente leitura** quando `is_editable = false`: campos desabilitados, banner "Versão {status_label} —
   somente leitura. Crie uma nova versão para alterar." e CTA "Nova versão".
2. **Erros do servidor** mapeados por chave (`stages.0.setup_cost`, `variables.1.value`) diretamente no
   campo; `calculation_blockers` vão para o painel de pendências, com foco no primeiro item ao tentar ativar.
3. **Alterações não salvas**: navegação para fora pede confirmação (`AlertDialog`).
4. **Nada é salvo automaticamente**; "Salvar rascunho" envia o documento completo (§5.6) e atualiza a tela
   com a resposta.
5. **Nenhum cálculo de custo/tempo** nesta tela: apenas os dados declarados e a aptidão (04.C é a dona da
   conta).
6. Decimais são exibidos/editados com vírgula (pt-BR) e convertidos para o formato do payload (ponto) na
   borda do serviço de API, como nos demais módulos.

### 6.5 Histórico de versões

`DataGrid` em modo leitura, ordenado por `version` desc, com as colunas: **Versão**, **Situação**, **Lote
base** (`base_quantity` + rótulo da unidade), **Etapas**, **Pronto para cálculo**, **Criada em**, **Criada
por**, **Ativada em**, **Inativada em**, **Origem** (`#versão`), **Ações** (`Visualizar`).

- `Visualizar` abre a versão em modo leitura (§6.4), inclusive para versões `inactive`.
- Não há comparação entre versões, clonagem seletiva nem *rollback* nesta fase (§7, fora de escopo).
- O histórico é a fonte de rastreio do congelamento; a interface não permite editar versão não `draft`.

### 6.6 Arquivos de frontend previstos

```text
frontend/services/technicalSheetService.ts        # tipos + chamadas + rótulos (padrão productiveProcessService)
frontend/app/(main)/fichas-tecnicas/page.tsx      # listagem (DataGrid + filtros + paginação de servidor)
frontend/app/(main)/fichas-tecnicas/nova/page.tsx # criação (ficha + versão 1)
frontend/app/(main)/fichas-tecnicas/[id]/page.tsx # detalhe com abas (Visão geral | Versão | Histórico)
frontend/app/(main)/fichas-tecnicas/TechnicalSheetForm.tsx          # dados da ficha + lote base inicial
frontend/app/(main)/fichas-tecnicas/TechnicalSheetVersionEditor.tsx # editor (etapas, vínculos, variáveis)
frontend/app/(main)/fichas-tecnicas/TechnicalSheetStageCard.tsx     # cartão de etapa reutilizável
```

Padrões reaproveitados: `DataGrid`, `Tabs`, `AlertDialog`, `IconActionButton`, `ForbiddenAccess`,
`ContextualBreadcrumbBar`, `useAuth`, `SuperAgentTrigger` (se já usado no cabeçalho do módulo) e os estilos
de `table-footer`/badges existentes.

### 6.7 Estados, mensagens e acessibilidade

| Situação | Comportamento |
|---|---|
| Carregando | *skeleton*/placeholder na área de conteúdo; ações desabilitadas |
| Lista vazia | mensagem de estado vazio + CTA "Nova ficha" |
| Erro de validação | mensagens inline por campo + painel de pendências quando houver `calculation_blockers` |
| Sucesso | mensagem de retorno do backend (`message`) no padrão do módulo |
| Sem permissão | `ForbiddenAccess` na página; ações individuais ocultas com base em `/permissions` |
| Rascunho existente | aviso no detalhe e no botão "Nova versão" |

Acessibilidade: `aria-label` em todo ícone de ação, `role="tablist"`/`aria-selected` via `Tabs`, foco no
primeiro erro após submissão, rótulos associados aos inputs e contraste de badge conforme tokens do
`ui-kit.css`.

---

## 7. Critérios de aceite da 04.B

Cada critério é verificável por teste automatizado de backend (`backend/tests/Feature/...`), salvo indicação.
A coluna "Tipo" usa: **F** = feature/API, **U** = unidade, **E2E** = navegador real.

| # | Critério | Tipo | Como verificar |
|---|---|---|---|
| CA-01 | Criar ficha cria a versão `1` em `draft` na mesma transação | F | `POST` retorna `201` e `current_version.version = 1` |
| CA-02 | `code` é normalizado (trim/uppercase) e único por empresa; duplicado → `422` | F | dois `POST` com mesmo código |
| CA-03 | `POST` sem `version` → `422` | F | payload sem bloco `version` |
| CA-04 | `POST /versions` clona etapas, recursos, materiais e variáveis com novos `id` | F | comparação profunda entre origem e clone |
| CA-05 | `origin_version_id: null` cria versão em branco | F | `stages` e `variables` vazios |
| CA-06 | Fatores obrigatórios quando as unidades diferem e proibidos (`null`/`1`) quando iguais | F | matriz de §3.11 em `materials` e `commercial_unit_factor` |
| CA-07 | `commercial_unit_factor` obrigatório quando `base_unit ≠ item.unit` | F | `422` com mensagem específica |
| CA-08 | `PUT` rejeita `id` de filho que não pertence à versão | F | `422` "Registro informado não pertence a esta versão." |
| CA-09 | Registros de outra empresa não são acessíveis | F | `404` em `show`/`update`/`status`/`versions` |
| CA-10 | Referências de etapa de outra empresa → `404`/`422` sem vazar dados | F | recurso/material/operação de outro tenant |
| CA-11 | Status da ficha é derivado (active > draft > inactive) | F | três fichas em estados distintos na listagem |
| CA-12 | Duas versões ativas na mesma ficha são impossíveis | F | ativar v2 inativa v1; tentativa direta por SQL falha no índice |
| CA-13 | Dois rascunhos na mesma ficha são impossíveis | F | segundo `POST /versions` → `409` |
| CA-14 | Numeração é monotônica mesmo após descartar rascunho | F | criar v2, descartar, criar → v3 |
| CA-15 | Versão ativa/inativa é imutável | F | `PUT`, `DELETE` e `PATCH` de filhos → `409` |
| CA-16 | `calculation_blockers` cobre todos os códigos de §4.6 | F | versão vazia → `version.no_stages`; etapa sem setup → código correspondente |
| CA-17 | `sequence` duplicada na versão → `422` | F | duas etapas com `sequence = 1` |
| CA-18 | Mais de um recurso principal na etapa → `422` | F | dois `is_primary = true` |
| CA-19 | Material repetido na etapa → `422` | F | mesmo `material_id` duas vezes |
| CA-20 | Filhos sempre herdam `company_id` e árvore correta | F | inspeção de banco após `PUT` |
| CA-21 | `is_outsourced = false` zera fornecedor/custo/base | F | payload com valores residuais |
| CA-22 | Nome de variável repetido na versão → `422` | F | duas variáveis "Formato" |
| CA-23 | Ativar rascunho substitui a versão ativa anterior | F | v1 `inactive`, v2 `active`, timestamps preenchidos |
| CA-24 | Excluir ficha com versão já ativada → `409`; nunca ativada → soft delete | F | dois cenários |
| CA-25 | Reativar versão que não é a corrente → `409` | F | v1 inativa com v2 existente |
| CA-26 | Descartar rascunho único → `409`; com outra versão → remove e não renumera | F | dois cenários |
| CA-27 | Vocabulário cobre todos os valores de `CatalogItem::UNITS` e `Material::UNITS` | U | teste de união + dimensão definida |
| CA-28 | `/options` devolve apenas ativos da empresa e `attributes` só com `catalog_item_id` | F | dois itens, um inativo |
| CA-29 | Ações de escrita geram linha em `audit_log` com `action`/`entity` de §4.8 | F | assert em `audit_log` |
| CA-30 | Listagem e editor funcionam no navegador (criar, salvar rascunho, ativar) | E2E | roteiro Chrome/CDP com capturas |
| CA-31 | Editar ficha com versão ativa **não** altera a ativa: a alteração exige `POST /versions` (leitura de 04.A §13.4‑9) | F | `PUT` na ativa → `409`; `POST /versions` → rascunho novo |
| CA-32 | Inativar a versão corrente (T-05) preserva etapas/histórico e a ficha passa a "Sem versão ativa" | F | `PATCH status=inactive` + `GET /{id}` |
| CA-33 | Listagem com paginação de servidor, busca por `code`/`name` e filtros `status`/`catalog_item_id` | F | `per_page`, `q`, filtros combinados |
| CA-34 | `403` sem habilidade e `GET /permissions` devolvendo `view/create/update/delete` | F | usuário sem papel e usuário com papel |
| CA-35 | Inativar material/operação não cascateia para a ficha; detalhe sinaliza e nova ativação é bloqueada | F | inativar referência e tentar ativar |
| CA-36 | `npx tsc --noEmit` e `next build` sem erros | build | execução no `frontend/` |
| CA-37 | `PUT /{id}` altera apenas dados da ficha; `code`/`catalog_item_id` imutáveis após ativação → `422` | F | duas fichas: nunca ativada e já ativada |
| CA-38 | `PUT /{id}` com `catalog_item_id` de outro item invalida variáveis `catalog_attribute` órfãs (`422`) | F | trocar item mantendo variável do item antigo |

**Fora de escopo da 04.B (não são critérios desta entrega):**

- cálculo de custo, tempo, perda aplicada, rateio de setup, preço e margem (04.C);
- comparação/diff entre versões, *rollback* e clonagem seletiva;
- importação/exportação de ficha (CSV/Excel/PDF);
- aprovação por alçada, workflow de revisão ou comentários;
- uso da ficha em orçamento/pedido/OS (módulos comerciais e de produção);
- sugestão automática de fatores, conversão de unidades ou biblioteca de fichas padrão.

---

## 8. Rastreabilidade com a GRAF-BASE-04.A

### 8.1 Decisões temáticas da 04.A → resolução neste contrato

| Tema (04.A §13.2) | Definição da 04.A | Resolução técnica | Seção |
|---|---|---|---|
| Ficha técnica | Entidade versionada ligada ao item, com rendimento e variáveis | `technical_sheets` (identidade) + `technical_sheet_versions` (documento); variáveis na versão | §3.3, §3.4 |
| Roteiro | Etapas com parâmetros autoritativos; operação como referência | `technical_sheet_stages` autoritativas; `productive_operations` só fornece vocabulário | §3.3, §4.2 |
| Reuso da BASE-03 | Operação como biblioteca + default de formulário | Operação de qualquer processo ativo da empresa; sem default persistido (P-B0-10) | §4.2, §5.11 |
| Consumo de material | `consumption_mode` + `unit` obrigatória + `base_unit` | Colunas em `technical_sheet_stage_materials` + fatores explícitos | §3.7, §3.11 |
| Tempo | `run_time_basis = per_base_unit` + setup por lote | `run_time_minutes` por unidade base + `setup_time_minutes`/`setup_cost` na etapa (setup único) | §3.5, §3.11, R-04 |
| Unidades | Fator explícito + recusa de cálculo | `UnitVocabulary` + regras de presença/ausência de fator + *blockers* | §3.9, §3.11, §4.6 |
| Terceirização | Custo declarado na etapa | `is_outsourced` + `outsourced_cost`, `outsourced_cost_basis`, `outsourced_supplier_name` | §3.5, §5.9 |
| Versionamento | Versão ativa imutável + log append-only | State machine T-01..T-09 + guardas `active_guard`/`draft_guard` + `last_version_number` | §3.3, §4.3 |
| Snapshot de custo | Fora da 04.B | Fronteira explícita em §9 | §9 |
| Benchmark | Pendente (P-9) | Não afeta o contrato técnico; registrado em §11 | §11 |

### 8.2 Regras transversais da 04.A §8 → aplicação

| 04.A | Regra | Aplicação |
|---|---|---|
| §8.1 | Tenancy em todas as tabelas e consultas | `company_id` em todas as tabelas, `forCompany()`, validação de referências, `404` cross-tenant (§3.12) |
| §8.2 | Permissões e navegação por seeder + migration idempotente | slug `productive.technical_sheets`, rota `/fichas-tecnicas`, `CoreModuleSeeder` + migration idempotente (§5.2, §6.1) |
| §8.3 | Auditoria append-only | `AuditLogService` com ações `technical_sheet.*` e `technical_sheet_version.*` e resumo antes/depois (§4.8) |
| §8.4 | Status, inativação e cascata | Sem cascata; inativação de referência não invalida ativa; exclusão só de ficha nunca ativada (§3.12, §4.6) |
| §8.5 | Precisão numérica e arredondamento | `decimal` com escalas por coluna; arredondamento só na exibição; nenhuma conversão silenciosa (§3.11) |
| §8.6 | Versionamento e histórico | Numeração monotônica, imutabilidade pós-ativação, histórico somente leitura (§4.5) |

### 8.3 Critérios de aceite da 04.A (§13.4) → critérios da 04.B

| 04.A | Critério original | Como este contrato o satisfaz |
|---|---|---|
| 1 | Criar ficha com item válido, rendimento e ≥1 etapa, e ativá-la | CA-01, CA-16, CA-23 |
| 2 | Rejeitar `code` duplicado na empresa (`422`) | CA-02 |
| 3 | Rejeitar item de outra empresa (`422`) e `404` cross-tenant em `show` | CA-09, CA-10 |
| 4 | Rejeitar ativação sem etapa e com `base_quantity = 0` | CA-16 (bloqueio `version.no_stages`); `base_quantity = 0` já é rejeitado na gravação (§5.9) — critério **fortalecido** |
| 5 | Rejeitar `base_unit` incompatível sem fator declarado | CA-06, CA-07 |
| 6 | Rejeitar etapa com operação inativa ou de outra empresa | CA-10 (gravação) e CA-35 (ativação) |
| 7 | Rejeitar mais de um recurso principal | CA-18 |
| 8 | Sincronizar etapas no `PUT` preservando `id` | CA-08 (ids enviados são preservados e ids estranhos são rejeitados — §5.6) e CA-20 (árvore/`company_id`) |
| 9 | Editar ficha ativa gerando rascunho sem alterar a ativa | CA-31 (a edição da ativa é sempre `POST /versions`; `PUT` na ativa é `409`) |
| 10 | Inativar ficha sem apagar etapas nem histórico | CA-32 (inativação da **versão** corrente — a ficha não tem status próprio, §3.2) |
| 11 | Inativar material/operação sem cascatear, sinalizando no detalhe | CA-35 + *blockers* `stage.*_inactive` |
| 12 | Auditoria em criação, edição, status e nova versão | CA-29 |
| 13 | Listagem com paginação de servidor, busca e filtros | CA-33 |
| 14 | `403` sem habilidade e `permissions` com `view/create/update` | CA-34 |
| 15 | `tsc --noEmit` e build sem erros | CA-36 |

### 8.4 Entregáveis propostos na 04.A (§13.3) → tratamento

| 04.A | Entregável | Situação neste contrato |
|---|---|---|
| 1 | Migrations aditivas em `migrations-core` | Previstas em §3.10 (7 migrations: 6 de schema + 1 de navegação) |
| 2 | Models com `company_id`, `TracksUserAudit`, casts e `forCompany` | §3.13 |
| 3 | Services transacionais (criação, edição, ativação) | §5.12 |
| 4 | Requests com validação por índice e mensagens pt-BR | §5.9 |
| 5 | Presenters com `status_label`, contagens e resumos | §5.8 |
| 6 | Rotas com `module.permission:productive.technical_sheets` | §5.1, §5.2 |
| 7 | Provisionamento idempotente de menu + permissões | §5.2, §6.1 |
| 8 | Frontend: serviço tipado, listagem `DataGrid`, formulário e histórico | §6.2–§6.6 (**ajuste**: o editor é página única com seções, e não abas — ver justificativa abaixo) |
| 9 | Feature tests (mínimo 15 cenários) | §7 (38 critérios) |
| 10 | Consulta de impacto "onde é usado" (recomendado) | **Adiado** — não é requisito da 04.B; registrado em §11 |
| 11 | Duplicar ficha / nova versão a partir da ativa | Nova versão: §4.4 e §5.4. Duplicar ficha: fora de escopo (§7) |
| 12 | Pré-preenchimento da etapa a partir da operação (recomendado) | **Adiado** — `productive_operations` não tem base declarada (04.A §6.2); pré-preencher propagaria a divergência B. Registrado em §11 |
| 13–16 | Snapshot, markup/preço, fornecedor, estoque/OS | Fora de escopo (§9) |

> **Justificativa do ajuste no item 8:** o editor usa uma página com seções (lote base, etapas, variáveis),
> mantendo `Tabs` no detalhe da ficha. O motivo é funcional: a validação é ancorada em `path`
> (`stages.0.setup_time_minutes`) e o usuário precisa ver as pendências de todas as seções ao tentar ativar;
> abas escondem erros e obrigam navegação extra. A decisão preserva os componentes oficiais (`DataGrid`,
> `Tabs`) e não altera contrato de API.

---

## 9. Fronteira com o motor de custo (GRAF-BASE-04.C)

### 9.1 Divisão de responsabilidades

| A 04.B faz | A 04.C faz |
|---|---|
| Persiste parâmetros produtivos versionados e imutáveis após ativação | Lê a versão ativa e calcula custo/tempo |
| Valida presença, sinal e dimensão dos fatores | Aplica os fatores declarados nas conversões |
| Exibe custo **de referência** de material/recurso (leitura) | Escolhe a fonte de custo vigente e congela o *snapshot* |
| Calcula **aptidão** (`calculation_ready`/`calculation_blockers`) | Calcula resultado, rateios, markup e preço |
| Não persiste nenhum resultado de cálculo | Persiste resultado por orçamento/pedido |

> A 04.B **não** implementa nenhuma das fórmulas de §3.11 — apenas garante que os dados necessários existem
> e são consistentes. Nenhuma coluna de custo calculado, margem ou preço é criada nesta fase.

### 9.2 Insumos de leitura disponíveis para a 04.C

| Dado | Origem | Precisão | Observação |
|---|---|---|---|
| Lote base e unidade de saída | `technical_sheet_versions.base_quantity` / `base_unit` | `(12,4)` / string | congelado após ativação |
| Fator comercial | `technical_sheet_versions.commercial_unit_factor` | `(16,6)` | `null` quando desnecessário (§3.11) |
| Tempo de execução por unidade-base | `technical_sheet_stages.run_time_minutes` | `(10,4)` | `null` = não declarado (não entra em versão ativa) |
| Setup por lote (tempo e custo) | `technical_sheet_stages.setup_time_minutes` / `setup_cost` | `(10,2)` / `(15,4)` | uma vez por lote (P-B0-03) |
| Custo terceirizado | `technical_sheet_stages.outsourced_cost` / `outsourced_cost_basis` | `(15,4)` / enum | quando `is_outsourced` |
| Multiplicidade de recurso | `technical_sheet_stage_resources.quantity` | `(10,4)` | não escala com `Q` |
| Consumo de material | `technical_sheet_stage_materials.quantity`, `unit`, `consumption_mode`, `waste_percent` | `(12,4)` / `(5,2)` | fatores `(16,6)` por vínculo |
| Custo unitário do material | `materials.reference_cost` (+ `material_cost_history`) | `(15,4)` | custo **vigente**, não congelado |
| Custo hora do recurso | `productive_resources.hourly_cost` | `(15,4)` | custo **vigente** |
| Custo fixo de preparação do recurso | `productive_resources.fixed_setup_cost` / `setup_time_minutes` | `(15,4)` / `(10,2)` | **não** usado pela ficha (DA-06); disponível para comparação |
| Velocidade nominal | `productive_resources.nominal_speed` / `speed_unit` | `(12,2)` / string | **não** usada para derivar tempo (DA-06) |

**Garantias que a 04.C pode assumir:**

1. Uma versão `active` tem exatamente um registro ativo por ficha (`active_guard`), etapas com `sequence`
   única e filhos coerentes.
2. Toda versão ativa passou por `calculation_ready = true` no momento da ativação — os campos obrigatórios
   de §3.11 estão preenchidos.
3. Fatores declarados respeitam dimensão/unidade e nunca foram inferidos pelo sistema.
4. A versão ativa não muda: qualquer alteração cria nova versão (R-06). O *snapshot* de custo, portanto,
   só precisa capturar os **custos vigentes** de material/recurso, não os parâmetros da ficha.
5. `null` nunca significa zero (§3.11) — em versão ativa, os campos exigidos para cálculo não são `null`.

### 9.3 Decisões que a 04.C precisa tomar (não resolvidas aqui)

| # | Questão | Por que não é decidida na 04.B | Recomendação registrada |
|---|---|---|---|
| C1 | Ordem de aplicação da perda (`waste_percent`) | a 04.B armazena, não calcula (C-05) | aplicar sobre o consumo **já convertido** à unidade do material: `consumo × (1 + waste/100)` |
| C2 | Rateio do setup entre unidades do lote | decisão de precificação, não de cadastro | `setup` sempre **uma vez por lote**; ao custo unitário, dividir por `Q` apenas na apresentação |
| C3 | Uso do custo de preparação do recurso | `productive_resources.fixed_setup_cost` existe, mas a ficha usa o setup declarado na etapa | **não** somar: o setup da ficha é autoritativo (R-04). Se a 04.C quiser usar o recurso, precisa de decisão explícita e nova versão deste contrato |
| C4 | Derivar tempo de `nominal_speed`/`capacity_per_hour` | a ficha exige `run_time_minutes` declarado | **não** derivar: velocidade é atributo do recurso, não do produto; derivar criaria tempo não congelado |
| C5 | Terceirizado somado ou substituto do custo interno da etapa | a etapa pode ter operação interna **e** terceirização declarada (DA-09) | tratar como **adicional**; bloquear dupla contagem de setup quando a operação também cobrar preparação |
| C6 | Custo de material: vigente x histórico | `materials.reference_cost` é vivo; `material_cost_history` guarda a trilha | congelar no *snapshot* o custo vigente na data do cálculo e a referência ao registro de histórico |
| C7 | Arredondamento final e moeda | contrato de cadastro não fixa política monetária | calcular com 4 casas e arredondar para 2 apenas na saída; nunca arredondar antes de multiplicar |
| C8 | Ficha sem versão ativa em orçamento | a 04.B só expõe aptidão; a regra comercial é da 04.C | recusar o cálculo com mensagem clara ("Ficha sem versão ativa.") |
| C9 | Múltiplas variantes ativas do mesmo item | a 04.B não elege "ficha padrão" (R-03) | exigir escolha explícita da ficha no orçamento; não inferir |
| C10 | Snapshot: granularidade | 04.C | congelar por linha de orçamento: `technical_sheet_version_id` + custos vigentes usados + data/hora |

### 9.4 O que a 04.C **não** pode fazer com este contrato

1. Alterar tabelas, colunas ou semântica da 04.B (mudanças exigem migration aditiva + revisão deste contrato).
2. Gravar resultado de cálculo em `technical_sheet_*`.
3. Recalcular ou reescrever uma versão ativa (a versão é imutável — R-06).
4. Presumir fatores de conversão, equivalências de unidade ou rendimento não declarados (DA-07).
5. Somar setup de etapa com setup de recurso ou de operação (DA-06, R-04).
6. Considerar `null` como zero (§3.11).
7. Usar versão `draft` ou `inactive` como base de cálculo novo.
8. Tratar `waste_percent` como já aplicado — a 04.B nunca o aplica.
9. Usar `is_parallelizable` para reduzir o tempo total: o campo é descritivo e o contrato define soma simples
   das etapas (I-10).

### 9.5 Integração recomendada

| Item | Recomendação |
|---|---|
| Leitura | um *read model* na 04.C (`TechnicalSheetCostInputService`) que carrega versão ativa + etapas + vínculos em `with()` e devolve DTOs imutáveis |
| Escrita | nenhuma na 04.B; snapshots do cálculo vivem nas tabelas da 04.C |
| Evolução do schema | somente migrations **aditivas** em `migrations-core`, sem alterar colunas da 04.B |
| Contrato | os endpoints de §5 são estáveis; qualquer campo novo é aditivo e opcional |
| Testes | a 04.C testa cálculo com fichas criadas via API da 04.B (sem fixtures de banco direto), garantindo que só versões ativas e aptas entram |

---

## 10. Inconsistências da 04.A e tratamento

Nenhuma inconsistência da definição funcional é sobrescrita em silêncio: cada uma é nomeada, a decisão
técnica é justificada e o impacto está registrado. Todas as 14 conclusões foram incorporadas ao contrato.

| # | O que a 04.A propõe | Problema | Decisão neste contrato | Seção |
|---|---|---|---|---|
| **I-01** | Rotas em `/api/v1/productive/technical-sheets` (§13.3, item 6) | o produto usa prefixo plano por recurso (`/api/v1/productive-processes`, `/api/v1/productive-resources`, `/api/v1/catalog/items`) | `/api/v1/technical-sheets` (C-09) | §5.1 |
| **I-02** | Ficha com `version` e `status` na mesma entidade (§4.3) e unicidade `(code, version)` (§4.7) | mistura identidade e documento; `code` repetido por versão; impossível manter uma única linha por variante | 3 níveis: `technical_sheets` (identidade, `code` único por empresa) + `technical_sheet_versions` (documento) (C-07) | §3.2–§3.4 |
| **I-03** | `setup_cost` e `outsourced_cost` como `decimal(12,4)` (§5.4, §5.5) | diverge da precisão monetária já usada em `materials.reference_cost` e `productive_resources.hourly_cost` (`15,4`) | dinheiro em `decimal(15,4)` | §3.1, §3.5 |
| **I-04** | "Editar ficha `active` gera automaticamente nova versão `draft`" (§4.6‑2, §13.4‑9) | mutação implícita: o `PUT` alteraria o agregado sem o usuário pedir versão nova; dois usuários gerariam clones concorrentes | `PUT` em versão ativa → `409`; a versão nova é criada por `POST /{id}/versions` (C-10) | §4.5, §5.4 |
| **I-05** | Mesmo material duas vezes na mesma etapa **com justificativa** (§5.7) | dupla contagem sem regra de consolidação; "justificativa" não é campo nem validação | proibido por índice único; necessidades legítimas usam uma linha + fator | §3.7 (P-B0-02) |
| **I-06** | `setup_time_minutes` "sim (default 0)" na etapa (§5.4) | `0` indistinguível de "não informado", o que impede bloquear aptidão e mascara dados faltantes | coluna `nullable`, `null` = não declarado; `0` = declarado zero; aptidão exige não nulo | §3.5, §3.11 |
| **I-07** | Trocar `catalog_item_id` de ficha ativa é proibido (§4.6‑3), mas nada é dito sobre ficha com rascunhos | troca silenciosa de produto quebraria variáveis `catalog_attribute` e o histórico | troca permitida **somente** enquanto a ficha nunca foi ativada; depois `422`; troca exige que as variáveis de atributo pertençam ao novo item | §3.3, §5.3.1 |
| **I-08** | `unit_conversion_factor` sem direção declarada (§4.3) e nome diferente de `base_unit` (§4.5) | fator ambíguo (quantas unidades de quê em quê?) é a raiz da divergência D da BASE-03 | `commercial_unit_factor` com direção explícita: quantas `base_unit` existem em **1 unidade comercial**; `decimal(16,6)` | §3.4, §3.11 |
| **I-09** | Variáveis com `is_driver`, `default_value`, `allowed_values` e quatro modos de efeito (`fixed_value`, `lookup_table`, `multiplier`, `additive`) (§4.4) | exige motor de avaliação na 04.B e não há decisão P-3/P-4 | variáveis **descritivas**: sem tabela de efeitos, sem expressão, sem default aplicado; `single_select` só via atributo do catálogo (P-B0-04) | §3.8 |
| **I-10** | `is_parallelizable` "informativo", mas "somatório de tempos = soma das etapas" (§5.6) | flag sem semântica de cálculo induz a leitura de que o tempo total diminui | coluna mantida como descritiva e explicitamente sem efeito; a 04.C não pode usá-la para reduzir tempo | §3.5, §9.4 |
| **I-11** | Entregável "log de versão" em tabela dedicada (§13.3, item 1) | duplicaria versões + `audit_log` e criaria duas fontes de verdade | sem tabela de log: versões + `audit_log` + colunas de ativação (C-08) | §4.8 |
| **I-12** | Formulário com abas `dados gerais / variáveis / etapas` (§13.3, item 8) | abas escondem erros de validação indexados por `path` e atrapalham a ativação guiada | editor em página única com seções; `Tabs` permanece no detalhe da ficha | §6.3, §6.4, §8.4 |
| **I-13** | "Inativar ficha" como ação da ficha (§8.4, §13.4‑10) e `status` na ficha (§4.3) | a ficha não tem estado próprio; inativar é transição de versão | inativação é `PATCH .../versions/{id}/status` (T-05); status da ficha é derivado (ativo > rascunho > sem versão ativa) | §3.3, §4.3, §5.7 |
| **I-14** | `quantity` de material definida como "consumo por 1 unidade de `base_unit`" (§5.4), convivendo com `consumption_mode = per_batch` | contradição direta na mesma tabela: `per_batch` não pode ser por unidade | semântica definida **pelo modo**: `per_unit` = por 1 unidade-base; `per_batch` = por 1 lote (`base_quantity`) | §3.7, §3.11 |

---

## 11. Pendências residuais (não bloqueantes)

Nenhuma pendência desta lista impede o início da 04.B: todas têm decisão técnica registrada e podem ser
revisitadas sem quebra de contrato (migration aditiva ou mudança de validação, nunca de semântica).

| # | Pendência | Decisão atual (premissa assumida) | Impacto se mudar | Bloqueia 04.B? | Responsável |
|---|---|---|---|---|---|
| **P-B0-01** | Aplicação da perda (`waste_percent`) | armazenada por material da etapa, **não aplicada** na 04.B; fórmula sugerida em §9.3 | cálculo de consumo (04.C) | Não | Produto + 04.C |
| **P-B0-02** | Mesmo material duas vezes na etapa | proibido por índice único; uma linha + fator cobre os casos reais (I-05) | se o negócio exigir duas linhas legítimas (ex.: mesmo papel em dois insumos), exige remover o único e criar regra de consolidação | Não | Produto |
| **P-B0-03** | Setup por lote (não por unidade) | `setup_time_minutes`/`setup_cost` valem **uma vez por lote base**; não há rateio na 04.B | rateio e custo unitário (04.C) | Não | Produto |
| **P-B0-04** | Variável manual `single_select` sem lista fechada | não oferecida na 04.B; `single_select` só com `catalog_attribute` (que já tem `options`) | se necessário, criar `allowed_values` (coluna JSON ou tabela filha) | Não | Produto |
| **P-B0-05** | Eleição de "ficha padrão" e filtro por aptidão | a 04.B não elege ficha padrão (R-03) e não filtra por `calculation_ready` na listagem | descoberta/seleção no orçamento (04.C) | Não | Produto + 04.C |
| **P-B0-06** | Concorrência em rascunho | **última escrita vence**, sem lock otimista; conflito de estado é barrado por `draft_guard`/`active_guard` | perda de edição concorrente; se necessário, adicionar `updated_at` como versão esperada | Não | Engenharia |
| **P-B0-07** | Unicidade de `name` por item | validada na aplicação entre fichas não excluídas (não há índice único parcial no MySQL 8 sem coluna gerada) | se virar índice, exige coluna gerada/guard | Não | Engenharia |
| **P-B0-08** | Habilidade separada para ativar | ativar/inativar usa `update`; não existe `activate` | segregação de papéis (quem edita x quem aprova) | Não | Produto |
| **P-B0-09** | Reativação de versão | permitida **somente** para a versão corrente (R-07); não há *rollback* para versão histórica | se o negócio exigir rollback, será uma **nova versão** clonada da histórica, não reativação | Não | Produto |
| **P-B0-10** | Pré-preenchimento da etapa a partir da operação e consulta "onde é usado" | **adiados**: a operação da BASE-03 não tem base de tempo declarada, então pré-preencher propagaria a divergência B; a consulta de impacto é melhoria de leitura | produtividade do cadastro e análise de impacto | Não | Produto + Engenharia |

**Premissas registradas para a execução (herdadas da 04.A §13.5, quando não houve decisão formal):**

1. **P-6 → C-03:** setup é exclusivamente da etapa (tempo + custo), sem `setup_source`.
2. **P-7 → C-04:** fatores explícitos obrigatórios; nenhuma equivalência presumida.
3. **P-5 → C-02:** versionamento já na 04.B, com versão ativa imutável.
4. **P-1 → C-05:** perda por material da etapa, armazenada e não aplicada.
5. **P-3/P-4 → C-01:** variáveis descritivas, sem tabela de efeitos.
6. **P-2 → C-06:** terceirização por custo declarado, sem cadastro de fornecedor.
7. **P-8 → §3.5, §4.6:** operação de qualquer processo ativo da empresa.
8. **P-9/P-10:** benchmark e documentação de produto permanecem pendentes de Produto, sem impacto técnico.

---

## Anexo A — Glossário e mapa de códigos

### A.1 Termos do domínio

| Termo | Definição neste contrato |
|---|---|
| **Ficha técnica** | Identidade estável de um produto (item de catálogo) que agrupa versões; guarda `code`, `name`, `catalog_item_id` |
| **Versão da ficha** | Documento completo e versionado (unidade-base, lote base, variáveis, etapas e materiais); é o que se ativa e o que a 04.C consome |
| **Variante** | Ficha distinta para o mesmo item de catálogo (ex.: capa dura x capa mole); não é versão |
| **Versão corrente** | Maior `version` da ficha; única candidata a reativação (R-07) |
| **Etapa** | Operação industrial da versão, com sequência, tempo de execução, setup e recursos |
| **Aptidão para cálculo** (*readiness*) | Conjunto de invariantes satisfeitos + versão `active`; derivada na leitura, nunca persistida (R-16) |
| **Bloqueio de cálculo** | Item `{code, message, path}` que explica por que a versão não pode ser usada pela 04.C |
| **Lote base** | `base_quantity` × `base_unit`; referência para setup, `per_batch` e custo unitário |
| **Unidade comercial** | `catalog_items.unit`; convertida para unidades-base por `commercial_unit_factor` |

### A.2 Famílias de códigos usadas no documento

| Prefixo | Significado | Onde está |
|---|---|---|
| `DA-nn` | Decisão de arquitetura do módulo | §2.1 |
| `R-nn` | Regra de negócio/técnica obrigatória | §2.2 |
| `C-nn` | Conclusão da análise da 04.A (ambiguidades resolvidas) | §0 |
| `I-nn` | Inconsistência da 04.A e seu tratamento | §10 |
| `P-B0-nn` | Pendência residual não bloqueante | §11 |
| `INV-nn` | Invariante verificável | §4.1 |
| `T-nn` | Transição de estado permitida | §4.3 |
| `CA-nn` | Critério de aceite técnico | §7 |
| `C1..C10` | Decisão que pertence à 04.C | §9.3 |

---

## Anexo B — Exemplos numéricos das conversões (§3.11)

Todos os exemplos usam os mesmos símbolos de §3.11 e mostram **apenas** o que a ficha declara; nenhum
resultado de custo é gravado na 04.B. Valores monetários em `decimal(15,4)` e quantidades em `decimal(12,4)`,
conforme §3.1.

### B.1 Contagem pura, tempos por unidade-base (`b = cu`)

**Cartão de visita 9x5** — `catalog_items.unit = unit`; versão com `base_unit = unit`, `base_quantity = 1.000`,
`commercial_unit_factor = null` (b = cu). Pedido: `Q = 10.000` unidades-base.

| Etapa | Declaração | Leitura |
|---|---|---|
| 1 — Impressão digital | `run_time_minutes = 0,0500`; `setup_time_minutes = 20,00`; `setup_cost = 35,0000` | `T_run = 0,05 × 10.000 = 500 min`; `T_setup = 20 min` (1×); `C_setup = 35,0000` (1×) |
| 1 — Papel cartão 300 g | `unit = sheet`, `materials.unit = sheet`, `quantity = 0,0100`, `per_unit`, `material_unit_factor = null` (`u = m`), `base_unit_factor = 100` (1 folha rende 100 cartões) | consumo = `0,0100 × 10.000 = 100 folhas`; o rendimento confere: `Q / f_b = 10.000 / 100 = 100 folhas` ✔ |
| 2 — Corte | `run_time_minutes = 0,0050`; `setup_time_minutes = 10,00`; `setup_cost = 0` | `T_run = 50 min`; `T_setup = 10 min`; `setup_cost = 0` é **zero declarado**, não ausência (I-06) |

Custo de material (04.C): `100 × reference_cost` do papel vigente na data do cálculo (C6).

### B.2 Rendimento declarado `f_b` (`u ≠ b`)

**Folheto A4 4x4** — `base_unit = unit`, `Q = 5.000` unidades. Papel em folhas: `unit = sheet`,
`materials.unit = sheet`, `quantity = 0,0625` (por unidade-base), `base_unit_factor = 16`.

| Verificação | Conta |
|---|---|
| Consumo declarado | `q × Q = 0,0625 × 5.000 = 312,5 folhas` |
| Conferência pelo rendimento | `Q / f_b = 5.000 / 16 = 312,5 folhas` ✔ |
| Conversão para `m` | `f_m = null` (`u = m`), consumo já em folhas |

`f_b` **não** multiplica o consumo: usá-lo como fator produziria `5.000 / 16 × 16`, uma dupla contagem. Ele
existe para declarar a imposição e permitir a conferência exibida ao usuário.

### B.3 `per_batch` com conversão de unidade do material (`f_m`)

**Chapa A3** — `base_unit = unit`, `base_quantity = 500`, `Q = 1.250` chapas. Tinta offset: `unit = gram`,
`materials.unit = kilogram`, `quantity = 2,5000`, `consumption_mode = per_batch`, `material_unit_factor = 1000`,
`base_unit_factor = null`.

| Passo | Conta |
|---|---|
| Lotes envolvidos | `Q / BQ = 1.250 / 500 = 2,5` |
| Consumo em `u` | `q × (Q / BQ) = 2,5000 × 2,5 = 6,25 g` |
| Consumo em `m` | `u_consumidas / f_m = 6,25 / 1000 = 0,00625 kg` |

> **Observação:** neste exemplo `u = gram` e `b = unit`, mas a relação física entre grama e chapa não é
> rendimento — logo `base_unit_factor` não se aplica. É exatamente o caso em que o cadastro precisa
> escolher corretamente entre `material_unit_factor` (conversão de unidade, mesma dimensão: `gram`→`kilogram`)
> e `base_unit_factor` (rendimento). O vínculo material só admite `base_unit_factor` quando a relação for de
> rendimento; se `u` e `b` tiverem dimensões incompatíveis e não houver rendimento declarado, a etapa é
> **bloqueada** por tipo de vínculo inválido (CA-16).

### B.4 Unidade comercial (`f_c`)

**Livro brochura** — `base_unit = unit`, `commercial_unit_factor = 1000` (1 milheiro = 1.000 unidades),
`Q = 3.000` unidades.

| Conta | Resultado |
|---|---|
| `Q_em_cu = Q / f_c` | `3.000 / 1.000 = 3 milheiros` |
| Preço comercial de 850,0000 por milheiro (04.C) | `3 × 850,0000 = 2.550,0000` |

Se o item fosse cadastrado em `unit` e a versão em `unit`, `f_c` seria `null` e `Q_em_cu = Q`.

### B.5 Perda (responsabilidade da 04.C)

Sobre B.2, com `waste_percent = 10,00` no vínculo do papel:
`312,5 × (1 + 0,10) = 343,75 folhas`. A ficha armazena `10,0000` e **não** aplica nada (C-05, P-B0-01).

### B.6 Leitura de aptidão com bloqueios (versão `draft`)

Versão com `setup_time_minutes = null` na etapa 2 e `material_unit_factor = null` com `u ≠ m` na etapa 1.
`calculation_ready` avalia o **conteúdo**; o status é lido em paralelo (`draft` nunca é consumido pela 04.C):

```json
{
  "status": "draft",
  "calculation_ready": false,
  "calculation_blockers": [
    { "code": "stage.setup_time_missing", "message": "Etapa 2: informe o tempo de preparação.", "path": "stages.1.setup_time_minutes" },
    { "code": "material.material_unit_factor_missing", "message": "Etapa 1: informe a conversão entre 'gram' e 'kilogram' do material 'Tinta offset'.", "path": "stages.0.materials.0.material_unit_factor" }
  ]
}
```

Os códigos são exatamente os de §4.6; `path` é o mesmo índice usado nas mensagens de `422` de §5, o que
permite ao frontend destacar o campo e à 04.C registrar o motivo da recusa sem reinterpretar texto.

---

**Fim do contrato GRAF-BASE-04.B0.** Este documento fecha o desenho técnico das fichas técnicas e roteiros
produtivos para execução da GRAF-BASE-04.B, sem pendências bloqueantes. Qualquer alteração de schema,
semântica ou contrato de API exige nova revisão explícita deste documento.
