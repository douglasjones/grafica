# GRAF-COM-B1 · F3-CF-02B — SERVIÇO DE CONFIGURAÇÃO COMERCIAL DO ITEM (NÚCLEO DE DOMÍNIO)

**Relatório de execução — serviço implementado, desbloqueado pela ARQ-02 R4, com 18 testes de domínio**

| Campo | Valor |
|---|---|
| Documento | `docs/reports/GRAF-COM-B1-F3-CF-02B-relatorio.md` |
| SPEC de origem | **`GRAF-COM-B1-F3-CF-02B`** — núcleo de domínio das configurações de item comercial |
| Arquitetura vinculante | `docs/reports/GRAF-COM-B1-ARQ-02.md`, **R4** (§5.3, §5.5, §8.1, §8.2, §8.4, §8.6, §11.1, §11.2, §11.3, §13.2) |
| Antecessor | `docs/reports/GRAF-COM-B1-F3-CF-02-relatorio.md` (**R0**, veredito STOP — impedimento **F3-CF-02-P02**, resolvido pela **R4**/`I-18`) |
| Fase | **F3-CF** (configuração do item) — distinta de **F3-SC** (segurança/provisionamento) |
| Revisão | **R0** (primeira emissão) |
| Data | 2026-11-05 |
| Produto | GPROS Gráfica |
| Skill aplicada | `senior-fullstack-developer` |
| Natureza da entrega | **código de domínio + testes** — 4 arquivos PHP criados (§3) |
| Controllers / rotas / requests / presenters / `frontend/` | **nenhum** (§3.2) |
| Migrations / seeders / dependências / build / deploy / commit / push | **nenhum** (§9) |
| Testes executados | **18 testes / 416 asserções** direcionados + suíte oficial completa (§6) |
| Controles negativos | **7/7** provados, com restauração byte a byte (§7) |
| Veredito | **F3-CF-02B IMPLEMENTADA — AGUARDANDO HOMOLOGAÇÃO** (§10) |

---

## 0. Controle de leitura

### 0.1 Fontes consultadas

| # | Fonte | Revisão / papel | Uso nesta rodada |
|---|---|---|---|
| 1 | `docs/reports/GRAF-COM-B1-ARQ-02.md` | **R4** vigente | §5.3 (versão ativa), §5.5 (contrato de escrita), §8.1/§8.2 (camadas e códigos), §8.4 (não vazar tenant), §8.6 (isolamento), §11.1 (catálogo de **16** códigos L2), §11.2 (códigos herdados intocáveis), §11.3 (envelope), §13.2 |
| 2 | `docs/reports/GRAF-COM-B1-F3-CF-02-relatorio.md` | R0 — STOP anterior | 16 casos de teste planejados (§8.2 do relatório) e pendências `F3-CF-02-P0n` recebidas |
| 3 | Models **F2** (`QuoteItemConfiguration`, `QuoteItemConfigurationChoice`, `CatalogItem`, `CatalogItemAttribute`, `CatalogAttributeOption`) | persistência pronta | campos, casts decimais, escopo `forCompany`, `TracksUserAudit` |
| 4 | Migrations **F2** `2026_11_05_120000` / `2026_11_05_120100` | schema aplicado | nulabilidade, FKs, unicidade — **nenhuma migration nova** |
| 5 | `TechnicalSheetVersion` + guards `active_guard`/`draft_guard` | fichas | condição de **0**, **1** e **2+** versões ativas |
| 6 | `App\Support\Models\TracksUserAudit` (`app/Support/Models/TracksUserAudit.php`) | transversal | motivo do `actingAs` nos cenários de `updated_by` |
| 7 | `AGENTS.md` | vigente | CodeGraph primeiro, migrations em `migrations-core`, pt-BR, sem commit |
| 8 | **CodeGraph** (`codegraph_explore`) | índice do repositório | confirmação de que **não** existia serviço nem teste para `QuoteItemConfiguration` antes desta rodada (herdado da leitura de F3-CF-02 §0.1 item 8); leitura final por `read_files` |

### 0.2 Marcadores

| Marcador | Significado |
|---|---|
| **[FATO]** | verificado nesta rodada, com arquivo:linha |
| **[INFERÊNCIA]** | dedução a partir de fato verificado |
| **[RECOMENDAÇÃO]** | proposta da Engenharia, sujeita a decisão do Gerente |
| **D-B1-0n** | decisão aprovada da ARQ-02 |
| **F3-CF-02B-Pnn** | pendência registrada nesta entrega (§9) |

### 0.3 Ferramentas de análise

