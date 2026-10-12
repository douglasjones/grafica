<?php

namespace App\Modules\Company\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Company\Requests\UpdateCompanyServiceRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class CompanyServiceController extends Controller
{
    public function index(): JsonResponse
    {
        $companyId = (int) app('company_id');
        $hasDescriptionColumn = Schema::hasColumn('available_services', 'description');

        $columns = [
            'available_services.id',
            'available_services.name',
            'available_services.slug',
            'available_services.type',
            'available_services.is_active',
            'available_services.is_required',
            DB::raw('COALESCE(company_module_settings.is_enabled, 0) as is_enabled'),
        ];

        if ($hasDescriptionColumn) {
            $columns[] = 'available_services.description';
        }

        $services = DB::table('available_services')
            ->leftJoin('company_module_settings', function ($join) use ($companyId) {
                $join->on('company_module_settings.service_id', '=', 'available_services.id')
                    ->where('company_module_settings.company_id', '=', $companyId);
            })
            ->where('available_services.is_active', true)
            ->orderBy('available_services.id')
            ->get($columns)
            ->map(function ($service) {
                return [
                    'id' => (int) $service->id,
                    'name' => (string) $service->name,
                    'description' => property_exists($service, 'description') && $service->description ? (string) $service->description : null,
                    'slug' => (string) $service->slug,
                    'type' => (string) $service->type,
                    'is_active' => (bool) $service->is_active,
                    'is_enabled' => (bool) $service->is_enabled,
                    'is_required' => (bool) $service->is_required,
                ];
            })
            ->values();

        return response()->json([
            'data' => $services,
        ]);
    }

    public function update(UpdateCompanyServiceRequest $request, int $id): JsonResponse
    {
        $validated = $request->validated();

        $companyId = (int) app('company_id');
        $service = DB::table('available_services')
            ->where('id', $id)
            ->where('is_active', true)
            ->first();

        if (!$service) {
            abort(404);
        }

        if (!$validated['is_enabled'] && (bool) $service->is_required) {
            return response()->json([
                'message' => 'Módulo obrigatório não pode ser desativado',
            ], 403);
        }

        DB::table('company_module_settings')->updateOrInsert(
            [
                'company_id' => $companyId,
                'service_id' => $id,
            ],
            [
                'is_enabled' => $validated['is_enabled'],
                'created_at' => now(),
                'updated_at' => now(),
            ]
        );

        return response()->json([
            'message' => 'Serviço atualizado',
        ]);
    }
}
