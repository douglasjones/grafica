# GRAF-FT-MODELO-F1 — Relatório de execução (EXEC)

**Produto:** GPROS Gráfica (`02-products/gpros-grafica`) · **Fase:** `GRAF-FT-MODELO-F1` (modelos produtivos — persistência + promoção)
**Data da execução:** 24/11/2026 · **Veredito:** **CONCLUÍDO** — os **21 testes** do contrato (`T-F1-01`…`T-F1-21`) passam em **21 testes / 286 asserções**, e as suítes oficiais fecham **545 testes / 9.504 asserções** com `steps_failed=0`.
**Sem** commit, push ou deploy. **Sem** `frontend/`. **Sem** migration nova de escopo/permissão. **F2 não iniciada.**

## §0. Controle do documento

| Item | Valor |
|---|---|
| Contrato de referência | SPEC **GRAF-FT-MODELO-F1** (§5.3 a §5.10, `T-F1-01`…`T-F1-21`, restrições `C-01`…`C-12`, `E-01`…`E-08`, `R1-03`/`R1-04`) |
| Código auditado | `backend/app/Modules/ProductionModels/` (15 arquivos, 2.689 linhas), `backend/database/migrations-core/2026_11_24_100000_create_production_models_tables.php` (248 linhas), `backend/tests/Feature/ProductionModelsModuleTest.php` (1.632 linhas) |
| Natureza desta fase | **execução**: fazer o contrato passar em código real, corrigindo o que o teste revelou — não reescrever o desenho |
| Banco usado | `gpros_grafica_tests` (container `gpros_grafica_tests_mysql`); banco `dev` **não** foi migrado nem consultado |
| Revisão | **R0** (execução) |
| Evidências | `docs/reports/evidence/GRAF-FT-MODELO-F1/` (`01`…`08`) |

## §1. Objetivo e escopo

O encargo desta fase é **fechar a F1 em verde**: o módulo `ProductionModels`, a migration das seis tabelas e o arquivo de teste de contrato já existiam no *working tree* (untracked), mas a suíte do módulo nunca havia sido executada com sucesso — a primeira rodada terminou em **16 falhas de 21 testes**. A execução consistiu em:

1. destravar a **migration** (impedimento de banco, não de teste);
2. corrigir os **defeitos de produto** que o teste expôs (tipagem de *eager loading*, tipo de retorno do `destroy`, regra de coleção vazia, `company_id` aninhado);
3. ajustar **dois pontos do próprio teste** que estavam divergentes do código real (coluna `NOT NULL` da ficha e envelope de erro do `abort(409, …)`);
4. provar a correção pela **suíte do módulo** e pela **suíte oficial completa**.

**Fora de escopo (e não tocado):** publicação/arquivamento (`F2`), frontend de modelos, cálculo de custo do modelo, `CB1-*`, qualquer alteração em `technical_sheet_*`, novas permissões (o módulo usa `productive.technical_sheets`, `E-03`), commit/push/deploy.

## §2. Ponto de partida medido

| Item | Situação inicial |
|---|---|
| Rotas do recurso | 9 endpoints em `app/Modules/ProductionModels/Routes/api.php`, carregados pelo *glob* de `bootstrap/app.php:21` |
| Migration no banco de testes | **ausente** — o `Schema::create` abortava antes de criar tabela (ver §3.1) |
| Teste do módulo | 21 testes, primeira execução **16 falhas / 98 asserções** |
| Infra de teste | imagem `gpros-grafica-runtime:local`, rede `gpros_grafica_tests_network`, MySQL `gpros_grafica_tests_mysql`, envs em `~/.config/gpros-grafica-tests/` (`runner.env`, `env.mysql`) |

## §3. Defeitos encontrados e corrigidos

Cada item traz **sintoma** (observável na rodada), **causa-raiz** (no código) e **correção** (arquivo e ponto).

### 3.1 `D-1` — migration impossível: nome de FK com 65 caracteres (bloqueador de banco)

- **Sintoma:** `php artisan migrate --force` falhava ao criar `production_model_stage_resources`; nenhuma das seis tabelas existia, então **todo** teste do módulo dependia de tabela inexistente.
- **Causa-raiz:** o nome padrão gerado pelo Laravel para a FK de `production_model_stage_id` era `production_model_stage_resources_production_model_stage_id_foreign` — **65 caracteres**, acima do limite de **64** de identificador do MySQL. O default do framework não é “quase sempre ok”: estoura por um caractere.
- **Correção:** nomes explícitos e curtos, preservando o prefixo da tabela:

