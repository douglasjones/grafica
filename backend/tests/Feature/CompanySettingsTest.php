<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CompanySettingsTest extends TestCase
{
    use DatabaseTransactions;

    public function test_get_company_settings_returns_current_company_data(): void
    {
        [$user, $company, $token] = $this->createAdminUser();

        $this->withToken($token)
            ->getJson('/api/v1/company/settings')
            ->assertOk()
            ->assertJsonPath('data.id', $company->id)
            ->assertJsonPath('data.max_late_minutes', 30)
            ->assertJsonPath('data.payroll_period', 'mes_padrao')
            ->assertJsonPath('data.geolocation_radius_meters', 500)
            ->assertJsonPath('data.facial_recognition_enabled', true)
            ->assertJsonPath('data.facial_recognition_threshold', 80);
    }

    public function test_put_company_settings_validates_and_updates_client_fields_only(): void
    {
        [, $company, $token] = $this->createAdminUser();

        $this->withToken($token)
            ->putJson('/api/v1/company/settings', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'max_late_minutes',
                'payroll_period',
            ]);

        $payload = [
            'max_late_minutes' => 35,
            'payroll_period' => 'meio_20',
            'geolocation_radius_meters' => 9999,
        ];

        $this->withToken($token)
            ->putJson('/api/v1/company/settings', $payload)
            ->assertOk()
            ->assertJsonPath('data.max_late_minutes', 35)
            ->assertJsonPath('data.payroll_period', 'meio_20')
            ->assertJsonPath('data.geolocation_radius_meters', 500);

        $company->refresh();

        // Colunas JSON do MySQL reordenam as chaves (por tamanho), então a
        // comparação normaliza a ordem para manter a checagem estrita de conteúdo.
        $persistedSettings = array_intersect_key($company->settings ?? [], array_flip([
            'max_late_minutes',
            'payroll_period',
        ]));

        ksort($persistedSettings);

        $this->assertSame([
            'max_late_minutes' => 35,
            'payroll_period' => 'meio_20',
        ], $persistedSettings);
    }

    private function createAdminUser(): array
    {
        $company = Company::create([
            'name' => 'Config Company',
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'timezone' => 'America/Sao_Paulo',
            'payroll_start_day' => 5,
            'corporate_email' => 'company@example.com',
            'address' => 'Rua das Empresas, 100',
            'settings' => [
                'geolocation_radius_meters' => 500,
                'facial_recognition_enabled' => true,
                'facial_recognition_threshold' => 80,
            ],
        ]);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Config Group ' . uniqid(),
            'is_active' => true,
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Config Admin',
            'email' => 'config-admin-' . uniqid() . '@example.com',
            'password' => Hash::make('Password#123'),
            'role' => 'admin',
            'status' => 'active',
        ]);

        UserCompanyAccess::create([
            'user_id' => $user->id,
            'company_id' => $company->id,
            'role' => 'admin',
            'is_active' => true,
            'is_default' => true,
        ]);

        // A rota /company/settings é protegida por module.permission:settings.parametros,
        // que exige group_id no usuário e permissão direta ou herdada do módulo pai 'settings'.
        $settingsModule = Module::query()->where('slug', 'settings')->firstOrFail();

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $settingsModule->id,
            'can_view' => true,
            'can_create' => false,
            'can_update' => true,
            'can_delete' => false,
        ]);

        $token = $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
        ])->json('data.token');

        return [$user, $company, (string) $token];
    }
}