| Ferramenta | Uso |
|---|---|
| **CodeGraph** (`codegraph_explore`) | consulta inicial do índice para `ItemConfigurationService`, `QuoteItemConfiguration`, `ItemCostCodes` (herdado da fase anterior: 0 símbolos, "no covering tests found") |
| Leitura direta | ARQ-02 §5.3/§5.5/§8/§11/§13, `ItemConfigurationService` integral, models F2, `TracksUserAudit`, migrations F2 |
| `grep` / `find` | varredura de `configuration.*` no serviço (9 sítios de emissão), contagem de constantes do catálogo (**16**) |
| `php -l` | lint dos 4 arquivos PHP (§6.3) |
| `phpunit` (container `gpros-grafica-runtime:local`, banco exclusivo de testes) | 18 testes direcionados + suíte oficial (`unit`/`feature`/`full`) |
| `git status --porcelain` | estado do working tree antes/depois (§9) |

---

## 1. Objetivo e método

**Objetivo declarado:** implementar **somente** o núcleo de domínio das configurações comerciais de item — `create`, `find`, `paginate`, `update`, `archive` — com códigos de erro de L2 no catálogo único, reutilizando a persistência de F2 e cobrindo os 16 casos de teste planejados no relatório anterior, **sem** controller, rota, request, presenter, `frontend/`, migration ou seeder.

**Desbloqueio:** o STOP do relatório `F3-CF-02` R0 tinha uma única causa — a ausência, no catálogo aprovado, de código para *item com duas ou mais fichas com versão ativa* (`F3-CF-02-P02`). A **ARQ-02 R4** (SPEC `GRAF-COM-B1-F3-CF-02A`) resolveu a decisão **Q1-A**: código aditivo `configuration.item_multiple_active_versions` (**422**, L2), ancorado em `errors.catalog_item_id`, **sem** seleção automática de versão (`I-18`…`I-20`, `:1540`, `:1797`). Com essa linha publicada em §8.2 (linha 16) e §11.1, o serviço passou a ser implementável **sem ampliar unilateralmente o vocabulário público**.

**Método:** (1) implementar o catálogo único `ItemCostCodes` a partir da tabela §11.1; (2) a exceção de domínio no envelope §11.3; (3) o serviço, em transação, com isolamento por empresa em **todas** as portas; (4) 18 testes de domínio (17 de comportamento + 1 de contrato do catálogo), chamando o serviço **direto**, porque não há HTTP nesta fase; (5) controles negativos por mutação do serviço.

---

## 2. Decisões aplicadas

| Origem | Decisão | Como aparece no código |
|---|---|---|
| **Q1-A** (ARQ-02 R4 / `I-18`) | ambiguidade de versão ativa tem código próprio | `ItemCostCodes::ITEM_MULTIPLE_ACTIVE_VERSIONS`, 422, `errors.catalog_item_id` (`ItemConfigurationService.php:384-395`) |
| **Q1-B** | *não* adotada — não há 422 "sem código" para ambiguidade | — |
| **P12 / `I-19`** | nenhuma seleção automática de versão | `resolveActiveVersion`: 0 → `item_without_active_version`; 1 → derivada; 2+ → `item_multiple_active_versions` |
| **D-B1-08** | medida em `decimal(10,4)`, sem `float` | `measure()` valida com regex + `bccomp` e normaliza com `bcadd(..., 4)`; 5 casas, `float`, zero, negativa e vazio são recusados (`:648-667`) |
| **D-B1-09** | `PUT` não troca item nem a versão pinada | `update()` só escreve `width_m`/`height_m`/`choices`/`updated_by` (`:241-265`) |
| **§5.5** | `choices` é substituição integral **quando presente** | `array_key_exists('choices', $data)` → `delete()` + reinserção dentro da transação (`:251-265`) |
| **§8.2 linha 9** | configuração vinculada a orçamento é imutável | `assertNotLocked()` → `409 configuration.locked` (`:728-737`) |
| **§8.6** | outra empresa ≡ inexistente | `forCompany()` em `find`/`paginate`; `resolveItem()` em `create`/`update`; nenhuma porta aceita `company_id` do cliente |
| **§8.4** | não vazar dado do outro tenant | as duas recusas devolvem **a mesma** mensagem; o teste compara `errors()` das duas |
| **P-08** | `company_id`/`status`/`linked_to_quote_item` do payload ignorados | `create()` monta o array de escrita explicitamente |
| **§11.2** | códigos herdados não são renomeados nem reemitidos | nenhuma referência a `version.not_active`, `material.zero_cost`, `stage.resource_zero_cost`, R-16 ou `cost.blocked` no serviço |

**[INFERÊNCIA]** O catálogo `ItemCostCodes` nasce com as **16** linhas de §11.1 — inclusive as sete que só o `CostRuleValidator` (F4) emitirá (`measure_missing` e as seis `rule_*`). É decisão de coesão: §11.1 manda "uma classe, sem strings soltas" (`:1791`), então abrir a classe duas vezes criaria risco de variante de nome. A fronteira de fase é garantida por teste, não por omissão (§5, cenário 18).

---

## 3. Arquivos criados

### 3.1 Código e testes

