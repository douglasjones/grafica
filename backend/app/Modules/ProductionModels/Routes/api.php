<?php

namespace App\Modules\ProductionModels\Routes;

use App\Modules\ProductionModels\Controllers\ProductionModelController;
use Illuminate\Support\Facades\Route;

/**
 * SPEC GRAF-FT-MODELO-F1 §5.5 — rotas dos modelos produtivos.
 *
 * Prefixo `/api/v1/production-models` (flat, como as fichas). Mesmo bloco de
 * middleware dos módulos (`token.expiration`, `auth:sanctum`,
 * `company.context`, `password.changed`) + `module.permission` por habilidade.
 *
 * **Nenhum slug novo de permissão** (`E-03`): a autorização usa
 * `productive.technical_sheets`, então quem já administra fichas administra
 * modelos — e o provisionamento do F3 não precisa de migration.
 *
 * São **15 endpoints** (8 do F1 + `/permissions` + 6 do F2). Não existe rota de
 * exclusão de revisão nem restauração de modelo: só modelo nunca publicado pode
 * ser excluído (§5.5.2), e as rotas literais vêm antes de `/{id}`.
 */
Route::prefix('api/v1/production-models')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/permissions', [ProductionModelController::class, 'permissions'])
            ->middleware('module.permission:productive.technical_sheets,view');

        Route::get('/options', [ProductionModelController::class, 'options'])
            ->middleware('module.permission:productive.technical_sheets,view');

        Route::get('/', [ProductionModelController::class, 'index'])
            ->middleware('module.permission:productive.technical_sheets,view');

        Route::post('/', [ProductionModelController::class, 'store'])
            ->middleware('module.permission:productive.technical_sheets,create');

        Route::post('/from-technical-sheet', [ProductionModelController::class, 'promote'])
            ->middleware('module.permission:productive.technical_sheets,create');

        /**
         * F2 §6.1 — ciclo editorial. **Abrir revisão exige `create`** (§2.10
         * linha 399): a revisão é um registro novo, não uma edição do modelo, e
         * quem só pode alterar não abre vaga de trabalho. As transições de uma
         * revisão existente (`submit`, `publish`, `reject`) e o `/status` exigem
         * `update`, e a segregação de quem enviou é decidida no serviço (`403`),
         * não por slug.
         */
        Route::post('/{id}/revisions', [ProductionModelController::class, 'storeRevision'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.technical_sheets,create');

        Route::post('/{id}/revisions/{revisionId}/submit', [ProductionModelController::class, 'submitRevision'])
            ->whereNumber('id')
            ->whereNumber('revisionId')
            ->middleware('module.permission:productive.technical_sheets,update');

        Route::post('/{id}/revisions/{revisionId}/publish', [ProductionModelController::class, 'publishRevision'])
            ->whereNumber('id')
            ->whereNumber('revisionId')
            ->middleware('module.permission:productive.technical_sheets,update');

        Route::post('/{id}/revisions/{revisionId}/reject', [ProductionModelController::class, 'rejectRevision'])
            ->whereNumber('id')
            ->whereNumber('revisionId')
            ->middleware('module.permission:productive.technical_sheets,update');

        /**
         * Suspender, retomar e arquivar. Arquivar é irreversível e por isso pede
         * motivo (`D-F2-05`), mas continua sendo `update`: `delete` fica
         * reservado à exclusão de modelo nunca publicado (§5.5.2).
         */
        Route::patch('/{id}/status', [ProductionModelController::class, 'changeStatus'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.technical_sheets,update');

        Route::get('/{id}/integrity', [ProductionModelController::class, 'integrity'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.technical_sheets,view');

        Route::put('/{id}/revisions/{revisionId}', [ProductionModelController::class, 'updateRevision'])
            ->whereNumber('id')
            ->whereNumber('revisionId')
            ->middleware('module.permission:productive.technical_sheets,update');

        Route::get('/{id}', [ProductionModelController::class, 'show'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.technical_sheets,view');

        Route::put('/{id}', [ProductionModelController::class, 'update'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.technical_sheets,update');

        Route::delete('/{id}', [ProductionModelController::class, 'destroy'])
            ->whereNumber('id')
            ->middleware('module.permission:productive.technical_sheets,delete');
    });
