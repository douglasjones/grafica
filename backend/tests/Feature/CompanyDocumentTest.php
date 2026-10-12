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

class CompanyDocumentTest extends TestCase
{
    use DatabaseTransactions;

    public function test_post_creates_document_for_company_with_audit(): void
    {
        [$user, $company, $token] = $this->createUserWithSettingsPermission(['can_create' => true, 'can_view' => true]);

        $response = $this->withToken($token)
            ->postJson('/api/v1/company/documents', $this->payload([
                'cnpj' => '11222333000181',
                'is_main' => true,
            ]));

        $response->assertCreated()
            ->assertJsonPath('data.company_id', $company->id)
            ->assertJsonPath('data.cnpj', '11222333000181')
            ->assertJsonPath('data.is_main', true)
            ->assertJsonPath('data.created_by', $user->id)
            ->assertJsonPath('data.updated_by', $user->id);
    }

    public function test_post_accepts_masked_cnpj_and_normalizes_before_validation(): void
    {
        [, $company, $token] = $this->createUserWithSettingsPermission(['can_create' => true, 'can_view' => true]);

        $response = $this->withToken($token)
            ->postJson('/api/v1/company/documents', $this->payload([
                'cnpj' => '11.222.333/0001-81',
                'is_main' => true,
            ]));

        $response->assertCreated()
            ->assertJsonPath('data.company_id', $company->id)
            ->assertJsonPath('data.cnpj', '11222333000181');
    }

