# GRAF-BASE-04.A — Definição funcional: fichas técnicas e roteiros produtivos

| Item | Valor |
|---|---|
| SPEC | GRAF-BASE-04.A — definição funcional de fichas técnicas e roteiros produtivos |
| Tipo | Documento de definição funcional (somente leitura sobre o código) |
| Data | 20 de outubro de 2026 |
| Produto | GPROS Gráfica |
| Escopo | Conceito, campos, regras, ciclo de vida, integrações e limites das fichas técnicas e dos roteiros produtivos que alimentarão o motor de precificação |
| Fora de escopo | Código, migrations, models, APIs, seeders, telas, testes, banco de dados, containers, Git mutável e o próprio motor de precificação |
| Status | Definição concluída para revisão de Engenharia; implementação pertence à GRAF-BASE-04.B |

---

## 1. Objetivo e escopo

### 1.1 Objetivo

Definir funcionalmente — sem implementar — as duas estruturas que faltam para que o GPROS Gráfica
consiga transformar um item de catálogo comercial em um **custo de produção calculável**:

1. **Ficha técnica**: a especificação produtiva de um produto gráfico, amarrando o item de catálogo
   a um conjunto de **variáveis produtivas**, a um **rendimento de referência** e a um **roteiro**.
2. **Roteiro produtivo**: a sequência ordenada de **etapas** que executam a produção, com os
   recursos, tempos e materiais consumidos por etapa.

O documento existe para que a GRAF-BASE-04.B (implementação de fichas e roteiros) e a
GRAF-BASE-04.C (motor de custo/precificação) tenham um contrato funcional estável, rastreável às
SPECs já entregues (GRAF-BASE-01, 02, 02.1, 03 e GRAF-COM-02) e sem ambiguidade de unidades,
bases de cálculo ou versionamento.

### 1.2 Problema que a definição resolve

O produto hoje tem toda a **matéria-prima de custo** cadastrada e nenhuma **composição de produto**:

- o catálogo comercial descreve *o que se vende* (item, modalidade, unidade, características
  técnicas), mas não diz *como se produz* nem *quanto custa produzir*;
- materiais e recursos produtivos têm custo de referência e histórico append-only, mas não há
  consumo declarado por produto;
- processos e operações produtivas descrevem *etapas executáveis* com tempos e vínculos, mas não há
  vínculo entre uma operação e um item vendável, nem base de cálculo declarada.

Sem ficha técnica e roteiro, qualquer motor de custo seria forçado a **inferir** consumo e tempo a
partir de campos cuja semântica não foi projetada para isso — exatamente o risco registrado na
§6 deste documento (divergências A a F).

### 1.3 Dentro do escopo

- Inventário do que já existe e pode ser reutilizado (CONFIRMADO).
- Definição funcional de ficha técnica e de roteiro produtivo, com campos, tipos, obrigatoriedade e
  ciclo de vida (PROPOSTO).
- Regras de negócio, integridade, tenancy, permissões, auditoria e versionamento (PROPOSTO).
- Análise das divergências semânticas herdadas da GRAF-BASE-03 e classificação de cada campo para o
  futuro motor de custo.
- Contratos conceituais de API e proposta de experiência de uso, como referência para 04.B.
- Matriz de rastreabilidade e proposta de escopo da GRAF-BASE-04.B.

### 1.4 Fora do escopo (explícito)

| Item | Motivo |
|---|---|
| Qualquer alteração de código, schema, migration, seeder, teste ou tela | A SPEC é de definição funcional |
| Cálculo de preço, markup, margem, desconto, impostos e formação de preço de venda | Pertence à GRAF-BASE-04.C (motor de precificação) |
| Ordem de produção, apontamento de produção real, custo realizado | Não faz parte do escopo de fichas/roteiros nesta fase |
| Estoque, movimentação, reserva e compra de material | Não existe no produto; ver §3.7 |
| Cadastro de fornecedores e compra de serviços de terceiros | Não existe no produto; ver §5.5 |
| Conversão automática de dados legados ou retro-preenchimento de fichas | Exigiria decisão de negócio e dados reais; ver §3.7 e §6.5 |
| Comparativo de concorrentes com afirmações não verificadas | Sem evidência documental; ver §12 (PENDENTE) |

### 1.5 Definições adotadas neste documento

| Termo | Definição |
|---|---|
| **Ficha técnica** | Especificação produtiva versionada de um produto vendável: liga um item de catálogo ao seu rendimento de referência, suas variáveis produtivas e seu roteiro. |
| **Roteiro produtivo** | Conjunto ordenado de etapas produtivas que, executadas sobre um lote de referência, entregam o produto descrito na ficha. |
| **Etapa** | Instância de produção dentro de um roteiro: referencia uma operação produtiva (BASE-03) e declara os parâmetros válidos para **aquele** produto (tempo, quantidade de recurso, consumo de material, custo de terceiro). |
| **Rendimento de referência (lote base)** | Quantidade de saída a que os consumos e tempos fixos da ficha se referem (ex.: 1.000 unidades, 500 folhas, 10 m²). |
| **Variável produtiva** | Característica do produto que altera consumo, tempo, recurso ou custo (ex.: formato, gramatura, número de cores, tipo de acabamento). |
| **Consumo variável** | Quantidade que cresce proporcionalmente à quantidade produzida. |
| **Consumo/tempo fixo** | Parcela que independe da quantidade produzida dentro do lote (ex.: preparação de máquina, chapa, prova de cor). |
| **Referência padrão** | Valor cadastrado em um catálogo (operação, recurso) que serve de sugestão/default, mas **não** é, por si só, o parâmetro de custo de um produto específico. |

---

## 2. Método, fontes e classificação das evidências

### 2.1 Ferramentas utilizadas

| Ferramenta | Uso |
|---|---|
| `codegraph_explore` (MCP CodeGraph) | Primeira ação de descoberta, conforme `AGENTS.md`: busca por `ficha técnica`, `recipe`, `roteiro`, `production sheet`, `routing`, `technical sheet`, `materials`, `productive resources/processes/operations` e pelos serviços/presenters das specs 01–03. Índice verificado com `codegraph status` (atualizado). |
| Busca convencional (`grep`/leitura direta) | Complemento para confirmar ausências (termos inexistentes), regras de serviço, restrições de banco e semântica de colunas. |
| Relatórios de entrega em `docs/reports/` | Fonte secundária de regras já homologadas (GRAF-BASE-01, 02, 02.1, 03, GRAF-COM-02/02.1). |
| Suíte de testes de feature | Fonte de confirmação comportamental (contratos, unicidade, tenancy, precisão decimal). |

### 2.2 Fontes documentais consultadas

| Documento | Uso neste relatório |
|---|---|
| `AGENTS.md` | Convenções obrigatórias (migrations-core, CodeGraph, grid, navegação interna) |
| `docs/reports/GRAF-BASE-01-*` | Materiais, unidades, custo de referência, histórico de custo |
| `docs/reports/GRAF-BASE-02-*` e `GRAF-BASE-02.1-*` | Recursos produtivos, custo/hora, setup, capacidade/velocidade nominal |
| `docs/reports/GRAF-BASE-03-relatorio-entrega.md` | Processos, operações, vínculos, `quantity`, `setup_time_minutes`, `run_time_minutes` |
| `docs/reports/GRAF-COM-02-relatorio-entrega.md` | Catálogo (item, modalidade, unidade, características técnicas) |
| `docs/PRODUCT_BRIEF.md`, `docs/DOMAIN_MODEL.md` | Contexto de produto |
| `docs/reports/GRAF-PROC-01-levantamento.md` | Levantamento de processos de negócio da gráfica |

> Observação (CONFIRMADO): `docs/PRODUCT_BRIEF.md` e `docs/DOMAIN_MODEL.md` ainda descrevem o
> produto anterior de *facilities* (contrato → posto → escala → evento → ocorrência) e **não**
> descrevem o domínio gráfico nem o motor de custo. A divergência não bloqueia esta definição, mas
> está registrada como pendência documental em §13.5 (P-10).

### 2.3 Legenda de classificação (usada em todo o documento)

| Marca | Significado |
|---|---|
| **CONFIRMADO** | Verificado diretamente no código, banco (migrations-core), rotas, testes ou relatório homologado. Não é proposta. |
| **PROPOSTO** | Decisão funcional sugerida por este documento. Precisa de aprovação para virar implementação na 04.B. |
| **PENDENTE** | Lacuna de informação, decisão de negócio não tomada ou evidência inexistente. Não pode ser assumida como verdade. |

### 2.4 Procedimento de verificação

1. Descoberta via CodeGraph, para confirmar se já existia conceito de ficha técnica/roteiro.
2. Leitura integral dos models, migrations, services, requests e presenters de Comercial,
   Materiais, Recursos Produtivos e Processos Produtivos.
3. Varredura global por termos ausentes (`ficha técnica`, `roteiro`, `receita`, `BOM`, `waste`,
   `perda`, `fornecedor`, `supplier`, `terceiriz`, `markup`, `margem`, `preço`, `pricing`) em
   `backend/app`, `backend/database`, `backend/tests`, `frontend/services`, `frontend/app` e `docs/`.
4. Confirmação de restrições de banco (índices únicos, `nullOnDelete`, `cascadeOnDelete`).
5. Confirmação de comportamento por leitura dos testes de feature correspondentes.

---

## 3. Inventário do estado atual (CONFIRMADO)

### 3.1 Stack, convenções e limites de arquitetura

| Aspecto | Realidade confirmada |
|---|---|
| Backend | Laravel (PHP), módulos por domínio em `backend/app/Modules/<Dominio>/{Controllers,Models,Requests,Services,Presenters,Routes}` |
| Banco | Migrations do produto em `backend/database/migrations-core` (caminho único); `backend/database/migrations` está congelado |
| Multi-tenancy | `company_id` obrigatório nas tabelas de negócio; resolvido por `CompanyContext`, nunca pelo payload |
| Permissões | Middleware `module.permission:<slug>,<ability>` (`view`/`create`/`update`/`delete`) + endpoint `.../permissions` |
| Auditoria | `AuditLogService` com eventos `dominio.acao` (`created`/`updated`/`status_changed`), antes/depois |
| Exclusão | A interface **não** exclui fisicamente: usa `status active/inactive`; `SoftDeletes` existe só para preservação histórica |
| Precisão | Custos `decimal(10,4)`/`decimal(12,4)`; tempos de execução `decimal(10,4)`; setup `decimal(8,2)` |
| Frontend | Next.js (App Router) em `frontend/app/(main)`, serviços tipados em `frontend/services`, grid oficial `components/ui/DataGrid`, navegação interna por `components/ui/Tabs` |
| Menu | Dinâmico, servido por `/api/v1/me/modules`; provisionado por `database/seeders/CoreModuleSeeder.php` + migrations de navegação idempotentes |

### 3.2 Catálogo comercial — `commercial.catalog` / `commercial.categories`

**CONFIRMADO** por `CatalogItem`, `CatalogItemAttribute`, `CatalogAttributeOption`, `CatalogCategory`,
`CatalogItemService`, `CatalogItemPresenter`, `frontend/app/(main)/catalogo/*` e migrations do
catálogo em `migrations-core`.

| Tabela | Colunas relevantes |
|---|---|
| `catalog_categories` | `company_id`, `name`, `description`, `status` |
| `catalog_items` | `company_id`, `catalog_category_id`, `code`, `name`, `description`, `modality`, `unit`, `status`, `notes` |
| `catalog_item_attributes` | `catalog_item_id`, `name`, `value_type`, `is_required`, `position` |
| `catalog_attribute_options` | `catalog_item_attribute_id`, `value`, `position` |