| # | Arquivo | Linhas | Papel |
|---|---|---|---|
| 1 | `backend/app/Modules/Commercial/Support/ItemCostCodes.php` | 214 | catálogo único dos 16 códigos de L2 (§11.1): constantes, `STATUSES`, `MESSAGES`, `REQUIRED_PARAMETERS`, `codes()`, `status()`, `message()` |
| 2 | `backend/app/Modules/Commercial/Support/ItemConfigurationException.php` | 88 | falha de domínio no envelope §11.3 — herda `ValidationException`, acrescenta `code` aditivo e o status 404/409/422 de §11.1 via `render()` |
| 3 | `backend/app/Modules/Commercial/Services/ItemConfigurationService.php` | 746 | núcleo de domínio: `create`, `find`, `paginate`, `update`, `archive` + resolução de item/versão/escolhas, medidas, auditoria |
| 4 | `backend/tests/Feature/ItemConfigurationServiceTest.php` | 1.462 | **18 testes / 416 asserções** (§5), com fixture própria de empresa/usuário/catálogo/ficha |

### 3.2 O que **não** foi criado (limite de fase)

| Não criado | Motivo |
|---|---|
| Controller, rota, `*Request`, presenter, resource | fase de controllers (`CB1-08`…`CB1-15`) — o serviço é chamado direto pelo teste |
| `frontend/` (tela, service TypeScript, tipos) | fora do escopo de F3-CF |
| Migration, alteração de schema | a persistência veio pronta de **F2**; `origin` da auditoria já existia |
| Seeder, permissão, `GroupModulePermission` | F3-SC já entregou o provisionamento; o módulo não muda |
| `CostRuleValidator`, regras de custo, `ready` | **F4**; aqui `draft → archived` é a única transição |
| Dependência nova (`composer.json`/`package.json`) | nada foi necessário |
| Commit, push, deploy, build | vedados nesta rodada (§9) |

---

## 4. Contrato implementado

### 4.1 Portas públicas

| Porta | Assinatura | Efeito | Falhas |
|---|---|---|---|
| `create` | `(int $companyId, array $data, ?int $userId, Request $request)` | transação: item **ativo** da empresa → versão ativa resolvida no servidor → medidas → escolhas → `draft` → auditoria `created` | `404 item_not_found`; `422` `item_without_active_version`, `item_multiple_active_versions`, `required_choice_missing`, `choice_type_mismatch`, `choice_foreign_option`, `choice_foreign_attribute`; `422` **sem** `code` para item inativo, medida inválida e escolha duplicada |
| `find` | `(int $companyId, int $id)` | leitura com as relações (`RELATIONS`); empresa alheia ≡ inexistente | `404 configuration.not_found` |
| `paginate` | `(int $companyId, array $filters = [])` | filtros `catalog_item_id` e `status`; `per_page` com *clamp* `[1, 100]`; ordem `created_at desc, id desc`; `withQueryString()` | — (lista vazia é resposta válida) |
| `update` | `(int $companyId, int $id, array $data, ?int $userId, Request $request)` | transação: `width_m`/`height_m` só quando presentes; `choices` substituídas **integralmente** quando presentes; auditoria `updated` com `before`/`after` | `404 not_found`; `409 locked`; `422` **sem** `code` fora de `draft`; os mesmos `422` de escolha/medida da criação |
| `archive` | `(int $companyId, int $id, ?int $userId, Request $request)` | transação: `draft → archived`, `archived_at = now()`, auditoria `archived`; **terminal**, sem reabertura | `404 not_found`; `409 locked`; `422` **sem** `code` fora de `draft` |

**[FATO]** `update` e `archive` compartilham os dois guards na **mesma ordem** — `assertNotLocked` → `assertDraft` (`ItemConfigurationService.php:234-235` e `:301-302`): configuração vinculada a orçamento responde **409** mesmo que também esteja fora de `draft`, porque a trava de negócio precede a de estado.

### 4.2 Códigos efetivamente emitidos nesta fase (9 dos 16)

| Código | HTTP | Campo ancorado em `errors` | Sítio |
|---|---|---|---|
| `configuration.item_not_found` | 404 | `catalog_item_id` | `resolveItem` |
| `configuration.item_without_active_version` | 422 | `catalog_item_id` | `resolveActiveVersion` (0 fichas ativas) |
| `configuration.item_multiple_active_versions` | 422 | `catalog_item_id` | `resolveActiveVersion` (2+) — linha **16** da R4 |
| `configuration.required_choice_missing` | 422 | `choices` | `resolveChoices` |
| `configuration.choice_type_mismatch` | 422 | `choices.{i}.*` | `choiceRow` / `typeMismatch` |
| `configuration.choice_foreign_option` | 422 | `choices.{i}.option_id` | `choiceRow` |
| `configuration.choice_foreign_attribute` | 422 | `choices.{i}.catalog_item_attribute_id` | `resolveChoices` |
| `configuration.not_found` | 404 | `id` | `find` |
| `configuration.locked` | 409 | `linked_to_quote_item` | `assertNotLocked` |

