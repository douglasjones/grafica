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
 * SPEC GRAF-BASE-01 — materiais e insumos gráficos (categorias, materiais e
 * histórico de custo).
 *
 * Cobre §3.1 (categorias e não cascateamento), §3.2/§3.3 (materiais, custo
 * vigente e histórico append-only), §4 (contratos, filtros e paginação),
 * §5 (isolamento multiempresa) e §6 (permissões, auditoria e navegação).
 */
class MaterialsModuleTest extends TestCase
{
    use DatabaseTransactions;

    public function test_store_category_persists_normalized_record_with_audit(): void
    {
        [$user, $company, $token] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $response = $this->asUser($token)->postJson('/api/v1/material-categories', [
            'name' => '  Papéis  ',
            'description' => 'Papéis e cartões para impressão',
        ]);

        $categoryId = (int) $response->assertCreated()
            ->assertJsonPath('data.name', 'Papéis')
            ->assertJsonPath('data.description', 'Papéis e cartões para impressão')
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.materials_count', 0)
            ->json('data.id');

        $this->assertDatabaseHas('material_categories', [
            'id' => $categoryId,
            'company_id' => $company->id,
            'name' => 'Papéis',
            'status' => 'active',
            'created_by' => $user->id,
            'updated_by' => $user->id,
            'deleted_at' => null,
        ]);

        $audit = DB::table('audit_log')
            ->where('company_id', $company->id)
            ->where('action', 'material_category.created')
            ->where('entity', 'material_category')
            ->where('entity_id', $categoryId)
            ->first();

        $this->assertNotNull($audit, 'A criação da categoria deve gerar auditoria.');
        $this->assertSame($user->id, (int) $audit->user_id);

        $after = json_decode((string) $audit->after_json, true);
        $this->assertSame('Papéis', $after['name']);
        $this->assertSame('active', $after['status']);
    }

    public function test_category_name_is_unique_per_company_ignoring_case_and_spaces(): void
    {
        [, $company, $token] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $this->asUser($token)
            ->postJson('/api/v1/material-categories', ['name' => 'Papéis'])
            ->assertCreated();

        $this->asUser($token)
            ->postJson('/api/v1/material-categories', ['name' => '  papéis '])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name']);

        $this->assertSame(
            1,
            DB::table('material_categories')->where('company_id', $company->id)->count(),
            'A empresa não pode ter duas categorias de material com o mesmo nome.'
        );
    }

    public function test_category_name_can_repeat_across_companies(): void
    {
        [, , $tokenA] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Gráfica A');
        [, , $tokenB] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Gráfica B');

        $this->asUser($tokenA)
            ->postJson('/api/v1/material-categories', ['name' => 'Papéis'])
            ->assertCreated();

        $this->asUser($tokenB)
            ->postJson('/api/v1/material-categories', ['name' => 'Papéis'])
            ->assertCreated();
    }

    public function test_category_status_change_does_not_cascade_to_materials(): void
    {
        [, $company, $token] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $categoryId = $this->createMaterialCategory($token, 'Papéis');
        $materialId = $this->createMaterial($token, $categoryId);

        $this->asUser($token)
            ->patchJson("/api/v1/material-categories/{$categoryId}/status", ['status' => 'inactive'])
            ->assertOk()
            ->assertJsonPath('data.status', 'inactive')
            ->assertJsonPath('data.materials_count', 1);

        $this->assertDatabaseHas('material_categories', [
            'id' => $categoryId,
            'company_id' => $company->id,
            'status' => 'inactive',
            'deleted_at' => null,
        ]);

        $this->assertDatabaseHas('materials', [
            'id' => $materialId,
            'company_id' => $company->id,
            'status' => 'active',
        ]);

        $this->asUser($token)
            ->getJson("/api/v1/materials/{$materialId}")
            ->assertOk()
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.material_category_id', $categoryId)
            ->assertJsonPath('data.category.status', 'inactive');

        $audit = DB::table('audit_log')
            ->where('company_id', $company->id)
            ->where('action', 'material_category.status_changed')
            ->where('entity_id', $categoryId)
            ->first();

        $this->assertNotNull($audit, 'A inativação da categoria deve gerar auditoria.');
        $this->assertSame('active', json_decode((string) $audit->before_json, true)['status']);
        $this->assertSame('inactive', json_decode((string) $audit->after_json, true)['status']);
    }