```php
// production_model_stage_resources
$table->foreignId('production_model_stage_id')
    // Nome explícito: o padrão do Laravel (...) tem 65 caracteres
    // e excede o limite de 64 do MySQL.
    ->constrained('production_model_stages', 'id', 'pm_stage_resources_stage_fk')
    ->cascadeOnDelete();

// production_model_stage_materials
$table->foreignId('production_model_stage_id')
    ->constrained('production_model_stages', 'id', 'pm_stage_materials_stage_fk')
    ->cascadeOnDelete();
```

- **Verificação:** `migrate --force` → `2026_11_24_100000_create_production_models_tables ... DONE`; as **19 FKs** das seis tabelas existem, com os dois nomes curtos (`06-constraints-mysql.txt`).

### 3.2 `D-2` — *closures* de `with()` tipadas como `Builder` derrubavam a leitura (`TypeError`, 500 em 16 testes)

- **Sintoma:** `create()` respondia `500` mesmo gravando o modelo; 16 testes falhavam na primeira chamada de leitura.
- **Causa-raiz:** em `ProductionModelService` as *closures* de `with()` declaravam `fn (Builder $relation)`. O Laravel entrega à *closure* a **instância da relação** (`HasOne`/`BelongsTo`/`HasMany`), não o `Builder`:

```
Argument #1 ($relation) must be of type Illuminate\Database\Eloquent\Builder,
Illuminate\Database\Eloquent\Relations\HasMany given
```

- **Correção (`ProductionModelService.php`):** tipagem correta por relação — `HasOne` para `workingRevision`, `BelongsTo` para `publishedRevision`, `HasMany` para `revisions` — mais os três *imports*. O import de `Builder` permanece (usado em `ownedIds()`/`applySearch()`).
- **Verificação:** 16 falhas → **6** (`02-phpunit-6-falhas.txt`).

### 3.3 `D-3` — `destroy()` declarava `JsonResponse` e devolvia `Response` (500 na exclusão)

- **Sintoma:** `DELETE /api/v1/production-models/{id}` respondia `500`; `T-F1-14` e `T-F1-16` falhavam.
- **Causa-raiz:** `response()->noContent()` devolve `Illuminate\Http\Response`, incompatível com o tipo de retorno declarado `JsonResponse`. `204` não tem corpo, logo a assinatura estava errada, não o retorno.
- **Correção (`ProductionModelController.php`):** `destroy(...): Response` + `use Illuminate\Http\Response;`. Os demais métodos continuam `JsonResponse` (todos devolvem corpo).
- **Verificação:** `T-F1-14`/`T-F1-16` verdes; `204` preservado.

### 3.4 `D-4` — `required|array` recusava coleção **vazia**, contra o `E-08`

- **Sintoma:** `PUT` de conteúdo com `stages: []` e/ou `variables: []` respondia `422` — “The variables field is required.”, “The stages field is required.” Três testes falhavam: `T-F1-05`, `T-F1-07`, `T-F1-20`.
- **Causa-raiz:** no Laravel, `required` **também** recusa array vazio (`[]`). O contrato (`E-08`, substituição total estrita) pede o oposto: coleção **ausente** é `422`; coleção **vazia** é remoção intencional, `200`.
- **Correção (`UpdateProductionModelRevisionRequest::contentRules()`):** as quatro coleções passaram de `required\|array` para **`present|array`** — `stages`, `variables`, `stages.*.resources`, `stages.*.materials`; docblock do arquivo reescrito para registrar por que `required` não serve; mensagens `revision.stages.present`/`revision.variables.present` acrescentadas em `StoreProductionModelRequest::messages()` (o `POST` reaproveita as mesmas regras com prefixo `revision.`).
- **Verificação:** `T-F1-05`, `T-F1-07` e `T-F1-20` verdes; `T-F1-06` (chave ausente) continua `422`, com o conteúdo anterior intacto.

### 3.5 `D-5` — `company_id` aninhado no conteúdo era aceito (`201` em vez de `422`)

- **Sintoma:** `T-F1-19` envia `revision.stages.0.company_id` de outra empresa e recebia **`201`** — o modelo era criado.
- **Causa-raiz:** `contentRules()` proibia `company_id` apenas no **topo** (`POST`) e na revisão (`PUT`); nada proibia a empresa **dentro** de etapa, recurso, material ou variável. O serviço sempre copia a empresa do pai, então nunca houve vazamento de dado — mas o contrato exige o **`422`**, não o silêncio.
- **Correção:** quatro regras `prohibited` novas em `contentRules()` — `stages.*.company_id`, `stages.*.resources.*.company_id`, `stages.*.materials.*.company_id`, `variables.*.company_id` — válidas nos dois caminhos (prefixo opcional).
- **Verificação:** `T-F1-19` verde, inclusive a segunda metade, que prova que as **seis tabelas** gravam a empresa do contexto no caminho válido.

