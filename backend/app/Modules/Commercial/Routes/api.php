<?php

use App\Modules\Commercial\Controllers\CatalogCategoryController;
use App\Modules\Commercial\Controllers\CatalogItemController;
use App\Modules\Commercial\Controllers\CostSnapshotController;
use App\Modules\Commercial\Controllers\CustomerController;
use App\Modules\Commercial\Controllers\ItemConfigurationController;
use App\Modules\Commercial\Controllers\ItemCostRuleController;
use App\Modules\Commercial\Controllers\PricingPolicyController;
use App\Modules\Commercial\Controllers\PriceCalculationController;
use App\Modules\Commercial\Controllers\QuoteController;
use Illuminate\Support\Facades\Route;

/**
 * SPEC GRAF-COM-01 §4 — rotas do Núcleo Comercial.
 *
 * Toda rota exige autenticação, contexto de empresa e permissão de módulo
 * (`commercial.customers`). Não existe rota de exclusão: o encerramento do
 * vínculo é a inativação (`PATCH .../status`).
 */
Route::prefix('api/v1/customers')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/permissions', [CustomerController::class, 'permissions'])
            ->middleware('module.permission:commercial.customers,view');

        Route::get('/', [CustomerController::class, 'index'])
            ->middleware('module.permission:commercial.customers,view');

        Route::post('/', [CustomerController::class, 'store'])
            ->middleware('module.permission:commercial.customers,create');

        Route::get('/{id}', [CustomerController::class, 'show'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.customers,view');

        Route::put('/{id}', [CustomerController::class, 'update'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.customers,update');

        Route::patch('/{id}/status', [CustomerController::class, 'updateStatus'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.customers,update');
    });

/**
 * SPEC GRAF-COM-02 §4 — catálogo comercial (itens → `/catalogo`) e categorias
 * (`/catalogo/categorias`). Cada grupo tem permissão própria
 * (`commercial.catalog` e `commercial.categories`), e a rota `/options` é
 * declarada antes de `/{id}` para não ser capturada como identificador.
 */
Route::prefix('api/v1/catalog/items')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/permissions', [CatalogItemController::class, 'permissions'])
            ->middleware('module.permission:commercial.catalog,view');

        Route::get('/options', [CatalogItemController::class, 'options'])
            ->middleware('module.permission:commercial.catalog,view');

        Route::get('/', [CatalogItemController::class, 'index'])
            ->middleware('module.permission:commercial.catalog,view');

        Route::post('/', [CatalogItemController::class, 'store'])
            ->middleware('module.permission:commercial.catalog,create');

        Route::get('/{id}', [CatalogItemController::class, 'show'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.catalog,view');

        Route::put('/{id}', [CatalogItemController::class, 'update'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.catalog,update');

        Route::patch('/{id}/status', [CatalogItemController::class, 'updateStatus'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.catalog,update');
    });

Route::prefix('api/v1/catalog/categories')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/permissions', [CatalogCategoryController::class, 'permissions'])
            ->middleware('module.permission:commercial.categories,view');

        Route::get('/options', [CatalogCategoryController::class, 'options'])
            ->middleware('module.permission:commercial.categories,view');

        Route::get('/', [CatalogCategoryController::class, 'index'])
            ->middleware('module.permission:commercial.categories,view');

        Route::post('/', [CatalogCategoryController::class, 'store'])
            ->middleware('module.permission:commercial.categories,create');

        Route::get('/{id}', [CatalogCategoryController::class, 'show'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.categories,view');

        Route::put('/{id}', [CatalogCategoryController::class, 'update'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.categories,update');

        Route::patch('/{id}/status', [CatalogCategoryController::class, 'updateStatus'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.categories,update');
    });

/**
 * SPEC GRAF-COM-B1-ARQ-02 R4 §5.2 — configuração de item comercial (CB1-08…CB1-11).
 *
 * Permissão própria (`commercial.configurations`, D-B1-07): quem edita catálogo
 * **não** passa a configurar custo por isso. `/permissions` e `/options` vêm
 * antes de `/{id}` e o `{id}` é numérico (§5.1), para que nenhum dos dois seja
 * capturado como identificador.
 *
 * Sem `DELETE`: a convenção herdada (§5.1) fecha o encerramento em transição de
 * estado, e a rota de transição não é desta fase.
 */
Route::prefix('api/v1/commercial/configurations')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/permissions', [ItemConfigurationController::class, 'permissions'])
            ->middleware('module.permission:commercial.configurations,view');

        Route::get('/options', [ItemConfigurationController::class, 'options'])
            ->middleware('module.permission:commercial.configurations,view');

        Route::get('/', [ItemConfigurationController::class, 'index'])
            ->middleware('module.permission:commercial.configurations,view');

        Route::post('/', [ItemConfigurationController::class, 'store'])
            ->middleware('module.permission:commercial.configurations,create');

        Route::get('/{id}', [ItemConfigurationController::class, 'show'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.configurations,view');

        Route::put('/{id}', [ItemConfigurationController::class, 'update'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.configurations,update');

        // F5 §5.2 — `CB1-E07` (`preview`, permissão `update`: roda o motor para
        // quem já pode alterar a configuração) e `CB1-E08` (`copy`, permissão
        // `create`: a cópia é uma configuração nova, e quem não pode criar não
        // pode copiar).
        Route::post('/{id}/preview', [ItemConfigurationController::class, 'preview'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.configurations,update');

        Route::post('/{id}/copy', [ItemConfigurationController::class, 'copy'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.configurations,create');

        // R9 §5.8 / DEV-07 — `PC-1`: congelamento do custo do item. Permissão
        // `update` porque congelar **muda** o estado comercial do item (a partir
        // daqui o snapshot é a verdade do orçamento, §6.1), como na `preview`.
        // Sem `PUT`/`PATCH`/`DELETE`: o snapshot é append-only (§6.5).
        Route::post('/{id}/cost-snapshots', [CostSnapshotController::class, 'store'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.configurations,update');
    });

/**
 * ARQ-02 **R9** §5.8 / DEV-07 — leitura do **custo congelado** (`PC-1`).
 *
 * Prefixo próprio (`cost-snapshots`), e **não** sob `configurations`: o snapshot
 * é endereçado pelo próprio id depois de gravado, e a leitura não deve exigir a
 * configuração — ela continua possível quando a configuração deixa de ser
 * reproduzível, que é exatamente quando alguém precisa ler o registro (§6.4).
 *
 * O snapshot em si é **append-only**, correção é um snapshot novo (§6.5): não há
 * `PUT`/`PATCH`/`DELETE` de custo. `/{id}` é numérico.
 *
 * **DEV-08 (R2) acrescenta a operação de preço** — `POST /{id}/price`, §5.8.1 —
 * e ela **não** grava nada (`PC-3 = A`): calcula com a versão de política
 * informada e devolve `200`, sem tocar `quote_item_price_snapshots`. Por isso a
 * permissão é **`commercial.pricing,create`** (escopo próprio, provisionado por
 * `2026_11_20_120000_*`), e não a de configuração: **formar preço** é ato
 * distinto de **configurar o item** e de **congelar o custo**. `POST` porque o
 * cálculo recebe corpo com a versão escolhida, não porque crie registro.
 */
Route::prefix('api/v1/commercial/cost-snapshots')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/{id}', [CostSnapshotController::class, 'show'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.configurations,view');

        Route::post('/{id}/price', [PriceCalculationController::class, 'calculate'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.pricing,create');
    });

/**
 * SPEC GRAF-COM-B1-ARQ-02 R6.3 §5.2/§5.6 — gestão das regras de custo comercial:
 * `CB1-E09` (listagem), `CB1-E10` (escrita) e `CB1-E11` (estado).
 *
 * **Prefixos diferentes de propósito**: `cost-rules` é recurso próprio (não vive
 * sob `configurations`, que é da configuração de item por versão) e a permissão
 * é `commercial.cost_rules`, não `commercial.configurations` — dois escopos
 * provisionados separadamente (F3, `CB1-E10` × `CB1-E08`).
 *
 * Permissão por operação, como nos outros recursos: `view` na leitura, `create`
 * no `POST`, `update` no `PUT` **e** no `PATCH /status` (ligar/desligar é
 * alteração, não criação). Sem `DELETE` (§5.1).
 *
 * `/{id}` é numérico (`whereNumber`) e a rota `PATCH /{id}/status` é declarada
 * depois do `PUT` porque os métodos são disjuntos — nenhuma das duas captura a
 * outra.
 */
Route::prefix('api/v1/commercial/cost-rules')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/', [ItemCostRuleController::class, 'index'])
            ->middleware('module.permission:commercial.cost_rules,view');

        Route::post('/', [ItemCostRuleController::class, 'store'])
            ->middleware('module.permission:commercial.cost_rules,create');

        Route::put('/{id}', [ItemCostRuleController::class, 'update'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.cost_rules,update');

        Route::patch('/{id}/status', [ItemCostRuleController::class, 'updateStatus'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.cost_rules,update');
    });

/**
 * SPEC GRAF-COM-B1-ARQ-02 R7 §5.7 — política de precificação (`CB1-E12`…`CB1-E16`,
 * F6-B).
 *
 * Cinco rotas para cinco operações do contrato: capacidades, listagem, detalhe,
 * criação (política + versão 1) e nova versão. O recurso vive em prefixo
 * próprio (`pricing-policies`) com escopo `commercial.pricing_policies`:
 * markup é decisão de preço, não configuração de custo — separar os escopos é
 * o que permite dar `create` de política sem dar `update` de regra de custo.
 *
 * Permissão por operação, como nos outros recursos: `view` na leitura,
 * `create` no `POST /` (recurso novo), `update` no `POST /{id}/versions`
 * (versão nova **é** alteração da política existente).
 *
 * `/{id}` é numérico (`whereNumber`) e `/permissions` é declarado **antes**
 * dele para não ser capturado como identificador. Sem `PUT`/`PATCH`/`DELETE`
 * em nenhum nível: versão publicada não se edita nem se apaga (§5.7, §6.5).
 */
Route::prefix('api/v1/commercial/pricing-policies')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/permissions', [PricingPolicyController::class, 'permissions'])
            ->middleware('module.permission:commercial.pricing_policies,view');

        Route::get('/', [PricingPolicyController::class, 'index'])
            ->middleware('module.permission:commercial.pricing_policies,view');

        Route::post('/', [PricingPolicyController::class, 'store'])
            ->middleware('module.permission:commercial.pricing_policies,create');

        Route::get('/{id}', [PricingPolicyController::class, 'show'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.pricing_policies,view');

        Route::post('/{id}/versions', [PricingPolicyController::class, 'storeVersion'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.pricing_policies,update');
    });

/**
 * GRAF-COM-B2-ORC-01 — **orçamento** em rascunho (`CB2-E01`…`CB2-E03`).
 *
 * Três rotas e três operações: abrir o rascunho, ler o rascunho e incluir uma
 * linha. O recurso vive em prefixo próprio (`quotes`) com escopo
 * `commercial.quotes`, provisionado por `2026_11_25_120100_*` — o orçamento é
 * **ato comercial**, não configuração de item: separar os escopos é o que
 * permite dar `create` de orçamento sem dar `update` de configuração.
 *
 * Permissão por operação, como nos vizinhos: `create` nas escritas e `view` nas
 * leituras. `POST /{id}/items` é declarado depois de `/{id}` por legibilidade;
 * não há colisão porque os dois são literais distintos com `whereNumber`.
 *
 * ## `GRAF-COM-B2-ORC-FINAL-01` — ciclo completo do rascunho
 *
 * Quatro rotas novas, todas sob o **mesmo** escopo (`commercial.quotes`), que
 * levam o recurso de três para **sete** rotas:
 *
 * | Rota | Operação | Permissão |
 * | --- | --- | --- |
 * | `GET /` | listagem paginada (`D-AUD-04`) | `view` |
 * | `POST /preview` | custo e preço **sem gravar** (`D-AUD-07`/`08`) | `view` |
 * | `DELETE /{id}/items/{item}` | remove linha e recalcula (`D-AUD-05`) | `create` |
 * | `PATCH /{id}/discard` | descarte lógico (`D-AUD-06`) | `create` |
 *
 * `POST /preview` é declarado **antes** de `/{id}` e não colide com ele porque
 * os métodos diferem e `/{id}` é numérico. A prévia exige só `view`: simular
 * não altera configuração nem política, e é justamente a permissão que o
 * vendedor tem (`P-AUD-04`).
 *
 * **Sem `PUT`/`PATCH` do cabeçalho e sem `DELETE` do orçamento**: o rascunho
 * não edita cliente nesta entrega e o descarte é lógico. `status`, número,
 * validade, desconto, envio e aprovação continuam fora (`P-AUD-05`/`P-AUD-06`).
 */
Route::prefix('api/v1/commercial/quotes')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/', [QuoteController::class, 'index'])
            ->middleware('module.permission:commercial.quotes,view');

        Route::post('/', [QuoteController::class, 'store'])
            ->middleware('module.permission:commercial.quotes,create');

        Route::post('/preview', [QuoteController::class, 'preview'])
            ->middleware('module.permission:commercial.quotes,view');

        Route::get('/{id}', [QuoteController::class, 'show'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.quotes,view');

        Route::post('/{id}/items', [QuoteController::class, 'storeItem'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.quotes,create');

        Route::delete('/{id}/items/{item}', [QuoteController::class, 'destroyItem'])
            ->whereNumber('id')
            ->whereNumber('item')
            ->middleware('module.permission:commercial.quotes,create');

        Route::patch('/{id}/discard', [QuoteController::class, 'discard'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.quotes,create');
    });

