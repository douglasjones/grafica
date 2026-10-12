<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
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

        $this->assertSame([
            'max_late_minutes' => 35,
            'payroll_period' => 'meio_20',
        ], array_intersect_key($company->settings ?? [], array_flip([
            'max_late_minutes',
            'payroll_period',
        ])));
    }

    private function createAdminUser(): array
    {
        $company = Company::create([
            'name' => 'Config Company',
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan' => 'basic',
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

        $user = User::create([
            'company_id' => $company->id,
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

        $token = $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
        ])->json('data.token');

        return [$user, $company, (string) $token];
    }
}