### 3.6 `D-6` — teste divergente (1): `technical_sheet_stages.setup_cost_mode` é `NOT NULL DEFAULT 'stage'`

- **Sintoma:** `T-F1-10` tentava semear `NULL` na origem e o cenário não representava o legado real.
- **Causa-raiz:** no ramo atual a coluna da ficha nasceu `NOT NULL DEFAULT 'stage'` (R13/F2), então o legado tolerável é **string vazia** ou valor **fora do vocabulário**, não `NULL` (`C-10` normaliza os dois para `stage`).
- **Correção (arquivo de teste):** o caso semeia `setup_cost_mode = ''` na etapa 1 e `'legado_desconhecido'` na etapa 2, remove a asserção de tipo e mantém as asserções de resposta (`stage`/`stage`) e de banco. Docblock do teste atualizado para “vazia/fora do vocabulário”.

### 3.7 `D-7` — teste divergente (2): o envelope do `abort(409, …)` é `{message}`

- **Sintoma:** `T-F1-15` afirmava `errors` no corpo do `409` de “modelo com revisão publicada”.
- **Causa-raiz:** o produto responde conflito por `abort(409, '…')`, cujo corpo é **`{message}`** — não há envelope `data`/`errors` de validação.
- **Correção (arquivo de teste):** a asserção passou a exigir a **ausência** de `data` e de `errors` além da `message` exata — mais estrito do que afirmar a presença de um envelope que não existe.

### 3.8 Balanço das rodadas

| Rodada | Testes | Asserções | Falhas | Evidência |
|---|---|---|---|---|
| 1 — migration destravada (`D-1`), `D-2` presente | 21 | 98 | **16** | `01-phpunit-16-falhas.txt` |
| 2 — `D-2`, `D-3`, `D-4`, `D-5` corrigidos | 21 | 229 | **6** | `02-phpunit-6-falhas.txt` |
| 3 — `D-6`, `D-7` (ajustes de teste) | **21** | **286** | **0** | `03-phpunit-final-21-286.txt` |

## §4. Arquivos alterados nesta execução

Todos os arquivos já existiam no *working tree* como **untracked**; esta fase alterou conteúdo, nunca criou artefato de produto novo (a pasta de evidências é a única criação).

| Arquivo | Linhas | Alteração | Defeito |
|---|---|---|---|
| `backend/database/migrations-core/2026_11_24_100000_create_production_models_tables.php` | 248 | dois nomes explícitos de FK + comentário justificando o limite de 64 | `D-1` |
| `backend/app/Modules/ProductionModels/Services/ProductionModelService.php` | 688 | tipagem das *closures* de `with()` (`HasOne`/`BelongsTo`/`HasMany`) + 3 *imports* | `D-2` |
| `backend/app/Modules/ProductionModels/Controllers/ProductionModelController.php` | 201 | `destroy(): Response` + `use Illuminate\Http\Response` | `D-3` |
| `backend/app/Modules/ProductionModels/Requests/UpdateProductionModelRevisionRequest.php` | 264 | `required\|array` → `present\|array` (4 coleções) e 5 `prohibited` de `company_id`; docblock | `D-4`, `D-5` |
| `backend/app/Modules/ProductionModels/Requests/StoreProductionModelRequest.php` | 101 | mensagens `revision.stages.present` / `revision.variables.present` | `D-4` |
| `backend/tests/Feature/ProductionModelsModuleTest.php` | 1.632 | `T-F1-10` (legado `''`/fora do vocabulário) e `T-F1-15` (envelope `{message}`) | `D-6`, `D-7` |

**Não alterado:** rotas, `ProductionModelPresenter`, models, policies/permissões, frontend, `composer.json`, `technical_sheet_*`, outras migrations.

## §5. Cobertura do contrato — `T-F1-01`…`T-F1-21`

Um método de teste por caso do contrato, todos em `backend/tests/Feature/ProductionModelsModuleTest.php` (caso `DatabaseTransactions`).

