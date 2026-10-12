<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CpanelCompanyCreationTest extends TestCase
{
    use DatabaseTransactions;

    public function test_only_superadmin_can_create_company(): void
    {
        $this->seedAvailableServices();
        [$user, $company] = $this->createUserWithAccess('admin');
        $token = $this->login($user, $company);

        $this->withToken($token)
            ->postJson('/api/v1/cpanel/companies', $this->payload())
            ->assertForbidden()
            ->assertJson([
                'message' => 'Acesso não autorizado',
            ]);
    }

    public function test_superadmin_can_create_company_admin_and_service_access(): void
    {
        $this->seedAvailableServices();
        [$user, $company] = $this->createUserWithAccess('superadmin');
        $token = $this->login($user, $company);
        $payload = $this->payload();

        $response = $this->withToken($token)
            ->postJson('/api/v1/cpanel/companies', $payload);

        $response->assertCreated()
            ->assertJsonPath('message', 'Empresa criada com sucesso');

        $companyId = (int) $response->json('company_id');

        $this->assertDatabaseHas('companies', [
            'id' => $companyId,
            'name' => $payload['name'],
            'cnpj' => $payload['cnpj'],
            'plan' => 'pro',
            'status' => 'active',
        ]);

        $createdUser = User::query()->where('email', $payload['admin_email'])->firstOrFail();

        $this->assertSame($companyId, $createdUser->company_id);
        $this->assertSame(1, $createdUser->group_id);
        $this->assertSame('admin', $createdUser->role);
        $this->assertTrue(Hash::check($payload['password'], $createdUser->password));

        $this->assertDatabaseHas('user_company_access', [
            'user_id' => $createdUser->id,
            'company_id' => $companyId,
            'role' => 'admin',
            'is_default' => 1,
            'is_active' => 1,
        ]);

        $this->assertSame(
            DB::table('available_services')->where('is_active', true)->count(),
            DB::table('company_module_settings')->where('company_id', $companyId)->count()
        );

    }

    public function test_new_company_admin_can_login_after_company_creation(): void
    {
        $this->seedAvailableServices();
        [$user, $company] = $this->createUserWithAccess('superadmin');
        $superadminToken = $this->login($user, $company);
        $payload = $this->payload([
            'admin_email' => 'novo-admin-' . uniqid() . '@example.com',
            'cnpj' => $this->uniqueCnpj(),
        ]);

        $creation = $this->withToken($superadminToken)
            ->postJson('/api/v1/cpanel/companies', $payload)
            ->assertCreated();

        $login = $this->postJson('/api/v1/auth/login', [
            'email' => $payload['admin_email'],
            'password' => $payload['password'],
        ]);

        $login->assertOk()
            ->assertJsonPath('data.user.role', 'admin');

        $this->assertSame((int) $creation->json('company_id'), (int) $login->json('data.company.id'));
    }

    private function createUserWithAccess(string $accessRole): array
    {
        $company = Company::create([
            'name' => 'Base Company ' . uniqid(),
            'cnpj' => $this->uniqueCnpj(),
            'plan' => 'enterprise',
            'status' => 'active',
            'settings' => [],
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'name' => ucfirst($accessRole) . ' User',
            'email' => $accessRole . '-' . uniqid() . '@example.com',
            'password' => Hash::make('Password#123'),
            'role' => $accessRole,
            'status' => 'active',
        ]);

        UserCompanyAccess::create([
            'user_id' => $user->id,
            'company_id' => $company->id,
            'role' => $accessRole,
            'is_active' => true,
            'is_default' => true,
        ]);

        return [$user, $company];
    }

    private function login(User $user, Company $company): string
    {
        $response = $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
            'company_id' => $company->id,
        ]);

        $response->assertOk();

        return (string) $response->json('data.token');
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

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Empresa SaaS ' . uniqid(),
            'cnpj' => $this->uniqueCnpj(),
            'plan' => 'pro',
            'admin_name' => 'Admin Inicial',
            'admin_email' => 'admin-inicial-' . uniqid() . '@example.com',
            'password' => 'Password#123',
        ], $overrides);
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