    public function test_store_material_persists_record_with_initial_cost_history_and_audit(): void
    {
        [$user, $company, $token] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $categoryId = $this->createMaterialCategory($token, 'Papéis');

        $response = $this->asUser($token)->postJson('/api/v1/materials', $this->materialPayload([
            'material_category_id' => $categoryId,
            'code' => '  pap-300 ',
            'reference_cost' => 12.5,
            'cost_updated_at' => '2026-10-01',
        ]));

        $materialId = (int) $response->assertCreated()
            ->assertJsonPath('data.code', 'PAP-300')
            ->assertJsonPath('data.name', 'Papel couché 300g')
            ->assertJsonPath('data.type', 'paper')
            ->assertJsonPath('data.type_label', 'Papel e cartão')
            ->assertJsonPath('data.unit', 'sheet')
            ->assertJsonPath('data.unit_label', 'Folha')
            ->assertJsonPath('data.reference_cost', '12.5000')
            ->assertJsonPath('data.cost_updated_at', '2026-10-01')
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.category.id', $categoryId)
            ->assertJsonPath('data.category.name', 'Papéis')
            ->assertJsonPath('data.cost_history_count', 1)
            ->json('data.id');

        $this->assertDatabaseHas('materials', [
            'id' => $materialId,
            'company_id' => $company->id,
            'material_category_id' => $categoryId,
            'code' => 'PAP-300',
            'created_by' => $user->id,
            'updated_by' => $user->id,
            'deleted_at' => null,
        ]);

        $history = DB::table('material_cost_history')
            ->where('company_id', $company->id)
            ->where('material_id', $materialId)
            ->get();

        $this->assertCount(1, $history, 'O cadastro deve gerar o registro inicial de custo.');
        $this->assertNull($history[0]->previous_cost, 'O primeiro registro não tem custo anterior.');
        $this->assertSame(12.5, (float) $history[0]->new_cost);
        $this->assertSame($user->id, (int) $history[0]->user_id);

        $audit = DB::table('audit_log')
            ->where('company_id', $company->id)
            ->where('action', 'material.created')
            ->where('entity', 'material')
            ->where('entity_id', $materialId)
            ->first();

        $this->assertNotNull($audit, 'A criação do material deve gerar auditoria.');
        $this->assertSame('PAP-300', json_decode((string) $audit->after_json, true)['code']);
    }