| Caso | O que prova | Método | Linha |
|---|---|---|---|
| `T-F1-01` | `POST` cria modelo + revisão 1 `draft` com conteúdo completo | `test_store_creates_model_with_draft_revision_and_content` | 53 |
| `T-F1-02` | promoção de versão `active` copia o conteúdo **sem** conversão de escala | `test_promotion_copies_active_version_content_without_scale_conversion` | 123 |
| `T-F1-03` | versão em rascunho não é promovida: `409` e zero escrita | `test_promotion_rejects_non_active_version` | 242 |
| `T-F1-04` | versão de outra empresa: `404` (não `403`) e zero escrita | `test_promotion_rejects_version_of_another_company` | 270 |
| `T-F1-05` | `PUT` substitui as coleções por completo e deriva `sequence` | `test_update_revision_replaces_collections_and_derives_sequence` | 297 |
| `T-F1-06` | `stages` ausente é `422`, conteúdo anterior intacto | `test_update_revision_requires_stages_and_keeps_previous_content` | 363 |
| `T-F1-07` | `stages: []` é remoção intencional: `200` e contagens zero | `test_update_revision_accepts_empty_stages_as_intentional_removal` | 405 |
| `T-F1-08` | `id`, `sequence`, `company_id`, `status`, `source_*` são somente leitura | `test_update_revision_rejects_read_only_keys` | 437 |
| `T-F1-09` | variável `catalog_attribute` + `single_select` degrada para `manual`/`text` | `test_promotion_degrades_catalog_attribute_variable_to_manual_text` | 477 |
| `T-F1-10` | modalidade de preparação legada normalizada para `stage` (`C-10`) | `test_promotion_normalizes_legacy_setup_cost_mode` | 521 |
| `T-F1-11` | invariantes de schema: guardas únicas, filhas com empresa, colunas proibidas ausentes | `test_schema_invariants_of_model_tables` | 575 |
| `T-F1-12` | isolamento do **pai**: listar/abrir/editar/conteúdo/excluir de outra empresa | `test_model_is_isolated_per_company` | 653 |
| `T-F1-13` | sem a habilidade exigida: `403` e zero escrita | `test_authorization_without_required_permission_is_forbidden` | 719 |
| `T-F1-14` | `DELETE` de nunca publicado: `204` e as seis tabelas limpas | `test_delete_removes_unpublished_model_and_children` | 764 |
| `T-F1-15` | com revisão publicada: `409`, corpo `{message}`, nada apagado | `test_delete_rejects_model_with_published_revision` | 796 |
| `T-F1-16` | auditoria: criação/promoção/exclusão com `origin = api` | `test_audit_records_creation_promotion_and_deletion` | 841 |
| `T-F1-17` | `application_scope` obrigatório e não vazio (`422`) | `test_application_scope_is_required_and_not_empty` | 903 |
| `T-F1-18` | alvo estrangeiro (operação/recurso/material) recusado **antes** de escrever | `test_foreign_targets_are_rejected_before_writing` | 950 |
| `T-F1-19` | `company_id` do cliente não é autoritativo — nem no topo, nem aninhado | `test_client_company_id_is_not_authoritative` | 1006 |
| `T-F1-20` | falha no meio da gravação não deixa resíduo (transação) | `test_write_failure_rolls_back_partial_content` | 1067 |
| `T-F1-21` | `/permissions` reflete as habilidades do perfil | `test_permissions_reflect_group_abilities` | 1128 |

## §6. Resultado das suítes

| Alvo | Comando | Resultado |
|---|---|---|
| Módulo (contrato) | `./vendor/bin/phpunit tests/Feature/ProductionModelsModuleTest.php` | **OK (21 tests, 286 assertions)** — `03-phpunit-final-21-286.txt` |
| Módulo (reexecução independente, estado final) | idem, pelo runner efêmero | **OK (21 tests, 286 assertions)**, `EXIT=0` — `07-phpunit-reexecucao.txt` |
| Suíte oficial (unit) | `bash infrastructure/tests/run-suites.sh suites` | **OK (36 tests, 479 assertions)**, `EXIT=0` |
| Suíte oficial (feature) | idem | **OK (509 tests, 9.025 assertions)**, `EXIT=0` |
| Suíte oficial (full) | idem | **OK (545 tests, 9.504 assertions)**, `EXIT=0` |
| Agregado | idem | `steps_failed=0 suite_exit=0 suites_ran=1` — `04-suites-oficiais.txt` |
| Sintaxe | `php -l` nos 7 arquivos PHP tocados | “No syntax errors detected” nos 7 — `05-php-l.txt` |

