<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use App\Modules\Permissions\Services\PermissionService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * F3-SC-R07 — re-verificação independente do defeito F3-SC-R06 **no caminho de
 * produto** (matriz de Perfis: `GET`/`PUT /api/v1/groups/{id}/permissions`).
 *
 * Escopo desta classe: provar, sobre HTTP e com dados reais de banco, os cinco
 * pontos exigidos de uma correção de autorização — (1) reprodução do defeito,
 * (2) autorização positiva, (3) negação sem permissão, (4) isolamento
 * multiempresa e (5) regressão dos fluxos afetados — sem tocar no contrato de
 * autorização da ARQ-02 (R3: super_admin → concessão viva → revogação
 * explícita → herança; R4: a herança do módulo-pai continua valendo para o
 * escopo **nunca** concedido).
 *
 * Alcance real do defeito (medido aqui, não presumido): o *soft delete* da linha
 * é o registro da revogação e só é produzido quando o módulo **não** vem no
 * payload do `PUT` — semântica de "o payload é a lista completa", implementada
 * em `PermissionService::saveGroupPermissions` (`whereNotIn(...)->delete()`).
 * A tela Perfis, por sua vez, envia **todos** os módulos da matriz e desmarcar
 * uma funcionalidade grava linha viva com os quatro flags em 0 (negação
 * explícita) — caminho coberto por T-RV2-04 e T-RV2-05, que nega acesso com ou
 * sem a correção de leitura. A classe separa os dois caminhos de escrita
 * porque ambos precisam negar acesso.
 */
class PermissionMatrixRevocationTest extends TestCase
{
    use DatabaseTransactions;

    /**
     * T-RV2-01 (§4.1 reprodução · §4.2 positiva · §4.3 negação) — revogar uma
     * funcionalidade pelo contrato do endpoint (payload sem o módulo) precisa
     * remover o acesso do usuário do perfil afetado, ainda que o módulo-pai
     * (`users`) siga vivo e concedido.
     */
    public function test_matrix_write_revokes_the_scope_and_denies_the_affected_profile(): void
    {
        [$company, , $adminToken] = $this->companyWithActor();
        [$affected, $affectedToken] = $this->groupWithUser($company, 'Perfil afetado');

        $this->grantAll($company, $affected, ['users', 'users.perfis']);

        // §4.2 — autorização positiva antes da revogação: `/groups` exige
        // `users.perfis,view`, logo um 200 aqui prova que o perfil tem o acesso.
        $this->asActor($affectedToken)->getJson('/api/v1/groups')->assertOk();

        // §4.1 — revogação pelo caminho de produto (matriz sem `users.perfis`).
        $this->saveMatrix($adminToken, $affected, ['users'])->assertOk();

        $perfis = Module::where('slug', 'users.perfis')->firstOrFail();

        $this->assertSoftDeleted('group_module_permissions', [
            'company_id' => $company->id,
            'group_id' => $affected->id,
            'module_id' => $perfis->id,
        ]);

        // §4.3 — negação: o mesmo usuário, que era autorizado, passa a ser
        // barrado pelo middleware (é exatamente aqui que o defeito aparecia).
        $this->asActor($affectedToken)->getJson('/api/v1/groups')->assertForbidden();

        $service = app(PermissionService::class);

        foreach (['view', 'create', 'update', 'delete'] as $action) {
            $this->assertFalse(
                $service->hasPermission($company->id, $affected->id, 'users.perfis', $action),
                'Escopo revogado não pode ser autorizado pela herança do pai (ação: ' . $action . ').'
            );
        }

        // R4 preservada: o pai vivo continua autorizando o pai.
        $this->assertTrue($service->hasPermission($company->id, $affected->id, 'users', 'view'));
        $this->assertTrue($service->hasPermission($company->id, $affected->id, 'users', 'update'));
    }