    public function test_material_code_is_unique_per_company_and_repeatable_across_companies(): void
    {
        [, , $tokenA] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Gráfica A');
        [, , $tokenB] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Gráfica B');

        $categoryA = $this->createMaterialCategory($tokenA, 'Papéis');
        $this->createMaterial($tokenA, $categoryA, ['code' => 'PAP-300']);

        $this->asUser($tokenA)
            ->postJson('/api/v1/materials', $this->materialPayload([
                'material_category_id' => $categoryA,
                'code' => ' pap-300 ',
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['code']);

        $categoryB = $this->createMaterialCategory($tokenB, 'Papéis');
        $this->asUser($tokenB)
            ->postJson('/api/v1/materials', $this->materialPayload([
                'material_category_id' => $categoryB,
                'code' => 'PAP-300',
            ]))
            ->assertCreated();
    }

    public function test_material_validates_type_unit_and_cost(): void
    {
        [, , $token] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $categoryId = $this->createMaterialCategory($token, 'Papéis');

        $this->asUser($token)
            ->postJson('/api/v1/materials', $this->materialPayload([
                'material_category_id' => $categoryId,
                'type' => 'metal',
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['type']);

        $this->asUser($token)
            ->postJson('/api/v1/materials', $this->materialPayload([
                'material_category_id' => $categoryId,
                'unit' => 'ton',
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['unit']);

        $this->asUser($token)
            ->postJson('/api/v1/materials', $this->materialPayload([
                'material_category_id' => $categoryId,
                'reference_cost' => -0.01,
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['reference_cost']);

        // Custo obrigatório; zero é aceito (insumo sem custo de referência).
        $payload = $this->materialPayload(['material_category_id' => $categoryId]);
        unset($payload['reference_cost']);

        $this->asUser($token)
            ->postJson('/api/v1/materials', $payload)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['reference_cost']);

        $this->asUser($token)
            ->postJson('/api/v1/materials', $this->materialPayload([
                'material_category_id' => $categoryId,
                'reference_cost' => 0,
            ]))
            ->assertCreated()
            ->assertJsonPath('data.reference_cost', '0.0000')
            ->assertJsonPath('data.cost_history_count', 1);
    }

    public function test_material_requires_an_active_category_of_the_same_company(): void
    {
        [, , $tokenA] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ], 'Gráfica A');
        [, , $tokenB] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Gráfica B');

        $categoryB = $this->createMaterialCategory($tokenB, 'Papéis da B');

        $this->asUser($tokenA)
            ->postJson('/api/v1/materials', $this->materialPayload([
                'material_category_id' => $categoryB,
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['material_category_id']);

        $categoryA = $this->createMaterialCategory($tokenA, 'Papéis da A');
        $materialId = $this->createMaterial($tokenA, $categoryA);

        $this->asUser($tokenA)
            ->patchJson("/api/v1/material-categories/{$categoryA}/status", ['status' => 'inactive'])
            ->assertOk();

        $this->asUser($tokenA)
            ->putJson("/api/v1/materials/{$materialId}", $this->materialPayload([
                'material_category_id' => $categoryA,
                'name' => 'Papel couché 300g (revisado)',
            ]))
            ->assertOk()
            ->assertJsonPath('data.name', 'Papel couché 300g (revisado)')
            ->assertJsonPath('data.category.status', 'inactive');
    }

    public function test_material_update_records_cost_history_only_when_cost_changes(): void
    {
        [$user, $company, $token] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $categoryId = $this->createMaterialCategory($token, 'Papéis');
        $materialId = $this->createMaterial($token, $categoryId, [
            'reference_cost' => 10,
            'cost_updated_at' => '2026-10-01',
        ]);

        // Sem alteração de custo: nenhum registro novo no histórico.
        $this->asUser($token)
            ->putJson("/api/v1/materials/{$materialId}", $this->materialPayload([
                'material_category_id' => $categoryId,
                'reference_cost' => 10,
                'cost_updated_at' => '2026-10-01',
                'notes' => 'Ajuste apenas de observação.',
            ]))
            ->assertOk();

        $this->assertSame(
            1,
            DB::table('material_cost_history')->where('material_id', $materialId)->count()
        );

        $this->asUser($token)
            ->putJson("/api/v1/materials/{$materialId}", $this->materialPayload([
                'material_category_id' => $categoryId,
                'reference_cost' => 12.75,
                'cost_updated_at' => '2026-10-15',
            ]))
            ->assertOk()
            ->assertJsonPath('data.reference_cost', '12.7500')
            ->assertJsonPath('data.cost_updated_at', '2026-10-15')
            ->assertJsonPath('data.cost_history_count', 2);

        $history = DB::table('material_cost_history')
            ->where('material_id', $materialId)
            ->orderBy('id')
            ->get();

        $this->assertCount(2, $history);
        $this->assertNull($history[0]->previous_cost);
        $this->assertSame(10.0, (float) $history[0]->new_cost);
        $this->assertSame(10.0, (float) $history[1]->previous_cost);
        $this->assertSame(12.75, (float) $history[1]->new_cost);
        $this->assertSame($user->id, (int) $history[1]->user_id);
        $this->assertSame(now()->toDateString(), substr((string) $history[1]->changed_at, 0, 10));

        $audit = DB::table('audit_log')
            ->where('company_id', $company->id)
            ->where('action', 'material.updated')
            ->where('entity_id', $materialId)
            ->orderByDesc('id')
            ->first();

        $this->assertNotNull($audit, 'A alteração do material deve gerar auditoria.');
        $this->assertSame(
            '10.0000',
            json_decode((string) $audit->before_json, true)['reference_cost'],
            'A auditoria deve preservar o custo anterior.'
        );
        $this->assertSame('12.7500', json_decode((string) $audit->after_json, true)['reference_cost']);
    }

    public function test_cost_history_endpoint_returns_entries_newest_first_with_variation(): void
    {
        [, , $token] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $categoryId = $this->createMaterialCategory($token, 'Papéis');
        $materialId = $this->createMaterial($token, $categoryId, [
            'reference_cost' => 10,
            'cost_updated_at' => '2026-10-01',
        ]);

        $this->asUser($token)
            ->putJson("/api/v1/materials/{$materialId}", $this->materialPayload([
                'material_category_id' => $categoryId,
                'reference_cost' => 12,
                'cost_updated_at' => '2026-10-02',
            ]))
            ->assertOk();

        $this->asUser($token)
            ->putJson("/api/v1/materials/{$materialId}", $this->materialPayload([
                'material_category_id' => $categoryId,
                'reference_cost' => 9,
                'cost_updated_at' => '2026-10-03',
            ]))
            ->assertOk();

        $response = $this->asUser($token)
            ->getJson("/api/v1/materials/{$materialId}/cost-history?per_page=10")
            ->assertOk()
            ->assertJsonPath('meta.total', 3)
            ->assertJsonCount(3, 'data');

        $rows = $response->json('data');

        $this->assertSame(
            ['9.0000', '12.0000', '10.0000'],
            array_column($rows, 'new_cost'),
            'O histórico deve vir do mais recente para o mais antigo.'
        );
        $this->assertSame('12.0000', $rows[0]['previous_cost']);
        $this->assertSame(-25.0, (float) $rows[0]['variation_percent']);
        $this->assertSame('Usuário de Materiais', $rows[0]['user']['name']);
        $this->assertNull($rows[2]['previous_cost']);
        $this->assertNull($rows[2]['variation_percent']);
    }

    public function test_cost_history_is_scoped_to_the_current_company(): void
    {
        [, , $tokenA] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Gráfica A');
        [, , $tokenB] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Gráfica B');

        $categoryA = $this->createMaterialCategory($tokenA, 'Papéis da A');
        $materialId = $this->createMaterial($tokenA, $categoryA);

        $this->asUser($tokenB)
            ->getJson("/api/v1/materials/{$materialId}/cost-history")
            ->assertNotFound();

        $this->asUser($tokenB)
            ->getJson('/api/v1/materials')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);
    }

    public function test_materials_from_other_companies_are_not_reachable(): void
    {
        [, , $tokenA] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ], 'Gráfica A');
        [, , $tokenB] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ], 'Gráfica B');

        $categoryA = $this->createMaterialCategory($tokenA, 'Papéis da A');
        $materialId = $this->createMaterial($tokenA, $categoryA);
        $categoryB = $this->createMaterialCategory($tokenB, 'Papéis da B');

        $this->asUser($tokenB)
            ->getJson("/api/v1/materials/{$materialId}")
            ->assertNotFound();

        $this->asUser($tokenB)
            ->putJson("/api/v1/materials/{$materialId}", $this->materialPayload([
                'material_category_id' => $categoryB,
                'name' => 'Tentativa de edição cruzada',
            ]))
            ->assertNotFound();

        $this->asUser($tokenB)
            ->patchJson("/api/v1/materials/{$materialId}/status", ['status' => 'inactive'])
            ->assertNotFound();

        $this->asUser($tokenB)
            ->getJson("/api/v1/material-categories/{$categoryA}")
            ->assertNotFound();

        $this->assertDatabaseHas('materials', [
            'id' => $materialId,
            'status' => 'active',
        ]);
        $this->assertDatabaseMissing('materials', ['name' => 'Tentativa de edição cruzada']);
    }

    public function test_material_index_applies_filters_search_sort_and_pagination(): void
    {
        [, , $token] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $paper = $this->createMaterialCategory($token, 'Papéis');
        $finishing = $this->createMaterialCategory($token, 'Acabamentos');

        $this->createMaterial($token, $paper, [
            'code' => 'PAP-001',
            'name' => 'Papel couché 300g',
            'reference_cost' => 10,
        ]);
        $this->createMaterial($token, $paper, [
            'code' => 'PAP-002',
            'name' => 'Papel offset 75g',
            'reference_cost' => 5,
            'status' => 'inactive',
        ]);
        $this->createMaterial($token, $finishing, [
            'code' => 'ACA-001',
            'name' => 'Verniz UV',
            'type' => 'finishing_consumable',
            'unit' => 'liter',
            'reference_cost' => 30,
        ]);

        $this->asUser($token)
            ->getJson('/api/v1/materials')
            ->assertOk()
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('data.0.code', 'PAP-001');

        $this->asUser($token)
            ->getJson('/api/v1/materials?search=verniz')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.code', 'ACA-001');

        $this->asUser($token)
            ->getJson('/api/v1/materials?type=paper')
            ->assertOk()
            ->assertJsonPath('meta.total', 2);

        $this->asUser($token)
            ->getJson('/api/v1/materials?unit=liter')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.code', 'ACA-001');

        $this->asUser($token)
            ->getJson('/api/v1/materials?status=inactive')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.code', 'PAP-002');

        $this->asUser($token)
            ->getJson("/api/v1/materials?material_category_id={$finishing}")
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.code', 'ACA-001');

        $this->asUser($token)
            ->getJson('/api/v1/materials?sort=reference_cost&direction=desc')
            ->assertOk()
            ->assertJsonPath('data.0.code', 'ACA-001')
            ->assertJsonPath('data.1.code', 'PAP-001');

        $this->asUser($token)
            ->getJson('/api/v1/materials?per_page=1&page=2')
            ->assertOk()
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.per_page', 1)
            ->assertJsonCount(1, 'data');
    }

    public function test_material_endpoints_are_blocked_without_permission(): void
    {
        [, $company, $token] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $categoryId = $this->createMaterialCategory($token, 'Papéis');
        $materialId = $this->createMaterial($token, $categoryId);

        DB::table('group_module_permissions')
            ->where('company_id', $company->id)
            ->update([
                'can_create' => false,
                'can_update' => false,
                'can_delete' => false,
            ]);

        $this->asUser($token)
            ->postJson('/api/v1/material-categories', ['name' => 'Panfletos'])
            ->assertForbidden();

        $this->asUser($token)
            ->postJson('/api/v1/materials', $this->materialPayload([
                'material_category_id' => $categoryId,
                'code' => 'ACA-999',
            ]))
            ->assertForbidden();

        $this->asUser($token)
            ->patchJson("/api/v1/materials/{$materialId}/status", ['status' => 'inactive'])
            ->assertForbidden();

        $this->asUser($token)
            ->patchJson("/api/v1/material-categories/{$categoryId}/status", ['status' => 'inactive'])
            ->assertForbidden();

        $this->assertDatabaseMissing('materials', ['code' => 'ACA-999']);
        $this->assertDatabaseMissing('material_categories', ['name' => 'Panfletos']);
        $this->assertDatabaseHas('materials', [
            'id' => $materialId,
            'status' => 'active',
        ]);
    }

    public function test_permissions_endpoints_report_material_abilities(): void
    {
        [, , $token] = $this->createMaterialsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => false,
        ]);

        $this->asUser($token)
            ->getJson('/api/v1/materials/permissions')
            ->assertOk()
            ->assertJsonPath('data.view', true)
            ->assertJsonPath('data.create', true)
            ->assertJsonPath('data.update', false)
            ->assertJsonPath('data.delete', false)
            ->assertJsonPath('data.categories.view', true)
            ->assertJsonPath('data.categories.create', true)
            ->assertJsonPath('data.categories.update', false);

        $this->asUser($token)
            ->getJson('/api/v1/material-categories/permissions')
            ->assertOk()
            ->assertJsonPath('data.view', true)
            ->assertJsonPath('data.create', true)
            ->assertJsonPath('data.update', false)
            ->assertJsonPath('data.delete', false);
    }