Observação de infraestrutura: o script oficial **para o ambiente de desenvolvimento** antes de rodar (exclusão mútua DEV × TESTE) — a primeira linha de `04-suites-oficiais.txt` registra isso.

## §7. Como reproduzir

```bash
cd backend
php artisan migrate --force                                               # banco de testes
./vendor/bin/phpunit tests/Feature/ProductionModelsModuleTest.php
cd ..
bash infrastructure/tests/run-suites.sh suites
```

A migration precisa ser a **primeira** coisa a rodar em base nova: sem as seis tabelas, os 21 casos falham por schema, não por contrato — foi exatamente o sintoma de `D-1`.

Os dois primeiros comandos rodam **dentro** do runner efêmero (`gpros-grafica-runtime:local`, montado em `/var/www/html`) com `APP_ENV=testing` e as credenciais de `runner.env` — o mesmo caminho usado nas evidências `01`…`03` e `07`.

## §8. Decisões de contrato tomadas na execução

| ID | Decisão | Justificativa | Onde |
|---|---|---|---|
| `D-A` | `present\|array` em vez de `required\|array` nas quatro coleções | `required` recusa `[]`; o `E-08` manda `200` para coleção vazia (remoção intencional) e `422` só para chave ausente. `present` faz exatamente essa distinção — sem `sometimes`, sem regra condicional por índice | `UpdateProductionModelRevisionRequest::contentRules()` |
| `D-B` | `company_id` aninhado é `prohibited` (422), não ignorado | Sem isso o `T-F1-19` recebia `201`; aceitar em silêncio exigiria confiar que nenhum consumidor futuro leia o campo enviado. O serviço continua copiando a empresa do pai — a proibição só fecha a porta de entrada | `contentRules()` |
| `D-C` | `destroy(): Response` | `204` não tem corpo; manter `JsonResponse` obrigaria a devolver um JSON vazio só para satisfazer a assinatura | `ProductionModelController` |
| `D-D` | Legado de `setup_cost_mode` é `''`/fora do vocabulário, não `NULL` | A coluna da ficha é `NOT NULL DEFAULT 'stage'`; `NULL` nunca existiu no schema real, então testá-lo testaria um estado impossível | `T-F1-10` |
| `D-E` | Conflito de estado responde `{message}` | É o comportamento real do `abort(409, …)` do Laravel, usado em todo o produto; o teste passou a exigir ausência de `data`/`errors` em vez de inventar envelope | `T-F1-15` |

Nenhuma dessas decisões altera o **formato de sucesso** das respostas, tabelas, nomes de campo ou códigos de erro do contrato; todas restringem o comportamento a exatamente o que o contrato descreve.

## §9. Pendências e riscos remanescentes

| ID | Tipo | Descrição |
|---|---|---|
| `F1EXEC-P01` | pendência de fase | **Commit não feito** (fora do escopo). A árvore tem **360** entradas não commitadas; este trabalho responde por 5 não rastreadas (módulo, migration, teste, pasta de evidências e este relatório) — separar o commit do módulo antes de outra entrega |
| `F1EXEC-P02` | risco de deploy | A migration foi aplicada **apenas no banco de testes**. `dev` continua sem as seis tabelas: aplicar em `dev`/homologação é ato de deploy (`migrate --force`) |
| `F1EXEC-P03` | cobertura | `GET /options` **não** é exercitado pela suíte (nenhum `T-F1-*` o cita). Os outros 8 endpoints são cobertos; dívida explícita para a F2/frontend, quando passar a ter consumidor |
| `F1EXEC-P04` | desenho | Não existe `GET` de revisão isolada: `ProductionModelService::findRevision()` é interno e só serve ao `updateRevision`. O detalhe chega embutido em `GET /{id}` — leitura paginada de conteúdo seria contrato novo |
| `F1EXEC-P05` | risco de integridade | `production_models.published_revision_id` nasce **sem FK** (ciclo com `production_model_revisions`); a integridade é do serviço de publicação, que é da **F2** e não existe — a coluna hoje é sempre `NULL` |
| `F1EXEC-P06` | risco de produto | Nada impede `status = 'published'` por escrita direta no banco: o status é derivado (`§1.9`) por convenção do serviço, não por *constraint*. Os índices únicos `draft_guard`/`published_guard` limitam o dano a uma revisão por estado, não a coerência pai/filho |
| `F1EXEC-P07` | escopo | Sem frontend: nenhuma tela consome `/api/v1/production-models`. A F1 é utilizável só por API/inspeção até a fase de UI |
| `F1EXEC-P08` | escopo | `F2` (publicar/arquivar/suspender, `content_hash`, `submitted_*`/`published_*`) **não iniciada**; as colunas já existem vazias para não exigir migration nova no meio da publicação |