| Fato | Evidência |
|---|---|
| `modality` ∈ {`standardized` (Padronizado), `customizable` (Personalizável)} | `CatalogItem::MODALITIES` |
| `unit` ∈ {`unit`, `thousand` (Milheiro), `square_meter`, `linear_meter`, `service`} | `CatalogItem::UNITS` |
| `value_type` ∈ {`text`, `number`, `single_select`, `boolean`}; `single_select` exige opções | `CatalogItemAttribute`, `frontend/services/catalogService.ts` |
| Características são **relacionais**, nunca colunas fixas; ordem por `position` | `CatalogItem::attributes()` |
| `code` único por empresa, normalizado em maiúsculas | `CatalogItemService`, requests do módulo |
| Nenhuma referência a material, recurso, operação, custo ou preço | varredura global (nenhum campo/relação) |

> Consequência direta: o catálogo descreve **oferta comercial**, não produção. As características
> técnicas (`Formato`, `Gramatura`, `Acabamento`...) são valores informativos para o orçamento, sem
> semântica de consumo ou custo (ver §4.2).

### 3.3 Materiais e insumos — `productive.materials` / `productive.material_categories`

**CONFIRMADO** por `Material`, `MaterialCostHistory`, `MaterialService` e migrations
`2026_10_20_160000_*`, `160100`, `160200`.

| Fato | Evidência |
|---|---|
| `type` com 7 valores: papel/cartão, substrato flexível, tinta/toner, chapa/clichê, insumo de acabamento, embalagem, outro | `Material::TYPE_LABELS` |
| `unit` com 9 valores: un, folha, resma, kg, g, L, mL, m linear, m² | `Material::UNIT_LABELS` |
| `reference_cost` é **custo unitário** na unidade do material, `decimal:4` | `Material::casts` |
| Toda mudança de custo gera linha append-only em `material_cost_history` (`previous_cost`, `new_cost`, `user_id`, `changed_at`) | `MaterialService` |
| `code` único por empresa; inativação sem exclusão física | testes de `MaterialsModuleTest` |
| Material inativo permanece visível em vínculos existentes, mas não pode ser vinculado a novos vínculos | `ProductiveOperationService` |

### 3.4 Recursos produtivos — `productive.resources`

**CONFIRMADO** por `ProductiveResource`, `ProductiveResourceCostHistory`, `ProductiveResourceService`,
migrations `2026_10_20_170000_*`, `180000`, `180100`.

| Fato | Evidência |
|---|---|
| `type` ∈ {`prepress`, `digital_printing`, `offset_printing`, `large_format`, `cutting`, `finishing`, `binding`, `other`} | `ProductiveResource::TYPE_LABELS` |
| Capacidade canônica: `nominal_speed` + `speed_unit` ∈ {`sheets`, `units`, `linear_meters`, `square_meters`} (por hora) | `ProductiveResource::SPEED_UNITS` |
| Capacidade legada preservada: `capacity_per_hour` + `capacity_unit` (inclui `impressions`, **sem** equivalência determinística) | `ProductiveResourceService::resolveCapacity` |
| `capacity_review_required` sinaliza revisão humana sem converter o legado | idem |
| `hourly_cost` (`decimal:4`) = custo operacional por hora | `ProductiveResource` |
| `fixed_setup_cost` + `setup_time_minutes` compõem o custo de preparação | `2026_10_20_180000_*` |
| Mudança de custo gera `productive_resource_cost_history` append-only com **os dois** componentes | `ProductiveResourceCostHistory` |
| `max_width_mm`/`max_height_mm`, `manufacturer`, `model`, `serial_number` descrevem o equipamento | `ProductiveResource::fillable` |

### 3.5 Processos e operações produtivas — `productive.processes` / `productive.operations`

**CONFIRMADO** por `ProductiveProcess`, `ProductiveOperation`, `ProductiveOperationResource`,
`ProductiveOperationMaterial`, `ProductiveProcessCategory`, `ProductiveProcessService`,
`ProductiveOperationService` e migrations `2026_10_20_190000_*` a `190500`.

| Tabela | Colunas relevantes |
|---|---|
| `productive_process_categories` | `company_id`, `name`, `description`, `status` |
| `productive_processes` | `company_id`, `productive_process_category_id` (nullable, `nullOnDelete`), `code`, `name`, `description`, `sequence`, `status`, `notes` |
| `productive_operations` | `company_id`, `productive_process_id` (`cascadeOnDelete`), `code`, `name`, `description`, `sequence`, `setup_time_minutes` (8,2), `run_time_minutes` (10,4, nullable), `status`, `notes` |
| `productive_operation_resources` | `company_id`, `productive_operation_id`, `productive_resource_id`, `quantity` (10,4, default 1), `is_primary` |
| `productive_operation_materials` | `company_id`, `productive_operation_id`, `material_id`, `quantity` (12,4, default 1), `unit` (nullable; herda a unidade do material) |

| Fato | Evidência |
|---|---|
| Índice único de operação: `(company_id, productive_process_id, code)` | `2026_10_20_190200_*` |
| Vínculo único `(operação, recurso)` e `(operação, material)` | `190300`, `190400` |
| No máximo **um** recurso principal por operação; com um único recurso ele é principal por definição | `ProductiveOperationService::syncResources` |
| Operação só aceita processo, recurso e material **ativos e da mesma empresa** | `ProductiveOperationService` |
| Vínculos são refeitos por sincronização (`delete` + `insert`) no `PUT` | idem |
| Inativação de processo **não** cascateia para operações | `ProductiveProcessService::updateStatus` |
| Acabamentos são operações de um processo de acabamento; não existe entidade separada | docblock de `190200` |

### 3.6 Navegação, permissões e auditoria já provisionadas

| Grupo | Funcionalidades de nível 3 (slug → rota) |
|---|---|
| `commercial` | `commercial.customers` → `/clientes`; `commercial.catalog` → `/catalogo`; `commercial.categories` → `/catalogo/categorias` |
| `productive` | `productive.materials` → `/materiais`; `productive.material_categories` → sem rota própria; `productive.resources` → `/recursos-produtivos` (ordem 3); `productive.processes` → `/processos-produtivos` (ordem 4); `productive.operations` → `/operacoes-produtivas` (ordem 5) |

**CONFIRMADO** em `database/seeders/CoreModuleSeeder.php` e nas migrations de navegação
`140400`, `160300`, `170200`, `190500` (todas idempotentes e com replicação de permissões por grupo).

### 3.7 Ausências confirmadas (varredura global)

| Conceito | Resultado | Impacto |
|---|---|---|
| Ficha técnica / roteiro / receita / BOM | **Inexistente** em código, banco, testes, frontend e `docs/` (CodeGraph + grep) | Confirma que a 04.A é greenfield |
| Ligação item de catálogo ↔ produção | **Inexistente** | Base da ficha precisa ser criada |
| Preço, markup, margem, tabela de preço, orçamento | **Inexistente** (apenas textos de ajuda do catálogo mencionam "orçamento" como destino futuro) | Motor de preço pertence à 04.C |
| Perda/desperdício/aproveitamento (`waste`) | **Inexistente** | Precisa ser decidido na ficha (§4.3) |
| Fornecedor / terceirização / compra de serviço | **Inexistente** (apenas tipo `other` em material e recurso) | Etapa terceirizada é lacuna (§5.5) |
| Estoque / movimentação / requisição | **Inexistente** | Ficha não pode prometer baixa de estoque |
| Ordem de produção / apontamento real | **Inexistente** | Custo será padrão/estimado, não realizado |
| Versionamento de cadastro produtivo | **Inexistente** (histórico existe apenas para custo) | Versionamento da ficha é decisão nova (§4.6) |

---

## 4. Ficha técnica — definição funcional

### 4.1 Conceito e fronteira (PROPOSTO)

**Definição funcional:** a ficha técnica é o **contrato de produção de um produto vendável**. Ela
responde, para um item de catálogo e um lote de referência: *quais variáveis produtivas influenciam
este produto, qual é o rendimento esperado e qual roteiro executa a produção*.

Fronteiras explícitas:

| Fronteira | Regra |
|---|---|
| Ficha **não** é o item de catálogo | O item continua sendo a oferta comercial (nome, modalidade, unidade, características). A ficha referencia o item e não duplica seus dados comerciais. |
| Ficha **não** é o roteiro | A ficha é o cabeçalho de engenharia (variáveis + rendimento + vínculo com item). O roteiro é a execução (etapas). Nesta fase o roteiro é **1:1 com a versão da ficha** (§5.3); tratá-lo como conceito separado apenas preserva a possibilidade de reuso futuro (decisão P-8). |
| Ficha **não** é a operação produtiva | A operação (BASE-03) descreve *como executar uma etapa*. A ficha descreve *o que um produto específico consome e quanto tempo leva*. |
| Ficha **não** calcula preço | A ficha guarda parâmetros de custo. O cálculo, o markup e a formação de preço são da 04.C. |

**Relação funcional proposta:**

```
CatalogItem (GRAF-COM-02)
   └── 1:N  FichaTecnica (versões)
              ├── N:N  Variáveis produtivas (característica do item + efeito)
              ├── 1:N  Etapas do roteiro
              │         ├── N:1  Operação produtiva (GRAF-BASE-03)  [referência]
              │         ├── N:N  Recurso produtivo (GRAF-BASE-02)   [parâmetros da ficha]
              │         └── N:N  Material (GRAF-BASE-01)            [consumo da ficha]
              └── 1:N  Histórico de versões (append-only)
```

### 4.2 Por que não reutilizar as características técnicas do catálogo

As características (`catalog_item_attributes`) foram desenhadas para o **orçamento**: texto livre,
numérico, sim/não e seleção única, com valor informado por proposta. Elas **não** têm — e não devem
passar a ter — semântica de produção. Motivos (CONFIRMADO pelas migrations e pelo `CatalogItemService`):

| Motivo | Consequência se reutilizadas |
|---|---|
| Não existe vínculo entre opção e efeito produtivo | O motor não saberia que `Gramatura = 250g` muda consumo de papel ou velocidade |
| `number` não tem unidade nem domínio | `Formato` como número não diz se é mm, cm ou aberto/fechado |
| Atributos pertencem ao item, não à versão | Editar o item reescreveria o histórico de custo |
| O mesmo atributo pode ter valor diferente por orçamento | Ficha precisa de valor **fixo por versão**, não do valor do cliente |

**Decisão proposta:** a ficha técnica declara, de forma **explícita e versionada**, as variáveis
produtivas e seus efeitos. As características do catálogo continuam existindo para o comercial, e a
ficha pode **referenciar** uma característica como origem da variável (ex.: variável `gramatura`
origem `catalog_item_attribute:Gramatura`), mas o efeito (consumo/tempo) é sempre da ficha.

> PENDENTE (§13.5, item P-3): decidir se a variável produtiva é cadastrada como *texto livre* na
> ficha, como *opção de uma lista por empresa* ou como *referência à característica do item*. A
> proposta acima é a terceira (maior rastreabilidade), com fallback para texto livre quando o item
> não tiver a característica correspondente.

### 4.3 Campos propostos da ficha técnica

