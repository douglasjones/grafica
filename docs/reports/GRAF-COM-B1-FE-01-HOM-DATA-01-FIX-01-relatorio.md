# GRAF-COM-B1-FE-01-HOM-DATA-01-FIX-01 — execução controlada do dado de catálogo (atributos e opções)

**Produto:** GPROS Gráfica · **Módulo:** Comercial (`GRAF-COM-B1`) · **Fase:** `HOM-DATA-01-FIX-01`
**Papel da fase:** executar a escrita que `HOM-DATA-01` deixou pronta e **não** executou (bloqueada por `D-1`…`D-4`)
**Base obrigatória:** `docs/reports/GRAF-COM-B1-FE-01-HOM-DATA-01-relatorio.md` §§2, 3, 5.4, 7 e 8
**Ambiente:** exclusivamente o Compose `gpros-grafica-dev` (containers `gpros_grafica_dev_*`), API em `http://127.0.0.1:8090`
**Banco:** `gpros_grafica_dev` (MySQL 8.0, container `gpros_grafica_dev_mysql`) — **uma única escrita de produto**, via API
**Executor:** Cline (skill `senior-fullstack-developer`) · **Data:** 17/11/2026

| Controle | Valor |
|---|---|
| Objetivo | Gravar no item **3** (`HML04B-DIG`, empresa 2) a árvore de características do vocabulário **V-2** |
| Decisões aplicadas | `D-1=a` · `D-2=sim` · `D-3=a` · `D-4=V-2` |
| Requisições de escrita | **1** — `PUT /api/v1/catalog/items/3`, sem repetição, sem retry automático |
| Resposta | **HTTP 200** (`curl` exit `0`) |
| Linhas de dado criadas | **5** — 2 `catalog_item_attributes` (ids **185**, **186**) + 3 `catalog_attribute_options` (ids **190**, **191**, **192**) |
| Linhas de auditoria criadas | **1** — `audit_log` id **1749**, `catalog_item.updated`, `origin = 'api'` |
| `UPDATE` em `catalog_items` | **0** — desvio medido **`DV-01`** (§10.1): `updated_at` **não** avançou |
| Arquivos de produto alterados | **0** |
| Arquivos criados | **1** (este relatório) |
| Migrations criadas / aplicadas | **0 / 0** — as **8** pendentes seguem pendentes |
| Permissões alteradas | **0** — grupo 2 com **20** concessões vivas, inalterado |
| Commit / push / deploy / build | **Nenhum** |
| Veredito | **APTO PARA FE-01-HOM-02** — com o desvio **`DV-01`** registrado para aceite (§10.1, pendência `FIX-01-P01`) |

## §0 — Leitura executiva (para o Gerente)

A `HOM-DATA-01` projetou o dado mínimo de catálogo, escreveu o payload e parou em **STOP** por quatro decisões
(`D-1`…`D-4`). As quatro foram respondidas (`D-1=a`, `D-2=sim`, `D-3=a`, `D-4=V-2`), e esta fase executou
**exatamente** o que estava autorizado — nem mais, nem menos:

1. **Uma** requisição de escrita: `PUT /api/v1/catalog/items/3` com o payload **V-2** do §5.4 da `HOM-DATA-01`,
   após `GET` de conferência campo a campo (8/8 campos idênticos ao persistido, mitigando a armadilha
   **`D-HD-02`** do `PUT` de substituição). Resposta **200** com `attributes_count: 2`.
2. **Cinco** linhas de dado criadas e **zero** duplicações: `Acabamento` (obrigatória, `single_select`, posição 1)
   com `Fosco` (pos. 1) e `Brilhante` (pos. 2); `Laminação` (opcional, `single_select`, posição 2) com
   `Soft Touch` (pos. 1). Todas com `company_id = 2` e `catalog_item_id = 3`.
3. **Um** evento de auditoria (`id 1749`) com `before` = árvore vazia e `after` = árvore criada; todos os campos
   comerciais idênticos entre `before` e `after`.
4. **Nada** mais mudou: a versão técnica ativa **35** (ficha 30) segue ativa e o rascunho **44** segue rascunho;
   os outros 4 itens, as 10 fichas, as 12 versões, as 20 concessões do grupo 2 e as 100 migrations estão como antes.