## §10. Declarações de contenção

- **Produto alterado:** 4 arquivos do módulo + 1 migration + 1 arquivo de teste (todos já untracked antes desta fase). Nenhum arquivo **rastreado** do repositório foi modificado.
- **Não tocado:** `frontend/`, `composer.json`/`package.json`, `technical_sheet_*` (tabelas e código), `CoreModuleSeeder`, escopos/permissões, `migrations` congelado, publicação de modelos, `docs/` fora desta pasta de evidências e deste relatório.
- **Banco:** `gpros_grafica_tests` recebeu a migration (ato de teste); `dev` **não** foi migrado nem consultado; nenhum dado de negócio criado fora de `DatabaseTransactions`.
- **Sem** commit, push, deploy ou build de imagem. **Sem** `F2`, `CB1-*`, `preview`, frontend.

## §A. Inventário de endpoints (contexto da execução)

`app/Modules/ProductionModels/Routes/api.php` — prefixo `api/v1/production-models`, middleware `token.expiration`, `auth:sanctum`, `company.context`, `password.changed` + `module.permission:productive.technical_sheets,<habilidade>` (nenhum slug novo, `E-03`). Rotas literais **antes** de `/{id}`.

| Método | Rota | Habilidade | Coberto por |
|---|---|---|---|
| `GET` | `/permissions` | `view` | `T-F1-21` |
| `GET` | `/options` | `view` | — (`F1EXEC-P03`) |
| `GET` | `/` | `view` | `T-F1-12` |
| `POST` | `/` | `create` | `T-F1-01`, `T-F1-17`, `T-F1-18`, `T-F1-19`, `T-F1-20` |
| `POST` | `/from-technical-sheet` | `create` | `T-F1-02`, `T-F1-03`, `T-F1-04`, `T-F1-09`, `T-F1-10` |
| `PUT` | `/{id}/revisions/{revisionId}` | `update` | `T-F1-05`, `T-F1-06`, `T-F1-07`, `T-F1-08`, `T-F1-19` |
| `GET` | `/{id}` | `view` | `T-F1-11`, `T-F1-12` |
| `PUT` | `/{id}` | `update` | `T-F1-12`, `T-F1-13` |
| `DELETE` | `/{id}` | `delete` | `T-F1-14`, `T-F1-15`, `T-F1-16` |

Não existe rota de exclusão de revisão nem de restauração de modelo — coerente com `§5.5.2` (modelo com revisão publicada nunca é excluído) e com `E-04` (sem *soft delete*). O `DELETE` físico só é permitido em modelo nunca publicado.

## §B. Índice de evidências

| Arquivo | Conteúdo |
|---|---|
| `01-phpunit-16-falhas.txt` | rodada 1 — `Tests: 21, Assertions: 98, Failures: 16` (lista de falhas, sem ruído de log por requisição) |
| `02-phpunit-6-falhas.txt` | rodada 2 — `Tests: 21, Assertions: 229, Failures: 6` |
| `03-phpunit-final-21-286.txt` | rodada 3 — `OK (21 tests, 286 assertions)` |
| `04-suites-oficiais.txt` | `run-suites.sh suites`: unit 36/479 · feature 509/9.025 · full 545/9.504 · `steps_failed=0 suite_exit=0` · `EXIT=0` |
| `05-php-l.txt` | `php -l` nos 7 arquivos PHP (“No syntax errors detected” nos 7) |
| `06-constraints-mysql.txt` | 19 FKs das 6 tabelas + contagem de tabelas no banco de testes |
| `07-phpunit-reexecucao.txt` | reexecução independente no estado final — `OK (21 tests, 286 assertions)`, `EXIT=0` (com a nota sobre o erro induzido do `T-F1-20`) |
| `08-migrate-status.txt` | `migrate:status` no banco de testes: `2026_11_24_100000_create_production_models_tables ... [4] Ran` |

---

**Veredito final:** **CONCLUÍDO (R0)** — contrato `T-F1-01`…`T-F1-21` integralmente verde (21 testes / 286 asserções, confirmado em reexecução independente no estado final), suítes oficiais verdes (545/9.504), sintaxe limpa nos 7 arquivos, defeitos de produto corrigidos com causa-raiz documentada. As 8 pendências de §9 não bloqueiam a F1. **Sem commit, push ou deploy.**