| Campo | Tipo | Obrigatório | Regra |
|---|---|---|---|
| `id` | inteiro | — | Chave técnica |
| `company_id` | inteiro | sim | Definido pelo contexto, nunca pelo payload |
| `code` | texto (40) | sim | Único por empresa; normalizado em maiúsculas (padrão dos demais cadastros) |
| `name` | texto (150) | sim | Nome funcional (ex.: "Cartão de visita 9x5 — 4x4 cores") |
| `catalog_item_id` | FK | sim | Item da **mesma empresa**; item inativo permitido apenas em edição de ficha existente |
| `version` | inteiro | sim | Sequencial por `code`; gerado pelo sistema |
| `status` | enum | sim | `draft` \| `active` \| `inactive` (ver §4.6) |
| `base_quantity` | decimal(12,4) | sim | Rendimento de referência (lote base) — > 0 |
| `base_unit` | enum | sim | Unidade de saída do lote base; deve ser **compatível** com a unidade do item |
| `unit_conversion_factor` | decimal(16,6) | não | Fator explícito entre `base_unit` e a unidade do item, quando diferentes |
| `reference_notes` | texto longo | não | Observações de engenharia |
| `effective_from` | data | não | Início de vigência da versão |
| `approved_by` / `approved_at` | FK / timestamp | não | Quem ativou a versão e quando |
| `created_by` / `updated_by` | FK | automático | Padrão `TracksUserAudit` |

**Decisão proposta (base de cálculo):** todos os consumos e tempos variáveis da ficha são expressos
**por 1 unidade de `base_unit`**, enquanto tempos e custos fixos são expressos **por lote base**.
Essa separação é o que torna o cálculo determinístico e evita a ambiguidade registrada em §6.2.

### 4.4 Variáveis produtivas

**Objetivo:** registrar o que muda o custo quando o cliente escolhe diferente, sem criar colunas fixas
por tipo de produto (mesma filosofia já usada nas características do catálogo, agora com efeito).

Estrutura proposta (conceitual):

| Campo | Descrição |
|---|---|
| `name` | Nome da variável (ex.: `formato`, `gramatura`, `cores`, `acabamento`) |
| `source` | `catalog_attribute` (com `catalog_item_attribute_id`) \| `manual` |
| `value_kind` | `text` \| `number` \| `single_select` (reaproveita o vocabulário do catálogo) |
| `unit` | Unidade da variável quando numérica (mm, g/m², un) |
| `is_driver` | Indica se a variável **altera** consumo/tempo (variável de custo) ou é apenas descritiva |
| `default_value` | Valor assumido quando a ficha é usada sem informar a variável |
| `allowed_values` | Lista fechada quando `single_select` |

**Efeito da variável (PROPOSTO):** o vínculo entre variável e parâmetro de etapa é declarado
explicitamente, com um dos modos abaixo — nunca por expressão livre:

| Modo | Uso | Exemplo |
|---|---|---|
| `fixed_value` | Valor substituído por completo | Gramatura 300g → material `PAPEL-300` |
| `lookup_table` | Tabela de faixas → valor | Formato A4 → 4 imposições por folha; A3 → 2 |
| `multiplier` | Consumo/tempo proporcional ao valor | Consumo de tinta × nº de cores |
| `additive` | Acréscimo fixo | Acabamento especial → +2 min de setup |

> PENDENTE (§13.5, item P-4): aprovar se a 04.B implementa os quatro modos ou apenas
> `fixed_value` + `lookup_table` na primeira versão (recomendação: começar pelos dois, que cobrem
> formato/gramatura/material e evitam um mini-motor de fórmulas dentro da ficha).

### 4.5 Rendimento de referência e unidade de saída

O rendimento (`base_quantity` + `base_unit`) é o **divisor** dos custos fixos e a **base** dos custos
variáveis. Sem ele, todo custo fixo (setup, chapa, prova) fica sem denominador.

| Situação | Regra proposta |
|---|---|
| Item com unidade `unit` | `base_unit = unit`; lote base típico: quantidade padrão do pedido |
| Item com unidade `thousand` (milheiro) | `base_unit = thousand` **ou** `unit` com fator declarado; o motor precisa do fator explícito (§6.4) |
| Item com unidade `square_meter` / `linear_meter` | `base_unit` na mesma dimensão; conversão para folha exige fator de aproveitamento (§6.4) |
| Item com unidade `service` | `base_unit = service`, `base_quantity = 1`; custo tende a ser fixo por execução |
| Ficha sem rendimento declarado | Bloqueada para ativação (não pode ir para o motor de custo) |

**Regra de integridade proposta:** `base_unit` deve ser **igual ou conversível** à unidade do item de
catálogo por um fator explícito cadastrado na própria ficha. Conversões implícitas são proibidas —
mesma diretriz já adotada na BASE-02.1, que **não** converteu o legado de capacidade.

### 4.6 Ciclo de vida e versionamento

**Problema:** custo é histórico. Se a ficha fosse mutável no lugar, um orçamento de janeiro passaria a
ser explicado por uma engenharia de outubro. Recursos e materiais já resolvem isso com histórico
append-only de **custo**, mas nenhuma estrutura do produto versiona **parâmetros de produção**.

**Modelo proposto:**

| Estado | Significado | Pode editar parâmetros? | Pode ser usada no custo? |
|---|---|---|---|
| `draft` | Em construção; não aparece em seleções de produção | Sim | Não |
| `active` | Versão vigente aprovada | **Não** (edição cria nova versão) | Sim |
| `inactive` | Versão substituída ou desativada | Não | Não para novos cálculos; permanece legível para histórico |

Regras propostas:

1. Ativar uma versão **inativa a anterior** do mesmo `code` (uma única versão ativa por ficha).
2. Editar uma ficha `active` gera automaticamente uma nova versão `draft` (cópia integral), preservando
   a versão anterior intacta — comportamento "duplicar para alterar", não "alterar no lugar".
3. Alterar `catalog_item_id` de uma ficha ativa é proibido (seria troca de produto); deve-se criar
   outra ficha.
4. Exclusão física não é exposta na interface (padrão do produto).
5. Auditoria obrigatória: `technical_sheet.created`, `.updated`, `.status_changed`, `.version_created`.

> PENDENTE (§13.5, item P-5): confirmar se versionamento é **obrigatório já na 04.B** ou se a 04.B
> entrega ficha simples (mutável, sem versão) e o versionamento entra na 04.C junto com o snapshot de
> custo. **Recomendação:** versionar já na 04.B — o custo de retrofitar versionamento depois (dados e
> contratos de API) é maior que o de implementá-lo desde o início.

### 4.7 Regras de validação propostas

| Regra | Erro esperado |
|---|---|
| `code` único por empresa na **criação** | `422` no campo `code`; a unicidade é `(code, version)` — novas versões só pelo endpoint de versão |
| `catalog_item_id` deve existir e pertencer à empresa | `422` "O item de catálogo informado não pertence à empresa atual." |
| Item inativo não pode ser vinculado a **nova** ficha | `422` com orientação de reativação |
| `base_quantity > 0` | `422` |
| `base_unit` compatível com a unidade do item (ou fator declarado) | `422` |
| Ficha só pode ir para `active` com **pelo menos uma etapa** e rendimento válido | `422` na ativação |
| Variável `single_select` exige lista de valores não vazia | `422` |
| Referência a característica do catálogo deve pertencer ao item vinculado | `422` |
| Ficha `inactive` não pode ser usada em novo cálculo | validação no motor (04.C) |

---

## 5. Roteiro produtivo — definição funcional

### 5.1 Conceito (PROPOSTO)

**Definição funcional:** o roteiro produtivo é a **sequência executável de etapas** que transforma
insumos no produto descrito pela ficha técnica, com os parâmetros de consumo, tempo e recurso válidos
para **aquele produto** — não para a operação genérica do catálogo produtivo.

> CONFIRMADO: hoje não existe roteiro. O que existe é `productive_operations` vinculada a um
> `productive_process` (etapa macro), descrevendo operações **genéricas** com tempos e vínculos
> padrão (GRAF-BASE-03). O roteiro é a camada que instancia essas operações **para um produto**.

### 5.2 Relação com a GRAF-BASE-03 — decisão de modelagem central

Existem duas formas de reutilizar a BASE-03, com consequências diferentes para o motor de custo:

| Opção | Descrição | Vantagens | Riscos |
|---|---|---|---|
| **1. Operação como template** | A ficha apenas seleciona operações e **herda** tempos/materiais/recursos da operação | Menos cadastro; uma alteração na operação propaga para todos os produtos | Um ajuste de um produto muda silenciosamente o custo de todos; impossível representar variação real (mesma impressora, tempos diferentes por formato); histórico de custo sem lastro |
| **2. Etapa com parâmetros autoritativos** *(recomendada)* | A ficha referencia a operação como **classificação/origem**, mas declara seus próprios parâmetros (tempo, quantidade de recurso, consumo de material) | Custo por produto é determinístico e auditável; cada versão é um retrato completo; operação continua servindo de biblioteca e "valor sugerido" | Mais campos a preencher; exige interface que pré-preencha a partir da operação para não onerar o usuário |

**Decisão PROPOSTA:** opção 2, com regra de precedência explícita:

> **Regra de precedência:** em uma etapa de roteiro, o parâmetro da etapa é **autoritativo**. O valor
> da operação (BASE-03) é apenas **referência padrão**, usada para pré-preencher o formulário. O motor
> de custo **nunca** soma parâmetro da etapa com parâmetro da operação.

Essa regra é o que impede a dupla contagem apontada na §6.3.

### 5.3 Estrutura proposta

```
Roteiro (1 por versão de ficha)
 └── Etapas (ordenadas por `sequence`)
      ├── referência: operação produtiva (BASE-03) + processo (contexto de exibição)
      ├── parâmetros de tempo: setup (fixo/lote) e execução (variável/unidade)
      ├── recursos exigidos: recurso + quantidade + papel (principal/apoio)
      ├── materiais consumidos: material + quantidade + unidade + modo de consumo
      └── serviço de terceiro (opcional): custo declarado, sem fornecedor cadastrado
```

**Etapa não é uma nova operação produtiva.** Criar operações dentro da ficha duplicaria o catálogo
produtivo, quebraria as regras de unicidade da BASE-03 e impediria reúso entre produtos. A operação
continua sendo o vocabulário de execução; a etapa é a **parametrização** dele para um produto.

### 5.4 Campos propostos da etapa

| Campo | Tipo | Obrigatório | Regra |
|---|---|---|---|
| `sequence` | inteiro | sim | Ordem de execução; única por roteiro |
| `productive_operation_id` | FK | sim | Operação ativa e da mesma empresa (referência/classificação) |
| `label` | texto (150) | não | Rótulo específico da etapa no produto (default: nome da operação) |
| `setup_time_minutes` | decimal(10,2) | sim (default 0) | Tempo de preparação **por lote base** |
| `setup_cost` | decimal(12,4) | não | Custo fixo de preparação declarado (quando não derivado de recurso) |
| `run_time_minutes` | decimal(10,4) | não | Tempo de execução **por 1 unidade de `base_unit`** |
| `run_time_basis` | enum | sim | `per_base_unit` (default) — deixa a base explícita no contrato |
| `is_parallelizable` | booleano | não | Indica que a etapa não bloqueia a seguinte (informativo nesta fase) |
| `notes` | texto longo | não | Observações da etapa |

**Vínculo de recursos (N:N por etapa):**

| Campo | Regra |
|---|---|
| `productive_resource_id` | Recurso ativo, da empresa |
| `quantity` | Quantidade de unidades do recurso exigidas **simultaneamente** (default 1) — multiplicador de custo/hora, **não** consumo de material |
| `is_primary` | No máximo um por etapa (mesma regra da BASE-03) |
| `hourly_cost_snapshot` | **Não persistir na 04.B** — o custo é lido da BASE-02 no cálculo; o retrato pertence à 04.C |

