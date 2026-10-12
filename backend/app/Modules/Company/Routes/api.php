<?php

use App\Modules\Company\Controllers\CompanyCnpjController;
use App\Modules\Company\Controllers\CompanyDocumentController;
use App\Modules\Company\Controllers\CompanyProfileController;
use App\Modules\Company\Controllers\CompanyServiceController;
use App\Modules\Company\Controllers\CompanySettingsController;
use Illuminate\Support\Facades\Route;

Route::prefix('api/v1/company')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {
        Route::get('/profile', [CompanyProfileController::class, 'show'])->middleware('module.permission:settings.empresa,view');
        Route::put('/profile', [CompanyProfileController::class, 'update'])->middleware('module.permission:settings.empresa,update');
        Route::get('/cnpj/{cnpj}', [CompanyCnpjController::class, 'lookup']);
        Route::post('/check-cnpj', [CompanyCnpjController::class, 'checkDuplicate']);
        Route::get('/settings', [CompanySettingsController::class, 'show'])->middleware('module.permission:settings.parametros,view');
        Route::put('/settings', [CompanySettingsController::class, 'update'])->middleware('module.permission:settings.parametros,update');
        Route::get('/services', [CompanyServiceController::class, 'index']);
        Route::put('/services/{id}', [CompanyServiceController::class, 'update']);
        Route::get('/documents', [CompanyDocumentController::class, 'index'])->middleware('module.permission:settings.cnpjs,view');
        Route::post('/documents', [CompanyDocumentController::class, 'store'])->middleware('module.permission:settings.cnpjs,create');
        Route::put('/documents/{id}', [CompanyDocumentController::class, 'update'])->middleware('module.permission:settings.cnpjs,update');
        Route::delete('/documents/{id}', [CompanyDocumentController::class, 'destroy'])->middleware('module.permission:settings.cnpjs,delete');
        Route::put('/documents/{id}/set-main', [CompanyDocumentController::class, 'setMain'])->middleware('module.permission:settings.cnpjs,update');
    });