    /**
     * T-RV2-02 (§4.3 negação) — perfil sem permissão não alcança **nenhum** dos
     * dois endpoints da matriz (leitura e escrita) e a tentativa não grava, não
     * revoga e não altera o alvo.
     */
    public function test_matrix_endpoints_deny_a_user_without_permission_and_write_nothing(): void
    {
        [$company, , $adminToken] = $this->companyWithActor();
        [$target] = $this->groupWithUser($company, 'Perfil alvo');

        $this->grantAll($company, $target, ['users', 'users.perfis']);

        [$outsider, $outsiderToken] = $this->groupWithUser($company, 'Perfil sem permissão');

        $perfis = Module::where('slug', 'users.perfis')->firstOrFail();
        $users = Module::where('slug', 'users')->firstOrFail();

        // Leitura negada.
        $this->asActor($outsiderToken)
            ->getJson('/api/v1/groups/' . $target->id . '/permissions')
            ->assertForbidden();

        // Escrita negada — inclusive com payload que, se aplicado, revogaria
        // tudo o que o alvo tem.
        $this->asActor($outsiderToken)
            ->putJson('/api/v1/groups/' . $target->id . '/permissions', [
                'permissions' => [],
            ])
            ->assertForbidden();

        // Nada foi revogado nem concedido.
        $this->assertDatabaseHas('group_module_permissions', [
            'company_id' => $company->id,
            'group_id' => $target->id,
            'module_id' => $perfis->id,
            'deleted_at' => null,
        ]);
        $this->assertDatabaseHas('group_module_permissions', [
            'company_id' => $company->id,
            'group_id' => $target->id,
            'module_id' => $users->id,
            'deleted_at' => null,
        ]);
        $this->assertSame(
            0,
            GroupModulePermission::withTrashed()->where('group_id', $outsider->id)->count(),
            'O perfil sem permissão não pode ter recebido linha alguma.'
        );

        // O alvo segue acessível ao administrador da matriz...
        $this->asActor($adminToken)
            ->getJson('/api/v1/groups/' . $target->id . '/permissions')
            ->assertOk();

        // ...e o acesso do alvo segue intacto.
        $this->assertTrue(
            app(PermissionService::class)->hasPermission($company->id, $target->id, 'users.perfis', 'view')
        );
    }

    /**
     * T-RV2-03 (§4.4 isolamento multiempresa) — o administrador de B não lê nem
     * escreve a matriz do grupo de A (404, porque o grupo não existe no escopo
     * da empresa) e o estado de revogação de A permanece exatamente o mesmo.
     */
    public function test_matrix_endpoints_do_not_cross_companies_and_preserve_the_revocation(): void
    {
        // Empresa A — alvo com o escopo revogado pela matriz.
        [$companyA, , $adminTokenA] = $this->companyWithActor();
        [$targetA] = $this->groupWithUser($companyA, 'Alvo A');
        $this->grantAll($companyA, $targetA, ['users', 'users.perfis']);
        $this->saveMatrix($adminTokenA, $targetA, ['users'])->assertOk();

        // Empresa B — administrador da própria matriz e um perfil vivo próprio.
        [$companyB, , $adminTokenB] = $this->companyWithActor();
        [$groupB] = $this->groupWithUser($companyB, 'Perfil B');
        $this->grantAll($companyB, $groupB, ['commercial', 'commercial.cost_rules']);

        $perfis = Module::where('slug', 'users.perfis')->firstOrFail();

        // B não lê o grupo de A nem a matriz de A.
        $this->asActor($adminTokenB)->getJson('/api/v1/groups/' . $targetA->id)->assertNotFound();
        $this->asActor($adminTokenB)
            ->getJson('/api/v1/groups/' . $targetA->id . '/permissions')
            ->assertNotFound();

        // B não reconcede o escopo revogado em A.
        $this->asActor($adminTokenB)
            ->putJson('/api/v1/groups/' . $targetA->id . '/permissions', [
                'permissions' => [
                    ['module_id' => (int) $perfis->id] + $this->flags(true),
                ],
            ])
            ->assertNotFound();

        // O caminho inverso também é negado.
        $this->asActor($adminTokenA)
            ->getJson('/api/v1/groups/' . $groupB->id . '/permissions')
            ->assertNotFound();

        // Estado de A intacto: a linha revogada continua *trashed*, a do pai
        // continua viva e nenhuma linha de B foi escrita para o grupo de A.
        $this->assertSoftDeleted('group_module_permissions', [
            'company_id' => $companyA->id,
            'group_id' => $targetA->id,
            'module_id' => $perfis->id,
        ]);
        $this->assertDatabaseHas('group_module_permissions', [
            'company_id' => $companyA->id,
            'group_id' => $targetA->id,
            'module_id' => Module::where('slug', 'users')->firstOrFail()->id,
            'deleted_at' => null,
        ]);
        $this->assertDatabaseMissing('group_module_permissions', [
            'company_id' => $companyB->id,
            'group_id' => $targetA->id,
        ]);
        $this->assertSame(
            1,
            GroupModulePermission::withTrashed()
                ->where('company_id', $companyA->id)
                ->where('group_id', $targetA->id)
                ->where('module_id', $perfis->id)
                ->count(),
            'A revogação de A não pode ser duplicada nem recriada por B.'
        );

        $service = app(PermissionService::class);

        $this->assertFalse($service->hasPermission($companyA->id, $targetA->id, 'users.perfis', 'view'));

        // B segue autorizado no que é de B — a revogação de A não vaza.
        $this->assertTrue($service->hasPermission($companyB->id, $groupB->id, 'commercial.cost_rules', 'view'));
        $this->asActor($adminTokenB)
            ->getJson('/api/v1/groups/' . $groupB->id . '/permissions')
            ->assertOk();
    }


