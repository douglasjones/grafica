<?php

use App\Modules\Commercial\Controllers\CatalogCategoryController;
use App\Modules\Commercial\Controllers\CatalogItemController;
use App\Modules\Commercial\Controllers\CustomerController;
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

