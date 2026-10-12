<?php

use App\Modules\Cpanel\Controllers\AvailableServiceController;
use App\Modules\Cpanel\Controllers\CompanyCnpjController;
use App\Modules\Cpanel\Controllers\CompanyController;
use App\Modules\Cpanel\Controllers\DashboardController;
use App\Modules\Cpanel\Controllers\GroupTemplateController;
use App\Modules\Cpanel\Controllers\PlanController;
use Illuminate\Support\Facades\Route;

Route::prefix('api/v1/cpanel')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed', 'superadmin'])
    ->group(function () {
        Route::get('/dashboard', [DashboardController::class, 'index']);
        Route::get('/plans', [PlanController::class, 'index']);
        Route::get('/available-services', [AvailableServiceController::class, 'index']);
        Route::get('/group-templates', [GroupTemplateController::class, 'index']);
        Route::get('/group-templates/modules', [GroupTemplateController::class, 'modules']);
        Route::post('/group-templates', [GroupTemplateController::class, 'store']);
        Route::get('/group-templates/{id}', [GroupTemplateController::class, 'show']);
        Route::put('/group-templates/{id}', [GroupTemplateController::class, 'update']);
        Route::post('/group-templates/{id}/duplicate', [GroupTemplateController::class, 'duplicate']);
        Route::delete('/group-templates/{id}', [GroupTemplateController::class, 'destroy']);
        Route::get('/cnpj/{cnpj}', [CompanyCnpjController::class, 'lookup']);
        Route::post('/companies/check-cnpj', [CompanyCnpjController::class, 'checkDuplicate']);
        Route::get('/companies', [CompanyController::class, 'index']);
        Route::get('/companies/{id}', [CompanyController::class, 'show']);
        Route::post('/companies', [CompanyController::class, 'store']);
        Route::put('/companies/{id}', [CompanyController::class, 'update']);
        Route::get('/companies/{id}/documents', [CompanyController::class, 'listDocuments']);
        Route::post('/companies/{id}/documents', [CompanyController::class, 'storeDocument']);
        Route::put('/companies/{id}/documents/{documentId}', [CompanyController::class, 'updateDocument']);
        Route::delete('/companies/{id}/documents/{documentId}', [CompanyController::class, 'destroyDocument']);
        Route::put('/companies/{id}/documents/{documentId}/set-main', [CompanyController::class, 'setMainDocument']);
        Route::post('/companies/{id}/suspend', [CompanyController::class, 'suspend']);
        Route::post('/companies/{id}/reactivate', [CompanyController::class, 'reactivate']);
        Route::post('/companies/{id}/cancel', [CompanyController::class, 'cancel']);
        Route::post('/companies/{id}/impersonate', [CompanyController::class, 'impersonate']);
    });