**[FATO]** Restam **7** códigos no catálogo sem emissor nesta fase — `measure_missing` e as seis `rule_*` — reservados ao `CostRuleValidator` (**F4**). O cenário 18 trava essa fronteira lendo o código-fonte do serviço (§5).

### 4.3 Falhas **sem** `code` no envelope (422 *puro*)

| Situação | Por que não tem código |
|---|---|
| item inativo na criação (§5.3) | §8.2 não abriu linha no catálogo para "item inativo"; criar um código aqui seria ampliar o vocabulário público por conta própria |
| medida ausente, não numérica, com mais de 4 casas, zero ou negativa (`D-B1-08`) | idem — `measure_missing` é de **regra de custo** (F4), não de entrada |
| configuração fora de `draft` no `update`/`archive` | é transição de estado, não erro do catálogo de L2 |
| escolha duplicada para o mesmo atributo | §8.2 trata duplicidade como erro de payload (§8.1 camada 1), não de coerência |

**[RECOMENDAÇÃO]** Registrado como **F3-CF-02B-P02** (§9): se a homologação exigir `code` também nesses quatro casos, a **R5** da ARQ-02 precisa abrir as linhas — não é decisão da Engenharia.


### 4.4 Auditoria

| Evento | Constante | Payload |
|---|---|---|
| criação | `AUDIT_CREATED = 'quote_item_configuration.created'` | `auditPayload()` — empresa, item, versão pinada, status, medidas e escolhas ordenadas por atributo |
| atualização | `AUDIT_UPDATED = 'quote_item_configuration.updated'` | `before` + `after` (mesmo `auditPayload`) |
| arquivamento | `AUDIT_ARCHIVED = 'quote_item_configuration.archived'` | idem |

**[FATO]** Todas as chamadas usam a assinatura de 8 argumentos de `AuditLogService::log` — herdam `origin = 'api'` de **B0.1** sem alteração de contrato.

### 4.5 Invariantes de isolamento e coerência

| Invariante | Como é garantida |
|---|---|
| nenhuma consulta sem `company_id` | `forCompany()` em `find`/`paginate`; `where('company_id', …)` explícito em recarga, opções, escolhas e na remoção de escolhas do `update` |
| item de outra empresa é 404, não 422 | `resolveItem` consulta com `company_id` e devolve `item_not_found` |
| opção de outro atributo é 422 nomeado | `optionsByAttribute` carrega **somente** opções dos atributos do item, em **uma** consulta (`whereIn`), e `choiceRow` recusa id fora do mapa |
| exatamente uma coluna de valor por escolha | `choiceRow` preenche `value_text` **ou** `value_number` **ou** `catalog_attribute_option_id` **ou** `value_boolean` conforme `value_type`; o schema não tem `CHECK` (NUL-06) |
| versão pinada imutável | `update` não escreve `technical_sheet_version_id`; `create` ignora o campo vindo do cliente |
| `draft` é o único estado de nascimento | `status` do payload é ignorado; `create` grava `STATUS_DRAFT` |
| tudo ou nada | `create`, `update` e `archive` rodam em `DB::transaction` — inclusive a troca de escolhas |

---

## 5. Testes de domínio — 18 cenários / 416 asserções

`backend/tests/Feature/ItemConfigurationServiceTest.php`, classe única, `RefreshDatabase`, chamando o **serviço direto** (não há rota nesta fase), com `actingAs` nos cenários que exercitam `updated_by` — o trait `TracksUserAudit` sincroniza `updated_by` com `auth()->id()`.

### 5.1 Fixture

| Componente | Como é criado | Por que |
|---|---|---|
| empresa própria e empresa estrangeira | `Company::factory()` | provar isolamento sem depender de dado pré-existente |
| usuário | `User::factory()` + `actingAs` | satisfazer `TracksUserAudit` e dar `created_by`/`updated_by` real |
| item de catálogo | `CatalogItem` + `CatalogItemAttribute` (`single_select`, `text`, `number`, `boolean`) + `CatalogAttributeOption` | cobrir os quatro `value_type` |
| ficha + versão | `TechnicalSheet` + `TechnicalSheetVersion` (`is_active`) | alimentar `resolveActiveVersion` nos três casos (0 / 1 / 2+) |
| requisição | `Request::create(…, 'POST')` | `AuditLogService::log` exige a requisição |

**[FATO]** A fixture **não** usa o harness `VerifiesCompanyIsolation` de **B0.3**: ele é orientado a HTTP (token por login real, asserção de 200/404 em rota) e esta fase não tem rota. Registrado como **F3-CF-02B-P03**.


### 5.2 Os 18 cenários