    /**
     * T-RV2-04 (§4.5 regressão do fluxo da tela) — o payload da tela Perfis
     * contém **todos** os módulos da matriz; desmarcar uma funcionalidade grava
     * linha **viva** com os quatro flags em 0 (negação explícita), não *soft
     * delete*. O acesso precisa ficar negado e a remarcação precisa devolvê-lo.
     */
    public function test_ui_shaped_matrix_payload_denies_the_child_with_an_explicit_row(): void
    {
        [$company, , $adminToken] = $this->companyWithActor();
        [$target, $targetToken] = $this->groupWithUser($company, 'Perfil da tela');

        $this->grantAll($company, $target, ['users', 'users.perfis']);

        $this->asActor($targetToken)->getJson('/api/v1/groups')->assertOk();

        $perfis = Module::where('slug', 'users.perfis')->firstOrFail();

        // Payload no formato do `PermissionMatrixEditor`: todos os módulos da
        // matriz com os flags devolvidos pela API, exceto `users.perfis`, que a
        // tela desmarcou (todos os flags em 0).
        $payload = $this->matrixPayload($this->matrix($adminToken, $target), [
            'users.perfis' => $this->flags(false),
        ]);

        $this->asActor($adminToken)
            ->putJson('/api/v1/groups/' . $target->id . '/permissions', ['permissions' => $payload])
            ->assertOk();

        // Negação explícita: linha viva, flags zerados, sem `deleted_at`.
        $this->assertDatabaseHas('group_module_permissions', [
            'company_id' => $company->id,
            'group_id' => $target->id,
            'module_id' => $perfis->id,
            'can_view' => false,
            'can_create' => false,
            'can_update' => false,
            'can_delete' => false,
            'deleted_at' => null,
        ]);
        $this->assertFalse(
            GroupModulePermission::onlyTrashed()
                ->where('group_id', $target->id)
                ->where('module_id', $perfis->id)
                ->exists(),
            'O caminho da tela não revoga por soft delete — ele grava negação explícita.'
        );

        // Acesso negado ao usuário do perfil e ao serviço de autorização.
        $this->asActor($targetToken)->getJson('/api/v1/groups')->assertForbidden();

        $service = app(PermissionService::class);
        $this->assertFalse($service->hasPermission($company->id, $target->id, 'users.perfis', 'view'));
        $this->assertTrue($service->hasPermission($company->id, $target->id, 'users', 'update'));

        // A matriz passa a exibir negação própria (não herança do pai).
        $after = $this->matrix($adminToken, $target);
        $this->assertTrue((bool) $after['users.perfis']['is_overridden']);
        $this->assertFalse((bool) $after['users.perfis']['permissions']['can_view']);

        // Remarcar na tela devolve o acesso (a negação explícita é reversível).
        $regrant = $this->matrixPayload($after, ['users.perfis' => $this->flags(true)]);

        $this->asActor($adminToken)
            ->putJson('/api/v1/groups/' . $target->id . '/permissions', ['permissions' => $regrant])
            ->assertOk();

        $this->asActor($targetToken)->getJson('/api/v1/groups')->assertOk();
    }