**Vínculo de materiais (N:N por etapa):**

| Campo | Regra |
|---|---|
| `material_id` | Material ativo, da empresa |
| `quantity` | Consumo **por 1 unidade de `base_unit`**, na `unit` declarada |
| `unit` | Unidade de consumo, **explicitamente** gravada na etapa |
| `consumption_mode` | `per_unit` (variável) \| `per_batch` (fixo por lote — ex.: chapa, prova de cor) |
| `waste_percent` | Percentual de perda/aproveitamento (default 0) — ver PENDENTE P-1 |

> **Nota de divergência deliberada:** a BASE-03 herda a unidade do material no vínculo (`unit`
> nullable, copiada pelo serviço). Na ficha/roteiro propõe-se que a unidade seja **obrigatória e
> explícita**, porque a mesma ficha pode consumir o mesmo material em outra unidade (papel em folha,
> tinta em mL) e o motor não pode depender de herança implícita.

### 5.5 Etapas terceirizadas (serviço de terceiro)

**CONFIRMADO:** não existe entidade de fornecedor, nem compra de serviço, nem custo de terceiro em
nenhum ponto do produto (varredura por `supplier`, `fornecedor`, `terceiriz`, `outsourc`).

**Proposta mínima para não bloquear a 04.B:** a etapa pode ser marcada como `outsourced`, com:

| Campo | Regra |
|---|---|
| `outsourced` | booleano (default `false`) |
| `outsourced_cost` | decimal(12,4) — custo declarado do serviço |
| `outsourced_cost_basis` | `per_unit` \| `per_batch` |
| `outsourced_supplier_name` | texto livre (não é cadastro de fornecedor) |

> PENDENTE (§13.5, item P-2): decidir entre (a) campo de custo declarado nesta fase, (b) cadastro de
> fornecedor completo (novo módulo) ou (c) terceirização fora de escopo até a 04.C/05. A opção (a) é a
> única que não cria dívida estrutural e não bloqueia fichas reais de gráfica — que quase sempre têm
> pelo menos um acabamento terceirizado.

### 5.6 Ordenação, paralelismo e dependências

| Regra proposta | Justificativa |
|---|---|
| Ordem por `sequence`, sem dependências explícitas (grafo) nesta fase | O processo gráfico é predominantemente linear; grafo adiciona complexidade sem retorno imediato |
| `is_parallelizable` é informativo | Permite representar laminação + corte simultâneos sem exigir motor de agendamento |
| Somatório de tempos = soma das etapas | Suficiente para custo padrão; agendamento real não é escopo |
| Operação inativada na origem **não** invalida ficha já ativa | Coerente com BASE-03 (inativação não cascateia); ficha continua legível e o alerta é informativo |
| Reordenar etapas em ficha `active` exige nova versão | Parâmetros de produção são versionados (§4.6) |

### 5.7 Regras de validação propostas

| Regra | Erro esperado |
|---|---|
| Roteiro deve ter ≥ 1 etapa para a ficha ser ativada | `422` na ativação |
| `productive_operation_id` deve ser da empresa e estar ativa | `422` |
| Etapa não pode repetir a mesma operação na mesma `sequence` | `422` |
| Recurso/material da etapa deve ser da empresa; inativo só em etapa já existente | `422` |
| `quantity` de recurso e de material > 0 | `422` |
| No máximo um `is_primary` por etapa | `422` |
| `consumption_mode = per_batch` exige `base_quantity` válido (garantido na ficha) | `422` |
| `outsourced = true` exige `outsourced_cost` e `outsourced_cost_basis` | `422` |
| Mesmo material duas vezes na mesma etapa com unidades diferentes exige justificativa explícita | `422` (evita dupla contagem) |

### 5.8 Esboço conceitual de custo (referência para a 04.C, não implementado)

O objetivo desta seção é apenas provar que os campos propostos são **suficientes** para um custo
determinístico. Nenhuma fórmula é implementada nesta fase.

```
custo_etapa = custo_material + custo_tempo + custo_setup_declarado + custo_terceiro

custo_material(etapa) =
    Σ  qtd_por_unidade × (1 + perda%) × custo_unitario_material          [consumption_mode = per_unit]
  + (Σ  qtd_por_lote × (1 + perda%) × custo_unitario_material) / base_quantity   [per_batch]

custo_tempo(etapa) =
    (run_time_minutos / 60) × hourly_cost × qtd_recurso                   [variável / unidade]
  + ((setup_time_minutos / 60) × hourly_cost × qtd_recurso) / base_quantity       [fixo rateado]

custo_setup_declarado(etapa) = setup_cost / base_quantity                [opcional: chapa, prova, faca]
custo_terceiro(etapa)        = outsourced_cost conforme basis (/ base_quantity se per_batch)

custo_produto = Σ custo_etapa
```

**Leitura correta da fórmula (coerente com §6.3):** `setup_time_minutos` e `setup_cost` vêm **somente da
etapa**; `fixed_setup_cost` e `setup_time_minutes` do recurso são apenas **sugestão de preenchimento** do
formulário e **não** entram no cálculo. `hourly_cost` e `custo_unitario_material` são lidos do cadastro
(BASE-01/02) no momento do cálculo — o retrato desses valores pertence à 04.C (§6.5).

Pontos que a 04.C precisa resolver e que **não** são decididos aqui:

| Ponto | Por que não é decidido na 04.A |
|---|---|
| Precedência entre `setup_cost` da etapa e `fixed_setup_cost` do recurso | Requer decisão de negócio (P-6): a recomendação é que o valor do recurso seja só default |
| Uso de `nominal_speed` como *validação* do `run_time_minutes` | Velocidade é capacidade, não consumo; usá-la como cálculo criaria custo teórico divergente do cadastrado |
| Rateio de setup em lotes menores que o lote base | Regra comercial (arredondar lote, cobrar setup cheio?) |
| Perda (`waste_percent`) | PENDENTE P-1 |
| Conversão entre unidade do material e `base_unit` | PENDENTE P-7; sem fator, o motor **recusa** calcular (§6.4) |
| Markup, margem e preço | Escopo da 04.C |

---

## 6. Divergências herdadas da GRAF-BASE-03 e seu impacto

Esta seção compara o que a BASE-03 **declara** com o que ela **permite**, e classifica cada campo para
o motor de custo. Nenhuma correção é proposta em código: as recomendações são insumos para 04.B/04.C.

### 6.1 Divergência A — unicidade do código de operação é por processo, não por empresa

| Aspecto | Evidência |
|---|---|
| Índice de banco | `UNIQUE (company_id, productive_process_id, code)` — `2026_10_20_190200_*` |
| Validação de serviço | `ProductiveOperationService::assertUniqueCode($companyId, $processId, $code)` |
| Teste que fixa o comportamento | `test_operation_code_is_unique_within_process_and_reusable_in_another_process` |
| Documentação da entrega | "Código de operação único dentro do processo e reutilizável em outro" (`GRAF-BASE-03 §6`) |
| Premissa recebida para esta análise | A unicidade **por empresa** era o esperado pela SPEC de origem; a implementação consolidou o escopo por processo. Observação: o texto da SPEC GRAF-BASE-03 **não** está versionado em `docs/` (apenas o relatório de entrega), portanto a divergência é registrada como *premissa de análise*, não como evidência documental. |

**Impacto real (PROPOSTO como análise, não como correção):**

| Consequência | Efeito sobre ficha/roteiro |
|---|---|
| A mesma operação lógica pode existir com códigos diferentes em processos diferentes (ex.: `IMPRESSAO` em "Impressão" e `IMP-01` em "Cartões") | A ficha referencia `productive_operation_id`, então o custo continua correto, mas a **biblioteca de operações** fica fragmentada |
| Dois processos podem ter `PADRAO` com tempos diferentes | Não há erro; a etapa sempre fixa seus próprios parâmetros (§5.2), então não há contaminação de custo |
| Relatórios por código de operação somam coisas distintas | Necessário agrupar por `name`/`type` ou padronizar códigos por convenção |
| Busca/seleção de operação no formulário da ficha | Deve exibir **processo + código + nome**; nunca apenas `code` |

**Recomendação (sem implementar):**

1. **Manter** a unicidade por processo: ela é coerente com o modelo (operação pertence a um processo) e
   mudá-la exigiria deduplicação de dados e um novo índice, com risco de quebra de contratos.
2. **Mitigar** com convenção de nomenclatura documentada e, na ficha, seleção por
   `processo → operação` (nunca por código isolado).
3. Se a 04.B precisar de identidade estável entre processos, criar (aditivamente) um
   `operation_family_code`/`canonical_key` **opcional**, sem substituir a unicidade atual.
4. Registrar a divergência como **dívida documental** aceita, não como bug — o comportamento está
   testado e homologado.

### 6.2 Divergência B — `quantity` e tempos não são parâmetros de custo por unidade

Os campos abaixo existem e são usados pela interface, mas **não** foram projetados como parâmetros de
consumo por unidade de produto. Tratá-los assim geraria custo errado por ordens de grandeza.

| Campo | Semântica documentada (CONFIRMADO) | Classificação para o motor | Risco se interpretado errado |
|---|---|---|---|
| `productive_operations.setup_time_minutes` | "tempo de preparação da operação" (8,2) | **Tempo fixo por execução/lote** | Se somado por unidade, multiplica o custo por milhares |
| `productive_operations.run_time_minutes` | "tempo padrão de execução por unidade" (10,4) | **Tempo variável por unidade** — porém **a unidade de referência não é declarada** | Base ambígua: por folha, por peça, por milheiro? |
| `productive_operation_resources.quantity` | "quantas unidades do recurso a operação exige" (default 1) | **Multiplicador de recurso** (quantas máquinas/operadores simultâneos) | Ler como "consumo por unidade" infla o custo |
| `productive_operation_materials.quantity` | "consumo previsto por unidade executada" (12,4, default 1) | **Consumo variável** — base "unidade executada" não declarada | Consumo por folha vs por milheiro troca o custo por 1.000× |
| `productive_operation_materials.unit` | nullable, herdada da unidade do material | **Unidade congelada no vínculo** | Se o material mudar de unidade, o vínculo fica inconsistente (mitigado por congelamento) |
| `productive_resources.setup_time_minutes` | tempo de preparação do equipamento (8,2) | **Tempo fixo** — potencialmente **duplicado** com o da operação | Dupla contagem de setup (§6.3) |
| `productive_resources.fixed_setup_cost` | custo fixo de preparação (12,4) | **Custo fixo por preparação** | Idem |
| `productive_resources.hourly_cost` | custo operacional por hora (12,4) | **Custo variável por tempo** | Correto, desde que o tempo tenha base declarada |
| `productive_resources.nominal_speed` + `speed_unit` | velocidade nominal de produção | **Parâmetro de capacidade/validação** — não é consumo | Usar como tempo de execução substitui o cadastro real por um teórico |
| `materials.reference_cost` | custo de referência na unidade do material (12,4) | **Custo unitário** | Precisa de conversão de unidade explícita (§6.4) |
| `catalog_items.unit` | unidade comercial (un, milheiro, m², m linear, serviço) | **Unidade de saída do cálculo** | Incompatível com unidades de material/recurso sem fator (§6.4) |

**Conclusão da classificação (PROPOSTO):**

- `quantity` de **recurso** é *multiplicidade de recurso* — **não** consumo.
- `quantity` de **material** é *consumo por unidade executada* — mas a "unidade executada" **não está
  declarada em lugar nenhum**; é exatamente essa lacuna que a ficha resolve com `base_unit` +
  `consumption_mode` (§5.4).