    public function test_get_returns_only_documents_from_authenticated_company(): void
    {
        [$user, $company, $token] = $this->createUserWithSettingsPermission(['can_view' => true, 'can_create' => true]);
        $otherCompany = Company::create([
            'name' => 'Other Company ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);

        $this->withToken($token)->postJson('/api/v1/company/documents', $this->payload([
            'cnpj' => '11222333000181',
            'is_main' => true,
        ]))->assertCreated();

        \DB::table('company_documents')->insert([
            'company_id' => $otherCompany->id,
            'cnpj' => '19131243000197',
            'razao_social' => 'Other Document',
            'endereco_completo' => json_encode(['logradouro' => 'Rua B']),
            'is_main' => true,
            'status' => 'ativo',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $response = $this->withToken($token)
            ->getJson('/api/v1/company/documents');

        $response->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonFragment(['company_id' => $company->id])
            ->assertJsonMissing(['company_id' => $otherCompany->id]);
    }

    public function test_delete_main_document_returns_422(): void
    {
        [, , $token] = $this->createUserWithSettingsPermission([
            'can_view' => true,
            'can_create' => true,
            'can_delete' => true,
        ]);

        $created = $this->withToken($token)
            ->postJson('/api/v1/company/documents', $this->payload([
                'cnpj' => '11222333000181',
                'is_main' => true,
            ]))
            ->assertCreated()
            ->json('data');

        $this->withToken($token)
            ->deleteJson('/api/v1/company/documents/' . $created['id'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['document']);
    }

    public function test_set_main_switches_flags_correctly(): void
    {
        [, , $token] = $this->createUserWithSettingsPermission([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $first = $this->withToken($token)
            ->postJson('/api/v1/company/documents', $this->payload([
                'cnpj' => '11222333000181',
                'is_main' => true,
            ]))
            ->assertCreated()
            ->json('data');

        $second = $this->withToken($token)
            ->postJson('/api/v1/company/documents', $this->payload([
                'cnpj' => '19131243000197',
                'razao_social' => 'Filial',
                'is_main' => false,
            ]))
            ->assertCreated()
            ->json('data');

        $this->withToken($token)
            ->putJson('/api/v1/company/documents/' . $second['id'] . '/set-main')
            ->assertOk()
            ->assertJsonPath('data.id', $second['id'])
            ->assertJsonPath('data.is_main', true);

        $this->assertDatabaseHas('company_documents', [
            'id' => $first['id'],
            'is_main' => 0,
        ]);
        $this->assertDatabaseHas('company_documents', [
            'id' => $second['id'],
            'is_main' => 1,
        ]);
    }

    public function test_duplicate_cnpj_returns_422(): void
    {
        [, , $token] = $this->createUserWithSettingsPermission([
            'can_view' => true,
            'can_create' => true,
        ]);

        $this->withToken($token)
            ->postJson('/api/v1/company/documents', $this->payload([
                'cnpj' => '11222333000181',
                'is_main' => true,
            ]))
            ->assertCreated();

        $this->withToken($token)
            ->postJson('/api/v1/company/documents', $this->payload([
                'cnpj' => '11.222.333/0001-81',
                'razao_social' => 'Duplicado',
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['cnpj']);
    }

    public function test_soft_deleted_document_cnpj_can_be_reused(): void
    {
        [, , $token] = $this->createUserWithSettingsPermission([
            'can_view' => true,
            'can_create' => true,
            'can_delete' => true,
        ]);

        $this->withToken($token)
            ->postJson('/api/v1/company/documents', $this->payload([
                'cnpj' => '11222333000181',
                'is_main' => true,
            ]))
            ->assertCreated();

        $secondary = $this->withToken($token)
            ->postJson('/api/v1/company/documents', $this->payload([
                'cnpj' => '19131243000197',
                'razao_social' => 'Filial A',
                'is_main' => false,
            ]))
            ->assertCreated()
            ->json('data');

        $this->withToken($token)
            ->deleteJson('/api/v1/company/documents/' . $secondary['id'])
            ->assertOk();

        $this->withToken($token)
            ->postJson('/api/v1/company/documents', $this->payload([
                'cnpj' => '19131243000197',
                'razao_social' => 'Filial A - novo cadastro',
                'is_main' => false,
            ]))
            ->assertCreated()
            ->assertJsonPath('data.cnpj', '19131243000197');
    }

    public function test_invalid_cnpj_returns_422(): void
    {
        [, , $token] = $this->createUserWithSettingsPermission([
            'can_view' => true,
            'can_create' => true,
        ]);

        $this->withToken($token)
            ->postJson('/api/v1/company/documents', $this->payload([
                'cnpj' => '12345678901234',
                'is_main' => true,
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['cnpj']);
    }

    public function test_rbac_respects_settings_module_permissions(): void
    {
        [, , $token] = $this->createUserWithSettingsPermission(['can_view' => true]);

        $this->withToken($token)
            ->postJson('/api/v1/company/documents', $this->payload([
                'cnpj' => '11222333000181',
                'is_main' => true,
            ]))
            ->assertForbidden();
    }

    public function test_cpanel_company_creation_creates_main_company_document(): void
    {
        $this->seedAvailableServices();
        [$user, $company] = $this->createSuperadminUser();
        $token = $this->login($user, $company);
        $cnpj = $this->uniqueCnpj();
        $razaoSocial = 'Nova Empresa Doc ' . uniqid();

        $payload = [
            'company' => [
                'name' => 'Nova Empresa Doc ' . uniqid(),
                'razao_social' => $razaoSocial,
                'cnpj' => $cnpj,
                'email' => 'nova-empresa-doc-' . uniqid() . '@example.com',
            ],
            'address' => [
                'cep' => '01310100',
                'rua' => 'Avenida Paulista',
                'numero' => '1000',
                'bairro' => 'Bela Vista',
                'cidade' => 'Sao Paulo',
                'uf' => 'SP',
            ],
            'settings' => [
                'plan_id' => $this->planId('pro'),
                'services' => $this->activeServiceIds(),
                'geolocation_radius_meters' => 500,
                'facial_recognition_enabled' => true,
                'facial_recognition_threshold' => 80,
            ],
            'admin' => [
                'name' => 'Admin Doc',
                'email' => 'doc-admin-' . uniqid() . '@example.com',
            ],
        ];

        $response = $this->withToken($token)
            ->postJson('/api/v1/cpanel/companies', $payload)
            ->assertCreated();

        $companyId = (int) $response->json('data.company_id');

        $this->assertDatabaseHas('company_documents', [
            'company_id' => $companyId,
            'cnpj' => $cnpj,
            'razao_social' => $razaoSocial,
            'is_main' => 1,
        ]);
    }

    private function createUserWithSettingsPermission(array $permissionOverrides): array
    {
        $company = Company::create([
            'name' => 'Docs Company ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Docs Group ' . uniqid(),
            'is_active' => true,
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Docs User',
            'email' => 'docs-user-' . uniqid() . '@example.com',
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

        $token = $this->login($user, $company);

        return [$user, $company, $token];
    }

    private function createSuperadminUser(): array
    {
        $company = Company::create([
            'name' => 'Docs Super Company ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('enterprise'),
            'status' => 'active',
            'settings' => [],
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'name' => 'Docs Superadmin',
            'email' => 'docs-super-' . uniqid() . '@example.com',
            'password' => Hash::make('Password#123'),
            'role' => 'superadmin',
            'status' => 'active',
        ]);

        UserCompanyAccess::create([
            'user_id' => $user->id,
            'company_id' => $company->id,
            'role' => 'superadmin',
            'is_active' => true,
            'is_default' => true,
        ]);

        return [$user, $company];
    }

    private function login(User $user, Company $company): string
    {
        return (string) $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
            'company_id' => $company->id,
        ])->json('data.token');
    }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'cnpj' => '11222333000181',
            'razao_social' => 'Empresa Principal',
            'nome_fantasia' => 'Empresa Principal LTDA',
            'inscricao_estadual' => '123456789',
            'inscricao_municipal' => '987654321',
            'endereco_completo' => [
                'logradouro' => 'Rua Central',
                'numero' => '100',
                'cidade' => 'Sao Paulo',
                'uf' => 'SP',
            ],
            'telefone' => '11999999999',
            'email' => 'empresa@example.com',
            'status' => 'ativo',
            'is_main' => false,
        ], $overrides);
    }

    private function seedAvailableServices(): void
    {
        DB::table('available_services')->insert([
            [
                'name' => 'Comercial',
                'slug' => 'comercial-' . uniqid(),
                'type' => 'modulo',
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'name' => 'Test Service',
                'slug' => 'test-service-' . uniqid(),
                'type' => 'modulo',
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);
    }

    /**
     * @return array<int, int>
     */
    private function activeServiceIds(): array
    {
        return DB::table('available_services')
            ->where('is_active', true)
            ->orderBy('id')
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();
    }

    private function uniqueCnpj(): string
    {
        $base = str_pad((string) random_int(0, 999999999999), 12, '0', STR_PAD_LEFT);
        $digit1 = $this->calculateCnpjDigit($base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
        $digit2 = $this->calculateCnpjDigit($base . $digit1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);

        return $base . $digit1 . $digit2;
    }

    private function calculateCnpjDigit(string $value, array $weights): int
    {
        $sum = 0;

        foreach ($weights as $index => $weight) {
            $sum += ((int) $value[$index]) * $weight;
        }

        $rest = $sum % 11;

        return $rest < 2 ? 0 : 11 - $rest;
    }
}
