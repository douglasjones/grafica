<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Cpanel\Models\Plan;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use App\Modules\Permissions\Services\PermissionService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * F3-SC-R06 — revogação de escopo em Perfis precisa produzir efeito.
 *
 * O caminho de escrita (`PermissionService::saveGroupPermissions`) revoga por
 * *soft delete* todo módulo omitido do payload (`whereNotIn(...)->delete()`).
 * A leitura (`PermissionService::hasPermission`), porém, só consultava linhas
 * vivas: uma linha revogada era tratada como "nunca concedida" e o módulo
 * voltava a ser autorizado pela **herança do módulo-pai** — ou seja, a
 * revogação era um no-op para qualquer escopo com pai concedido.
 *
 * A correção esperada é estreita e não decide a política de herança: uma
 * revogação explícita (linha com `deleted_at`) prevalece sobre a herança;
 * escopo **nunca** concedido continua herdando (D-B1-07/F2-07 P-01 seguem
 * como decisão aberta do Gerente e estão travados em T-RV-01/T-RV-03).
 */
class PermissionRevocationTest extends TestCase
{
    use DatabaseTransactions;

    /**
     * T-RV-01 (autorização positiva + preservação da herança): concessão
     * explícita autoriza o acesso, e um escopo **nunca** concedido continua
     * autorizado pela herança do pai — o comportamento que a correção do R06
     * NÃO pode remover (D-B1-07, CA-1).
     */
    public function test_explicit_grant_allows_access_and_never_granted_scope_still_inherits(): void
    {
        [$company, $group, $token] = $this->companyWithActor();

        $this->grant($company, $group, 'users', true);
        $this->grant($company, $group, 'users.perfis', true);
        $this->grant($company, $group, 'commercial', true);

        $this->withToken($token)->getJson('/api/v1/groups')->assertOk();

        $service = app(PermissionService::class);

        $this->assertTrue($service->hasPermission($company->id, $group->id, 'users.perfis', 'view'));
        $this->assertTrue($service->hasPermission($company->id, $group->id, 'users.perfis', 'update'));

        // Nunca concedido e sem revogação registrada: herda do pai (preservado).
        $this->assertTrue(
            $service->hasPermission($company->id, $group->id, 'commercial.configurations', 'view'),
            'Herança de escopo nunca concedido deve continuar valendo (decisão pendente, não alterada aqui).'
        );
    }

    /**
     * T-RV-02 (reprodução do defeito, caminho HTTP): revogar `users.perfis`
     * pelo caminho de produto (PUT da matriz sem o módulo) precisa remover o
     * acesso — inclusive quando o perfil mantém `users` vivo.
     */
    public function test_revoked_functionality_does_not_inherit_from_parent_over_http(): void
    {
        [$company, $group, $token] = $this->companyWithActor();

        $this->grant($company, $group, 'users', true);
        $this->grant($company, $group, 'users.perfis', true);

        $this->withToken($token)->getJson('/api/v1/groups')->assertOk();

        $this->saveMatrixContaining($token, $group, ['users'])->assertOk();

        $perfis = Module::where('slug', 'users.perfis')->firstOrFail();

        $this->assertSoftDeleted('group_module_permissions', [
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $perfis->id,
        ]);

        // R06: a linha viva do pai (`users`) não pode ressuscitar o revogado.
        $this->withToken($token)->getJson('/api/v1/groups')->assertForbidden();

        $service = app(PermissionService::class);

        $this->assertFalse($service->hasPermission($company->id, $group->id, 'users.perfis', 'view'));
        $this->assertFalse($service->hasPermission($company->id, $group->id, 'users.perfis', 'update'));
        // O pai segue valendo para o que não foi revogado.
        $this->assertTrue($service->hasPermission($company->id, $group->id, 'users', 'view'));
    }

