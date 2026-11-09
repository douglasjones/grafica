<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Services\Audit\AuditLogService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B0 §B0.1 — origem da auditoria parametrizável.
 *
 * Prova que `AuditLogService::log` aceita `origin` opcional com padrão `api`,
 * sem alterar nada do que já era gravado e sem depender de migration (a coluna
 * `origin` já existia) — requisito §5.9 da arquitetura GRAF-COM-01-B/R1.
 */
class AuditLogOriginTest extends TestCase
{
    use DatabaseTransactions;

    public function test_origin_defaults_to_api_when_parameter_is_omitted(): void
    {
        $company = $this->createCompany();

        $this->auditService()->log(
            7,
            $company->id,
            'material.created',
            $this->requestContext(),
            'material',
            42
        );

        $row = $this->latestAuditRow('material.created');

        $this->assertSame('api', $row->origin, 'Sem `origin` explícito a coluna deve continuar recebendo `api`.');
        $this->assertSame(AuditLogService::ORIGIN_API, $row->origin);
        $this->assertSame($company->id, (int) $row->company_id);
        $this->assertSame(7, (int) $row->user_id);
        $this->assertSame('material', $row->entity);
        $this->assertSame(42, (int) $row->entity_id);
        $this->assertSame('203.0.113.10', $row->ip);
        $this->assertSame('AuditLogOriginTest/1.0', $row->user_agent);
        $this->assertNull($row->before_json);
        $this->assertNull($row->after_json);
    }

    public function test_origin_defaults_to_api_for_the_full_legacy_positional_call(): void
    {
        $company = $this->createCompany();

        $this->auditService()->log(
            9,
            $company->id,
            'material.updated',
            $this->requestContext(),
            'material',
            43,
            ['hourly_cost' => 10.5],
            ['hourly_cost' => 20.75]
        );

        $row = $this->latestAuditRow('material.updated');

        $this->assertSame('api', $row->origin);
        $this->assertSame(['hourly_cost' => 10.5], json_decode((string) $row->before_json, true));
        $this->assertSame(['hourly_cost' => 20.75], json_decode((string) $row->after_json, true));
    }

    public function test_explicit_origin_is_persisted_preserving_the_other_fields(): void
    {
        $company = $this->createCompany();

        $this->auditService()->log(
            11,
            $company->id,
            'quote.drafted',
            $this->requestContext(),
            'quote',
            77,
            null,
            ['status' => 'draft'],
            'agent'
        );

        $row = $this->latestAuditRow('quote.drafted');

        $this->assertSame('agent', $row->origin, 'Origem explícita deve ser gravada como recebida.');
        $this->assertSame($company->id, (int) $row->company_id);
        $this->assertSame(11, (int) $row->user_id);
        $this->assertSame('quote', $row->entity);
        $this->assertSame(77, (int) $row->entity_id);
        $this->assertSame(['status' => 'draft'], json_decode((string) $row->after_json, true));
        $this->assertSame('203.0.113.10', $row->ip);
        $this->assertSame('AuditLogOriginTest/1.0', $row->user_agent);
    }

    public function test_existing_caller_keeps_api_origin_end_to_end(): void
    {
        $company = $this->createCompany();
        $user = $this->createUser($company);
        $token = (string) $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
        ])->assertOk()->json('data.token');

        $this->withToken($token)
            ->postJson('/api/v1/auth/switch-company', ['company_id' => $company->id])
            ->assertOk();

        $row = $this->latestAuditRow('switch_company');

        $this->assertSame('api', $row->origin, 'Chamador existente (AuthService) deve continuar gravando `api`.');
        $this->assertSame($user->id, (int) $row->user_id);
        $this->assertSame($company->id, (int) $row->company_id);
    }

    private function auditService(): AuditLogService
    {
        return $this->app->make(AuditLogService::class);
    }

    private function requestContext(): Request
    {
        return Request::create(
            '/api/v1/audit-origin-test',
            'POST',
            [],
            [],
            [],
            [
                'REMOTE_ADDR' => '203.0.113.10',
                'HTTP_USER_AGENT' => 'AuditLogOriginTest/1.0',
            ]
        );
    }

    private function latestAuditRow(string $action): object
    {
        $row = DB::table('audit_log')->where('action', $action)->orderByDesc('id')->first();

        $this->assertNotNull($row, "Nenhum registro de auditoria encontrado para a ação {$action}.");

        return $row;
    }

    private function createCompany(): Company
    {
        return Company::create([
            'name' => 'Auditoria ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);
    }

    private function createUser(Company $company): User
    {
        $user = User::create([
            'company_id' => $company->id,
            'name' => 'Usuário de Auditoria',
            'email' => 'auditoria-' . uniqid() . '@example.com',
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

        return $user;
    }
}
