<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CompanyProfileTest extends TestCase
{
    use DatabaseTransactions;

    public function test_admin_can_view_company_profile_with_main_cnpj(): void
    {
        [, $company, $token] = $this->createUserWithSettingsPermission(['can_view' => true]);
        DB::table('company_documents')->insert([
            'company_id' => $company->id,
            'cnpj' => '11222333000181',
            'razao_social' => 'Empresa Base',
            'endereco_completo' => json_encode(['rua' => 'Rua A']),
            'is_main' => true,
            'status' => 'ativo',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->withToken($token)
            ->getJson('/api/v1/company/profile')
            ->assertOk()
            ->assertJsonPath('data.id', $company->id)
            ->assertJsonPath('data.cnpj_principal', '11222333000181')
            ->assertJsonPath('data.plano', 'basic')
            ->assertJsonPath('data.status', 'active');
    }

    public function test_admin_can_update_company_profile(): void
    {
        [$user, $company, $token] = $this->createUserWithSettingsPermission(['can_view' => true, 'can_update' => true]);
        DB::table('company_documents')->insert([
            'company_id' => $company->id,
            'cnpj' => '11222333000181',
            'razao_social' => 'Empresa Base',
            'endereco_completo' => json_encode(['rua' => 'Rua A']),
            'is_main' => true,
            'status' => 'ativo',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $payload = [
            'name' => 'Empresa Perfil',
            'razao_social' => 'Empresa Perfil LTDA',
            'nome_fantasia' => 'Perfil',
            'email' => 'perfil@example.com',
            'telefone' => '11999999999',
            'endereco' => [
                'cep' => '01001000',
                'rua' => 'Rua Nova',
                'numero' => '123',
                'complemento' => 'Sala 1',
                'bairro' => 'Centro',
                'cidade' => 'Sao Paulo',
                'uf' => 'SP',
            ],
        ];

        $this->withToken($token)
            ->putJson('/api/v1/company/profile', $payload)
            ->assertOk()
            ->assertJsonPath('data.name', 'Empresa Perfil')
            ->assertJsonPath('data.razao_social', 'Empresa Perfil LTDA')
            ->assertJsonPath('data.cnpj_principal', '11222333000181');

        $this->assertDatabaseHas('companies', [
            'id' => $company->id,
            'name' => 'Empresa Perfil',
            'razao_social' => 'Empresa Perfil LTDA',
            'nome_fantasia' => 'Perfil',
            'email' => 'perfil@example.com',
            'telefone' => '11999999999',
            'updated_by' => $user->id,
        ]);
    }

    public function test_profile_rejects_invalid_payload(): void
    {
        [, , $token] = $this->createUserWithSettingsPermission(['can_view' => true, 'can_update' => true]);

        $this->withToken($token)
            ->putJson('/api/v1/company/profile', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'name',
                'razao_social',
                'email',
                'endereco',
            ]);
    }

    public function test_user_without_settings_update_permission_receives_403(): void
    {
        [, , $token] = $this->createUserWithSettingsPermission(['can_view' => true]);

        $this->withToken($token)
            ->putJson('/api/v1/company/profile', [
                'name' => 'Empresa Perfil',
                'razao_social' => 'Empresa Perfil LTDA',
                'nome_fantasia' => 'Perfil',
                'email' => 'perfil@example.com',
                'telefone' => '11999999999',
                'endereco' => [
                    'cep' => '01001000',
                    'rua' => 'Rua Nova',
                    'numero' => '123',
                    'complemento' => 'Sala 1',
                    'bairro' => 'Centro',
                    'cidade' => 'Sao Paulo',
                    'uf' => 'SP',
                ],
            ])
            ->assertForbidden();
    }

    private function createUserWithSettingsPermission(array $permissionOverrides): array
    {
        $company = Company::create([
            'name' => 'Profile Company ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Profile Group ' . uniqid(),
            'is_active' => true,
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Profile Admin',
            'email' => 'profile-admin-' . uniqid() . '@example.com',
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

        $settingsModule = Module::query()->where('slug', 'settings')->firstOrFail();

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $settingsModule->id,
            'can_view' => $permissionOverrides['can_view'] ?? false,
            'can_create' => $permissionOverrides['can_create'] ?? false,
            'can_update' => $permissionOverrides['can_update'] ?? false,
            'can_delete' => $permissionOverrides['can_delete'] ?? false,
        ]);

        $token = (string) $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
            'company_id' => $company->id,
        ])->json('data.token');

        return [$user, $company, $token];
    }
}