**O único desvio é favorável e está explicado:** `catalog_items.updated_at` da linha 3 **não** avançou. O payload
levou todos os campos do item **idênticos** ao persistido (exigência do §4 desta fase: “preservando exatamente os
campos atuais do item”), então o `save()` do Eloquent encontrou o model **sem atributo sujo** e retornou sem
executar `UPDATE` — comportamento do framework (Laravel **11.51.0**, `Model::save()`, linha **1156**), não erro de
produto. Consequência: a pegada real foi **menor** que a prevista no §7.1 da `HOM-DATA-01` (previa 1 `UPDATE`;
houve **0**). `updated_by` permaneceu `2`, que é o valor correto. Registrado como **`DV-01`** (§10.1) para aceite;
como esta fase autorizou **um único** `PUT`, carimbar o timestamp exigiria nova escrita — **não** improvisada.

O dado necessário aos 6 fluxos de `FE-01-HOM-02` está disponível (§5, §9) e a árvore já aparece em
`/api/v1/commercial/configurations/options`. **`FE-01-HOM-02` pode iniciar** — o que esta fase **não** fez foi
homologar funcionalmente nenhum fluxo.

---

## §1 — Objetivo, decisões e limites

### §1.1 Decisões aprovadas e como foram aplicadas

| ID | Decisão | Aplicação verificável nesta fase |
|---|---|---|
| `D-1` | **(a)** item **3** `HML04B-DIG`, empresa 2 | única linha de catálogo tocada; `catalog_items` 3 é o alvo do `PUT` |
| `D-2` | **sim** — autoriza atualizar o item existente, incluindo `updated_at` e auditoria | auditoria criada (`id 1749`); `updated_at` **não** avançou por ausência de campo sujo (**`DV-01`**) |
| `D-3` | **(a)** aceitar dado residual de homologação no DEV | **nenhuma** remoção executada; `assertOptionsNotReferenced` não foi acionada (não houve remoção) |
| `D-4` | **V-2** — `Acabamento` (`Fosco`, `Brilhante`) e `Laminação` (`Soft Touch`) | gravado literalmente como dado **fictício** de teste (§1.3) |

### §1.2 Limites cumpridos

Sem SQL de escrita · sem item/ficha/versão novo · sem migration · sem seeder · sem alteração de código · sem
remoção dos atributos criados · sem rollback ou limpeza automática · sem alteração de permissão · sem reinício de
container · sem commit/push/deploy · sem `frontend/`.

### §1.3 Natureza do vocabulário gravado

`Acabamento`/`Fosco`/`Brilhante`/`Laminação`/`Soft Touch` são, nesta fase, **exclusivamente dados fictícios de
teste** (`D-4 = V-2`). **Não** constituem vocabulário comercial oficial e **não** devem ser promovidos a catálogo
sem decisão do Gerente.

---

## §2 — Pré-verificações obrigatórias (todas antes da escrita)

| # | Verificação | Resultado medido |
|---|---|---|
| 1 | Projeto, container, banco, empresa e usuário autorizados | 7 containers `gpros_grafica_dev_*` **Up** (`nginx` `127.0.0.1:8090`, `mysql` **healthy**, `redis` **healthy**, backend, frontend, worker, scheduler); banco `gpros_grafica_dev`; **empresa 2** `GPROS Gráfica (Teste)`; **usuário 2** `admin@gpros-grafica.test` (grupo 2 `Administrador`) |
| 2 | `HEAD = 20e2c6b` e estado do Git | `git rev-parse --short HEAD` → **`20e2c6b`**; `git status --porcelain` → **278** entradas herdadas (75 em `backend/`+`frontend/`), nenhuma desta fase (§12) |
| 3 | Item 3 ativo, com **exatamente uma** versão técnica ativa | `catalog_items` 3 `status = active`; ficha **30** → versão **35 `active`** + versão **44 `draft`** ⇒ **1** ativa |
| 4 | `GET /api/v1/catalog/items/3` autenticado | **200**; `attributes_count = 0`; `attributes: []` |
| 5 | Comparação com o payload V-2 do §5.4 | **8/8 campos idênticos** (§2.1) |
| 6 | Ausência de atributos e opções no item 3 | `catalog_item_attributes` = **0** e `catalog_attribute_options` = **0** (globais e do item) |
| 7 | Contagens iniciais | atributos **0** · opções **0** · `audit_log` **158** (`MAX(id) = 1748`) · itens **5** · configurações **0** · versões **12** (**8** ativas) · migrations **100** |
| 8 | Backup local de `HOM-ENV-02` disponível | `/tmp/gpros-hom-env02/gpros_grafica_dev-pre-batch16-20261117-120044.sql`, **204.550 bytes**, SHA-256 `76d637cf586ed67d161e4c8a568107e70f6cc015ef9381859cee4cb530d751dd` — **idêntico** ao registrado no §3 daquele relatório |

