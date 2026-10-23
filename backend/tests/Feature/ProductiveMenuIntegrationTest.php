<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use Database\Seeders\CoreModuleSeeder;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * SPEC GRAF-BASE-02.2 §8 — integração real do agrupador "Recursos produtivos".
 *
 * A divergência corrigida nesta etapa foi de PROVISIONAMENTO: o banco de
 * desenvolvimento não tinha executado as migrations de `productive`,
 * `productive.materials`, `productive.material_categories` e
 * `productive.resources`, por isso os testes isolados (que recebem a suíte
 * completa de migrations) passavam enquanto o menu autenticado não exibia o
 * grupo.
 *
 * Estes cenários cobrem o caminho real usado pela interface:
 * `CoreModuleSeeder` (fonte de verdade do provisionamento) → permissões do
 * perfil → `GET /api/v1/me/modules` (endpoint consumido pela sidebar).
 */
class ProductiveMenuIntegrationTest extends TestCase
{
    use DatabaseTransactions;

    public function test_core_module_seeder_provisions_productive_group_with_navigable_children(): void
    {
        $this->seed(CoreModuleSeeder::class);

        $parent = Module::query()->where('slug', 'productive')->first();

        $this->assertNotNull($parent, 'O provisionamento oficial deve criar o agrupador `productive`.');

        $this->assertSame('Recursos produtivos', $parent->name);
        $this->assertNull($parent->parent_id);
        $this->assertSame(2, $parent->level);
        $this->assertSame('productive', $parent->icon);
        $this->assertNull($parent->route, 'O agrupador não deve ter rota própria.');
        $this->assertTrue($parent->is_active);
        $this->assertTrue($parent->is_permissionable);

        $children = Module::query()
            ->where('parent_id', $parent->id)
            ->orderBy('order')
            ->get();

        $this->assertSame(
            [
                'productive.technical_sheets',
                'productive.materials',
                'productive.material_categories',
                'productive.resources',
                'productive.processes',
                'productive.operations',
            ],
            $children->pluck('slug')->all(),
            'DP-01 (GRAF-UX-03 §3.2): a ficha técnica abre o agrupador produtivo.'
        );
        $this->assertSame(
            [1, 2, 3, 4, 5, 6],
            $children->pluck('order')->map(fn ($order) => (int) $order)->all(),
            'A ordem do grupo é sequencial, sem lacunas.'
        );

        $materials = $children->firstWhere('slug', 'productive.materials');
        $this->assertSame(3, $materials->level);
        $this->assertSame('/materiais', $materials->route);

        $categories = $children->firstWhere('slug', 'productive.material_categories');
        $this->assertNull(
            $categories->route,
            'Categorias de materiais é escopo de permissão e não item autônomo da sidebar.'
        );

        $resources = $children->firstWhere('slug', 'productive.resources');
        $this->assertSame(3, $resources->level);
        $this->assertSame('/recursos-produtivos', $resources->route);
    }

    /**
     * SPEC GRAF-UX-03 §3.2 / DP-01 — a migration de reordenação é aditiva e
     * idempotente: parte da ordem legada (ficha em 6º), coloca a ficha em 1º,
     * renumera o grupo 1..N e não cria, remove nem reatribui permissões.
     */
    public function test_reorder_migration_moves_technical_sheets_to_the_top_and_is_idempotent(): void
    {
        $this->seed(CoreModuleSeeder::class);

        $parent = Module::query()->where('slug', 'productive')->firstOrFail();

        // Ordem documentada na BASE-04.B, antes de DP-01.
        foreach ([
            'productive.materials' => 1,
            'productive.material_categories' => 2,
            'productive.resources' => 3,
            'productive.processes' => 4,
            'productive.operations' => 5,
            'productive.technical_sheets' => 6,
        ] as $slug => $order) {
            Module::query()->where('slug', $slug)->update(['order' => $order]);
        }

        $modulesBefore = DB::table('modules')->count();
        $permissionsBefore = DB::table('group_module_permissions')->count();

        $migration = require database_path(
            'migrations-core/2026_10_21_152812_reorder_productive_technical_sheets_navigation.php'
        );

        $migration->up();
        $migration->up();

        $children = Module::query()
            ->where('parent_id', $parent->id)
            ->orderBy('order')
            ->get();

        $this->assertSame(
            [
                'productive.technical_sheets',
                'productive.materials',
                'productive.material_categories',
                'productive.resources',
                'productive.processes',
                'productive.operations',
            ],
            $children->pluck('slug')->all()
        );
        $this->assertSame(
            [1, 2, 3, 4, 5, 6],
            $children->pluck('order')->map(fn ($order) => (int) $order)->all(),
            'A renumeração não pode deixar lacunas nem repetir posições.'
        );

        $this->assertSame(
            $modulesBefore,
            DB::table('modules')->count(),
            'A reordenação não cria nem remove módulos.'
        );
        $this->assertSame(
            $permissionsBefore,
            DB::table('group_module_permissions')->count(),
            'A reordenação não toca permissões de grupo.'
        );
    }