| # | Teste | Requisito | O que fica provado |
|---|---|---|---|
| 1 | `create_pins_active_version_and_persists_choices_with_audit` | §5.3, §4.2 | `technical_sheet_version_id` = versão ativa **mesmo com outra no payload**; `status = draft`, `linked_to_quote_item = false`; 4 escolhas gravadas com exatamente uma coluna de valor cada; auditoria `created` com `after` |
| 2 | `create_fails_with_item_not_found_when_item_does_not_exist` | §8.2 linha 1 | `404` + `code = configuration.item_not_found` + `errors.catalog_item_id`; nenhuma linha criada |
| 3 | `create_treats_item_of_another_company_as_not_found` | §8.6 | item de outra empresa devolve **o mesmo** status, `code` e `errors` do item inexistente — nada vaza na mensagem |
| 4 | `create_fails_when_item_has_no_active_version` | §8.2 linha 2 | `422 item_without_active_version`, **sem** seleção de rascunho ou de outra versão |
| 5 | `create_fails_when_item_has_multiple_active_versions` | §8.2 linha 16 (**R4**) | `422 item_multiple_active_versions`, ancorado em `catalog_item_id`; nenhuma escolha arbitrária |
| 6 | `create_fails_when_required_choice_is_missing` | §8.2 linha 3 | `422 required_choice_missing` com `{atributo}` na mensagem e no `errors` |
| 7 | `create_fails_when_choice_value_is_incompatible_with_value_type` | §8.2 linha 4 | `422 choice_type_mismatch` ancorado em `choices.1.value` nos quatro casos: `value_text` num `single_select`; `text` em branco (`'   '`); número com letra (`'quatro'`); booleano como string (`'true'`); e ainda `value_type` fora do vocabulário (recusa em vez de gravar quatro `NULL`) |
| 8 | `create_fails_when_option_does_not_belong_to_attribute` | §8.2 linha 5, §8.6 | `422 choice_foreign_option` em **três** casos: opção do atributo **Acabamento** enviada em **Papel** (mesma empresa); opção da **outra empresa** (fixture estrangeira completa); e opção com `company_id` da outra empresa apontando para o **meu** atributo — o caso que só o filtro por `company_id` descarta, com poder de prova no NC-6; nenhuma configuração nem escolha gravada |
| 9 | `create_fails_when_attribute_does_not_belong_to_item` | §8.2 linha 6, §8.6 | `422 choice_foreign_attribute` para atributo de **outro item** da mesma empresa **e** para atributo de **outra empresa**; atributo repetido no payload cai em 422 **sem** `code` ("informado mais de uma vez") |
| 10 | `find_treats_configuration_of_another_company_as_not_found` | §8.6 | `find` da empresa certa devolve a configuração com relações; da empresa errada → `404 configuration.not_found` idêntico ao id inexistente |
| 11 | `paginate_filters_scopes_to_company_and_clamps_per_page` | §7, §8.6 | só a empresa corrente (3 de 4 linhas; a outra empresa vê a sua); filtros `status` (1 arquivada / 2 rascunhos) e `catalog_item_id`, inclusive **item da outra empresa → 0 linhas**; `per_page` `0` e `'lixo'` → 1, `5000` → 100, `2` → 2 páginas; ordem `created_at desc, id desc` (o desempate por `id` sustenta a ordem mesmo quando as três nascem no mesmo segundo); relações carregadas |
| 12 | `update_replaces_choices_only_when_the_field_is_present` | §5.5, D-B1-09 | `choices` enviadas ⇒ conjunto antigo removido e novo gravado; `choices` ausentes ⇒ escolhas **intactas**; medida atualizada em ambos; auditoria `updated` com `before`/`after` |
| 13 | `update_ignores_immutable_fields_sent_by_client` | D-B1-09, P-08 | `company_id`, `catalog_item_id`, `technical_sheet_version_id`, `status`, `linked_to_quote_item`, `archived_at`, `created_by` enviados no payload **não** mudam nada |
| 14 | `update_and_archive_fail_when_configuration_is_linked_to_quote` | §8.2 linha 9 | `409 configuration.locked` nas **duas** portas de escrita, antes de qualquer `assertDraft`; registro permanece `draft` |
| 15 | `update_and_archive_reject_configuration_out_of_draft` | §5.5 | `422` **sem** `code` para `ready` e para `archived`; `updated_by` e `updated_at` intactos |
| 16 | `archive_is_terminal_and_isolation_holds_on_write` | §5.5, §8.6 | `draft → archived` com `archived_at` preenchido e auditoria `archived`; segundo `archive` e `update` posterior recusam; configuração de outra empresa **não** é arquivável (`404`) e continua `draft` |
| 17 | `create_rejects_measures_outside_the_four_decimal_scale` | D-B1-08 | campo-level **422 sem `code`** para `0.12345`, `float 1.5`, `0`, negativo, vazio, não numérico e inteiro com 7 dígitos; normalização `'0.5' → '0.5000'` e `2 → '2.0000'`; `width_m => null` limpa (`update`) |
| 18 | `catalog_has_all_sixteen_codes_and_service_does_not_emit_cost_rule_codes` | §11.1, §11.2 | catálogo com **exatamente 16** códigos, todos com status (404/409/422) e mensagem; **nenhuma** menção a `measure_missing`/`rule_*` no código-fonte do serviço; nenhum código herdado de §11.2 ressoando |

