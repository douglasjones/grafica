<?php

namespace App\Modules\TechnicalSheets\Routes;

use App\Modules\TechnicalSheets\Controllers\TechnicalSheetController;
use Illuminate\Support\Facades\Route;

/**
 * SPEC GRAF-BASE-04.B §5.1 — rotas de Cadastros técnicos > Fichas técnicas.
 *
 * Prefixo plano `/api/v1/technical-sheets` (C-09). Toda rota exige
 * autenticação, contexto de empresa, senha trocada e a permissão
 * `productive.technical_sheets` com a habilidade correspondente.
 *
 * `/permissions` e `/options` vêm antes de `/{id}`; `{id}` e `{versionId}` usam
 * `whereNumber`. Não existe exclusão de versão ativa: descartar só vale para
 * rascunho e inativar é a retirada de uso.
 */
Route::prefix('api/v1/technical-sheets')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/permissions', [TechnicalSheetController::class, 'permissions'])
            ->middleware('module.permission:productive.technical_sheets,view');

        Route::get('/options', [TechnicalSheetController::class, 'options'])
            ->middleware('module.permission:productive.technical_sheets,view');

        Route::get('/', [TechnicalSheetController::class, 'index'])
            ->middleware('module.permission:productive.technical_sheets,view');

        Route::post('/', [TechnicalSheetController::class, 'store'])
            ->middleware('module.permission:productive.technical_sheets,create');

        Route::get('/{id}/versions', [TechnicalSheetController::class, 'versions'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.technical_sheets,view');

        Route::post('/{id}/versions', [TechnicalSheetController::class, 'storeVersion'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.technical_sheets,update');

        Route::get('/{id}/versions/{versionId}', [TechnicalSheetController::class, 'showVersion'])
            ->whereNumber('id')
            ->whereNumber('versionId')
            ->middleware('module.permission:productive.technical_sheets,view');

        Route::get('/{id}/versions/{versionId}/cost', [TechnicalSheetController::class, 'versionCost'])
            ->whereNumber('id')
            ->whereNumber('versionId')
            ->middleware('module.permission:productive.technical_sheets,view');

        Route::put('/{id}/versions/{versionId}', [TechnicalSheetController::class, 'updateVersion'])
            ->whereNumber('id')
            ->whereNumber('versionId')
            ->middleware('module.permission:productive.technical_sheets,update');

        Route::patch(
            '/{id}/versions/{versionId}/status',
            [TechnicalSheetController::class, 'updateVersionStatus']
        )
            ->whereNumber('id')
            ->whereNumber('versionId')
            ->middleware('module.permission:productive.technical_sheets,update');

        Route::delete('/{id}/versions/{versionId}', [TechnicalSheetController::class, 'destroyVersion'])
            ->whereNumber('id')
            ->whereNumber('versionId')
            ->middleware('module.permission:productive.technical_sheets,update');

        Route::get('/{id}', [TechnicalSheetController::class, 'show'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.technical_sheets,view');

        Route::put('/{id}', [TechnicalSheetController::class, 'update'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.technical_sheets,update');

        Route::delete('/{id}', [TechnicalSheetController::class, 'destroy'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.technical_sheets,delete');
    });