Nenhuma divergência, nenhuma escrita concorrente, nenhum contrato incompatível ⇒ **sem STOP** nesta etapa.

### §2.1 Conferência campo a campo — `GET` contra o payload V-2 (§5.4 da `HOM-DATA-01`)

Comparação feita por `jq` entre a resposta do `GET /api/v1/catalog/items/3` e o arquivo de payload, imediatamente
antes do envio:

| Campo | Valor persistido (= enviado) | Igual |
|---|---|---|
| `catalog_category_id` | `1` | **sim** |
| `code` | `HML04B-DIG` | **sim** |
| `name` | `Cartao de visita 4/4 - impressao digital (04.B)` | **sim** |
| `description` | `Item de homologacao da SPEC GRAF-BASE-04.B.` | **sim** |
| `modality` | `standardized` | **sim** |
| `unit` | `thousand` | **sim** |
| `status` | `active` | **sim** |
| `notes` | `null` | **sim** |

`attributes` / `attributes_count` **não** entram na conferência de preservação: são exatamente o objeto da escrita
(`0` → `2`). É esta igualdade de 8/8 que neutraliza a armadilha **`D-HD-02`** (`PUT` de substituição apagando
`description`/`name`/`notes`).

---

## §3 — Escrita autorizada (uma única requisição)

### §3.1 Requisição executada

```
PUT http://127.0.0.1:8090/api/v1/catalog/items/3
Authorization: Bearer <token do usuário 2 — omitido>
Accept: application/json
Content-Type: application/json

<corpo abaixo>
```

Momento do envio: **`2026-11-17T15:28:44Z`** (12:28:44 no fuso local do container).

**Controle de disparo único:** um arquivo-sentinela (`PUT-SENT`) foi criado **antes** do `curl` e o comando estava
escrito para abortar se ele já existisse — portanto, uma segunda execução acidental do mesmo comando não reenviaria
o `PUT`. Não houve repetição, nem por timeout, nem por resposta inconclusiva.

### §3.2 Corpo enviado (idêntico ao §5.4 da `HOM-DATA-01`, V-2)

```json
{
  "catalog_category_id": 1,
  "code": "HML04B-DIG",
  "name": "Cartao de visita 4/4 - impressao digital (04.B)",
  "description": "Item de homologacao da SPEC GRAF-BASE-04.B.",
  "modality": "standardized",
  "unit": "thousand",
  "status": "active",
  "notes": null,
  "attributes": [
    { "name": "Acabamento", "is_required": true,  "value_type": "single_select", "options": ["Fosco", "Brilhante"] },
    { "name": "Laminação", "is_required": false, "value_type": "single_select", "options": ["Soft Touch"] }
  ]
}
```

Nenhum campo além dos listados foi enviado: descrição, nome, código, categoria, modalidade, unidade, status e
observações foram levados **exatamente** como estavam (§2.1).

### §3.3 Resultado da chamada

| Item | Valor |
|---|---|
| HTTP | **200** |
| `curl` exit | **0** (sem timeout, sem `--retry`) |
| `message` da resposta | `Item de catálogo atualizado com sucesso.` |
| `data.id` | `3` |
| `data.attributes_count` | **2** |
| `data.updated_at` na resposta | `2026-10-21T10:20:48-03:00` (**inalterado** — `DV-01`) |

---

## §4 — IDs criados (leitura direta do banco + resposta da API)

