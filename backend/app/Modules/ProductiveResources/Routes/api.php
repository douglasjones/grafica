<?php

namespace App\Modules\ProductiveResources\Routes;

use App\Modules\ProductiveResources\Controllers\ProductiveResourceController;
use Illuminate\Support\Facades\Route;

/**
 * SPEC GRAF-BASE-02 §4 — rotas de Recursos produtivos > Máquinas e equipamentos.
 *
 * Toda rota exige autenticação, contexto de empresa e permissão de módulo
 * (`productive.resources`). Não existe rota de exclusão: o encerramento do uso
 * do equipamento é a inativação (`PATCH .../status`). `/options` e
 * `/permissions` são declarados antes de `/{id}` para não serem capturados como
 * identificador, e `/{id}/cost-history` pertence ao escopo do recurso.
 */
Route::prefix('api/v1/productive-resources')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/permissions', [ProductiveResourceController::class, 'permissions'])
            ->middleware('module.permission:productive.resources,view');

        Route::get('/options', [ProductiveResourceController::class, 'options'])
            ->middleware('module.permission:productive.resources,view');

        Route::get('/', [ProductiveResourceController::class, 'index'])
            ->middleware('module.permission:productive.resources,view');

        Route::post('/', [ProductiveResourceController::class, 'store'])
            ->middleware('module.permission:productive.resources,create');

        Route::get('/{id}', [ProductiveResourceController::class, 'show'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.resources,view');

        Route::get('/{id}/cost-history', [ProductiveResourceController::class, 'costHistory'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.resources,view');

        Route::put('/{id}', [ProductiveResourceController::class, 'update'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.resources,update');

        Route::patch('/{id}/status', [ProductiveResourceController::class, 'updateStatus'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.resources,update');
    });