**[FATO]** O cenário **17** foi acrescentado nesta rodada (o relatório anterior planejava 16): as medidas são o único campo de entrada com regra de escala própria e o `D-B1-08` (decimal, não `float`) não tinha cobertura direta. O **18** é o antigo cenário de contrato do catálogo, reescrito para declarar explicitamente a fronteira **F3 × F4**.

**[FATO]** Nesta rodada os cenários **8**, **9** e **11** foram **reforçados** — cada um ganhou o caso de **outra empresa** ao lado do caso de mesma empresa: opção de atributo alheio vinda de outra empresa (8), atributo de outra empresa (9) e `catalog_item_id` de outra empresa devolvendo **zero** linhas (11). Antes, a prova de §8.6 na criação estava concentrada no cenário 3 (item) e os filtros por opção/atributo só eram exercitados dentro da própria empresa. Com isso o arquivo passou de 16 → 18 cenários e de **392 → 416 asserções**, sem tocar em código de produção.


---

## 6. Execução

Ambiente: container `gpros-grafica-runtime:local`, PHP **8.3.33**, PHPUnit **11.5.55**, banco exclusivo de testes (`gpros_grafica_tests`, MySQL 8.0) via `infrastructure/tests/run-suites.sh`. Todos os comandos foram executados por `./vendor/bin/phpunit` — **não** pelo wrapper `php artisan test`, que marca todo caso como `WARN` por um warning de ambiente pré-existente (defeito **D-5**, registrado em 04-nov-2026).

### 6.1 Testes direcionados

| Comando | Resultado |
|---|---|
| `./vendor/bin/phpunit tests/Feature/ItemConfigurationServiceTest.php --testdox` | **`OK (18 tests, 416 assertions)`** — `18/18 (100%)`, 1,2 s, 36 MB |

**[FATO]** As 18 linhas do `testdox` conferem **uma a uma** com a tabela §5.2, na mesma ordem — nenhum teste foi pulado, nenhum `skipped`, nenhum `risky`.

### 6.2 Suíte oficial completa

| Suíte | Resultado | Tempo |
|---|---|---|
| `unit` | **OK (31 tests, 409 assertions)** | 2 s |
| `feature` | **OK (267 tests, 4.492 assertions)** | 17 s |
| `full` | **OK (298 tests, 4.901 assertions)** | 17 s |

`steps_failed=0 suite_exit=0 suites_ran=1` — nenhum passo do runner abortou e nenhuma suíte retornou código diferente de zero.

**[INFERÊNCIA]** A contribuição desta entrega para a suíte `feature` é exatamente o arquivo novo: `267 − 18 = 249` testes e `4.492 − 416 = 4.076` asserções antes dele. Nenhum teste pré-existente mudou de resultado — o `full` acompanha o `feature` com os mesmos 31 testes de `unit` somados.

### 6.3 Lint

| Arquivo | `php -l` |
|---|---|
| `app/Modules/Commercial/Support/ItemCostCodes.php` | No syntax errors detected |
| `app/Modules/Commercial/Support/ItemConfigurationException.php` | No syntax errors detected |
| `app/Modules/Commercial/Services/ItemConfigurationService.php` | No syntax errors detected |
| `tests/Feature/ItemConfigurationServiceTest.php` | No syntax errors detected |

### 6.4 Varredura de códigos

| Verificação | Resultado |
|---|---|
| constantes de código em `ItemCostCodes` | **16** |
| códigos **L2** usados pelo serviço | **9** (uma ocorrência por sítio, listadas em §4.2) |
| códigos presentes no catálogo e **não** emitidos | **7** — `measure_missing` + 6 `rule_*` |
| referência a código de §11.2 (herdado) no serviço | **0** |

---

## 7. Controles negativos — 7/7

Cada controle muta **uma** linha do serviço, roda os 18 testes, exige falha no(s) teste(s) previsto(s) e restaura o arquivo a partir de uma cópia de segurança, conferindo por `diff`.