| # | Tabela | ID | `company_id` | Vínculo | Conteúdo | `is_required` | `value_type` | `position` | `created_at` / `updated_at` |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `catalog_item_attributes` | **185** | 2 | `catalog_item_id = 3` | `Acabamento` | **1 (true)** | `single_select` | **1** | `2026-11-17 12:28:44` |
| 2 | `catalog_item_attributes` | **186** | 2 | `catalog_item_id = 3` | `Laminação` | 0 (false) | `single_select` | **2** | `2026-11-17 12:28:44` |
| 3 | `catalog_attribute_options` | **190** | 2 | `catalog_item_attribute_id = 185` | `Fosco` | — | — | **1** | idem |
| 4 | `catalog_attribute_options` | **191** | 2 | `catalog_item_attribute_id = 185` | `Brilhante` | — | — | **2** | idem |
| 5 | `catalog_attribute_options` | **192** | 2 | `catalog_item_attribute_id = 186` | `Soft Touch` | — | — | **1** | idem |

Os IDs coincidem exatamente entre a resposta HTTP (`PUT`) e o banco — nenhuma divergência de apresentação.

---

## §5 — Verificações posteriores obrigatórias

| # | Verificação exigida | Resultado |
|---|---|---|
| 1 | Resposta HTTP 200 | **cumprido** — `200`, `curl` exit `0` (§3.3) |
| 2 | Exatamente 2 atributos e 3 opções vinculados ao item 3 | **cumprido** — `185`/`186` em `catalog_item_id = 3`; `190`/`191`/`192` nas duas características; nenhuma opção órfã (`LEFT JOIN` → **0**) |
| 3 | Tipos, obrigatoriedade, posições e valores corretos | **cumprido** — `single_select`/`single_select`; `is_required` `1`/`0`; posições `1`/`2` e `1`/`2`/`1`; valores `Fosco`, `Brilhante`, `Soft Touch` (§4) |
| 4 | Ausência de duplicações | **cumprido** — 2 atributos com **2** nomes distintos; 3 opções com **3** valores distintos; o serviço recusaria nome repetido (`característica técnica repetida`) |
| 5 | Campos comerciais originais preservados | **cumprido** — `code`, `name`, `description`, `modality`, `unit`, `status`, `notes`, `catalog_category_id` idênticos ao `GET` anterior; confirmado também no `before`/`after` da auditoria (§7) |
| 6 | `updated_at` atualizado e `updated_by` correto | **parcial** — `updated_by = 2` (valor que já era `2` para todos os itens, logo também inalterado); `updated_at` **permaneceu** `2026-10-21 10:20:48`. Desvio **`DV-01`** (§10.1), com causa raiz verificada no framework |
| 7 | Um evento `catalog_item.updated` no `audit_log` | **cumprido** — exatamente **1** novo (`id 1749`); `audit_log` 158 → **159**; eventos `catalog_item%` 1 → **2** |
| 8 | Versão técnica ativa 35 preservada | **cumprido** — `technical_sheet_versions` 35 segue `active`, 44 segue `draft`; `technical_sheet_versions` 12 / **8** ativas antes **e** depois |
| 9 | Nenhuma configuração comercial criada | **cumprido** — `quote_item_configurations` **0** e `quote_item_configuration_choices` **0** |
| 10 | Nenhum outro item alterado | **cumprido** — `catalog_items` 1/4/5/6 com `updated_at` inalterado (`1`: `2026-10-20 12:23:47`; `4`, `5`, `6`: `2026-10-21 10:20:48`); total de itens **5** antes e depois |

---

## §6 — Contagens antes / depois

| Objeto | Antes | Depois | Δ |
|---|---|---|---|
| `catalog_item_attributes` | 0 | **2** | **+2** (esperado) |
| `catalog_attribute_options` | 0 | **3** | **+3** (esperado) |
| `audit_log` | 158 (`MAX(id) 1748`) | **159** (`MAX(id) 1749`) | **+1** (esperado) |
| `catalog_items` | 5 | **5** | 0 |
| `catalog_categories` | 1 | **1** | 0 |
| `quote_item_configurations` | 0 | **0** | 0 |
| `quote_item_configuration_choices` | 0 | **0** | 0 |
| `technical_sheets` | 10 | **10** | 0 |
| `technical_sheet_versions` | 12 (**8** ativas) | **12** (**8** ativas) | 0 |
| `modules` | 24 | **24** | 0 |
| `group_module_permissions` (grupo 2, vivas) | 20 | **20** | 0 |
| `migrations` | 100 | **100** | 0 |