    /**
     * T-RV2-05 (§4.1 + §4.5 — sequência real do operador) — revogação pelo
     * contrato da API (omissão, que gera *soft delete*) seguida de uma gravação
     * da matriz no formato da tela com a funcionalidade desmarcada. A linha é
     * **revivida** (exercita o `restore()` da correção) e o acesso continua
     * negado; a remarcação volta a autorizar.
     */
    public function test_revocation_survives_the_ui_round_trip_after_an_api_revocation(): void
    {
        [$company, , $adminToken] = $this->companyWithActor();
        [$target, $targetToken] = $this->groupWithUser($company, 'Perfil da sequência');

        $this->grantAll($company, $target, ['users', 'users.perfis']);

        $perfis = Module::where('slug', 'users.perfis')->firstOrFail();

        // 1) Revogação pelo contrato do endpoint: módulo fora do payload.
        $this->saveMatrix($adminToken, $target, ['users'])->assertOk();
        $this->assertSoftDeleted('group_module_permissions', [
            'company_id' => $company->id,
            'group_id' => $target->id,
            'module_id' => $perfis->id,
        ]);
        $this->asActor($targetToken)->getJson('/api/v1/groups')->assertForbidden();

        // 2) Operador abre a tela, vê a funcionalidade desmarcada e salva.
        $payload = $this->matrixPayload($this->matrix($adminToken, $target), [
            'users.perfis' => $this->flags(false),
        ]);

        $this->asActor($adminToken)
            ->putJson('/api/v1/groups/' . $target->id . '/permissions', ['permissions' => $payload])
            ->assertOk();

        // A linha foi revivida com flags zerados — `restore()` exercido.
        $this->assertDatabaseHas('group_module_permissions', [
            'company_id' => $company->id,
            'group_id' => $target->id,
            'module_id' => $perfis->id,
            'can_view' => false,
            'deleted_at' => null,
        ]);
        $this->assertFalse(
            GroupModulePermission::onlyTrashed()
                ->where('group_id', $target->id)
                ->where('module_id', $perfis->id)
                ->exists()
        );

        // 3) O acesso continua negado — reviver a linha não ressuscita o acesso.
        $this->asActor($targetToken)->getJson('/api/v1/groups')->assertForbidden();
        $this->assertFalse(
            app(PermissionService::class)->hasPermission($company->id, $target->id, 'users.perfis', 'view')
        );

        // 4) Remarcação na tela devolve o acesso.
        $regrant = $this->matrixPayload($this->matrix($adminToken, $target), [
            'users.perfis' => $this->flags(true),
        ]);

        $this->asActor($adminToken)
            ->putJson('/api/v1/groups/' . $target->id . '/permissions', ['permissions' => $regrant])
            ->assertOk();

        $this->asActor($targetToken)->getJson('/api/v1/groups')->assertOk();
    }


