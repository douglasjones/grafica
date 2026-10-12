<?php

use App\Modules\Clients\Controllers\ClientContactController;
use App\Modules\Clients\Controllers\ClientContractController;
use App\Modules\Clients\Controllers\ClientController;
use App\Modules\Clients\Controllers\ClientOccurrenceController;
use App\Modules\Clients\Controllers\ClientSegmentController;
use App\Modules\Clients\Controllers\ProposalController;
use Illuminate\Support\Facades\Route;

Route::prefix('api/v1')
    ->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])
    ->group(function () {

        // Dashboard
        Route::get('clients/dashboard', [ClientController::class, 'dashboard'])->middleware('module.permission:clients.cadastro,view');

        // Segmentos
        Route::get('client-segments', [ClientSegmentController::class, 'index'])->middleware('module.permission:clients.cadastro,view');
        Route::post('client-segments', [ClientSegmentController::class, 'store'])->middleware('module.permission:clients.cadastro,create');
        Route::put('client-segments/{id}', [ClientSegmentController::class, 'update'])->middleware('module.permission:clients.cadastro,update');
        Route::delete('client-segments/{id}', [ClientSegmentController::class, 'destroy'])->middleware('module.permission:clients.cadastro,delete');

        // Clientes
        Route::get('clients', [ClientController::class, 'index'])->middleware('module.permission:clients.cadastro,view');
        Route::post('clients', [ClientController::class, 'store'])->middleware('module.permission:clients.cadastro,create');
        Route::get('clients/{id}', [ClientController::class, 'show'])->middleware('module.permission:clients.cadastro,view');
        Route::put('clients/{id}', [ClientController::class, 'update'])->middleware('module.permission:clients.cadastro,update');
        Route::delete('clients/{id}', [ClientController::class, 'destroy'])->middleware('module.permission:clients.cadastro,delete');
        Route::put('clients/{id}/status', [ClientController::class, 'changeStatus'])->middleware('module.permission:clients.cadastro,update');

        // Contatos
        Route::get('clients/{clientId}/contacts', [ClientContactController::class, 'index'])->middleware('module.permission:clients.contatos,view');
        Route::post('clients/{clientId}/contacts', [ClientContactController::class, 'store'])->middleware('module.permission:clients.contatos,create');
        Route::put('client-contacts/{id}', [ClientContactController::class, 'update'])->middleware('module.permission:clients.contatos,update');
        Route::delete('client-contacts/{id}', [ClientContactController::class, 'destroy'])->middleware('module.permission:clients.contatos,delete');
        Route::put('client-contacts/{id}/set-main', [ClientContactController::class, 'setMain'])->middleware('module.permission:clients.contatos,update');

        // Ocorrências comerciais
        Route::get('clients/{clientId}/occurrences', [ClientOccurrenceController::class, 'index'])->middleware('module.permission:clients.cadastro,view');
        Route::post('clients/{clientId}/occurrences', [ClientOccurrenceController::class, 'store'])->middleware('module.permission:clients.cadastro,create');
        Route::put('client-occurrences/{id}', [ClientOccurrenceController::class, 'update'])->middleware('module.permission:clients.cadastro,update');

        // Propostas e Contratos
        Route::get('clients/{clientId}/proposals', [ProposalController::class, 'index'])->middleware('module.permission:clients.cadastro,view');
        Route::get('clients/{clientId}/contracts', [ClientContractController::class, 'index'])->middleware('module.permission:clients.cadastro,view');
        Route::post('clients/{clientId}/contracts', [ClientContractController::class, 'store'])->middleware('module.permission:clients.cadastro,create');
        Route::put('client-contracts/{id}', [ClientContractController::class, 'update'])->middleware('module.permission:clients.cadastro,update');
        Route::post('clients/{clientId}/proposals', [ProposalController::class, 'store'])->middleware('module.permission:clients.cadastro,create');
        Route::get('client-proposals/{id}', [ProposalController::class, 'show'])->middleware('module.permission:clients.cadastro,view');
        Route::put('client-proposals/{id}', [ProposalController::class, 'update'])->middleware('module.permission:clients.cadastro,update');
        Route::delete('client-proposals/{id}', [ProposalController::class, 'destroy'])->middleware('module.permission:clients.cadastro,delete');
        Route::post('client-proposals/{id}/create-version', [ProposalController::class, 'createVersion'])->middleware('module.permission:clients.cadastro,create');

        // Itens da proposta
        Route::post('client-proposals/{proposalId}/items', [ProposalController::class, 'addItem'])->middleware('module.permission:clients.cadastro,create');
        Route::put('client-proposal-items/{id}', [ProposalController::class, 'updateItem'])->middleware('module.permission:clients.cadastro,update');
        Route::delete('client-proposal-items/{id}', [ProposalController::class, 'deleteItem'])->middleware('module.permission:clients.cadastro,delete');

        // CNPJ Lookup/Validation
        Route::post('cnpj/lookup', [ClientController::class, 'lookupCnpj'])->middleware('module.permission:clients.cadastro,view');
        Route::post('cnpj/validate', [ClientController::class, 'validateCnpj'])->middleware('module.permission:clients.cadastro,view');
    });