    public function test_core_module_seeder_provisions_productive_materials_navigation(): void
    {
        $this->seed(CoreModuleSeeder::class);

        $productive = Module::query()->where('slug', 'productive')->first();
        $materials = Module::query()->where('slug', 'productive.materials')->first();
        $categories = Module::query()->where('slug', 'productive.material_categories')->first();

        $this->assertNotNull($productive, 'O agrupador Recursos produtivos deve ser provisionado.');
        $this->assertTrue((bool) $productive->is_active);
        $this->assertNull($productive->route, 'O agrupador não deve ser navegável.');

        $this->assertNotNull($materials, 'A funcionalidade productive.materials deve existir.');
        $this->assertSame('/materiais', $materials->route);
        $this->assertSame((int) $productive->id, (int) $materials->parent_id);
        $this->assertTrue((bool) $materials->is_active);
        $this->assertTrue((bool) $materials->is_permissionable);

        $this->assertNotNull($categories, 'A funcionalidade productive.material_categories deve existir.');
        $this->assertNull(
            $categories->route,
            'Categorias de materiais é escopo de permissão, não item de menu.'
        );
        $this->assertSame((int) $productive->id, (int) $categories->parent_id);
        $this->assertTrue((bool) $categories->is_permissionable);
    }

    /**
     * Cria empresa, perfil, usuário e token com as permissões informadas nos
     * dois escopos do módulo (materiais e categorias).
     *
     * @return array{0: User, 1: Company, 2: string}
     */
    private function createMaterialsUser(array $permissionOverrides, string $label = 'Materiais'): array
    {
        $company = $this->createCompany($label);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Produção ' . uniqid(),
            'is_active' => true,
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Usuário de Materiais',
            'email' => 'materiais-' . uniqid() . '@example.com',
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

        foreach ($this->materialsModules() as $module) {
            GroupModulePermission::create([
                'company_id' => $company->id,
                'group_id' => $group->id,
                'module_id' => $module->id,
                'can_view' => (bool) ($permissionOverrides['can_view'] ?? false),
                'can_create' => (bool) ($permissionOverrides['can_create'] ?? false),
                'can_update' => (bool) ($permissionOverrides['can_update'] ?? false),
                'can_delete' => (bool) ($permissionOverrides['can_delete'] ?? false),
            ]);
        }

        return [$user, $company, $this->login($user, $company)];
    }