    /**
     * T-RV-03 (reprodução do defeito no escopo comercial de B1): o gestor
     * (G-4R) recebe `commercial` + `commercial.cost_rules` pela M-B; revogar o
     * escopo na matriz não pode deixar o acesso de pé por herança do pai.
     */
    public function test_revoked_commercial_cost_scope_does_not_inherit_from_commercial_module(): void
    {
        [$company, $group] = $this->companyWithActor();

        $parent = Module::where('slug', 'commercial')->firstOrFail();
        $costRules = Module::where('slug', 'commercial.cost_rules')->firstOrFail();
        $configurations = Module::where('slug', 'commercial.configurations')->firstOrFail();

        $this->grant($company, $group, 'commercial', true);
        $this->grant($company, $group, 'commercial.cost_rules', true);

        $service = app(PermissionService::class);

        $this->assertTrue($service->hasPermission($company->id, $group->id, 'commercial.cost_rules', 'view'));

        // Revogação do escopo — exatamente o que `saveGroupPermissions` grava.
        GroupModulePermission::forCompany($company->id)
            ->where('group_id', $group->id)
            ->where('module_id', $costRules->id)
            ->delete();

        $this->assertSoftDeleted('group_module_permissions', [
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $costRules->id,
        ]);

        foreach (['view', 'create', 'update', 'delete'] as $action) {
            $this->assertFalse(
                $service->hasPermission($company->id, $group->id, 'commercial.cost_rules', $action),
                'Escopo revogado não pode ser autorizado por herança (ação: ' . $action . ').'
            );
        }

        // A revogação é do escopo, não do pai: `commercial` continua vivo...
        $this->assertTrue($service->hasPermission($company->id, $group->id, 'commercial', 'view'));

        // ...e o escopo irmão, nunca concedido e nunca revogado, continua herdando.
        $this->assertTrue(
            $service->hasPermission($company->id, $group->id, 'commercial.configurations', 'view'),
            'Revogar um escopo não pode revogar o irmão nem quebrar a herança do pai.'
        );
        $this->assertFalse(
            GroupModulePermission::forCompany($company->id)
                ->where('group_id', $group->id)
                ->where('module_id', $configurations->id)
                ->exists(),
            'A herança não pode materializar linha para o escopo irmão.'
        );
        $this->assertSame(
            (int) $parent->id,
            (int) $costRules->parent_id,
            'Premissa do cenário: cost_rules pende de commercial.'
        );
    }

    /**
     * T-RV-04 (autorização negativa): perfil sem qualquer concessão continua
     * negado — a correção não pode introduzir fallback permissivo.
     */
    public function test_user_without_any_permission_is_denied(): void
    {
        [$company, $group, $token] = $this->companyWithActor();

        $service = app(PermissionService::class);

        foreach (['users', 'users.perfis', 'commercial', 'commercial.cost_rules'] as $slug) {
            $this->assertFalse($service->hasPermission($company->id, $group->id, $slug, 'view'));
        }

        $this->assertFalse($service->hasPermission($company->id, $group->id, 'commercial.cost_rules', 'update'));
        $this->assertFalse($service->hasPermission($company->id, $group->id, 'modulo.inexistente', 'view'));
        $this->assertFalse($service->hasPermission($company->id, $group->id, 'commercial.cost_rules', 'acao.invalida'));

        $this->withToken($token)->getJson('/api/v1/groups')->assertForbidden();
    }

    /**
     * T-RV-05 (isolamento multiempresa): a revogação registrada na empresa A
     * não pode negar — nem conceder — o acesso do grupo da empresa B, e a
     * leitura de A nunca pode ser satisfeita por linha de B.
     */
    public function test_revocation_is_isolated_by_company(): void
    {
        [$companyA, $groupA] = $this->companyWithActor();
        [$companyB, $groupB] = $this->companyWithActor();

        $costRules = Module::where('slug', 'commercial.cost_rules')->firstOrFail();

        $this->grant($companyA, $groupA, 'commercial', true);
        $this->grant($companyB, $groupB, 'commercial', true);
        $this->grant($companyA, $groupA, 'commercial.cost_rules', true);

        GroupModulePermission::forCompany($companyA->id)
            ->where('group_id', $groupA->id)
            ->where('module_id', $costRules->id)
            ->delete();

        $service = app(PermissionService::class);

        // A: revogado → negado.
        $this->assertFalse($service->hasPermission($companyA->id, $groupA->id, 'commercial.cost_rules', 'view'));

        // B sem linha do escopo: herda do pai; a revogação de A não alcança B.
        $this->assertTrue(
            $service->hasPermission($companyB->id, $groupB->id, 'commercial.cost_rules', 'view'),
            'A revogação de A não pode negar o acesso herdado de B.'
        );

        // B com linha viva: concedido, apesar da revogação registrada em A.
        $this->grant($companyB, $groupB, 'commercial.cost_rules', true);
        $this->assertTrue($service->hasPermission($companyB->id, $groupB->id, 'commercial.cost_rules', 'view'));

        // Consultar o grupo de B no escopo de A nunca autoriza (isolamento).
        $this->assertFalse($service->hasPermission($companyA->id, $groupB->id, 'commercial', 'view'));
        $this->assertFalse($service->hasPermission($companyB->id, $groupA->id, 'commercial', 'view'));
    }

