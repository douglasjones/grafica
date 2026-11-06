<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Cpanel\Models\Plan;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\GroupTemplate;
use App\Modules\Permissions\Models\GroupTemplatePermission;
use App\Modules\Permissions\Models\Module;
use App\Modules\Permissions\Services\MenuService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PermissionsModuleTest extends TestCase
{
    use DatabaseTransactions;

    public function test_admin_can_list_create_show_update_duplicate_and_delete_groups(): void
    {
        [$user, $company, $token] = $this->authenticatedUser('admin');

        $this->withToken($token)
            ->getJson('/api/v1/groups')
            ->assertOk()
            ->assertJsonStructure(['data']);

        $created = $this->withToken($token)
            ->postJson('/api/v1/groups', [
                'name' => 'Administradores',
                'description' => 'Grupo admin',
            ])
            ->assertCreated()
            ->assertJsonPath('data.company_id', $company->id)
            ->assertJsonPath('data.name', 'Administradores')
            ->json('data');

        $groupId = (int) $created['id'];

        $this->withToken($token)
            ->getJson('/api/v1/groups/' . $groupId)
            ->assertOk()
            ->assertJsonPath('data.id', $groupId)
            ->assertJsonPath('data.name', 'Administradores');

        $this->withToken($token)
            ->putJson('/api/v1/groups/' . $groupId, [
                'name' => 'Administradores Editado',
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Administradores Editado')
            ->assertJsonPath('data.updated_by', $user->id);

        $this->withToken($token)
            ->postJson('/api/v1/groups/' . $groupId . '/duplicate')
            ->assertCreated()
            ->assertJsonPath('data.company_id', $company->id)
            ->assertJsonPath('data.name', 'Administradores Editado (Cópia)');

        $this->withToken($token)
            ->deleteJson('/api/v1/groups/' . $groupId)
            ->assertOk();

        $this->assertSoftDeleted('groups', ['id' => $groupId]);
    }

    public function test_user_without_permission_receives_forbidden_for_groups(): void
    {
        [, , $token] = $this->authenticatedUser('user');

        $this->withToken($token)
            ->getJson('/api/v1/groups')
            ->assertForbidden();
    }

    public function test_permissions_are_persisted_and_isolated_by_company_id(): void
    {
        [, $company, $token] = $this->authenticatedUser('admin');
        $otherCompany = Company::create([
            'name' => 'Other Permissions Company',
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->ensurePlanId(),
            'status' => 'active',
            'settings' => [],
        ]);

        $created = $this->withToken($token)
            ->postJson('/api/v1/groups', [
                'name' => 'Operadores',
            ])
            ->assertCreated()
            ->assertJsonPath('data.company_id', $company->id)
            ->json('data');

        Group::create([
            'company_id' => $otherCompany->id,
            'name' => 'Operadores',
            'is_active' => true,
        ]);

        $module = Module::where('slug', 'users.perfis')->firstOrFail();

        $this->withToken($token)
            ->putJson('/api/v1/groups/' . $created['id'] . '/permissions', [
                'permissions' => [
                    [
                        'module_id' => $module->id,
                        'can_view' => true,
                        'can_create' => true,
                        'can_update' => false,
                        'can_delete' => false,
                    ],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('data.0.company_id', $company->id)
            ->assertJsonPath('data.0.group_id', $created['id'])
            ->assertJsonPath('data.0.module_id', $module->id)
            ->assertJsonPath('data.0.can_view', true);

        $this->withToken($token)
            ->getJson('/api/v1/groups/' . $created['id'] . '/permissions')
            ->assertOk()
            ->assertJsonPath('data.group.id', $created['id']);

        $this->assertDatabaseHas('group_module_permissions', [
            'company_id' => $company->id,
            'group_id' => $created['id'],
            'module_id' => $module->id,
        ]);
        $this->assertDatabaseMissing('group_module_permissions', [
            'company_id' => $otherCompany->id,
            'group_id' => $created['id'],
            'module_id' => $module->id,
        ]);
    }

    public function test_permission_inheritance_uses_parent_module_when_child_has_no_specific_record(): void
    {
        [$user, $company] = $this->authenticatedUser('admin');
        $service = app(MenuService::class);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Settings Parent',
            'is_active' => true,
        ]);

        $settingsModule = Module::where('slug', 'settings')->firstOrFail();

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $settingsModule->id,
            'can_view' => true,
        ]);

        $user->forceFill(['group_id' => $group->id])->save();
        app()->instance('company_id', $company->id);

        $menu = $service->getUserMenu($user->fresh());

        $admSaas = collect($menu)->firstWhere('slug', 'adm');
        $this->assertNotNull($admSaas);
        $this->assertContains('settings', collect($admSaas['children'])->pluck('slug')->all());
    }

    public function test_specific_functionality_permission_prevails_over_parent_module(): void
    {
        [$user, $company, $token] = $this->authenticatedUser('admin');

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Matriz',
            'is_active' => true,
        ]);

        $user->forceFill(['group_id' => $group->id])->save();

        DB::table('available_services')->updateOrInsert(
            ['slug' => 'settings'],
            ['name' => 'Configurações', 'type' => 'modulo', 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]
        );

        $settingsServiceId = (int) DB::table('available_services')->where('slug', 'settings')->value('id');

        DB::table('company_module_settings')->updateOrInsert(
            ['company_id' => $company->id, 'service_id' => $settingsServiceId],
            ['is_enabled' => true, 'created_at' => now(), 'updated_at' => now()]
        );

        $settingsModule = Module::where('slug', 'settings')->firstOrFail();
        $settingsCnpjs = Module::where('slug', 'settings.cnpjs')->firstOrFail();

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $settingsModule->id,
            'can_view' => true,
            'can_update' => true,
        ]);

        $profileModule = Module::where('slug', 'users.perfis')->firstOrFail();
        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $profileModule->id,
            'can_view' => true,
        ]);

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $settingsCnpjs->id,
            'can_view' => false,
            'can_create' => false,
            'can_update' => false,
            'can_delete' => false,
        ]);

        $response = $this->withToken($token)
            ->getJson('/api/v1/groups/' . $group->id . '/permissions');

        $response->assertOk();

        $modules = collect($response->json('data.modules'));
        $cnpjPermissions = $modules->firstWhere('slug', 'settings.cnpjs');

        $this->assertFalse($cnpjPermissions['permissions']['can_view']);
        $this->assertTrue(
            $modules->firstWhere('slug', 'settings')['permissions']['can_view']
        );
    }

    public function test_menu_shows_module_when_group_has_child_functionality_view_permission(): void
    {
        [$user, $company] = $this->authenticatedUser('admin');
        $service = app(MenuService::class);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Configuração por funcionalidade',
            'is_active' => true,
        ]);

        $settingsCnpjs = Module::where('slug', 'settings.cnpjs')->firstOrFail();

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $settingsCnpjs->id,
            'can_view' => true,
        ]);

        DB::table('available_services')->updateOrInsert(
            ['slug' => 'settings'],
            ['name' => 'Configurações', 'type' => 'modulo', 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]
        );

        $settingsServiceId = (int) DB::table('available_services')->where('slug', 'settings')->value('id');

        DB::table('company_module_settings')->updateOrInsert(
            ['company_id' => $company->id, 'service_id' => $settingsServiceId],
            ['is_enabled' => true, 'created_at' => now(), 'updated_at' => now()]
        );

        $user->forceFill(['group_id' => $group->id])->save();
        app()->instance('company_id', $company->id);

        $menu = $service->getUserMenu($user->fresh());
        $admSaas = collect($menu)->firstWhere('slug', 'adm');

        $this->assertNotNull($admSaas);
        $this->assertContains('settings', collect($admSaas['children'])->pluck('slug')->all());
    }

    public function test_menu_hides_module_when_group_has_no_view_permission_on_module_or_children(): void
    {
        [$user, $company] = $this->authenticatedUser('admin');
        $service = app(MenuService::class);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Sem acesso a configuração',
            'is_active' => true,
        ]);

        DB::table('available_services')->updateOrInsert(
            ['slug' => 'settings'],
            ['name' => 'Configurações', 'type' => 'modulo', 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]
        );

        $settingsServiceId = (int) DB::table('available_services')->where('slug', 'settings')->value('id');

        DB::table('company_module_settings')->updateOrInsert(
            ['company_id' => $company->id, 'service_id' => $settingsServiceId],
            ['is_enabled' => true, 'created_at' => now(), 'updated_at' => now()]
        );

        $user->forceFill(['group_id' => $group->id])->save();
        app()->instance('company_id', $company->id);

        $menu = $service->getUserMenu($user->fresh());
        $admSaas = collect($menu)->firstWhere('slug', 'adm');

        if ($admSaas === null) {
            $this->assertNull($admSaas);
            return;
        }

        $this->assertNotContains('settings', collect($admSaas['children'])->pluck('slug')->all());
    }

    public function test_groups_endpoint_hides_internal_gpros_master_profiles(): void
    {
        [, $company, $token] = $this->authenticatedUser('admin');

        Group::create([
            'company_id' => $company->id,
            'name' => 'Superadmin',
            'is_active' => true,
        ]);

        $response = $this->withToken($token)
            ->getJson('/api/v1/groups')
            ->assertOk();

        $names = collect($response->json('data'))->pluck('name')->all();

        $this->assertNotContains('Superadmin', $names);
        $this->assertNotContains('Operacional', $names);
    }

    public function test_modules_endpoint_returns_permission_matrix_catalog_for_active_company_modules(): void
    {
        [, $company, $token] = $this->authenticatedUser('admin');

        DB::table('available_services')->updateOrInsert(
            ['slug' => 'settings'],
            ['name' => 'Configurações', 'type' => 'modulo', 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]
        );

        $serviceId = (int) DB::table('available_services')->where('slug', 'settings')->value('id');

        DB::table('company_module_settings')->updateOrInsert(
            ['company_id' => $company->id, 'service_id' => $serviceId],
            ['is_enabled' => true, 'created_at' => now(), 'updated_at' => now()]
        );

        $response = $this->withToken($token)->getJson('/api/v1/modules');

        $response->assertOk()->assertJsonStructure(['data']);
    }

    public function test_company_creation_copies_active_group_templates(): void
    {
        $template = GroupTemplate::firstOrFail();
        $permissionCount = GroupTemplatePermission::where('group_template_id', $template->id)->count();

        $company = Company::create([
            'name' => 'Template Copy ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->ensurePlanId(),
            'status' => 'active',
            'settings' => [],
        ]);

        app(\App\Modules\Permissions\Services\PermissionService::class)
            ->cloneActiveTemplatesToCompany($company->id, null);

        $group = Group::where('company_id', $company->id)
            ->where('group_template_id', $template->id)
            ->firstOrFail();

        $this->assertDatabaseHas('groups', [
            'id' => $group->id,
            'group_template_id' => $template->id,
        ]);

        $this->assertSame(
            $permissionCount,
            GroupModulePermission::where('group_id', $group->id)->count()
        );
    }

    public function test_updating_group_template_does_not_change_existing_company_groups(): void
    {
        $template = GroupTemplate::firstOrFail();
        $originalPermission = GroupTemplatePermission::where('group_template_id', $template->id)->firstOrFail();

        $company = Company::create([
            'name' => 'Template Isolation ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->ensurePlanId(),
            'status' => 'active',
            'settings' => [],
        ]);

        app(\App\Modules\Permissions\Services\PermissionService::class)
            ->cloneActiveTemplatesToCompany($company->id, null);

        $group = Group::where('company_id', $company->id)
            ->where('group_template_id', $template->id)
            ->firstOrFail();

        $copiedPermission = GroupModulePermission::where('group_id', $group->id)
            ->where('module_id', $originalPermission->module_id)
            ->firstOrFail();

        $before = [
            'can_view' => (bool) $copiedPermission->can_view,
            'can_create' => (bool) $copiedPermission->can_create,
            'can_update' => (bool) $copiedPermission->can_update,
            'can_delete' => (bool) $copiedPermission->can_delete,
        ];

        $originalPermission->update([
            'can_view' => !$originalPermission->can_view,
            'can_create' => false,
            'can_update' => false,
            'can_delete' => false,
        ]);

        $after = GroupModulePermission::where('group_id', $group->id)
            ->where('module_id', $originalPermission->module_id)
            ->firstOrFail();

        $this->assertSame($before['can_view'], (bool) $after->can_view);
        $this->assertSame($before['can_create'], (bool) $after->can_create);
        $this->assertSame($before['can_update'], (bool) $after->can_update);
        $this->assertSame($before['can_delete'], (bool) $after->can_delete);
    }

    public function test_cannot_update_or_delete_administrator_profile(): void
    {
        [$user, $company, $token] = $this->authenticatedUser('admin');

        $adminTemplate = GroupTemplate::where('slug', 'admin')->firstOrFail();
        $group = Group::create([
            'company_id' => $company->id,
            'group_template_id' => $adminTemplate->id,
            'name' => 'Admin',
            'is_active' => true,
        ]);

        $this->withToken($token)
            ->putJson('/api/v1/groups/' . $group->id, ['name' => 'Admin 2'])
            ->assertStatus(422);

        $this->withToken($token)
            ->deleteJson('/api/v1/groups/' . $group->id)
            ->assertStatus(422);
    }

    public function test_cannot_delete_group_with_linked_users(): void
    {
        [$user, $company, $token] = $this->authenticatedUser('admin');

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Com usuários',
            'is_active' => true,
        ]);

        $profileModule = Module::where('slug', 'users.perfis')->firstOrFail();
        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $profileModule->id,
            'can_view' => true,
            'can_delete' => true,
        ]);

        $user->forceFill(['group_id' => $group->id])->save();

        $this->withToken($token)
            ->deleteJson('/api/v1/groups/' . $group->id)
            ->assertStatus(422);
    }

    /**
     * T-SC-09 (GRAF-COM-B1-F2-08 §6.3) — os escopos criados pela migration
     * **M-A** (`commercial.configurations`, `commercial.cost_rules`) precisam
     * existir na matriz de Perfis: se a matriz não os expõe, o Gerente
     * Comercial (G-4R) não consegue conceder a permissão pela interface e os
     * grants criados pela **M-B** ficariam invisíveis/inalteráveis.
     *
     * O teste prova a cadeia inteira: aparecem como nível 3 sob `commercial`,
     * sem override herdado, e a concessão é persistida e relida.
     */
    public function test_permission_matrix_exposes_commercial_cost_scopes(): void
    {
        [, $company, $token] = $this->authenticatedUser('admin');

        $created = $this->withToken($token)
            ->postJson('/api/v1/groups', ['name' => 'Custo comercial ' . uniqid()])
            ->assertCreated()
            ->json('data');

        $groupId = (int) $created['id'];

        $matrix = collect(
            $this->withToken($token)
                ->getJson('/api/v1/groups/' . $groupId . '/permissions')
                ->assertOk()
                ->json('data.modules')
        )->keyBy('slug');

        $parent = Module::where('slug', 'commercial')->firstOrFail();

        foreach (['commercial.configurations', 'commercial.cost_rules'] as $slug) {
            $this->assertTrue($matrix->has($slug), 'Escopo ausente da matriz de Perfis: ' . $slug);

            $row = $matrix[$slug];

            $this->assertSame(3, (int) $row['level'], $slug . ' deve ser nível 3.');
            $this->assertSame((int) $parent->id, (int) $row['parent_id'], $slug . ' deve pendurar em commercial.');
            $this->assertTrue((bool) $row['is_permissionable'], $slug . ' deve ser permissionável.');
            $this->assertFalse((bool) $row['is_overridden'], $slug . ' não tem concessão própria antes do PUT.');
            $this->assertFalse((bool) $row['permissions']['can_view'], $slug . ' não herda view sem concessão no pai.');
        }

        $costRulesId = (int) $matrix['commercial.cost_rules']['id'];

        $this->withToken($token)
            ->putJson('/api/v1/groups/' . $groupId . '/permissions', [
                'permissions' => [
                    [
                        'module_id' => $costRulesId,
                        'can_view' => true,
                        'can_create' => false,
                        'can_update' => false,
                        'can_delete' => false,
                    ],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('data.0.group_id', $groupId)
            ->assertJsonPath('data.0.module_id', $costRulesId)
            ->assertJsonPath('data.0.can_view', true)
            ->assertJsonPath('data.0.can_create', false);

        $this->assertDatabaseHas('group_module_permissions', [
            'company_id' => $company->id,
            'group_id' => $groupId,
            'module_id' => $costRulesId,
        ]);

        $after = collect(
            $this->withToken($token)
                ->getJson('/api/v1/groups/' . $groupId . '/permissions')
                ->assertOk()
                ->json('data.modules')
        )->keyBy('slug');

        $this->assertTrue((bool) $after['commercial.cost_rules']['is_overridden']);
        $this->assertTrue((bool) $after['commercial.cost_rules']['permissions']['can_view']);
        $this->assertFalse((bool) $after['commercial.cost_rules']['permissions']['can_update']);
        $this->assertFalse((bool) $after['commercial.configurations']['is_overridden']);
    }


    private function authenticatedUser(string $role, ?string $email = null): array
    {
        $planId = $this->ensurePlanId();

        $company = Company::create([
            'name' => 'Permissions Company ' . uniqid($role, true),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $planId,
            'status' => 'active',
            'settings' => [],
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'name' => 'Permissions ' . $role,
            'email' => $email ?? 'permissions-' . uniqid($role, true) . '@example.com',
            'password' => Hash::make('Password#123'),
            'role' => $role,
            'status' => 'active',
        ]);

        UserCompanyAccess::create([
            'user_id' => $user->id,
            'company_id' => $company->id,
            'role' => $role,
            'is_active' => true,
            'is_default' => true,
        ]);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Permissão Base ' . uniqid(),
            'is_active' => true,
        ]);

        $user->forceFill(['group_id' => $group->id])->save();

        $requiredSlugs = ['users.perfis', 'users.cadastro', 'settings', 'settings.empresa', 'settings.cnpjs'];

        foreach (Module::whereIn('slug', $requiredSlugs)->get() as $module) {
            GroupModulePermission::updateOrCreate(
                [
                    'company_id' => $company->id,
                    'group_id' => $group->id,
                    'module_id' => $module->id,
                ],
                [
                    'can_view' => $role !== 'user',
                    'can_create' => $role !== 'user',
                    'can_update' => $role !== 'user',
                    'can_delete' => $role !== 'user',
                ]
            );
        }

        $token = (string) $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
            'company_id' => $company->id,
        ])->json('data.token');

        return [$user, $company, $token];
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