    /**
     * Garante o agrupador `productive` e as funcionalidades do módulo sem
     * depender do provisionamento completo do núcleo. Espelha o estado gravado
     * pela migration de navegação e pelo `CoreModuleSeeder`.
     *
     * @return array<int, Module>
     */
    private function materialsModules(): array
    {
        $parent = Module::query()->firstOrCreate(
            ['slug' => 'productive'],
            ['name' => 'Recursos produtivos', 'is_active' => true, 'order' => 3]
        );

        $materials = Module::query()->firstOrCreate(
            ['slug' => 'productive.materials'],
            [
                'name' => 'Materiais e insumos',
                'parent_id' => $parent->id,
                'route' => '/materiais',
                'is_active' => true,
                'order' => 1,
            ]
        );

        $categories = Module::query()->firstOrCreate(
            ['slug' => 'productive.material_categories'],
            [
                'name' => 'Categorias de materiais',
                'parent_id' => $parent->id,
                'route' => null,
                'is_active' => true,
                'order' => 2,
            ]
        );

        $categories->forceFill(['route' => null, 'is_active' => true])->save();

        return [$materials, $categories];
    }

    private function createMaterialCategory(string $token, string $name, ?string $description = null): int
    {
        return (int) $this->asUser($token)
            ->postJson('/api/v1/material-categories', [
                'name' => $name,
                'description' => $description ?? 'Categoria criada pela suíte de materiais.',
            ])
            ->assertCreated()
            ->json('data.id');
    }