    /**
     * Troca de ator entre requisições: `forgetGuards()` é obrigatório porque o
     * `RequestGuard` guarda o usuário resolvido entre chamadas do mesmo teste e
     * mascararia a troca de token (armadilha registrada no harness de B0 e nos
     * testes do R06).
     */
    private function asActor(string $token): self
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($token);
    }

    /**
     * Empresa nova + grupo administrador da matriz **já habilitado** a operar os
     * endpoints (`users.perfis` com view e update) + token de login real.
     *
     * @return array{0: Company, 1: Group, 2: string}
     */
    private function companyWithActor(): array
    {
        $company = Company::create([
            'name' => 'R07 Matriz ' . uniqid('', true),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId(),
            'status' => 'active',
            'settings' => [],
        ]);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Administrador da matriz ' . uniqid(),
            'is_active' => true,
        ]);

        $this->grantAll($company, $group, ['users', 'users.perfis']);

        return [$company, $group, $this->createActor($company, $group)];
    }

    /**
     * Grupo novo na empresa + usuário próprio com token de login real. O grupo
     * nasce **sem** permissão alguma (grupos de teste nunca têm linha revogada
     * antes da concessão, logo `grantAll` sempre cria linha viva).
     *
     * @return array{0: Group, 1: string}
     */
    private function groupWithUser(Company $company, string $label): array
    {
        $group = Group::create([
            'company_id' => $company->id,
            'name' => $label . ' ' . uniqid(),
            'is_active' => true,
        ]);

        return [$group, $this->createActor($company, $group)];
    }

    /**
     * Usuário admin vinculado ao grupo, com acesso à empresa e token de login
     * real — sem conceder permissão alguma.
     */
    private function createActor(Company $company, Group $group): string
    {
        $user = User::create([
            'company_id' => $company->id,
            'name' => 'R07 Usuario',
            'email' => 'r07-' . uniqid('', true) . '@example.com',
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


    /**
     * Concessão explícita (linha viva) para os slugs informados.
     *
     * @param  array<int, string>  $slugs
     */
    private function grantAll(Company $company, Group $group, array $slugs, bool $flag = true): void
    {
        foreach ($slugs as $slug) {
            $module = Module::where('slug', $slug)->firstOrFail();

            GroupModulePermission::updateOrCreate(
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
                ]
            );
        }
    }

    /**
     * Salva a matriz contendo **apenas** os slugs informados — contrato do
     * endpoint: o que não vier no payload é revogado por *soft delete*
     * (`whereNotIn(...)->delete()`).
     *
     * @param  array<int, string>  $keepSlugs
     */
    private function saveMatrix(string $token, Group $group, array $keepSlugs)
    {
        $payload = [];

        foreach ($keepSlugs as $slug) {
            $module = Module::where('slug', $slug)->firstOrFail();
            $payload[] = ['module_id' => (int) $module->id] + $this->flags(true);
        }

        return $this->asActor($token)
            ->putJson('/api/v1/groups/' . $group->id . '/permissions', [
                'permissions' => $payload,
            ]);
    }

    /**
     * Matriz do grupo como a API devolve, indexada por slug.
     *
     * @return Collection<string, array<string, mixed>>
     */
    private function matrix(string $token, Group $group): Collection
    {
        return collect(
            $this->asActor($token)
                ->getJson('/api/v1/groups/' . $group->id . '/permissions')
                ->assertOk()
                ->json('data.modules')
        )->keyBy('slug');
    }

    /**
     * Reconstitui o payload que a tela Perfis envia: **todos** os módulos da
     * matriz (não só os de nível 2/3 visíveis) com os flags devolvidos pela API,
     * aplicando as sobrescritas informadas (`slug => flags`).
     *
     * @param  Collection<string, array<string, mixed>>  $matrix
     * @param  array<string, array<string, bool>>  $overrides
     * @return array<int, array<string, mixed>>
     */
    private function matrixPayload(Collection $matrix, array $overrides = []): array
    {
        return $matrix->map(function (array $module) use ($overrides): array {
            $flags = $overrides[$module['slug']] ?? [
                'can_view' => (bool) $module['permissions']['can_view'],
                'can_create' => (bool) $module['permissions']['can_create'],
                'can_update' => (bool) $module['permissions']['can_update'],
                'can_delete' => (bool) $module['permissions']['can_delete'],
            ];

            return ['module_id' => (int) $module['id']] + $flags;
        })->values()->all();
    }

    /**
     * @return array{can_view: bool, can_create: bool, can_update: bool, can_delete: bool}
     */
    private function flags(bool $value): array
    {
        return [
            'can_view' => $value,
            'can_create' => $value,
            'can_update' => $value,
            'can_delete' => $value,
        ];
    }
}