    /**
     * T-RV-06 (regressão do contrato de escrita): reconceder após revogar
     * precisa reviver a linha e devolver o acesso — a correção não pode tornar
     * a revogação irreversível. É o caminho de reconcessão documentado (tela e
     * API de Perfis), executado por um segundo administrador porque o primeiro
     * perdeu o próprio direito de editar a matriz ao ser revogado.
     */
    public function test_regranting_a_revoked_scope_revives_the_row_and_the_access(): void
    {
        [$company, $groupA, $tokenA] = $this->companyWithActor();

        $this->grant($company, $groupA, 'users', true);
        $this->grant($company, $groupA, 'users.perfis', true);

        $groupB = Group::create([
            'company_id' => $company->id,
            'name' => 'Administrador da matriz ' . uniqid(),
            'is_active' => true,
        ]);
        $tokenB = $this->createActor($company, $groupB);
        $this->grant($company, $groupB, 'users', true);
        $this->grant($company, $groupB, 'users.perfis', true);

        $this->saveMatrixContaining($tokenB, $groupA, ['users'])->assertOk();
        $perfis = Module::where('slug', 'users.perfis')->firstOrFail();
        $this->asActor($tokenA)->getJson('/api/v1/groups')->assertForbidden();

        $perfis = Module::where('slug', 'users.perfis')->firstOrFail();

        $this->assertSoftDeleted('group_module_permissions', [
            'company_id' => $company->id,
            'group_id' => $groupA->id,
            'module_id' => $perfis->id,
        ]);

        // Reconcessão pelo caminho de produto (matriz com o módulo de volta).
        $this->saveMatrixContaining($tokenB, $groupA, ['users', 'users.perfis'])->assertOk();

        $this->assertDatabaseHas('group_module_permissions', [
            'company_id' => $company->id,
            'group_id' => $groupA->id,
            'module_id' => $perfis->id,
            'deleted_at' => null,
        ]);

        $this->asActor($tokenA)->getJson('/api/v1/groups')->assertOk();
        $this->assertTrue(
            app(PermissionService::class)->hasPermission($company->id, $groupA->id, 'users.perfis', 'view')
        );
        $this->assertFalse(
            GroupModulePermission::onlyTrashed()
                ->where('group_id', $groupA->id)
                ->where('module_id', $perfis->id)
                ->exists(),
            'A reconcessão deve limpar o deleted_at (uma única linha por grupo/módulo).'
        );
    }

