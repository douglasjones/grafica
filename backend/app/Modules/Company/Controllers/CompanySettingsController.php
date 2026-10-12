<?php

namespace App\Modules\Company\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Auth\Models\Company;
use App\Modules\Company\Requests\UpdateCompanySettingsRequest;
use Illuminate\Http\JsonResponse;

class CompanySettingsController extends Controller
{
    private const PAYROLL_PERIOD_DEFAULT = 'mes_padrao';
    private const DEFAULT_GEOLOCATION_RADIUS = 500;
    private const DEFAULT_FACIAL_THRESHOLD = 80;

    public function show(): JsonResponse
    {
        $company = Company::query()->findOrFail((int) app('company_id'));

        return response()->json([
            'data' => $this->payload($company),
        ]);
    }

    public function update(UpdateCompanySettingsRequest $request): JsonResponse
    {
        $company = Company::query()->findOrFail((int) app('company_id'));
        $validated = $request->validated();

        $settings = array_merge($this->defaultSettings($company), [
            'max_late_minutes' => (int) $validated['max_late_minutes'],
            'payroll_period' => (string) $validated['payroll_period'],
        ]);

        $company->update([
            'settings' => $settings,
        ]);

        return response()->json([
            'message' => 'Configurações atualizadas',
            'data' => $this->payload($company->fresh()),
        ]);
    }

    private function payload(Company $company): array
    {
        $settings = $this->defaultSettings($company);

        return [
            'id' => (int) $company->id,
            'company_id' => (int) $company->id,
            'geolocation_radius_meters' => $settings['geolocation_radius_meters'],
            'facial_recognition_enabled' => $settings['facial_recognition_enabled'],
            'facial_recognition_threshold' => $settings['facial_recognition_threshold'],
            'max_late_minutes' => $settings['max_late_minutes'],
            'payroll_period' => $settings['payroll_period'],
            'payroll_period_options' => [
                ['value' => 'mes_padrao', 'label' => 'Mês padrão (dia 1 ao último dia do mês)'],
                ['value' => 'meio_15', 'label' => 'Meio do mês — dia 15 a dia 15'],
                ['value' => 'meio_20', 'label' => 'Meio do mês — dia 20 a dia 20'],
                ['value' => 'meio_25', 'label' => 'Meio do mês — dia 25 a dia 25'],
            ],
            'readonly_source_label' => 'Definido pelo GPROS',
        ];
    }

    private function defaultSettings(Company $company): array
    {
        $settings = $company->settings ?? [];

        return array_merge([
            'geolocation_radius_meters' => self::DEFAULT_GEOLOCATION_RADIUS,
            'facial_recognition_enabled' => true,
            'facial_recognition_threshold' => $settings['facial_accuracy_percent'] ?? self::DEFAULT_FACIAL_THRESHOLD,
            'max_late_minutes' => 30,
            'payroll_period' => self::PAYROLL_PERIOD_DEFAULT,
        ], $settings, [
            'facial_recognition_threshold' => $settings['facial_recognition_threshold'] ?? $settings['facial_accuracy_percent'] ?? self::DEFAULT_FACIAL_THRESHOLD,
        ]);
    }
}