A pegada realizada (2 `INSERT` de atributo + 3 `INSERT` de opção + 1 `INSERT` de auditoria + **0** `UPDATE`) é
**menor** que a prevista no §7.1 da `HOM-DATA-01`, que projetava os mesmos 5 `INSERT` de dado e 1 de auditoria
**mais 1 `UPDATE`** em `catalog_items`; esse `UPDATE` **não** ocorreu — é exatamente o desvio **`DV-01`** (§10.1).

---

## §7 — Auditoria

Uma linha em `audit_log` (**a única criada** nesta fase):

| Coluna | Valor |
|---|---|
| `id` | **1749** |
| `company_id` | **2** |
| `user_id` | **2** (`admin@gpros-grafica.test`) |
| `action` | **`catalog_item.updated`** |
| `entity` | `catalog_item` |
| `entity_id` | **3** |
| `origin` | **`api`** (convenção `AuditLogService::ORIGIN_API`, GRAF-COM-B0.1) |
| `created_at` | `2026-11-17 12:28:44` |

`before_json` (estado anterior, árvore vazia) e `after_json` (estado posterior, árvore criada):

```json
before: {"id": 3, "code": "HML04B-DIG", "name": "Cartao de visita 4/4 - impressao digital (04.B)",
         "unit": "thousand", "notes": null, "status": "active", "modality": "standardized",
         "attributes": [], "description": "Item de homologacao da SPEC GRAF-BASE-04.B.",
         "catalog_category": "teste", "catalog_category_id": 1}

after:  {"id": 3, "code": "HML04B-DIG", "name": "Cartao de visita 4/4 - impressao digital (04.B)",
         "unit": "thousand", "notes": null, "status": "active", "modality": "standardized",
         "attributes": [
           {"name": "Acabamento", "options": ["Fosco", "Brilhante"], "value_type": "single_select", "is_required": true},
           {"name": "Laminação", "options": ["Soft Touch"], "value_type": "single_select", "is_required": false}],
         "description": "Item de homologacao da SPEC GRAF-BASE-04.B.",
         "catalog_category": "teste", "catalog_category_id": 1}
```

A comparação `before` × `after` é a prova documental do escopo: **só** `attributes` mudou; todos os demais campos
(`code`, `name`, `description`, `modality`, `unit`, `status`, `notes`, `catalog_category_id`, `catalog_category`)
são iguais.

---

## §8 — Integridade e versão técnica

| Verificação | Resultado |
|---|---|
| Codificação UTF-8 dos nomes e valores | **íntegra** — `Laminação` lido como `4C616D696E61C3A7C3A36F` (`ç`/`ã` em UTF-8). O `Lamina??o` que aparece em consulta sem `--default-character-set` é apenas charset do cliente `mysql`, **não** corrupção |
| Isolamento por empresa | `company_id = 2` nos 2 atributos e nas 3 opções; nenhuma linha de outra empresa |
| Órfãos / integridade referencial | `LEFT JOIN` opção→atributo → **0** órfãos |
| Duplicações | 2 atributos / **2** nomes distintos; 3 opções / **3** valores distintos |
| Versão técnica ativa **35** | **preservada** — `technical_sheet_versions(id=35, sheet=30, status=active)`; rascunho `44` segue `draft` |
| Vínculo ficha → item | `technical_sheets(30).catalog_item_id = 3`, inalterado |
| Configurações comerciais | **0** (`quote_item_configurations` e `quote_item_configuration_choices`) |
| Itens / fichas / versões | 5 / 10 / 12 (8 ativas) — **inalterados** |
| Permissões e módulos | 20 concessões vivas do grupo 2 e 24 módulos — **inalterados** |
| Migrations | **100** aplicadas (8 pendentes) — **inalterado**; nenhuma criada, nenhuma aplicada |
| Removibilidade do dado criado | **ainda bloqueada** — `SELECT COUNT(*) FROM item_cost_effect_rule_options` → `ERROR 1146 (42S02)`: a tabela continua ausente, então a reversão por API segue retornando `500` (`D-HD-01`, aceito por `D-3=a`, pendência `FIX-01-P02`) |

