<?php

namespace App\Modules\Cpanel\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Cpanel\Services\CnpjLookupService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class CompanyCnpjController extends Controller
{
    public function __construct(private readonly CnpjLookupService $cnpjLookupService)
    {
    }

    public function lookup(string $cnpj): JsonResponse
    {
        try {
            $data = $this->cnpjLookupService->lookup($cnpj);
        } catch (RuntimeException $exception) {
            throw ValidationException::withMessages([
                'cnpj' => [$exception->getMessage()],
            ]);
        }

        return response()->json([
            'data' => $data,
        ]);
    }

    public function checkDuplicate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'cnpj' => ['required', 'string'],
            'ignore_company_id' => ['nullable', 'integer'],
            'ignore_document_id' => ['nullable', 'integer'],
        ]);

        $cnpj = preg_replace('/\D/', '', (string) $validated['cnpj']) ?? '';
        $ignoreCompanyId = isset($validated['ignore_company_id']) ? (int) $validated['ignore_company_id'] : null;
        $ignoreDocumentId = isset($validated['ignore_document_id']) ? (int) $validated['ignore_document_id'] : null;

        if (!$this->cnpjLookupService->isValidCnpj($cnpj)) {
            throw ValidationException::withMessages([
                'cnpj' => ['CNPJ em formato inválido.'],
            ]);
        }

        $duplicate = DB::table('company_documents as document')
            ->join('companies as company', 'company.id', '=', 'document.company_id')
            ->whereNull('document.deleted_at')
            ->whereNull('company.deleted_at')
            ->where('document.cnpj', $cnpj)
            ->when($ignoreDocumentId, fn ($query) => $query->where('document.id', '!=', $ignoreDocumentId))
            ->select([
                'company.id as company_id',
                'company.name as company_name',
                'company.status as company_status',
                'document.id as document_id',
                'document.is_main as is_main',
            ])
            ->first();

        if (!$duplicate) {
            $duplicate = DB::table('companies')
                ->whereNull('deleted_at')
                ->where('cnpj', $cnpj)
                ->when($ignoreCompanyId, fn ($query) => $query->where('id', '!=', $ignoreCompanyId))
                ->select([
                    'id as company_id',
                    'name as company_name',
                    'status as company_status',
                ])
                ->first();
        }

        return response()->json([
            'data' => [
                'exists' => (bool) $duplicate,
                'company' => $duplicate ? [
                    'id' => (int) $duplicate->company_id,
                    'name' => (string) $duplicate->company_name,
                    'status' => (string) $duplicate->company_status,
                ] : null,
                'document_id' => isset($duplicate->document_id) ? (int) $duplicate->document_id : null,
                'is_main' => isset($duplicate->is_main) ? (bool) $duplicate->is_main : null,
            ],
        ]);
    }
}