    private function createMaterial(string $token, int $categoryId, array $overrides = []): int
    {
        return (int) $this->asUser($token)
            ->postJson('/api/v1/materials', $this->materialPayload(array_merge([
                'material_category_id' => $categoryId,
            ], $overrides)))
            ->assertCreated()
            ->json('data.id');
    }

    /**
     * Alterna o usuário autenticado da requisição.
     *
     * O container da aplicação é reaproveitado entre requisições nos testes de
     * feature; sem descartar os guards, o `RequestGuard` do Sanctum devolve o
     * usuário da requisição anterior (o que mascararia o isolamento por
     * empresa). Em produção cada requisição tem um container próprio.
     */
    private function asUser(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($token);
    }

    private function createCompany(string $label): Company
    {
        return Company::create([
            'name' => $label . ' ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);
    }

    private function login(User $user, Company $company): string
    {
        return (string) $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
            'company_id' => $company->id,
        ])->json('data.token');
    }

    private function materialPayload(array $overrides = []): array
    {
        return array_merge([
            'code' => 'PAP-300',
            'name' => 'Papel couché 300g',
            'description' => 'Papel couché brilho 300g para impressos',
            'type' => 'paper',
            'unit' => 'sheet',
            'reference_cost' => 10,
            'cost_updated_at' => '2026-10-01',
            'status' => 'active',
            'notes' => 'Insumo criado pela suíte de testes.',
        ], $overrides);
    }
}