---

## §9 — Leitura `/api/v1/commercial/configurations/options`

`GET /api/v1/commercial/configurations/options` (autenticado, usuário 2) → **HTTP 200**.

| Item (`data.items`) | `active_versions_count` | `technical_sheet` | `attributes` |
|---|---|---|---|
| **3** `HML04B-DIG` | **1** | ficha `30`, `version_id` **35**, `version_status` `active`, `base_quantity` `1.0000`, `base_unit` `thousand` | **2** — `Acabamento` (obrigatória; `Fosco`, `Brilhante`) e `Laminação` (opcional; `Soft Touch`) |
| 5 `HML04B-LUM` | 1 | ficha `32`, `version_id` 37, `active` | `[]` |
| 6 `HML04B-ADE` | 2 | `null` | `[]` |
| 4 `HML04B-ACM` | 4 | `null` | `[]` |

A árvore **está disponível ao workspace** de configuração, com `id` de atributo e de opção — exatamente o que os
fluxos 3, 4 e 5 de `FE-01-HOM-02` consomem em `choices[]`.

> Esta leitura **não** constitui homologação funcional: nenhum `POST`/`PUT` de configuração foi executado e nenhuma
> validação de `configuration.*` foi provada.

---

## §10 — Desvios

### §10.1 `DV-01` — `catalog_items.updated_at` **não** avançou

| Aspecto | Descrição |
|---|---|
| Esperado (§5.6 desta fase e §7.1 da `HOM-DATA-01`) | `updated_at` = instante do `PUT`, `updated_by = 2`, com 1 `UPDATE` na linha 3 |
| Medido | `updated_at` = `2026-10-21 10:20:48` (inalterado); `updated_by = 2` (valor preexistente, também inalterado); **nenhum `UPDATE`** na linha 3 |
| Impacto funcional | **nenhum** — o dado criado e a auditoria estão corretos; versão técnica, demais campos e demais itens intactos |
| Natureza | comportamento do framework, **não** defeito de produto |
| Causa raiz verificada | `CatalogItemService::update()` faz `fill([...])->save()` com **os mesmos valores** já persistidos (exigência de preservação dos campos); o Eloquent `Model::save()` (Laravel **11.51.0**, `Model.php`, linha **1156**) executa `$this->isDirty() ? $this->performUpdate($query) : true` — sem atributo sujo, `performUpdate()` **não** roda, logo `updateTimestamps()` **não** roda e nenhum `UPDATE` é emitido |
| Evidência | linha 3 com `updated_at`/`updated_by` inalterados; `audit_log` 1749 com `before`/`after`; 5 `INSERT` presentes e nenhum `UPDATE` no resultado |
| Ação tomada | **nenhuma** — a fase autorizou **um único** `PUT`; refazer a requisição só para carimbar timestamp seria repetição não autorizada |
| Encaminhamento | `FIX-01-P01` (aceite do Gerente). Se o carimbo for **obrigatório**, exige **nova autorização de escrita** (alterar um campo do item de forma reversível, por exemplo), ou a aceitação explícita de que o contrato não carimba quando nada muda |

### §10.2 `DV-02` — formato do envelope de `/configurations/options`

A resposta é `{"data": {"items": [...]}}` (objeto), não array direto em `data`: uma leitura com `.data | length`
retorna `1` e pode ser confundida com “um item só”. O conteúdo real são **4** itens. Nada a corrigir — é a forma
atual do contrato.

### §10.3 Sem outros desvios

Não houve: resposta divergente (HTTP **200** com `attributes_count: 2`), alteração inesperada de campos do item,
inconsistência de empresa ou de versão, falha de integridade, criação parcial ou duplicada, necessidade de corrigir
código, nem ausência de evidência.

---

## §11 — Pendências

