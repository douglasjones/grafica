<?php

use App\Modules\Settings\Controllers\ServiceController;
use Illuminate\Support\Facades\Route;

Route::prefix('api/v1')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('services', [ServiceController::class, 'index'])->middleware('module.permission:settings.parametros,view');
        Route::post('services', [ServiceController::class, 'store'])->middleware('module.permission:settings.parametros,create');
        Route::put('services/{id}', [ServiceController::class, 'update'])->middleware('module.permission:settings.parametros,update');
        Route::delete('services/{id}', [ServiceController::class, 'destroy'])->middleware('module.permission:settings.parametros,delete');

    });
