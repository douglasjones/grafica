<?php

namespace App\Modules\Materials\Routes;

use App\Modules\Materials\Controllers\MaterialCategoryController;
use App\Modules\Materials\Controllers\MaterialController;
use Illuminate\Support\Facades\Route;

/**
 * SPEC GRAF-BASE-01 §4 — rotas de Recursos produtivos > Materiais e insumos.
 *
 * Toda rota exige autenticação, contexto de empresa e permissão de módulo
 * (`productive.materials` e `productive.material_categories`). Não existe rota
 * de exclusão: o encerramento do uso é a inativação (`PATCH .../status`).
 * `/options` é declarado antes de `/{id}` para não ser capturado como
 * identificador, e `/{id}/cost-history` pertence ao escopo do material.
 */
Route::prefix('api/v1/materials')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/permissions', [MaterialController::class, 'permissions'])
            ->middleware('module.permission:productive.materials,view');

        Route::get('/options', [MaterialController::class, 'options'])
            ->middleware('module.permission:productive.materials,view');

        Route::get('/', [MaterialController::class, 'index'])
            ->middleware('module.permission:productive.materials,view');

        Route::post('/', [MaterialController::class, 'store'])
            ->middleware('module.permission:productive.materials,create');

        Route::get('/{id}', [MaterialController::class, 'show'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.materials,view');

        Route::get('/{id}/cost-history', [MaterialController::class, 'costHistory'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.materials,view');

        Route::put('/{id}', [MaterialController::class, 'update'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.materials,update');

        Route::patch('/{id}/status', [MaterialController::class, 'updateStatus'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.materials,update');
    });

Route::prefix('api/v1/material-categories')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/permissions', [MaterialCategoryController::class, 'permissions'])
            ->middleware('module.permission:productive.material_categories,view');

        Route::get('/options', [MaterialCategoryController::class, 'options'])
            ->middleware('module.permission:productive.material_categories,view');

        Route::get('/', [MaterialCategoryController::class, 'index'])
            ->middleware('module.permission:productive.material_categories,view');

        Route::post('/', [MaterialCategoryController::class, 'store'])
            ->middleware('module.permission:productive.material_categories,create');

        Route::get('/{id}', [MaterialCategoryController::class, 'show'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.material_categories,view');

        Route::put('/{id}', [MaterialCategoryController::class, 'update'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.material_categories,update');

        Route::patch('/{id}/status', [MaterialCategoryController::class, 'updateStatus'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.material_categories,update');
    });
