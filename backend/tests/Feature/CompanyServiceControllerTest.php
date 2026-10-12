<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use Database\Seeders\AvailableServicesSeeder;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CompanyServiceControllerTest extends TestCase
{
    use DatabaseTransactions;

    public function test_index_returns_is_required_flag_from_database(): void
    {
        [$company, $token] = $this->createAuthenticatedAdmin();

        DB::table('available_services')->updateOrInsert(
            ['slug' => 'comercial'],
            [
                'name' => 'Comercial',
                'type' => 'modulo',
                'is_active' => true,
                'is_required' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]
        );

        DB::table('available_services')->updateOrInsert(
            ['slug' => 'analytics'],
            [
                'name' => 'Analytics',
                'type' => 'modulo',
                'is_active' => true,
                'is_required' => false,
                'created_at' => now(),
                'updated_at' => now(),
            ]
        );

        $this->withToken($token)
            ->getJson('/api/v1/company/services')
            ->assertOk()
            ->assertJsonFragment([
                'slug' => 'comercial',
                'is_enabled' => false,
                'is_required' => true,
            ])
            ->assertJsonFragment([
                'slug' => 'analytics',
                'is_required' => false,
            ]);
    }

    public function test_cannot_disable_required_service(): void
    {
        [$company, $token] = $this->createAuthenticatedAdmin();

        DB::table('available_services')->updateOrInsert(
            ['slug' => 'comercial'],
            [
                'name' => 'Comercial',
                'type' => 'modulo',
                'is_active' => true,
                'is_required' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]
        );

        $serviceId = (int) DB::table('available_services')->where('slug', 'comercial')->value('id');

        DB::table('company_module_settings')->insert([
            'company_id' => $company->id,
            'service_id' => $serviceId,
            'is_enabled' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->withToken($token)
            ->putJson('/api/v1/company/services/' . $serviceId, ['is_enabled' => false])
            ->assertStatus(403)
            ->assertJson([
                'message' => 'Módulo obrigatório não pode ser desativado',
            ]);

        $this->assertDatabaseHas('company_module_settings', [
            'company_id' => $company->id,
            'service_id' => $serviceId,
            'is_enabled' => 1,
        ]);
    }

    public function test_available_services_seeder_is_idempotent_and_marks_required_modules(): void
    {
        $seeder = new AvailableServicesSeeder();

        $seeder->run();
        $seeder->run();

        $this->assertSame(1, DB::table('available_services')->where('slug', 'comercial')->count());
        $this->assertSame(0, DB::table('available_services')->whereIn('slug', ['operacional', 'rh'])->count());

        $this->assertDatabaseHas('available_services', [
            'slug' => 'comercial',
            'is_required' => 1,
        ]);
        $this->assertDatabaseHas('available_services', [
            'slug' => 'financeiro',
            'is_required' => 0,
        ]);
    }

    private function createAuthenticatedAdmin(): array
    {
        $company = Company::create([
            'name' => 'Services Company ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'name' => 'Services Admin',
            'email' => 'services-admin-' . uniqid() . '@example.com',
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

        $token = (string) $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
        ])->json('data.token');

        return [$company, $token];
    }
}