    /**
     * T-RV-07 (regressão da tela Perfis): a matriz do grupo precisa refletir a
     * revogação (caixa desmarcada, `is_overridden = false`) em vez de exibir a
     * permissão herdada do pai — é o que o operador vê ao conferir o perfil.
     */
    public function test_permission_matrix_reflects_revocation_instead_of_inheritance(): void
    {
        [$company, $actorGroup, $token] = $this->companyWithActor();

        // O ator precisa enxergar a matriz (users.perfis,view) — o alvo da
        // revogação é outro grupo da mesma empresa.
        $this->grant($company, $actorGroup, 'users', true);
        $this->grant($company, $actorGroup, 'users.perfis', true);

        $target = Group::create([
            'company_id' => $company->id,
            'name' => 'Matriz revogada ' . uniqid(),
            'is_active' => true,
        ]);

        $this->grant($company, $target, 'users', true);
        $this->grant($company, $target, 'commercial', true);
        $this->grant($company, $target, 'commercial.cost_rules', true);
        $this->grant($company, $target, 'commercial.configurations', true);

        $this->saveMatrixContaining($token, $target, ['commercial'])->assertOk();

        $matrix = collect(
            $this->withToken($token)
                ->getJson('/api/v1/groups/' . $target->id . '/permissions')
                ->assertOk()
                ->json('data.modules')
        )->keyBy('slug');

        $this->assertFalse((bool) $matrix['commercial.cost_rules']['is_overridden']);
        $this->assertFalse(
            (bool) $matrix['commercial.cost_rules']['permissions']['can_view'],
            'A matriz não pode exibir como concedido um escopo revogado.'
        );
        $this->assertFalse(
            (bool) $matrix['commercial.cost_rules']['permissions']['can_update'],
            'A matriz não pode exibir como concedido um escopo revogado.'
        );
        $this->assertTrue((bool) $matrix['commercial']['is_overridden']);
        $this->assertTrue((bool) $matrix['commercial']['permissions']['can_view']);
    }


    /**
     * Troca de ator entre requisições: `forgetGuards()` é obrigatório porque o
     * `RequestGuard` guarda o usuário resolvido entre chamadas do mesmo teste e
     * mascararia a troca de token (armadilha já registrada no harness de B0).
     */
    private function asActor(string $token): self
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($token);
    }

    /**
     * Salva a matriz do grupo contendo **apenas** os slugs informados — que é
     * como o produto grava: o que não vier no payload é removido
     * (`whereNotIn(...)->delete()`), gerando linha *trashed* (revogação).
     *
     * @param  array<int, string>  $keepSlugs
     */
    private function saveMatrixContaining(string $token, Group $group, array $keepSlugs)
    {
        $payload = [];

        foreach ($keepSlugs as $slug) {
            $module = Module::where('slug', $slug)->firstOrFail();
            $payload[] = [
                'module_id' => (int) $module->id,
                'can_view' => true,
                'can_create' => true,
                'can_update' => true,
                'can_delete' => true,
            ];
        }

        return $this->asActor($token)
            ->putJson('/api/v1/groups/' . $group->id . '/permissions', [
                'permissions' => $payload,
            ]);
    }

    private function grant(Company $company, Group $group, string $slug, bool $flag): GroupModulePermission
    {
        $module = Module::where('slug', $slug)->firstOrFail();

        return GroupModulePermission::withTrashed()->updateOrCreate(
            [
                'group_id' => $group->id,
                'module_id' => $module->id,
            ],
            [
                'company_id' => $company->id,
                'can_view' => $flag,
                'can_create' => $flag,
                'can_update' => $flag,
                'can_delete' => $flag,
                'deleted_at' => null,
            ]
        );
    }

    /**
     * Cria empresa + grupo + usuário admin com token real (login), sem
     * conceder nenhuma permissão: cada teste decide o que conceder.
     *
     * @return array{0: Company, 1: Group, 2: string}
     */
    private function companyWithActor(): array
    {
        $company = Company::create([
            'name' => 'Revogacao ' . uniqid('', true),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->ensurePlanId(),
            'status' => 'active',
            'settings' => [],
        ]);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Perfil ' . uniqid(),
            'is_active' => true,
        ]);

        $token = $this->createActor($company, $group);

        return [$company, $group, $token];
    }

    /**
     * Cria usuário admin vinculado ao grupo, com acesso à empresa e token de
     * login real — sem conceder permissão alguma.
     */
    private function createActor(Company $company, Group $group): string
    {
        $user = User::create([
            'company_id' => $company->id,
            'name' => 'Revogacao Admin',
            'email' => 'revogacao-' . uniqid('', true) . '@example.com',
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

        $user->forceFill(['group_id' => $group->id])->save();

        $token = (string) $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
            'company_id' => $company->id,
        ])->json('data.token');

        $this->assertNotSame('', $token, 'Login de teste deve devolver token.');

        return $token;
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
            'price_monthly' => 0,
            'is_active' => true,
        ])->id;
    }
}

