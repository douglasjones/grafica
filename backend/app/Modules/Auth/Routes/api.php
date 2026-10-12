<?php

use App\Modules\Auth\Controllers\AuthController;
use App\Modules\Auth\Controllers\UserController;
use Illuminate\Support\Facades\Route;

Route::prefix('api/v1/auth')->group(function () {
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');

    Route::middleware(['token.expiration', 'auth:sanctum', 'company.context'])->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::post('/change-password', [AuthController::class, 'changePassword']);
    });

    Route::middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])->group(function () {
        Route::post('/switch-company', [AuthController::class, 'switchCompany']);
        Route::get('/me', [AuthController::class, 'me']);
    });
});

Route::prefix('api/v1/users')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/', [UserController::class, 'index'])->middleware('module.permission:users.cadastro,view');
        Route::get('/{id}', [UserController::class, 'show'])->middleware('module.permission:users.cadastro,view');
        Route::post('/', [UserController::class, 'store'])->middleware('module.permission:users.cadastro,create');
        Route::put('/{id}', [UserController::class, 'update'])->middleware('module.permission:users.cadastro,update');
        Route::post('/{id}/reset-password', [UserController::class, 'resetPassword'])->middleware('module.permission:users.cadastro,update');
        Route::delete('/{id}', [UserController::class, 'destroy'])->middleware('module.permission:users.cadastro,delete');
    });