| NC | Mutação no serviço | Falhas observadas | Restauração |
|---|---|---|---|
| **NC-1** | remoção de `forCompany($companyId)` em `find` | **2**: `test_find_treats_configuration_of_another_company_as_not_found`, `test_archive_is_terminal_and_isolation_holds_on_write` | `diff` vazio |
| **NC-2** | remoção do *clamp* de `per_page` | **1**: `test_paginate_filters_scopes_to_company_and_clamps_per_page` | `diff` vazio |
| **NC-3** | `assertNotLocked` neutralizado | **1**: `test_update_and_archive_fail_when_configuration_is_linked_to_quote` | `diff` vazio |
| **NC-4** | guarda de `draft` desativada | **2**: `test_update_and_archive_reject_configuration_out_of_draft`, `test_archive_is_terminal_and_isolation_holds_on_write` | `diff` vazio |
| **NC-5** | escala da medida alargada de 4 para 6 casas | **1**: `test_create_rejects_measures_outside_the_four_decimal_scale` | `diff` vazio |
| **NC-6** | `where('company_id')` removido da consulta de opções | **1**: `test_create_fails_when_option_does_not_belong_to_attribute` | `diff` vazio |
| **NC-7** | `where('catalog_item_id')` removido da consulta de atributos | **1**: `test_create_fails_when_attribute_does_not_belong_to_item` | `diff` vazio |

Estado final após NC-7: **`OK (18 tests, 416 assertions)`** com a fonte restaurada.

**[FATO]** Os sete controles fecham as sete classes de risco da fase — **isolamento na leitura**, **paginação**, **trava de orçamento**, **transição de estado**, **escala decimal**, **isolamento da opção** e **vínculo do atributo ao item**. Nenhum deles falhou por acidente de fixture: em todos os casos falhou exatamente o teste que declara aquele invariante, e NC-1/NC-4 falharam **dois** testes porque o cenário 16 exercita isolamento **e** estado na mesma escrita.

**[FATO]** O NC-6 nasceu de um defeito encontrado **nesta** rodada: na primeira execução ele foi aplicado e os 18 testes **passaram**, provando que o caso "opção de outra empresa" do cenário 8 era descartado pelo vínculo com o atributo — e não pelo filtro de empresa —, deixando o filtro por `company_id` do mapa de opções **sem cobertura real**. O cenário 8 ganhou então o terceiro caso (opção com `company_id` alheio apontando para o **meu** atributo), que só o filtro descarta; com ele o NC-6 falha o teste previsto. É o registro de que o controle negativo foi usado para **medir o teste**, não para confirmá-lo.

**[FATO]** A consulta de **atributos** carrega `company_id` **e** `catalog_item_id`; como o item já é resolvido por `forCompany`, o filtro de empresa é defesa em profundidade e o NC-7 muta o vínculo ao item (o filtro que tem poder de prova isolado). Mutar o `company_id` dessa consulta **não** derruba teste algum — e isso é correto, não é lacuna: o atributo de outra empresa já é inalcançável pelo `catalog_item_id` do meu item.

**[INFERÊNCIA]** A queda do total de asserções em cada NC (**416** → 380/411/398/381/385/407/396) é esperada: o PHPUnit para de contar asserções no teste que aborta, então o número menor é a assinatura de que a falha veio **no meio** da verificação, não no fim.


---

## 8. Evidências

`docs/reports/evidence/GRAF-COM-B1-F3-CF-02B/` — **5 arquivos `.txt`** (não `.log`, porque o `.gitignore:62` ignora `*.log` e as evidências de fases anteriores se perderam do versionamento — defeito **F3-P05** da entrega de 04-nov):

| Arquivo | Conteúdo |
|---|---|
| `f3cf02b-lint.txt` | `php -l` nos 4 arquivos, com *timestamp* |
| `f3cf02b-testes-direcionados.txt` | `--testdox` completo das 18 linhas + `OK (18 tests, 416 assertions)` |
| `f3cf02b-suites.txt` | `--- summary ---` das três suítes + `tail` de cada uma (`unit`, `feature`, `full`) |
| `f3cf02b-controle-negativo.txt` | NC-1…NC-7 com a lista de testes que falharam, a restauração por `diff` e o estado final |
| `f3cf02b-varredura-codigos.txt` | contagem das constantes (16), os 7 códigos sem emissor e as 9 linhas `ItemCostCodes::` do serviço com número de linha |

**[FATO]** Nenhuma evidência contém captura de tela: esta fase não tem interface. A prova é texto gerado pelos próprios comandos, sem edição manual.

---

## 9. Pendências, riscos e limites

### 9.1 Pendências