    public function test_menu_endpoint_returns_productive_group_for_authorized_administrator(): void
    {
        $this->seed(CoreModuleSeeder::class);

        [, , $token] = $this->createGroupUser([
            'productive.materials' => ['can_view' => true, 'can_create' => true, 'can_update' => true],
            'productive.resources' => ['can_view' => true, 'can_create' => true, 'can_update' => true],
        ]);

        $menu = $this->asUser($token)
            ->getJson('/api/v1/me/modules')
            ->assertOk()
            ->json('data');

        $productive = collect($menu)->firstWhere('slug', 'productive');

        $this->assertNotNull($productive, 'O menu autenticado deve devolver o agrupador Recursos produtivos.');
        $this->assertSame('Recursos produtivos', $productive['name']);
        $this->assertSame('productive', $productive['icon']);
        $this->assertNull($productive['route']);

        $children = collect($productive['children']);

        $this->assertSame(
            ['productive.materials', 'productive.resources'],
            $children->pluck('slug')->all()
        );

        $this->assertSame(
            ['/materiais', '/recursos-produtivos'],
            $children->pluck('route')->all()
        );

        $this->assertNotContains(
            'productive.material_categories',
            $children->pluck('slug')->all(),
            'Categorias de materiais é acessada pela aba interna de Materiais e insumos.'
        );
    }

    public function test_menu_endpoint_shows_productive_group_when_user_has_access_to_a_single_child(): void
    {
        $this->seed(CoreModuleSeeder::class);

        [, , $token] = $this->createGroupUser([
            'productive.materials' => ['can_view' => true],
        ]);

        $menu = $this->asUser($token)
            ->getJson('/api/v1/me/modules')
            ->assertOk()
            ->json('data');

        $productive = collect($menu)->firstWhere('slug', 'productive');

        $this->assertNotNull($productive, 'Basta acesso a um filho para o agrupador aparecer.');

        $this->assertSame(
            ['productive.materials'],
            collect($productive['children'])->pluck('slug')->all(),
            'Funcionalidades sem permissão não podem aparecer no menu.'
        );
    }

    /**
     * A matriz de permissões precisa expor as funcionalidades produtivas mesmo
     * com o catálogo de serviços contratáveis vazio (SPEC GRAF-SAN-EXEC-01), que
     * é o estado provisionado do produto. Sem isso o perfil não consegue receber
     * pela interface as permissões que liberam o agrupador no menu.
     */
    public function test_permission_matrix_exposes_productive_scopes_without_entitlement_catalog(): void
    {
        $this->seed(CoreModuleSeeder::class);

        $this->assertSame(
            0,
            DB::table('available_services')->count(),
            'Cenário: catálogo de serviços contratáveis vazio (SPEC GRAF-SAN-EXEC-01).'
        );

        [$user, , $token] = $this->createGroupUser([
            'users.perfis' => ['can_view' => true],
            'productive.materials' => ['can_view' => true, 'can_create' => true, 'can_update' => true],
        ]);

        $matrixSlugs = collect(
            $this->asUser($token)
                ->getJson('/api/v1/modules')
                ->assertOk()
                ->json('data')
        )->pluck('slug')->all();

        $this->assertContains('productive', $matrixSlugs);
        $this->assertContains('productive.materials', $matrixSlugs);
        $this->assertContains('productive.resources', $matrixSlugs);
        $this->assertContains('commercial', $matrixSlugs, 'O agrupador Comercial também deve voltar à matriz.');

        $groupMatrix = collect(
            $this->asUser($token)
                ->getJson('/api/v1/groups/' . $user->group_id . '/permissions')
                ->assertOk()
                ->json('data.modules')
        );

        $materials = $groupMatrix->firstWhere('slug', 'productive.materials');

        $this->assertNotNull($materials, 'A matriz do perfil deve expor as funcionalidades produtivas.');

        $this->assertTrue($materials['permissions']['can_view']);
        $this->assertTrue($materials['permissions']['can_create']);
        $this->assertTrue($materials['permissions']['can_update']);
        $this->assertFalse($materials['permissions']['can_delete']);
    }

