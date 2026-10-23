<?php

namespace App\Modules\ProductiveProcesses\Routes;

use App\Modules\ProductiveProcesses\Controllers\ProductiveOperationController;
use App\Modules\ProductiveProcesses\Controllers\ProductiveProcessCategoryController;
use App\Modules\ProductiveProcesses\Controllers\ProductiveProcessController;
use Illuminate\Support\Facades\Route;

/**
 * SPEC GRAF-BASE-03 §4 — rotas de Cadastros técnicos > Processos produtivos.
 *
 * Três recursos:
 * - `/api/v1/productive-process-categories` → categorias de processo, sob a
 *   permissão `productive.processes`;
 * - `/api/v1/productive-processes` → processos produtivos
 *   (`productive.processes`);
 * - `/api/v1/productive-operations` → operações e acabamentos
 *   (`productive.operations`).
 *
 * Todas exigem autenticação, contexto de empresa e permissão de módulo. Não há
 * rota de exclusão: registros são inativados (`PATCH .../status`), preservando
 * histórico e vínculos. `/options` e `/permissions` são declarados antes de
 * `/{id}` para não serem capturados como identificador.
 */
Route::prefix('api/v1/productive-process-categories')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/permissions', [ProductiveProcessCategoryController::class, 'permissions'])
            ->middleware('module.permission:productive.processes,view');

        Route::get('/options', [ProductiveProcessCategoryController::class, 'options'])
            ->middleware('module.permission:productive.processes,view');

        Route::get('/', [ProductiveProcessCategoryController::class, 'index'])
            ->middleware('module.permission:productive.processes,view');

        Route::post('/', [ProductiveProcessCategoryController::class, 'store'])
            ->middleware('module.permission:productive.processes,create');

        Route::get('/{id}', [ProductiveProcessCategoryController::class, 'show'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.processes,view');

        Route::put('/{id}', [ProductiveProcessCategoryController::class, 'update'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.processes,update');

        Route::patch('/{id}/status', [ProductiveProcessCategoryController::class, 'updateStatus'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.processes,update');
    });

Route::prefix('api/v1/productive-processes')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/permissions', [ProductiveProcessController::class, 'permissions'])
            ->middleware('module.permission:productive.processes,view');

        Route::get('/options', [ProductiveProcessController::class, 'options'])
            ->middleware('module.permission:productive.processes,view');

        Route::get('/', [ProductiveProcessController::class, 'index'])
            ->middleware('module.permission:productive.processes,view');

        Route::post('/', [ProductiveProcessController::class, 'store'])
            ->middleware('module.permission:productive.processes,create');

        Route::get('/{id}', [ProductiveProcessController::class, 'show'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.processes,view');

        Route::put('/{id}', [ProductiveProcessController::class, 'update'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.processes,update');

        Route::patch('/{id}/status', [ProductiveProcessController::class, 'updateStatus'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.processes,update');
    });

Route::prefix('api/v1/productive-operations')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/permissions', [ProductiveOperationController::class, 'permissions'])
            ->middleware('module.permission:productive.operations,view');

        Route::get('/options', [ProductiveOperationController::class, 'options'])
            ->middleware('module.permission:productive.operations,view');

        Route::get('/', [ProductiveOperationController::class, 'index'])
            ->middleware('module.permission:productive.operations,view');

        Route::post('/', [ProductiveOperationController::class, 'store'])
            ->middleware('module.permission:productive.operations,create');

        Route::get('/{id}', [ProductiveOperationController::class, 'show'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.operations,view');

        Route::put('/{id}', [ProductiveOperationController::class, 'update'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.operations,update');

        Route::patch('/{id}/status', [ProductiveOperationController::class, 'updateStatus'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.operations,update');
    });