| ID | Assunto | Impacto | Encaminhamento |
|---|---|---|---|
| **F3-CF-02B-P01** | aceite formal da **Q1-A** (código `item_multiple_active_versions`) | nenhum técnico — a ARQ-02 **R4** já publicou a linha 16 | confirmação do Gerente de que a R4 é a base vigente desta entrega |
| **F3-CF-02B-P02** | quatro falhas de entrada respondem **422 sem `code`** (item inativo, medida inválida, fora de `draft`, escolha duplicada) | frontend não distingue esses casos por `code` | se a homologação exigir, abrir linhas em **R5** da ARQ-02 |
| **F3-CF-02B-P03** | testes de domínio **não** usam o harness `VerifiesCompanyIsolation` (B0.3) | o isolamento está provado no serviço, **não** em HTTP | na fase de controllers (`CB1-08`…), acrescentar o caso T-CF equivalente ao harness (200 na própria empresa, 404 na estrangeira) |
| **F3-CF-02B-P04** | 7 códigos do catálogo sem emissor (`measure_missing`, 6 `rule_*`) | risco de divergência quando **F4** chegar | o cenário 18 falha de propósito se o serviço passar a emiti-los; **F4** deve atualizar catálogo **e** cenário juntos |
| **F3-CF-02B-P05** | `ItemCostCodes` é `final` com `codes()` e `STATUSES` fechados em 16 | qualquer código novo exige editar 4 pontos (constante, `STATUSES`, `MESSAGES`, `REQUIRED_PARAMETERS`) | nenhuma ação agora; é o preço de ter um catálogo único auditável |
| **F3-CF-02B-P06** | **208** entradas no `git status --porcelain` (**449** com `-uall`), sendo **10** desta fase (4 PHP + relatório + 5 evidências) | commit misturaria entregas | separar o commit; mensagem sugerida em §9.4 |
| **F3-CF-02B-P07** | `paginate` não valida se `status` recebido é um dos três do schema | filtro por valor inexistente devolve lista vazia, não 422 | decisão da camada 1 (`*Request`) na fase de controllers, não do serviço |

### 9.2 Riscos registrados

| Risco | Mitigação atual |
|---|---|
| fixture própria em vez de fábricas compartilhadas | os 18 cenários passam e o NC-1 prova que ela detecta vazamento de tenant |
| teste que lê o **código-fonte** do serviço (cenário 18) | é a única forma de provar "não emite" sem chamar caminho inexistente; fica frágil a refactor que renomeie a classe, e o próprio teste falha nesse caso |
| `updated_by` depende de `auth()->id()` | todos os cenários de escrita usam `actingAs`; sem isso, o trait `TracksUserAudit` zera a coluna |
| filtro `company_id` **redundante** na consulta de atributos (`catalog_item_id` do item já é empresa-escopado) | mantido como defesa em profundidade; mutá-lo não derruba teste e isso é esperado (§7), enquanto o filtro da consulta de **opções** — que tem poder de prova — é coberto pelo NC-6 |

### 9.3 O que **não** foi feito (por escopo, não por impedimento)

- controller, rota, `*Request`, presenter e resource do Comercial;
- qualquer arquivo de `frontend/`;
- migration, seeder, permissão, dependência;
- `CostRuleValidator` e as regras de custo (**F4**);
- transição `draft → ready` (**F4**);
- build, deploy, commit e push.

### 9.4 Commit sugerido (não executado)

```
feat(commercial): implementa servico de configuracao comercial do item (GRAF-COM-B1 F3-CF-02B)

- ItemCostCodes: catalogo unico dos 16 codigos L2 de ARQ-02 R4 §11.1
- ItemConfigurationException: envelope §11.3 com code aditivo e 404/409/422
- ItemConfigurationService: create/find/paginate/update/archive em transacao,
  versao ativa pinada no servidor, isolamento por empresa em todas as portas
- ItemConfigurationServiceTest: 18 cenarios / 416 assercoes + 7 controles negativos
```

---

## 10. Veredito

| Dimensão | Situação |
|---|---|
| Código de domínio | **CONCLUÍDO** — 5 portas, 9 códigos emitidos, auditoria em 3 eventos, transação em toda escrita |
| Cobertura de teste | **CONCLUÍDO** — 18 cenários / 416 asserções, `OK` por `--testdox` |
| Suíte oficial | **VERDE** — unit 31/409 · feature 267/4.492 · full 298/4.901, `steps_failed=0 suite_exit=0` |
| Lint | **LIMPO** nos 4 arquivos |
| Controles negativos | **7/7** com restauração provada |
| Evidências | **5** arquivos, todas em texto, versionáveis |
| Migration / schema / dependência | **nenhuma** alteração |
| Controller / rota / `frontend/` | **não tocados** (fora de escopo) |
| Commit / push / deploy / build | **não executados** |

> ### **F3-CF-02B IMPLEMENTADA — AGUARDANDO HOMOLOGAÇÃO**

**Condições para homologar:**

1. aceite formal da **Q1-A** (ARQ-02 **R4** como base) — `F3-CF-02B-P01`;
2. decisão sobre `code` para as quatro falhas de entrada sem código — `F3-CF-02B-P02`;
3. autorização para o commit isolado desta entrega — `F3-CF-02B-P06`.

**Não há impedimento técnico**: o arquivo que travava a fase em 04-nov (`F3-CF-02-P02`) foi resolvido pela R4, o serviço está implementado, os 18 cenários passam e as sete mutações são detectadas.

---

*Relatório R0 de `GRAF-COM-B1-F3-CF-02B` — emitido em 2026-11-05. Nenhum commit, push, deploy ou build foi executado nesta fase.*