- `setup_time_minutes` (operação **e** recurso) e `fixed_setup_cost` são **fixos por lote**; o lote de
  referência também não está declarado na BASE-03 — a ficha o declara em `base_quantity`.
- `run_time_minutes` é **variável por unidade**, com base indefinida na BASE-03 — a ficha a fixa em
  `run_time_basis = per_base_unit`.

**Regra de ouro proposta:** o motor de custo **não lê** parâmetros da operação. Ele lê **somente** os
parâmetros da etapa da ficha, usando os valores da operação apenas como *default* de formulário. Isso
preserva a BASE-03 como biblioteca e elimina a ambiguidade sem alterar uma linha do módulo existente.

### 6.3 Divergência C — dois registros de setup, sem regra de precedência

**CONFIRMADO:** existem três fontes de custo de preparação simultâneas:

| Fonte | Campo | Escopo |
|---|---|---|
| Operação | `productive_operations.setup_time_minutes` | Tempo de preparação por operação |
| Recurso | `productive_resources.setup_time_minutes` | Tempo de preparação do equipamento |
| Recurso | `productive_resources.fixed_setup_cost` | Custo fixo de preparação (BASE-02.1) |

Não existe, em nenhum ponto do código, regra que diga qual usar, se somam ou se uma substitui a outra.

**Impacto no custo:** somar as três **duplica** o setup (tempo da operação + tempo do recurso, ambos
convertidos em custo/hora, mais o custo fixo). Ignorar todas **subestima** o custo de tiragens curtas,
que é justamente onde a gráfica perde margem.

**Recomendação (decisão de negócio, PENDENTE P-6):** na etapa da ficha, tratar setup como **campo
único e explícito**:

- `setup_time_minutes` (por lote base) e/ou `setup_cost` (por lote base);
- o formulário **pré-preenche** a partir de `productive_resources.fixed_setup_cost` e
  `setup_time_minutes` do recurso principal, mas o valor gravado é o da etapa;
- o motor **não** consulta setup do recurso nem da operação — apenas o da etapa.

Alternativa aceitável: permitir `setup_source` ∈ {`operation`, `resource`, `manual`} na etapa, com
exclusividade (uma fonte por etapa). Qualquer opção exige decisão registrada antes da 04.C.

### 6.4 Divergência D — unidades incompatíveis entre catálogo, material e recurso

**CONFIRMADO:** existem três vocabulários de unidade que não se conversam:

| Origem | Unidades |
|---|---|
| Item de catálogo (`catalog_items.unit`) | `unit`, `thousand`, `square_meter`, `linear_meter`, `service` |
| Material (`materials.unit`) | `unit`, `sheet`, `ream`, `kilogram`, `gram`, `liter`, `milliliter`, `linear_meter`, `square_meter` |
| Recurso (`productive_resources.speed_unit`) | `sheets/h`, `units/h`, `linear_meters/h`, `square_meters/h` (+ `impressions/h` no legado) |

Casos concretos que quebram o cálculo se não houver fator explícito:

| Caso | Problema | Fator necessário |
|---|---|---|
| Item vendido em **milheiro** e papel consumido em **folha** | `thousand` ≠ `sheet` | Fator 1.000 (unidades de saída por folha impressa depende de imposição) |
| Item em **m²** e papel em **folha** | Área por folha depende do formato | Fator área/folha (mm × mm) e aproveitamento |
| Item em **serviço** e recurso em **folhas/h** | Não há dimensão comum | Base de conversão declarada na ficha |
| Papel em **resma** e consumo em **folha** | Resma ≠ folha (500) | Fator 500, **não** assumido pelo sistema hoje |
| Recurso `impressions/h` (legado) | Sem equivalência determinística com folhas | Já sinalizado por `capacity_review_required` (BASE-02.1) |

**Recomendação (PENDENTE P-7):** a ficha declara `base_unit` + `unit_conversion_factor` e cada
consumo declara sua `unit`. O motor **recusa** calcular quando não houver fator que leve a unidade do
material até a `base_unit`, com mensagem explícita ("unidade não conversível"). Assumir 500 (resma),
1.000 (milheiro) ou área implícita é **proibido** — mesma diretriz da BASE-02.1, que preferiu sinalizar
a converter.

### 6.5 Divergência E — custo é "vivo", sem retrato no momento do orçamento

**CONFIRMADO:** materiais e recursos guardam apenas **histórico append-only de custo**
(`material_cost_history`, `productive_resource_cost_history`). Não existe tabela de preço congelado,
nem snapshot de custo por orçamento — o produto nem tem orçamento.

**Impacto:** se a 04.B apenas ligar ficha → custo atual, um orçamento de janeiro muda de valor quando o
papel sobe em março. O histórico de custo existente permite **reconstruir** o passado, mas não garante
que o número apresentado ao cliente seja reproduzível.

**Recomendação (escopo da 04.C, registrado aqui para não se perder):**

1. A 04.B guarda **parâmetros** de produção (versionados) e **não** congela custo.
2. A 04.C, ao gerar um orçamento/preço, persiste um **snapshot**: ficha (id + versão), etapas,
   quantidades, custos unitários usados e o resultado calculado.
3. Nenhum recálculo retroage sobre snapshot existente.
4. `cost_updated_at` de material/recurso deve aparecer no detalhe do snapshot, para auditoria.

### 6.6 Divergência F — ausência de referência bidirecional item ↔ produção

**CONFIRMADO:** `catalog_items` não tem nenhuma coluna ou relação apontando para produção, e nenhuma
tabela aponta para `catalog_items`.

**Consequência:** hoje é impossível responder "quais produtos usam este material/recurso/operação?".
Essa pergunta é obrigatória para:

- impacto de reajuste de custo (o que muda de preço);
- inativação segura (posso inativar este material?);
- análise de engenharia (onde esta operação é usada).

**Recomendação:** a ficha é a **única** ponte item ↔ produção (§4.1). Índices e consultas de impacto
(`catalog_item_id`, `material_id`, `productive_resource_id`) devem existir desde a 04.B; telas de
"onde usado" entram como escopo mínimo de leitura (não de escrita) — ver §13.3.

### 6.7 Resumo das divergências e encaminhamento

| # | Divergência | Natureza | Ação neste documento | Precisa de código? |
|---|---|---|---|---|
| A | Unicidade de código de operação por processo | Modelagem | Manter + convenção + seleção por processo | Não |
| B | `quantity`/tempos sem base declarada | Semântica | Classificar e nunca usar como parâmetro de custo | Não |
| C | Setup em três lugares sem precedência | Dupla contagem | Setup único e explícito na etapa | Não (só decisão) |
| D | Unidades incompatíveis | Integridade | Fator explícito + recusa de cálculo | Não (só decisão) |
| E | Custo vivo sem snapshot | Rastreabilidade | Snapshot na 04.C | Não (escopo 04.C) |
| F | Sem ponte item ↔ produção | Navegabilidade | Ficha é a ponte + consultas de impacto | Não (escopo 04.B) |

---

## 7. Modelo conceitual proposto

> Tudo nesta seção é **PROPOSTO**. Não há decisão sobre nomes físicos de tabela, migrations ou
> namespaces — isso pertence à 04.B. Os nomes abaixo são funcionais e servem de contrato de conversa.

### 7.1 Entidades

| # | Entidade | Papel | Reaproveita |
|---|---|---|---|
| E1 | **Ficha técnica** (`technical_sheet`) | Cabeçalho de engenharia do produto, versionado | `catalog_items` (item) |
| E2 | **Variável produtiva** (`technical_sheet_variable`) | Característica com efeito sobre consumo/tempo | `catalog_item_attributes` (origem opcional) |
| E3 | **Efeito da variável** (`technical_sheet_variable_effect`) | Regra explícita de alteração de parâmetro | — |
| E4 | **Etapa do roteiro** (`technical_sheet_stage`) | Instanciação produtiva ordenada | `productive_operations` (referência) |
| E5 | **Recurso da etapa** (`technical_sheet_stage_resource`) | Recurso + multiplicidade | `productive_resources` |
| E6 | **Material da etapa** (`technical_sheet_stage_material`) | Consumo declarado | `materials` |
| E7 | **Histórico de versão** (`technical_sheet_version_log`) | Trilha append-only de ativação/versionamento | — |

### 7.2 Cardinalidades

| Relação | Cardinalidade | Regra |
|---|---|---|
| Item de catálogo → Ficha | 1 : N | Um item pode ter fichas alternativas (versões e variantes). Apenas uma **ativa** por variante |
| Ficha → Variável | 1 : N | Variáveis pertencem à versão, não ao item |
| Variável → Efeito | 1 : N | Um efeito por parâmetro afetado |
| Ficha → Etapa | 1 : N | Ordenadas por `sequence` |
| Etapa → Operação | N : 1 | Operação é referência de vocabulário, não dono do parâmetro |
| Etapa → Recurso | N : N | Com `quantity` e `is_primary` |
| Etapa → Material | N : N | Com `quantity`, `unit`, `consumption_mode`, `waste_percent` |
| Ficha → Histórico de versão | 1 : N | Append-only |

### 7.3 Regras de integridade propostas

| Regra | Justificativa |
|---|---|
| `company_id` em **todas** as tabelas, inclusive nas de vínculo | Padrão do produto e barreira contra vínculo cruzado |
| Unicidade de `technical_sheet.code` por empresa; `(code, version)` única | Identidade estável e versionamento |
| Unicidade de `(technical_sheet_id, sequence)` nas etapas | Ordem determinística |
| Unicidade de `(stage_id, productive_resource_id)` e `(stage_id, material_id)` | Evita dupla contagem |
| FK de item/material/recurso/operação com `restrict` lógico (validação de serviço) + `nullOnDelete`/`cascadeOnDelete` **nunca** em parâmetro de custo | Não perder histórico por exclusão administrativa |
| Nenhum parâmetro de custo em tabela que possa ser apagada por cascata | Preservação do lastro de cálculo |
| Exclusão física não exposta na interface | Padrão do produto (status) |
| Ficha `active` imutável | Custo reproduzível (§4.6) |

### 7.4 Diagrama textual do modelo

```
┌──────────────────────┐        ┌────────────────────────────┐
│ catalog_items        │1      N│ technical_sheets (v1..vN)  │
│ (GRAF-COM-02)        ├────────┤ - code, name, status       │
│ unit, modality       │        │ - base_quantity, base_unit │
└──────────────────────┘        │ - unit_conversion_factor   │
                                └───────┬──────────┬─────────┘
                                        │1         │1
                                        │N         │N
                        ┌───────────────▼──┐   ┌───▼──────────────────┐
                        │ sheet_variables  │   │ sheet_stages         │
                        │ + effects        │   │ sequence, tempos     │
                        └──────────────────┘   └───┬──────────┬───────┘
                                                   │N         │N
                        ┌──────────────────────────▼──┐   ┌───▼──────────────────┐
                        │ stage_resources             │   │ stage_materials      │
                        │ + qty, is_primary           │   │ + qty, unit, mode,   │
                        │ → productive_resources      │   │   waste%             │
                        └─────────────────────────────┘   │ → materials          │
                                                          └──────────────────────┘
                        (stage também referencia productive_operations — BASE-03)
```

### 7.5 O que **não** entra no modelo (e por quê)