| ID | Pendência | Situação / encaminhamento |
|---|---|---|
| **`FIX-01-P01`** | **`DV-01`** — `updated_at` de `catalog_items` 3 não avançou | **aberta (aceite)**. Nenhuma ação tomada por restrição de escrita única. Se o carimbo for requisito contratual, emitir autorização de uma nova escrita; caso contrário, registrar que o `PUT` sem alteração de campo não carimba |
| **`FIX-01-P02`** | **`D-HD-01`** — dado criado não é removível por API | **aberta (estrutural)**: `item_cost_effect_rule_options` segue ausente (`ERROR 1146`), então remover atributo/opção continua retornando `500`. O residual no DEV está aceito por `D-3=a` |
| **`FIX-01-P03`** | `FE-01-HOM-02` pode iniciar | **liberada** — o dado dos 6 fluxos existe (§5, §9). Nenhum fluxo foi homologado nesta fase |
| **`FIX-01-P04`** | `syncAttributes`/`syncOptions` sem teste automatizado | **aberta** — esta fase executou o **primeiro** `PUT` real do caminho e registra o comportamento medido; teste de feature do `PUT` de atributos segue inexistente |
| **`FIX-01-P05`** | Vocabulário fictício no DEV | **aberta** — `Acabamento`/`Laminação` não devem ser promovidos a catálogo oficial; remoção depende de `FIX-01-P02` |
| **`FIX-01-P06`** | *Working tree* com **279** entradas não commitadas | **aberta** — separar o commit; esta fase contribui com **1** arquivo (§12) |

---

## §12 — Estado do Git

| Verificação | Resultado |
|---|---|
| `HEAD` | **`20e2c6b`** (inalterado) |
| `git status --porcelain` (total) | **279** → 278 herdadas + **1** desta fase |
| Entradas em `backend/` + `frontend/` | **75** (**34 `M`** + **41 `??`**) — **idênticas** às capturadas na pré-verificação (nenhuma alteração de código nesta fase) |
| Arquivo desta fase | `?? docs/reports/GRAF-COM-B1-FE-01-HOM-DATA-01-FIX-01-relatorio.md` |
| Arquivos rastreados tocados nesta fase | **0** — `git diff` não registra nenhuma alteração desta fase; as **35** entradas de `M` em `git diff --stat` são herdadas de fases anteriores |
| Commit / push / deploy / build | **nenhum** |

---

## §13 — Consumo (tokens, requisições, custo)

Não há medidor de tokens/custo disponível nesta sessão — a métrica **não** é inventada. O que é verificável:

| Recurso | Quantidade |
|---|---|
| Chamadas HTTP à API | **5**: `POST /auth/login`, `GET /catalog/items/3` (antes), **`PUT /catalog/items/3`**, `GET /catalog/items/3` (depois), `GET /commercial/configurations/options` |
| Escritas de produto | **1** (`PUT`) |
| Consultas SQL | **~24**, todas `SELECT`/`SHOW` somente-leitura |
| Inspeções de container | verificação de 7 containers; leitura de `Model.php` do framework (causa raiz `DV-01`) |
| Arquivos de repositório criados | **1** (este relatório) |
| Arquivos de repositório alterados | **0** |
| Artefatos temporários | 7 em `/tmp/gpros-hom-data01-fix01/` (§Anexo A) |

**Limitação declarada:** o consumo exato de tokens e o custo monetário **não** são mensuráveis aqui.

---

## §14 — Declarações finais

1. Foi executada **exatamente uma** requisição de escrita: `PUT /api/v1/catalog/items/3`, **HTTP 200**, sem retry.
2. Foram criadas **exatamente** as linhas previstas: 2 atributos (185, 186) e 3 opções (190, 191, 192), com
   `company_id = 2` e `catalog_item_id = 3`.
3. Os campos comerciais do item foram **integralmente preservados** (confirmado no `GET`, no banco e no
   `before`/`after` da auditoria).
4. A versão técnica ativa **35** (ficha 30) foi **preservada**; o rascunho **44** segue rascunho.
5. **Nenhuma** configuração comercial foi criada; **nenhum** outro item, ficha, versão, permissão, módulo ou
   migration foi alterado.
6. A auditoria registrou **um** evento `catalog_item.updated` (`id 1749`), com usuário 2, empresa 2 e
   `origin = 'api'`.
