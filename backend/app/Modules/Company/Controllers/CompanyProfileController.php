<?php

namespace App\Modules\Company\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Auth\Models\Company;
use App\Modules\Company\Requests\UpdateCompanyProfileRequest;
use App\Modules\Company\Models\CompanyDocument;
use Illuminate\Http\JsonResponse;

class CompanyProfileController extends Controller
{
    public function show(): JsonResponse
    {
        $company = Company::query()->findOrFail((int) app('company_id'));

        return response()->json([
            'data' => $this->payload($company),
        ]);
    }

    public function update(UpdateCompanyProfileRequest $request): JsonResponse
    {
        $company = Company::query()->findOrFail((int) app('company_id'));
        $validated = $request->validated();

        $company->update([
            'name' => $validated['name'],
            'razao_social' => $validated['razao_social'],
            'nome_fantasia' => $validated['nome_fantasia'] ?? null,
            'email' => $validated['email'],
            'telefone' => $validated['telefone'] ?? null,
            'endereco' => $validated['endereco'],
            'corporate_email' => $validated['corporate_email'] ?? $company->corporate_email,
            'timezone' => $validated['timezone'] ?? $company->timezone,
            'updated_by' => $request->user()?->id,
        ]);

        return response()->json([
            'message' => 'Perfil da empresa atualizado com sucesso.',
            'data' => $this->payload($company->fresh()),
        ]);
    }

    private function payload(Company $company): array
    {
        $mainDocument = CompanyDocument::query()
            ->company($company->id)
            ->where('is_main', true)
            ->first();

        return [
            'id' => (int) $company->id,
            'name' => (string) $company->name,
            'razao_social' => (string) ($company->razao_social ?? $company->name),
            'nome_fantasia' => $company->nome_fantasia,
            'email' => $company->email,
            'telefone' => $company->telefone,
            'corporate_email' => $company->corporate_email,
            'timezone' => $company->timezone ?: 'America/Sao_Paulo',
            'endereco' => $company->endereco ?? [
                'cep' => '',
                'rua' => '',
                'numero' => '',
                'complemento' => '',
                'bairro' => '',
                'cidade' => '',
                'uf' => '',
            ],
            'cnpj_principal' => $mainDocument?->cnpj,
            'plano' => $company->plan?->name,
            'status' => $company->status,
        ];
    }
}