| Não entra | Motivo |
|---|---|
| Preço de venda, markup, margem | 04.C |
| Snapshot de custo por orçamento | 04.C (§6.5) |
| Cadastro de fornecedor | PENDENTE P-2 |
| Estoque e movimentação | Não existe no produto; exigiria módulo próprio |
| Ordem de produção e apontamento | Não é custo padrão; produto não tem chão de fábrica digital |
| Fórmulas/expressões livres | Risco de inconsistência e de "programação" pelo usuário; usar os quatro modos de §4.4 |
| Vínculo direto item ↔ material (sem ficha) | Criaria segunda fonte de verdade de consumo |

---

## 8. Regras transversais propostas

### 8.1 Tenancy

| Regra | Detalhe |
|---|---|
| `company_id` nunca vem do payload | Resolvido pelo `CompanyContext`, como em todos os módulos existentes |
| Toda consulta filtra por empresa | Incluindo listagens de etapas, recursos e materiais |
| Vínculo cruzado entre empresas é rejeitado no serviço **e** barrado no banco | Padrão já aplicado em `productive_operation_*` (a `company_id` redundante no vínculo existe exatamente para isso) |
| `find` por id de outra empresa retorna `404` | Padrão do produto |
| Ficha não pode referenciar item, material, recurso ou operação de outra empresa | `422` com mensagem explícita |

### 8.2 Permissões e navegação

| Item | Proposta |
|---|---|
| Slug | `productive.technical_sheets` (nível 3, sob `productive`) |
| Rota | `/fichas-tecnicas` |
| Ordem no menu | 6 (após `productive.operations`, ordem 5) |
| Habilidades | `view`, `create`, `update`; `delete` **não** exposto (sem exclusão física) |
| Provisionamento | `CoreModuleSeeder` + migration idempotente espelhando o padrão de `190500` |
| Replicação de acesso | Copiar permissões de `productive.operations` → fallback `productive.processes` → `productive.resources`, com `can_delete = false` |
| Sub-entidades | Variáveis, etapas e vínculos **não** têm slug próprio (escopo compartilhado da ficha), como as categorias de processo na BASE-03 |

> Se a 04.B optar por roteiro como entidade autônoma (reutilizável entre fichas), aí sim ele precisa de
> `productive.routings`. Enquanto o roteiro for 1:1 com a versão da ficha, slug próprio seria
> permissão sem função.

### 8.3 Auditoria

| Evento proposto | Conteúdo |
|---|---|
| `technical_sheet.created` | Depois: cabeçalho + contagens de variáveis/etapas |
| `technical_sheet.updated` | Antes/depois do cabeçalho |
| `technical_sheet.status_changed` | Status anterior/novo + motivo opcional |
| `technical_sheet.version_created` | Versão de origem e nova versão |
| `technical_sheet.stage_synced` | Contagem e ids das etapas antes/depois (padrão de sincronização da BASE-03) |

Regras: nunca logar payload completo com custo em claro além do necessário; manter rastreabilidade por
`user_id`; auditoria é append-only (padrão `AuditLogService`).

### 8.4 Status, inativação e cascata

| Situação | Comportamento proposto |
|---|---|
| Inativar item de catálogo | **Não** inativa ficha automaticamente; ficha fica sinalizada como "item inativo" e não pode ser ativada se ainda for draft |
| Inativar material/recurso/operação | **Não** altera ficha existente; sinaliza no detalhe da etapa e bloqueia novo vínculo |
| Inativar ficha | Bloqueia uso em novos cálculos; mantém leitura e histórico |
| Excluir (soft) item/material/recurso | Impedido pela interface; se ocorrer administrativamente, a ficha permanece legível (sem cascata em parâmetro de custo) |
| Reativar | Permitido; não cria versão nova (não muda parâmetro) |

### 8.5 Precisão numérica e arredondamento

| Grandeza | Precisão proposta | Observação |
|---|---|---|
| Quantidades de material/recurso | `decimal(12,4)` | Mesma precisão de `productive_operation_materials` |
| Tempos (setup/execução) | `decimal(10,2)` / `decimal(10,4)` | Alinhado a `setup_time_minutes` (8,2) e `run_time_minutes` (10,4) |
| Percentual de perda | `decimal(5,2)` | 0–100 |
| Fator de conversão | `decimal(16,6)` | Suficiente para 1.000 (milheiro), 500 (resma) e área |
| Custos | `decimal(12,4)` | Padrão do produto |
| Arredondamento | **Nunca** no meio do cálculo; apenas na apresentação | Regra para a 04.C |

### 8.6 Versionamento e histórico

| Regra | Detalhe |
|---|---|
| Uma versão ativa por `code` | Ativação inativa a anterior |
| Versão ativa é imutável | Edição cria nova versão `draft` |
| Cálculos futuros referenciam `(code, version)` | Identidade estável para snapshot da 04.C |
| Histórico de versão é append-only | Sem edição e sem exclusão |
| Excluir rascunho | Permitido apenas enquanto nunca ativado (e apenas por soft delete interno) |

---

## 9. Contratos conceituais de API (proposta para 04.B)

> **Não implementado.** Os contratos abaixo seguem o padrão dos módulos existentes
> (`auth:sanctum` + `company.context` + `module.permission`), com payload de etapas sincronizado no
> `PUT`, exatamente como a BASE-03 faz com `resources`/`materials`.

### 9.1 Endpoints propostos

```
GET    /api/v1/productive/technical-sheets
GET    /api/v1/productive/technical-sheets/options
GET    /api/v1/productive/technical-sheets/permissions
POST   /api/v1/productive/technical-sheets
GET    /api/v1/productive/technical-sheets/{id}
PUT    /api/v1/productive/technical-sheets/{id}
PATCH  /api/v1/productive/technical-sheets/{id}/status
POST   /api/v1/productive/technical-sheets/{id}/versions
GET    /api/v1/productive/technical-sheets/{id}/impact
```

| Endpoint | Papel | Habilidade |
|---|---|---|
| `GET .../technical-sheets` | Listagem paginada com busca (`code`, `name`), filtros (`status`, `catalog_item_id`, `catalog_category_id`), ordenação | `view` |
| `GET .../options` | Itens ativos, variáveis disponíveis por item, operações ativas (com processo), recursos e materiais ativos (com custo e unidade) | `view` |
| `GET .../permissions` | `view`/`create`/`update` | `view` |
| `POST` / `PUT` | Cabeçalho + variáveis + etapas em um único payload transacional | `create` / `update` |
| `PATCH .../status` | `draft` → `active` → `inactive` | `update` |
| `POST .../versions` | Cria nova versão `draft` a partir de uma versão ativa | `create` |
| `GET .../impact` | Onde a ficha/etapa é usada (item, materiais, recursos) — leitura | `view` |

### 9.2 Payload conceitual (criação/edição)

```json
{
  "code": "CV-9X5-4X4",
  "name": "Cartão de visita 9x5 — 4x4 cores",
  "catalog_item_id": 12,
  "base_quantity": 1000,
  "base_unit": "unit",
  "unit_conversion_factor": null,
  "reference_notes": "Lote padrão de 1.000 unidades",
  "variables": [
    {
      "name": "gramatura",
      "source": "catalog_attribute",
      "catalog_item_attribute_id": 34,
      "value_kind": "single_select",
      "is_driver": true,
      "default_value": "300g",
      "allowed_values": ["250g", "300g"]
    }
  ],
  "stages": [
    {
      "sequence": 1,
      "productive_operation_id": 7,
      "setup_time_minutes": 15,
      "setup_cost": null,
      "run_time_minutes": 0.02,
      "run_time_basis": "per_base_unit",
      "resources": [{ "id": 3, "quantity": 1, "is_primary": true }],
      "materials": [
        { "id": 8, "quantity": 1, "unit": "sheet", "consumption_mode": "per_unit", "waste_percent": 5 }
      ],
      "outsourced": false
    }
  ]
}
```

**Regras de contrato:**

| Regra | Detalhe |
|---|---|
| `company_id` ausente do payload | Definido pelo contexto |
| Etapas e vínculos são sincronizados | `PUT` substitui o conjunto, preservando ids quando possível (padrão BASE-03) |
| Erros de validação por índice | `stages.0.materials.1.quantity` → mensagem específica (padrão do catálogo/operações) |
| `422` para regra de negócio, `403` para permissão, `404` para outro tenant | Igual aos módulos existentes |
| Resposta de detalhe inclui contagens e `status_label` | Padrão dos presenters atuais |
| Nenhum cálculo de custo no contrato | Custo é 04.C |
| Setup vem **apenas** de `stages[]` | `setup_time_minutes`/`setup_cost` da etapa são autoritativos (decisão P-6, §6.3) |

> O payload acima é **abreviado**: campos opcionais de §4.3, §5.4 e §5.5 (`label`, `notes`,
> `is_parallelizable`, `effective_from`, `outsourced_cost`, `outsourced_cost_basis`,
> `outsourced_supplier_name`) seguem o mesmo padrão de `stages[]` e foram omitidos por brevidade.
> `approved_by`/`approved_at` e `created_by`/`updated_by` são definidos pelo sistema, nunca pelo payload.

### 9.3 Padrões de presenter propostos

| Campo | Formato |
|---|---|
| `base_quantity` | string decimal com 4 casas (padrão dos `decimal:*` do Laravel) |
| `setup_time_minutes` / `run_time_minutes` | string decimal (2 e 4 casas) |
| `status` + `status_label` | `draft`/`active`/`inactive` + rótulo pt-BR |
| `catalog_item` | objeto resumido (`id`, `code`, `name`, `unit`, `modality`) |
| `stages[].operation` | objeto resumido (`id`, `code`, `name`, `process_id`, `process_name`) |
| `stages[].resources[]` | `id`, `code`, `name`, `type_label`, `quantity`, `is_primary`, `hourly_cost` (referência) |
| `stages[].materials[]` | `id`, `code`, `name`, `quantity`, `unit`, `unit_label`, `consumption_mode`, `reference_cost` (referência) |
| Campos de custo | Sempre marcados como **referência** (valor atual do cadastro), nunca como custo calculado |

---

## 10. Experiência de uso proposta

### 10.1 Navegação

| Elemento | Proposta |
|---|---|
| Menu lateral | `Recursos produtivos` → `Fichas técnicas` (`/fichas-tecnicas`, ordem 6) |
| Abas internas | `Fichas` (listagem), `Dados gerais`, `Variáveis` (por versão da ficha), `Etapas` (roteiro) e `Histórico` (versões) — usando `components/ui/Tabs` |
| Breadcrumb | `ContextualBreadcrumbBar`, como em `/catalogo/[id]` |
| Acesso a partir do item de catálogo | Atalho secundário "Fichas técnicas" no detalhe do item (leitura), sem duplicar a tela |

> **Conformidade:** o `AGENTS.md` cita `cpanel-tabs`/`cpanel-tab` de `frontend/styles/ui-kit.css`, mas
> esse conjunto de classes **não existe** no repositório (divergência já registrada na entrega
> GRAF-COM-02). O padrão real é `components/ui/Tabs`. A 04.B deve usar `Tabs` e registrar a
> divergência, para não criar estilo paralelo.

### 10.2 Telas

| Tela | Conteúdo |
|---|---|
| **Listagem `/fichas-tecnicas`** | `DataGrid` com colunas: código, nome, item de catálogo, versão, status, quantidade base, nº de etapas, atualizado em. Busca por código/nome; filtros de status, item e categoria do item; paginação de servidor; ações de editar/duplicar/ativar-inativar por `IconActionButton` |
| **Formulário (dados gerais)** | Código, nome, item de catálogo (com unidade exibida), quantidade base, unidade base, fator de conversão (visível só quando necessário), observações |
| **Formulário (variáveis)** | Lista ordenável; variável com origem (característica do item ou manual), tipo, unidade, default, e efeito por parâmetro |
| **Formulário (etapas)** | Lista ordenável de etapas; cada etapa exibe operação/processo, tempos, recursos e materiais; pré-preenchimento a partir da operação |
| **Detalhe/leitura** | Visão somente leitura da versão ativa, com indicação de "referência padrão" nos valores herdados do cadastro |
| **Histórico de versões** | Lista append-only com autor, data e status; ação "criar nova versão a partir desta" |

