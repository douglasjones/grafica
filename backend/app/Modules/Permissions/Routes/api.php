<?php

use App\Modules\Permissions\Controllers\GroupController;
use App\Modules\Permissions\Controllers\ModuleController;
use Illuminate\Support\Facades\Route;

Route::prefix('api/v1')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/groups', [GroupController::class, 'index'])->middleware('module.permission:users.perfis,view');
        Route::post('/groups', [GroupController::class, 'store'])->middleware('module.permission:users.perfis,create');
        Route::get('/groups/{id}', [GroupController::class, 'show'])->middleware('module.permission:users.perfis,view');
        Route::put('/groups/{id}', [GroupController::class, 'update'])->middleware('module.permission:users.perfis,update');
        Route::delete('/groups/{id}', [GroupController::class, 'destroy'])->middleware('module.permission:users.perfis,delete');
        Route::post('/groups/{id}/duplicate', [GroupController::class, 'duplicate'])->middleware('module.permission:users.perfis,create');
        Route::get('/groups/{id}/permissions', [GroupController::class, 'permissions'])->middleware('module.permission:users.perfis,view');
        Route::post('/groups/{id}/permissions', [GroupController::class, 'savePermissions'])->middleware('module.permission:users.perfis,update');
        Route::put('/groups/{id}/permissions', [GroupController::class, 'savePermissions'])->middleware('module.permission:users.perfis,update');
        // GRAF-COM-B1-F3-SC-R13: operação composta (metadados + matriz atômicos).
        Route::put('/groups/{id}/profile', [GroupController::class, 'saveProfile'])->middleware('module.permission:users.perfis,update');
        Route::get('/modules', [ModuleController::class, 'index'])->middleware('module.permission:users.perfis,view');
    });