    /**
     * O entitlement continua valendo para módulos que existem no catálogo: se o
     * serviço está cadastrado mas não está habilitado para a empresa, o módulo
     * correspondente sai da matriz — sem afetar os módulos fora do catálogo.
     */
    public function test_permission_matrix_keeps_entitlement_gating_for_catalog_modules(): void
    {
        $this->seed(CoreModuleSeeder::class);

        DB::table('available_services')->insert([
            'slug' => 'commercial',
            'name' => 'Comercial',
            'type' => 'modulo',
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        [, , $token] = $this->createGroupUser([
            'users.perfis' => ['can_view' => true],
        ]);

        $matrixSlugs = collect(
            $this->asUser($token)
                ->getJson('/api/v1/modules')
                ->assertOk()
                ->json('data')
        )->pluck('slug')->all();

        $this->assertNotContains(
            'commercial',
            $matrixSlugs,
            'Serviço do catálogo sem contratação ativa deve permanecer fora da matriz.'
        );
        $this->assertContains('productive.materials', $matrixSlugs);
        $this->assertContains('productive.resources', $matrixSlugs);
    }

    public function test_menu_endpoint_hides_productive_group_from_user_without_permission(): void
    {
        $this->seed(CoreModuleSeeder::class);

        [, , $token] = $this->createGroupUser([
            'commercial.customers' => ['can_view' => true],
        ]);

        $menu = $this->asUser($token)
            ->getJson('/api/v1/me/modules')
            ->assertOk()
            ->json('data');

        $slugs = collect($menu)->pluck('slug')->all();

        $this->assertNotContains(
            'productive',
            $slugs,
            'Usuário sem permissão nos módulos produtivos não pode ver o agrupador.'
        );

        $this->assertContains('commercial', $slugs, 'O agrupador Comercial deve continuar funcionando.');
    }

    /**
     * Cria empresa, perfil, usuário e token com as permissões informadas.
     *
     * @param  array<string, array<string, bool>>  $permissions  slug do módulo => flags
     * @return array{0: User, 1: Company, 2: string}
     */
    private function createGroupUser(array $permissions): array
    {
        $company = Company::create([
            'name' => 'Gráfica Menu ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Perfil Menu ' . uniqid(),
            'is_active' => true,
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Usuário do Menu Produtivo',
            'email' => 'menu-produtivo-' . uniqid() . '@example.com',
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

        foreach ($permissions as $slug => $flags) {
            $module = Module::query()->where('slug', $slug)->firstOrFail();

            GroupModulePermission::create([
                'company_id' => $company->id,
                'group_id' => $group->id,
                'module_id' => $module->id,
                'can_view' => (bool) ($flags['can_view'] ?? false),
                'can_create' => (bool) ($flags['can_create'] ?? false),
                'can_update' => (bool) ($flags['can_update'] ?? false),
                'can_delete' => (bool) ($flags['can_delete'] ?? false),
            ]);
        }

        $token = (string) $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
            'company_id' => $company->id,
        ])->json('data.token');

        return [$user, $company, $token];
    }

    /**
     * Descarta os guards entre requisições do mesmo teste de feature.
     */
    private function asUser(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($token);
    }
}