### 10.3 Fluxo principal (happy path)

```
1. Usuário cria a ficha e vincula o item de catálogo
2. Sistema carrega a unidade do item e sugere base_quantity/base_unit
3. Usuário adiciona etapas escolhendo processo → operação
4. Ao escolher a operação, o formulário PRÉ-PREENCHE setup/run/recursos/materiais
5. Usuário ajusta os parâmetros para ESTE produto (valores passam a ser da etapa)
6. Usuário salva como draft
7. Ao ativar, sistema valida: ≥1 etapa, rendimento > 0, unidades compatíveis
8. Ficha ativa fica disponível para o motor de custo (04.C)
```

### 10.4 Regras de interface

| Regra | Detalhe |
|---|---|
| Pré-preenchimento é sugestão, nunca herança | Todo campo preenchido a partir da operação/recurso é editável e o valor salvo é o da etapa |
| Origem do valor é visível | Etiqueta "referência padrão" quando o valor veio do cadastro e não foi alterado |
| Ficha ativa abre em modo somente leitura | Botão "Criar nova versão" em vez de "Salvar" |
| Guarda por permissão | `ForbiddenAccess` quando `view = false`; botões ocultos por habilidade (padrão do catálogo) |
| Erros de unidade são explícitos | "A unidade do material (folha) não é conversível para a unidade base (milheiro). Informe o fator." |
| Estados vazios orientados | "Nenhuma etapa cadastrada — a ficha não pode ser ativada" |
| Sem exclusão destrutiva | Apenas ativar/inativar, com `AlertDialog` de confirmação |

### 10.5 Impacto em telas existentes (somente leitura, sem alteração nesta fase)

| Tela | Impacto futuro |
|---|---|
| `/catalogo/[id]` | Aba ou seção "Produção" mostrando fichas vinculadas e status |
| `/materiais/[id]` e `/recursos-produtivos/[id]` | "Onde é usado" (fichas/etapas) — depende de §6.6 |
| `/operacoes-produtivas` | Coluna "usada em N fichas" para evitar inativação de operação em uso |
| `/processos-produtivos` | Idem, agregado por operação |

> Nenhuma dessas alterações pertence à 04.A; ficam registradas como escopo de leitura mínimo da 04.B
> (§13.3), porque sem elas o usuário inativa material/operação sem saber o que quebra.

---

## 11. Requisitos não funcionais, riscos e limites

### 11.1 Requisitos não funcionais propostos

| Categoria | Requisito |
|---|---|
| Tenancy | Isolamento total por `company_id`, com validação de vínculo cruzado no serviço e no banco |
| Performance | Listagem com paginação de servidor e `eager loading` de item, etapas e vínculos (evitar N+1) |
| Consistência | Escrita transacional: ficha + variáveis + etapas + vínculos em uma única transação (`DB::transaction`) |
| Rastreabilidade | Auditoria em toda alteração relevante + histórico de versão append-only |
| Precisão | Decimals conforme §8.5; nenhum arredondamento intermediário |
| Compatibilidade | Não alterar tabelas, rotas ou contratos existentes; toda estrutura nova é aditiva |
| Segurança | `company_id` fora do payload; `module.permission` em todas as rotas; `404` para outro tenant |
| Observabilidade | Erros de ativação com motivo específico (não "erro genérico") |
| Testes (04.B) | Feature tests cobrindo criação/edição, unicidade, tenancy, ativação com validações, versionamento, sincronização de etapas e inativação sem cascata |

### 11.2 Riscos

| # | Risco | Probabilidade | Impacto | Mitigação proposta |
|---|---|---|---|---|
| R1 | Dupla contagem de setup (operação + recurso + etapa) | Alta | Alto (custo inflado) | Setup único e explícito na etapa; motor não lê setup do cadastro (§6.3) |
| R2 | Base de consumo ambígua (`quantity` da BASE-03 lida como por unidade) | Alta | Alto (custo 1.000× errado) | `run_time_basis` + `consumption_mode` explícitos; motor só lê a etapa (§6.2) |
| R3 | Unidades incompatíveis (milheiro × folha × m²) | Alta | Alto | Fator explícito + recusa de cálculo com mensagem (§6.4) |
| R4 | Custo muda retroativamente | Média | Alto (orçamento irreprodutível) | Versionamento (§4.6) + snapshot na 04.C (§6.5) |
| R5 | Ficha ativa editada no lugar | Média | Alto | Imutabilidade da versão ativa |
| R6 | Operações fragmentadas por processo geram cadastro duplicado | Média | Médio | Convenção + seleção por processo (§6.1) |
| R7 | Inativação de material/operação quebra fichas silenciosamente | Média | Médio | Consulta de impacto + sinalização (§10.5) |
| R8 | Ficha virar "planilha" com fórmulas livres | Baixa | Alto (inconsistência) | Somente os quatro modos de efeito de §4.4 |
| R9 | Escopo da 04.B crescer para motor de custo | Média | Alto (atraso) | Separação explícita 04.B (parâmetros) × 04.C (cálculo) |
| R10 | Terceirização sem fornecedor gerar custo "solto" | Média | Médio | Campo declarado + pendência P-2 registrada |
| R11 | Falta de benchmark validado levar a decisões de mercado erradas | Média | Médio | §12 registra a lacuna e propõe método |
| R12 | Divergência `cpanel-tabs` × `components/ui/Tabs` repetir erro de estilo | Baixa | Baixo | Registrar e usar `Tabs` (§10.1) |

### 11.3 Limites explícitos desta definição

1. Não há dados reais de fichas/roteiros para calibrar valores default — todos os exemplos são
   ilustrativos.
2. Não há benchmark verificado (§12), portanto o modelo não é apresentado como "aderente ao mercado".
3. A fórmula de §5.8 é **esboço de suficiência**, não especificação do motor.
4. As decisões PROPOSTO dependem de aprovação; nenhuma foi implementada.
5. O comportamento de custo **realizado** (produção apontada) está fora do produto.

---

## 12. Comparativo com concorrentes e benchmark — PENDENTE (lacuna documental)

### 12.1 Resultado da verificação

Foi feita varredura por material de benchmark/concorrência em todo o repositório:

| Busca | Escopo | Resultado |
|---|---|---|
| `ficha técnica`, `roteiro produtivo`, `receita`, `BOM`, `technical_sheet`, `routing` | `docs/`, `backend/`, `frontend/` | **Nenhum** registro funcional. As únicas ocorrências são não relacionadas: "Receita" como métrica financeira em `frontend/app/(main)/cpanel/page.tsx:112` e `routing` como navegação Next.js (`LayoutContext.tsx`) |
| `concorrente`, `benchmark`, `comparativo` | `docs/` | **Nenhum** comparativo de produto. As ocorrências de "concorrente" são "caminhos concorrentes" (`GRAF-PROC-01:179`) e "processos concorrentes" (`GRAF-COR-CORE-P1:137`, referindo-se a execuções simultâneas de teste) |
| ERPs gráficos citados por nome (PrintSmith, EFI Pace, OnPrint, Platinum) | `docs/`, `backend/app`, `backend/database`, `frontend/app` | **Nenhum** registro fora deste relatório |

**Conclusão:** **não existe evidência documental verificada** sobre como concorrentes modelam fichas
técnicas e roteiros produtivos. Este relatório, portanto, **não afirma** aderência, superioridade ou
paridade com qualquer solução de mercado. Qualquer comparação seria opinião não rastreável — o oposto
do padrão exigido para este produto.

### 12.2 Consequência para a definição

| Decisão da 04.A | Depende de benchmark? | Situação |
|---|---|---|
| Estrutura ficha → etapas → recursos/materiais | Não | Decorre dos contratos internos já existentes |
| Versionamento imutável | Não | Decorre do requisito de custo reproduzível |
| Base explícita de consumo/tempo | Não | Decorre das divergências A–F (§6) |
| Modos de efeito de variável (§4.4) | **Parcialmente** | A escolha dos 4 modos é engenharia; a prioridade pode mudar com benchmark |
| Terceirização com custo declarado | **Sim** | O mercado pode oferecer modelo mais rico (tabela de terceiros, prazo, frete) |
| Versionar na 04.B ou só na 04.C | **Sim** | Benchmark pode mostrar versionamento por "produto" em vez de por ficha |
| Usar velocidade nominal como tempo teórico | **Sim** | Alguns ERPs calculam tempo por capacidade; falta referência para decidir |

### 12.3 Método proposto para fechar a lacuna

1. Definir os critérios **antes** de olhar produto: modelo de dados (item × ficha × roteiro),
   versionamento, base de consumo, tratamento de perda, terceirização, snapshot de custo.
2. Selecionar 3 a 5 soluções com documentação pública acessível (ERP/MIS gráfico).
3. Para cada critério, registrar **fonte (URL/documento), data de consulta e trecho/print**,
   classificando como CONFIRMADO ou marcando explicitamente como "sem evidência pública".
4. Produzir tabela comparativa: critério, GPROS (proposto), concorrente, evidência, decisão.
5. Só então revisar as pendências P-1, P-2, P-4, P-5 e P-7 (§13.5).

| Item | Definição |
|---|---|
| Responsável sugerido | Produto, com apoio de Engenharia para traduzir critério → campo |
| Formato de saída | Documento `GRAF-BASE-04.A.1-benchmark.md` (ou seção anexa a este relatório) |
| Critério de conclusão | Todo critério com fonte citada ou explicitamente marcado como sem evidência |

> Registro de integridade: a ausência de benchmark **não invalida** a definição técnica; ela apenas
> impede afirmar alinhamento de mercado. A definição continua utilizável pela Engenharia porque deriva
> de contratos internos verificados.

---

## 13. Rastreabilidade, escopo da GRAF-BASE-04.B e conclusão

### 13.1 Matriz de rastreabilidade

| # | Afirmação / entrega deste relatório | Evidência (CONFIRMADO) | Seção |
|---|---|---|---|
| T1 | Não existe ficha técnica nem roteiro no produto | CodeGraph (índice atualizado, sem resultado) + grep em `docs/`, `backend/`, `frontend/` | §3.7 |
| T2 | Item de catálogo tem modalidade, unidade e características relacionais | `CatalogItem`, `CatalogItemAttribute`, `CatalogItemService`, `catalogService.ts` | §3.2 |
| T3 | Item de catálogo não tem vínculo produtivo nem preço | `CatalogItem::fillable` e varredura global | §3.2, §3.7 |
| T4 | Material tem custo de referência e histórico append-only | `Material`, `MaterialCostHistory`, migrations `160000–160200` | §3.3 |
| T5 | Recurso tem custo/hora, setup (tempo + custo fixo) e velocidade nominal | `ProductiveResource`, migrations `170000`, `180000`, `180100` | §3.4 |
| T6 | Operação tem setup e tempo de execução **sem base declarada** | `190200` (colunas e docblock) + `ProductiveOperationService` | §3.5, §6.2 |
| T7 | `quantity` de recurso = multiplicidade; de material = consumo por "unidade executada" | docblocks de `190300` / `190400` | §6.2 |
| T8 | Código de operação é único **por processo** | índice `(company_id, productive_process_id, code)` + `assertUniqueCode` + teste dedicado | §6.1 |
| T9 | Existem três fontes de setup, sem precedência | `productive_operations.setup_time_minutes`, `productive_resources.setup_time_minutes`, `fixed_setup_cost` | §6.3 |
| T10 | Unidades de catálogo, material e recurso são vocabulários distintos | `CatalogItem::UNITS`, `Material::UNITS`, `ProductiveResource::SPEED_UNITS` | §6.4 |
| T11 | Não existe snapshot de custo nem orçamento | varredura por preço/markup/orçamento no core | §6.5 |
| T12 | Navegação e permissões seguem padrão seeder + migration idempotente | `CoreModuleSeeder`, `140400`, `160300`, `170200`, `190500` | §3.6, §8.2 |
| T13 | Grid oficial e navegação interna reais são `DataGrid` e `components/ui/Tabs` | `AGENTS.md` + verificação no frontend + registro na entrega GRAF-COM-02 | §10.1 |
| T14 | Sem benchmark/concorrência documentado | grep em `docs/` | §12.1 |
| T15 | `PRODUCT_BRIEF`/`DOMAIN_MODEL` ainda descrevem facilities | leitura dos arquivos | §2.2 |

