<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;
use Tests\TestCase;

class AuthModuleTest extends TestCase
{
    use DatabaseTransactions;

    public function test_login_valid_returns_token(): void
    {
        [$user, $company] = $this->createUserWithAccess();

        $response = $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
        ]);

        $response->assertOk()
            ->assertJsonStructure(['data' => ['token', 'user' => ['id', 'company_id', 'role', 'name', 'email'], 'company' => ['id', 'company_id', 'name']]]);

        $plainTextToken = (string) $response->json('data.token');
        $token = PersonalAccessToken::findToken($plainTextToken);

        $this->assertNotNull($token);
        $this->assertSame($company->id, $token->company_id);
        $this->assertSame($company->id, $response->json('data.company.id'));
        $this->assertSame([
            'user_id' => $user->id,
            'role' => 'admin',
            'name' => $user->name,
            'email' => $user->email,
        ], $token->abilities);
    }

    public function test_me_returns_authenticated_user(): void
    {
        [$user, $company] = $this->createUserWithAccess();
        $token = $this->login($user, $company);

        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJson([
                'data' => [
                    'user' => [
                        'id' => $user->id,
                        'company_id' => $company->id,
                        'role' => 'admin',
                        'name' => $user->name,
                        'email' => $user->email,
                    ],
                    'company' => [
                        'id' => $company->id,
                    ],
                ],
            ]);

        $this->assertCount(1, $this->withToken($token)->getJson('/api/v1/auth/me')->json('data.companies'));
        $this->assertSame($company->id, app('company_id'));
    }

    public function test_switch_company_changes_active_company(): void
    {
        [$user, $company] = $this->createUserWithAccess();
        $secondCompany = Company::create([
            'name' => 'Second Company',
            'cnpj' => $this->uniqueCnpj(),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);
        UserCompanyAccess::create([
            'user_id' => $user->id,
            'company_id' => $secondCompany->id,
            'role' => 'manager',
            'is_active' => true,
            'is_default' => false,
        ]);

        $token = $this->login($user, $company);

        $response = $this->withToken($token)
            ->postJson('/api/v1/auth/switch-company', [
                'company_id' => $secondCompany->id,
            ]);

        $response->assertOk()
            ->assertJsonPath('data.user.company_id', $secondCompany->id)
            ->assertJsonPath('data.user.role', 'manager');

        $nextToken = PersonalAccessToken::findToken((string) $response->json('data.token'));

        $this->assertNotNull($nextToken);
        $this->assertSame($secondCompany->id, $nextToken->company_id);
        $this->assertSame(1, PersonalAccessToken::where('tokenable_id', $user->id)->count());
    }

    public function test_login_returns_default_company_when_multiple_accesses_exist(): void
    {
        [$user, $company] = $this->createUserWithAccess(default: false);
        $defaultCompany = Company::create([
            'name' => 'Default Company',
            'cnpj' => $this->uniqueCnpj(),
            'plan_id' => $this->planId('pro'),
            'status' => 'active',
            'settings' => [],
        ]);

        UserCompanyAccess::create([
            'user_id' => $user->id,
            'company_id' => $defaultCompany->id,
            'role' => 'manager',
            'is_active' => true,
            'is_default' => true,
        ]);

        $response = $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
        ]);

        $response->assertOk()
            ->assertJsonPath('data.company.id', $defaultCompany->id)
            ->assertJsonPath('data.user.company_id', $defaultCompany->id);

        $token = PersonalAccessToken::findToken((string) $response->json('data.token'));

        $this->assertNotNull($token);
        $this->assertSame($defaultCompany->id, $token->company_id);
    }

    public function test_login_uses_first_company_when_default_is_missing(): void
    {
        [$user, $company] = $this->createUserWithAccess(default: false);
        $secondCompany = Company::create([
            'name' => 'Later Company',
            'cnpj' => $this->uniqueCnpj(),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);

        UserCompanyAccess::create([
            'user_id' => $user->id,
            'company_id' => $secondCompany->id,
            'role' => 'manager',
            'is_active' => true,
            'is_default' => false,
        ]);

        $response = $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
        ]);

        $response->assertOk()
            ->assertJsonPath('data.company.id', $company->id)
            ->assertJsonPath('data.user.company_id', $company->id);
    }

    public function test_without_token_returns_unauthorized(): void
    {
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_security_headers_are_present(): void
    {
        $this->getJson('/api/v1/health')
            ->assertOk()
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-XSS-Protection', '1; mode=block')
            ->assertHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    public function test_force_https_returns_forbidden_when_enabled(): void
    {
        config()->set('security.force_https', true);

        $this->getJson('/api/v1/health')
            ->assertStatus(403)
            ->assertJson([
                'message' => 'HTTPS obrigatório',
            ]);
    }

    public function test_invalid_company_returns_forbidden(): void
    {
        [$user, $company] = $this->createUserWithAccess();
        $token = $this->login($user, $company);

        $this->withToken($token)
            ->postJson('/api/v1/auth/switch-company', [
                'company_id' => 999999,
            ])
            ->assertForbidden();
    }

    public function test_login_is_rate_limited_on_sixth_attempt(): void
    {
        Cache::flush();
        config()->set('security.login_rate_limit_per_minute', 5);
        config()->set('security.login_block_threshold', 100);

        [$user] = $this->createUserWithAccess();

        for ($attempt = 1; $attempt <= 5; $attempt++) {
            $this->postJson('/api/v1/auth/login', [
                'email' => $user->email,
                'password' => 'wrong-password',
            ])->assertStatus(422);
        }

        $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'wrong-password',
        ])->assertStatus(429);
    }

    public function test_login_is_blocked_after_ten_failed_attempts_and_logs_audit(): void
    {
        Cache::flush();
        config()->set('security.login_rate_limit_per_minute', 100);
        config()->set('security.login_block_threshold', 10);
        config()->set('security.login_block_minutes', 15);

        [$user, $company] = $this->createUserWithAccess();

        for ($attempt = 1; $attempt <= 10; $attempt++) {
            $this->postJson('/api/v1/auth/login', [
                'email' => $user->email,
                'password' => 'wrong-password',
            ])->assertStatus(422);
        }

        $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'wrong-password',
        ])->assertStatus(403)
            ->assertJson([
                'message' => 'Conta bloqueada por 15 minutos',
            ]);

        $this->assertDatabaseHas('audit_log', [
            'user_id' => $user->id,
            'company_id' => $company->id,
            'action' => 'login_failed',
        ]);

        $this->assertDatabaseHas('audit_log', [
            'user_id' => $user->id,
            'company_id' => $company->id,
            'action' => 'login_blocked',
        ]);
    }

    public function test_login_revokes_previous_tokens_and_keeps_only_one_active(): void
    {
        [$user, $company] = $this->createUserWithAccess();

        $firstToken = $this->login($user, $company);
        $secondToken = $this->login($user, $company);

        $this->assertNotSame($firstToken, $secondToken);
        $this->assertNull(PersonalAccessToken::findToken($firstToken));
        $this->assertNotNull(PersonalAccessToken::findToken($secondToken));
        $this->assertSame(1, PersonalAccessToken::where('tokenable_id', $user->id)->count());
    }

    public function test_expired_token_returns_unauthorized(): void
    {
        config()->set('sanctum.expiration', 480);

        [$user, $company] = $this->createUserWithAccess();
        $token = $this->login($user, $company);
        $accessToken = PersonalAccessToken::findToken($token);

        $this->assertNotNull($accessToken);

        $accessToken->forceFill([
            'created_at' => now()->subMinutes(481),
        ])->save();

        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401);
    }

    public function test_token_saved_with_company_id_and_context_blocks_invalid_access(): void
    {
        [$user, $company] = $this->createUserWithAccess();
        $token = $this->login($user, $company);
        $accessToken = PersonalAccessToken::findToken($token);

        $this->assertNotNull($accessToken);
        $this->assertSame($company->id, $accessToken->company_id);

        UserCompanyAccess::query()
            ->where('user_id', $user->id)
            ->where('company_id', $company->id)
            ->delete();

        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertForbidden()
            ->assertJson([
                'message' => 'Acesso negado',
            ]);
    }

    public function test_switch_company_writes_audit_log(): void
    {
        [$user, $company] = $this->createUserWithAccess();
        $secondCompany = Company::create([
            'name' => 'Audit Company',
            'cnpj' => $this->uniqueCnpj(),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);

        UserCompanyAccess::create([
            'user_id' => $user->id,
            'company_id' => $secondCompany->id,
            'role' => 'manager',
            'is_active' => true,
            'is_default' => false,
        ]);

        $token = $this->login($user, $company);

        $this->withToken($token)
            ->postJson('/api/v1/auth/switch-company', [
                'company_id' => $secondCompany->id,
            ])
            ->assertOk();

        $this->assertDatabaseHas('audit_log', [
            'user_id' => $user->id,
            'company_id' => $secondCompany->id,
            'action' => 'switch_company',
        ]);
    }

    public function test_user_without_company_cannot_login(): void
    {
        $user = User::create([
            'name' => 'No Company User',
            'email' => 'no-company@example.com',
            'password' => Hash::make('Password#123'),
            'role' => 'admin',
            'status' => 'active',
        ]);

        $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    private function createUserWithAccess(bool $default = true): array
    {
        $company = Company::create([
            'name' => 'Auth Company',
            'cnpj' => $this->uniqueCnpj(),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'name' => 'Auth User',
            'email' => 'auth-user@example.com',
            'password' => Hash::make('Password#123'),
            'role' => 'admin',
            'status' => 'active',
        ]);

        UserCompanyAccess::create([
            'user_id' => $user->id,
            'company_id' => $company->id,
            'role' => 'admin',
            'is_active' => true,
            'is_default' => $default,
        ]);

        return [$user, $company];
    }

    private function login(User $user, Company $company): string
    {
        return (string) $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
        ])->json('data.token');
    }

    private function uniqueCnpj(): string
    {
        static $suffix = 0;

        $suffix++;

        return str_pad((string) (12345678000000 + $suffix), 14, '0', STR_PAD_LEFT);
    }
}
