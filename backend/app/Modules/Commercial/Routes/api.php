<?php

use App\Modules\Commercial\Controllers\CatalogCategoryController;
use App\Modules\Commercial\Controllers\CatalogItemController;
use App\Modules\Commercial\Controllers\CustomerController;
use App\Modules\Commercial\Controllers\ItemConfigurationController;
use App\Modules\Commercial\Controllers\ItemCostRuleController;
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
    });

/**
 * SPEC GRAF-COM-B1-ARQ-02 R6.1 §5.6 — `CB1-E10`: gestão das regras de custo
 * comercial.
 *
 * **Prefixos diferentes de propósito**: `cost-rules` é recurso próprio (não vive
 * sob `configurations`, que é da configuração de item por versão) e a permissão
 * é `commercial.cost_rules`, não `commercial.configurations` — dois escopos
 * provisionados separadamente (F3, `CB1-E10` × `CB1-E08`).
 *
 * `POST` exige `create`; `PUT` exige `update`. Sem `DELETE` (§5.1) e sem `GET`
 * nesta fase (§5.6.2).
 */
Route::prefix('api/v1/commercial/cost-rules')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::post('/', [ItemCostRuleController::class, 'store'])
            ->middleware('module.permission:commercial.cost_rules,create');

        Route::put('/{id}', [ItemCostRuleController::class, 'update'])
            ->whereNumber('id')
            ->middleware('module.permission:commercial.cost_rules,update');
    });

