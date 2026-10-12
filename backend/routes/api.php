<?php

use App\Modules\Diagnostic\Controllers\DiagnosticController;
use App\Modules\Permissions\Controllers\MenuController;
use Illuminate\Support\Facades\Route;

Route::get('/v1/health', function () {
    return response()->json([
        'status' => 'ok',
        'timestamp' => now()->toISOString(),
        'version' => config('app.gpros_version'),
    ]);
});

Route::middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed', 'admin'])
    ->get('/v1/diagnostic', [DiagnosticController::class, 'index']);

Route::middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->get('/v1/me/modules', [MenuController::class, 'index']);
