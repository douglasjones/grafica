<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Cpanel\Models\Plan;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;
use Tests\TestCase;

class UserResetPasswordTest extends TestCase
{
    use DatabaseTransactions;

    public function test_admin_can_reset_user_password_and_receive_temporary_credentials(): void
    {
        [$admin, $company, $token, $group] = $this->authenticatedAdmin();

        $target = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Usuário Reset',
            'email' => 'usuario-reset-' . uniqid() . '@example.com',
            'password' => Hash::make('Password#123'),
            'role' => 'user',
            'status' => 'active',
            'must_change_password' => false,
        ]);

        UserCompanyAccess::create([
            'user_id' => $target->id,
            'company_id' => $company->id,
            'role' => 'user',
            'is_active' => true,
            'is_default' => true,
        ]);

        $response = $this->withToken($token)
            ->postJson('/api/v1/users/' . $target->id . '/reset-password')
            ->assertOk()
            ->assertJsonPath('data.id', $target->id)
            ->assertJsonPath('data.email', $target->email);

        $temporaryPassword = (string) $response->json('data.temporary_credentials.password');

        $this->assertNotSame('', $temporaryPassword);
        $this->assertTrue(Hash::check($temporaryPassword, $target->fresh()->password));
        $this->assertTrue((bool) $target->fresh()->must_change_password);
    }

    public function test_reset_password_invalidates_old_password_and_forces_change_on_next_login(): void
    {
        [, $company, $token, $group] = $this->authenticatedAdmin();

        $target = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Usuário Login Reset',
            'email' => 'usuario-login-reset-' . uniqid() . '@example.com',
            'password' => Hash::make('Password#123'),
            'role' => 'user',
            'status' => 'active',
            'must_change_password' => false,
        ]);

        UserCompanyAccess::create([
            'user_id' => $target->id,
            'company_id' => $company->id,
            'role' => 'user',
            'is_active' => true,
            'is_default' => true,
        ]);

        $response = $this->withToken($token)
            ->postJson('/api/v1/users/' . $target->id . '/reset-password')
            ->assertOk();

        $temporaryPassword = (string) $response->json('data.temporary_credentials.password');

        $this->postJson('/api/v1/auth/login', [
            'email' => $target->email,
            'password' => 'Password#123',
        ])->assertStatus(422);

        $login = $this->postJson('/api/v1/auth/login', [
            'email' => $target->email,
            'password' => $temporaryPassword,
        ]);

        $login->assertOk()
            ->assertJsonPath('data.needsPasswordChange', true);

        $plainTextToken = (string) $login->json('data.token');

        $this->assertNotNull(PersonalAccessToken::findToken($plainTextToken));
    }

    private function authenticatedAdmin(): array
    {
        $planId = $this->ensurePlanId();

        $company = Company::create([
            'name' => 'Users Company ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $planId,
            'status' => 'active',
            'settings' => [],
        ]);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Administradores',
            'is_active' => true,
        ]);

        $admin = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Admin Usuários',
            'email' => 'admin-usuarios-' . uniqid() . '@example.com',
            'password' => Hash::make('Password#123'),
            'role' => 'admin',
            'status' => 'active',
        ]);

        UserCompanyAccess::create([
            'user_id' => $admin->id,
            'company_id' => $company->id,
            'role' => 'admin',
            'is_active' => true,
            'is_default' => true,
        ]);

        foreach (Module::whereIn('slug', ['users.cadastro'])->get() as $module) {
            GroupModulePermission::updateOrCreate(
                [
                    'company_id' => $company->id,
                    'group_id' => $group->id,
                    'module_id' => $module->id,
                ],
                [
                    'can_view' => true,
                    'can_create' => true,
                    'can_update' => true,
                    'can_delete' => true,
                ]
            );
        }

        $token = (string) $this->postJson('/api/v1/auth/login', [
            'email' => $admin->email,
            'password' => 'Password#123',
            'company_id' => $company->id,
        ])->json('data.token');

        return [$admin, $company, $token, $group];
    }

    private function ensurePlanId(): int
    {
        $existing = Plan::query()->value('id');
        if ($existing) {
            return (int) $existing;
        }

        return (int) Plan::query()->create([
            'name' => 'Plano Teste',
            'slug' => 'plano-teste-' . uniqid(),
            'description' => 'Plano criado para testes.',
            'price' => 0,
            'billing_cycle' => 'monthly',
            'max_users' => 100,
            'max_companies' => 10,
            'max_admins' => 10,
            'is_active' => true,
        ])->id;
    }
}