### 13.2 Quadro-resumo das decisões

| Tema | CONFIRMADO | PROPOSTO | PENDENTE |
|---|---|---|---|
| Ficha técnica | Não existe | Entidade versionada ligada ao item, com rendimento e variáveis | P-3, P-5 |
| Roteiro | Operações genéricas da BASE-03 | Etapas com parâmetros autoritativos; operação como referência | — |
| Reuso da BASE-03 | Operação pertence a processo | Operação como biblioteca + default de formulário | P-8 |
| Consumo de material | `quantity` sem base declarada | `consumption_mode` + `unit` obrigatória + `base_unit` | P-1 |
| Tempo | setup e run sem base | `run_time_basis = per_base_unit` + setup por lote | P-6 |
| Unidades | Três vocabulários incompatíveis | Fator explícito + recusa de cálculo | P-7 |
| Terceirização | Inexistente | Custo declarado na etapa | P-2 |
| Versionamento | Só histórico de custo | Versão ativa imutável + log append-only | P-5 |
| Snapshot de custo | Inexistente | Fora da 04.B; na 04.C | escopo 04.C |
| Benchmark | Sem evidência | Método em §12.3 | P-9 |

### 13.3 Escopo proposto para a GRAF-BASE-04.B

**Objetivo da 04.B:** implementar o cadastro de fichas técnicas e roteiros produtivos (parâmetros),
sem cálculo de preço.

| # | Entregável | Obrigatório? |
|---|---|---|
| 1 | Migrations aditivas em `migrations-core` (ficha, variáveis, efeitos, etapas, vínculos, log de versão) | Sim |
| 2 | Models com `company_id`, `TracksUserAudit`, casts decimais e scope `forCompany` | Sim |
| 3 | Services transacionais (criação, edição com sincronização de etapas, ativação/versionamento) | Sim |
| 4 | Requests com validação por índice e mensagens pt-BR | Sim |
| 5 | Presenters com `status_label`, contagens e objetos resumidos | Sim |
| 6 | Rotas em `/api/v1/productive/technical-sheets` com `module.permission:productive.technical_sheets` | Sim |
| 7 | Provisionamento idempotente de menu + replicação de permissões | Sim |
| 8 | Frontend: serviço tipado, listagem com `DataGrid`, formulário com `Tabs` (dados gerais, variáveis, etapas), detalhe e histórico | Sim |
| 9 | Feature tests (mínimo: 15 cenários de §13.4) | Sim |
| 10 | Consulta de impacto "onde é usado" (leitura) em materiais/recursos/operações | Recomendado |
| 11 | Duplicar ficha / criar nova versão a partir de ativa | Sim (se P-5 = versionar na 04.B) |
| 12 | Pré-preenchimento da etapa a partir da operação | Recomendado |
| 13 | Snapshot de custo por orçamento | **Não** (04.C) |
| 14 | Markup, margem, preço de venda | **Não** (04.C) |
| 15 | Cadastro de fornecedor | **Não** (P-2) |
| 16 | Estoque, ordem de produção, apontamento | **Não** |

**Fronteira com a 04.C (explícita):**

| 04.B faz | 04.C faz |
|---|---|
| Guarda parâmetros de produção versionados | Lê parâmetros e calcula custo |
| Valida unidades e rendimento | Converte unidades com os fatores declarados |
| Expõe custo de referência no detalhe (leitura) | Congela snapshot do custo usado |
| Não persiste resultado de cálculo | Persiste resultado, markup e preço |

**Ordem de execução sugerida:** migrations → models → services → requests/presenters → rotas/permissões
→ frontend → testes → homologação. Nenhuma alteração em tabelas existentes; nenhuma alteração em
`productive_operations` (as divergências são tratadas por contrato, não por refatoração).

### 13.4 Critérios de aceite propostos para a 04.B

1. Criar ficha com item de catálogo válido, rendimento e ≥1 etapa, e ativá-la.
2. Rejeitar `code` duplicado na mesma empresa (`422`).
3. Rejeitar item de outra empresa (`422`) e retornar `404` em `show` cross-tenant.
4. Rejeitar ativação sem etapa e com `base_quantity = 0`.
5. Rejeitar `base_unit` incompatível sem fator declarado.
6. Rejeitar etapa com operação inativa ou de outra empresa.
7. Rejeitar mais de um recurso principal na etapa.
8. Sincronizar etapas no `PUT` preservando ids quando possível.
9. Editar ficha ativa gerando nova versão `draft` sem alterar a ativa.
10. Inativar ficha sem apagar etapas nem histórico.
11. Inativar material/operação sem cascatear para a ficha, sinalizando no detalhe.
12. Registrar auditoria em criação, edição, mudança de status e nova versão.
13. Listar com paginação de servidor, busca por código/nome e filtros de status/item.
14. `403` sem habilidade e `permissions` retornando `view`/`create`/`update`.
15. `tsc --noEmit` e build do frontend sem erros.

### 13.5 Pontos pendentes (bloqueiam ou condicionam a 04.B)

| # | Pendência | Descrição | Impacto | Bloqueia 04.B? | Responsável |
|---|---|---|---|---|---|
| **P-1** | Política de perda (waste) | Perda por etapa, por material ou por variável (gramatura/formato)? Percentual fixo ou faixa? | Alto — altera contrato de `stage_materials` | **Sim** (campo obrigatório ou opcional) | Produto |
| **P-2** | Terceirização | Etapa terceirizada só com custo declarado, ou exige cadastro de fornecedor? | Médio — altera modelo | Não (pode entrar como `declared_cost` e evoluir) | Produto |
| **P-3** | Natureza das variáveis | Variáveis são apenas informativas ou sempre alteram parâmetro? Herdam de `catalog_item_attributes`? | Alto — define `sheet_variables` e efeitos | **Sim** (estrutura de efeitos) | Produto |
| **P-4** | Efeito combinado | Duas variáveis podem alterar o mesmo parâmetro? Soma, multiplica ou prevalece a última? | Médio — regra de avaliação | Não (pode ser restrito a 1 efeito por parâmetro na 04.B) | Produto + Engenharia |
| **P-5** | Momento do versionamento | Versionar na 04.B (ficha imutável desde já) ou só na 04.C? | Alto — define migrations e UX | **Sim** | Produto + Engenharia |
| **P-6** | Precedência de setup | Setup só na etapa (recomendado) ou `setup_source` configurável? (§6.3) | Alto — risco de dupla contagem | **Sim** | Produto |
| **P-7** | Matriz de conversão de unidades | Quais fatores são obrigatórios (milheiro↔folha, resma↔folha, m²↔folha)? (§6.4) | Alto — sem isso o motor recusa calcular | **Sim** (campo de fator) | Produto + Engenharia |
| **P-8** | Reutilização de operação | Uma etapa pode referenciar operação de qualquer processo, ou só do processo escolhido? | Médio — afeta seleção no formulário e a mitigação da divergência A | Não | Produto |
| **P-9** | Benchmark | Fechar a lacuna de §12 com fontes citadas | Médio — não bloqueia técnica, bloqueia afirmação de mercado | Não | Produto |
| **P-10** | Documentação de produto desatualizada | `docs/PRODUCT_BRIEF.md` e `docs/DOMAIN_MODEL.md` ainda descrevem *facilities* e não o domínio gráfico (§2.2) | Médio — afeta onboarding e rastreabilidade documental, não o código | Não | Produto + Documentação |

**Recomendação de sequenciamento das pendências:**

1. **Antes de codar:** P-6, P-7, P-5 e P-1 (definem campos obrigatórios de migration).
2. **Durante a 04.B:** P-3 e P-4 (podem começar restritivas: 1 efeito por parâmetro, sem combinação).
3. **Depois da 04.B:** P-2 e P-8 (evolutivos, sem quebra de contrato).
4. **Paralelo, sem bloquear:** P-9 e P-10.

> Se P-1, P-5, P-6 ou P-7 não forem decididas, a 04.B **não deve começar** — implementar sem essas
> decisões reproduziria exatamente as divergências que a BASE-03 deixou em aberto. A recomendação
> registrada neste documento é a opção "segura por padrão" descrita em §6.3, §6.4 e §4.6; na ausência de
> decisão formal, a Engenharia deve adotar essas recomendações e registrar a premissa no relatório de
> entrega da 04.B.

### 13.6 Conclusão

**O que este documento entrega:**

1. **Estado atual verificado** do que existe e pode ser reaproveitado (itens de catálogo, materiais,
   recursos, operações) — com evidência arquivo:linha e sem suposição.
2. **Confirmação fundamentada de que ficha técnica e roteiro produtivo não existem** no produto.
3. **Definição funcional completa e proposta:** entidades, campos, regras de validação, versionamento,
   ciclo de vida, permissões, auditoria, contratos de API e experiência de uso.
4. **Decisão de modelagem central:** a ficha é o contrato de produção; a etapa é **autoritativa** para
   os parâmetros; a operação da BASE-03 é biblioteca/vocabulário — o que evita dupla contagem e mantém
   compatibilidade com o que já foi entregue.
5. **Seis divergências herdadas** (A–F) documentadas com impacto e encaminhamento; nenhuma resolvida por
   refatoração silenciosa de código existente.
6. **Escopo delimitado da 04.B**, com fronteira explícita para a 04.C e 10 pendências classificadas por
   capacidade de bloqueio.
7. **Lacuna de benchmark declarada** em vez de suprida por opinião (§12).

**O que este documento não faz (e não deveria fazer):** não cria código, migrations, modelos, rotas,
seeds, testes ou alterações de banco; não define fórmula final de custo; não afirma aderência a mercado;
não inicia a 04.B.

**Classificação da entrega:** **CONCLUÍDO** para o escopo de definição funcional (GRAF-BASE-04.A),
com as pendências P-1…P-10 registradas como entradas obrigatórias da etapa seguinte.

**Próximo passo (handoff):** Engenharia + Produto decidem P-1, P-5, P-6 e P-7 e então abrem a
**GRAF-BASE-04.B** usando §7 (modelo), §8 (regras transversais), §9 (contratos) e §13.4 (aceite) como
entrada de implementação. A numeração de seções deste relatório é estável e pode ser citada nos
relatórios de entrega seguintes.

---

*Documento de definição funcional — GRAF-BASE-04.A. Escopo: definição apenas. Nenhum artefato de
software foi criado ou modificado nesta etapa.*