7. O único desvio de resultado é **`DV-01`** (`updated_at` não avançou), com causa raiz verificada no framework e
   **nenhum** impacto funcional.
8. Nenhum arquivo de código, migration, seeder, configuração ou `frontend/` foi tocado; nenhum build ou suíte foi
   executado (nada executável mudou nesta fase).
9. O token de acesso usado foi **removido** ao fim da fase; nenhum arquivo de artefato contém credencial.
10. **Sem** commit, push ou deploy. **`FE-01-HOM-02`, `B2`, `E07` e `E08` não foram iniciados.**

**Veredito: `APTO PARA FE-01-HOM-02`** — com **`DV-01`** registrado para aceite (`FIX-01-P01`).

---

## Anexo A — Artefatos da fase

Pasta `/tmp/gpros-hom-data01-fix01/` (**nenhum** artefato contém credencial; o `token` foi removido ao fim):

| Arquivo | Conteúdo |
|---|---|
| `PUT-SENT` | sentinela de disparo único, criada antes do `curl` (garante que o `PUT` não seria reenviado) |
| `put-sent-at.txt` | instante do envio (`2026-11-17T15:28:44Z`) |
| `put-item3-v2.json` | corpo exato enviado (§3.2) |
| `put-item3-response.json` | resposta HTTP 200 completa |
| `item3-before.json` | `GET /catalog/items/3` antes da escrita (`attributes: []`) |
| `item3-after.json` | `GET /catalog/items/3` depois da escrita (`attributes_count: 2`) |
| `config-options.json` | resposta de `GET /commercial/configurations/options` (§9) |
| ~~`token`~~ | **removido** após a última chamada autenticada |

Esses arquivos são temporários (fora do repositório) e **não** são versionados; as medições relevantes estão
transcritas neste relatório.

---

## Anexo B — Caminho de código percorrido e ferramentas

| Camada | Símbolo / arquivo (backend) | Papel nesta fase |
|---|---|---|
| Rota | `PUT /api/v1/catalog/items/{id}` (`Routes/api.php`) | endpoint chamado |
| Validação | `UpdateCatalogItemRequest` | aceitou o corpo V-2 sem erro |
| Controller | `CatalogItemController::update` (linha **90**) | orquestrou a atualização e a resposta 200 |
| Serviço | `CatalogItemService::update` (linha **146**) | `fill()`+`save()` do item (sem campo sujo ⇒ `DV-01`) |
| Serviço | `CatalogItemService::syncAttributes` (linha **387**) | criou/preservou os 2 atributos |
| Serviço | `CatalogItemService::syncOptions` (linha **478**) | criou/preservou as 3 opções |
| Auditoria | `AuditLogService` (`action = catalog_item.updated`, `origin = api`) | gravou `audit_log` 1749 |
| Framework | `Illuminate\Database\Eloquent\Model::save()` (Laravel 11.51.0, linha **1156**) | explica a ausência de `UPDATE` (`DV-01`) |

**Ferramentas utilizadas:**

- **CodeGraph** — `codegraph_explore` sobre `CatalogItemController`, `CatalogItemService` (incluindo
  `syncAttributes`/`syncOptions`) e `CatalogItem`, na descoberta desta fase e da `HOM-DATA-01`; a ausência de teste
  que cobrisse o `PUT` de atributos (`FIX-01-P04`) foi confirmada por essa via.
- **Leitura direta / busca** — complemento para trechos não indexados (`UpdateCatalogItemRequest`, linhas exatas dos
  métodos, `Model.php` do vendor) e para as consultas de medição.
- **MySQL via `docker exec`** — apenas `SELECT`/`SHOW`; a única escrita foi o `PUT` da API.
- **Skill** `senior-fullstack-developer` — conduziu o protocolo de execução controlada.

---

## Anexo C — Resumo de uma linha

`PUT` único no item 3 → **200**, 2 atributos (185, 186) + 3 opções (190, 191, 192), 1 evento de auditoria (1749),
campos e versão ativa 35 preservados, `updated_at` não avançou por ausência de campo sujo (**`DV-01`**) ⇒
**APTO PARA FE-01-HOM-02**.
