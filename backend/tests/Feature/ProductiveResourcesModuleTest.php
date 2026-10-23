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
 * SPEC GRAF-BASE-02 — recursos produtivos (máquinas e equipamentos gráficos,
 * capacidade nominal e custo hora-máquina versionado).
 *
 * Cobre §3.2/§3.3 (cadastro, custo vigente e histórico append-only), §4
 * (contratos, filtros, paginação e ausência de exclusão), §5 (isolamento
 * multiempresa) e §6 (permissões, auditoria e navegação).
 */
class ProductiveResourcesModuleTest extends TestCase
{
    use DatabaseTransactions;

    public function test_store_persists_normalized_resource_with_initial_cost_history_and_audit(): void
    {
        [$user, $company, $token] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $response = $this->asUser($token)->postJson('/api/v1/productive-resources', $this->resourcePayload([
            'code' => '  imp-dig-01 ',
            'name' => '  Impressora digital Konica  ',
            'type' => ' Digital_Printing ',
            'capacity_per_hour' => 4200,
            'capacity_unit' => 'SHEETS',
            'hourly_cost' => 45.5,
            'cost_updated_at' => '2026-10-01',
        ]));

        $resourceId = (int) $response->assertCreated()
            ->assertJsonPath('data.code', 'IMP-DIG-01')
            ->assertJsonPath('data.name', 'Impressora digital Konica')
            ->assertJsonPath('data.type', 'digital_printing')
            ->assertJsonPath('data.type_label', 'Impressão digital')
            ->assertJsonPath('data.capacity_per_hour', '4200.00')
            ->assertJsonPath('data.capacity_unit', 'sheets')
            ->assertJsonPath('data.capacity_unit_label', 'Folhas por hora')
            ->assertJsonPath('data.hourly_cost', '45.5000')
            ->assertJsonPath('data.cost_updated_at', '2026-10-01')
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.status_label', 'Ativo')
            ->assertJsonPath('data.cost_history_count', 1)
            ->json('data.id');

        $this->assertDatabaseHas('productive_resources', [
            'id' => $resourceId,
            'company_id' => $company->id,
            'code' => 'IMP-DIG-01',
            'type' => 'digital_printing',
            'capacity_unit' => 'sheets',
            'status' => 'active',
            'created_by' => $user->id,
            'updated_by' => $user->id,
            'deleted_at' => null,
        ]);

        $this->assertDatabaseHas('productive_resource_cost_history', [
            'company_id' => $company->id,
            'productive_resource_id' => $resourceId,
            'previous_cost' => null,
            'new_cost' => 45.5000,
            'user_id' => $user->id,
        ]);

        $audit = DB::table('audit_log')
            ->where('company_id', $company->id)
            ->where('action', 'productive_resource.created')
            ->where('entity', 'productive_resource')
            ->where('entity_id', $resourceId)
            ->first();

        $this->assertNotNull($audit, 'O cadastro do recurso produtivo deve gerar auditoria.');
        $this->assertSame($user->id, (int) $audit->user_id);

        $after = json_decode((string) $audit->after_json, true);
        $this->assertSame('IMP-DIG-01', $after['code']);
        $this->assertSame('45.5000', $after['hourly_cost']);
        $this->assertSame('active', $after['status']);
    }

    public function test_code_is_unique_per_company_ignoring_case_and_spaces(): void
    {
        [, $company, $token] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $this->asUser($token)
            ->postJson('/api/v1/productive-resources', $this->resourcePayload(['code' => 'CUT-01']))
            ->assertCreated();

        $this->asUser($token)
            ->postJson('/api/v1/productive-resources', $this->resourcePayload(['code' => ' cut-01 ']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['code']);

        $this->assertSame(
            1,
            DB::table('productive_resources')->where('company_id', $company->id)->count(),
            'A empresa não pode ter dois recursos produtivos com o mesmo código.'
        );
    }

    public function test_code_can_repeat_across_companies(): void
    {
        [, , $tokenA] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Gráfica A');
        [, , $tokenB] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Gráfica B');

        $this->asUser($tokenA)
            ->postJson('/api/v1/productive-resources', $this->resourcePayload(['code' => 'CUT-01']))
            ->assertCreated();

        $this->asUser($tokenB)
            ->postJson('/api/v1/productive-resources', $this->resourcePayload(['code' => 'CUT-01']))
            ->assertCreated();
    }

    public function test_capacity_requires_unit_when_informed_and_rejects_unknown_unit(): void
    {
        [, , $token] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $this->asUser($token)
            ->postJson('/api/v1/productive-resources', $this->resourcePayload([
                'code' => 'CUT-02',
                'capacity_per_hour' => 120,
                'capacity_unit' => null,
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['capacity_unit']);

        $this->asUser($token)
            ->postJson('/api/v1/productive-resources', $this->resourcePayload([
                'code' => 'CUT-03',
                'capacity_per_hour' => 120,
                'capacity_unit' => 'kilometers',
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['capacity_unit']);
    }
    public function test_update_appends_cost_history_and_preserves_previous_entries(): void
    {
        [$user, $company, $token] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $resourceId = $this->createResource($token, ['code' => 'OFF-01', 'hourly_cost' => 100]);

        $this->asUser($token)
            ->putJson("/api/v1/productive-resources/{$resourceId}", $this->resourcePayload([
                'code' => 'OFF-01',
                'hourly_cost' => 120,
                'cost_updated_at' => '2026-10-10',
            ]))
            ->assertOk()
            ->assertJsonPath('data.hourly_cost', '120.0000')
            ->assertJsonPath('data.cost_updated_at', '2026-10-10')
            ->assertJsonPath('data.cost_history_count', 2);

        $this->asUser($token)
            ->putJson("/api/v1/productive-resources/{$resourceId}", $this->resourcePayload([
                'code' => 'OFF-01',
                'hourly_cost' => 150,
            ]))
            ->assertOk()
            ->assertJsonPath('data.hourly_cost', '150.0000')
            ->assertJsonPath('data.cost_history_count', 3);

        $entries = DB::table('productive_resource_cost_history')
            ->where('productive_resource_id', $resourceId)
            ->orderBy('id')
            ->get();

        $this->assertCount(3, $entries, 'Cada alteração de custo deve gerar uma linha no histórico.');
        $this->assertNull($entries[0]->previous_cost);
        $this->assertSame('100.0000', (string) $entries[0]->new_cost);
        $this->assertSame('100.0000', (string) $entries[1]->previous_cost);
        $this->assertSame('120.0000', (string) $entries[1]->new_cost);
        $this->assertSame('120.0000', (string) $entries[2]->previous_cost);
        $this->assertSame('150.0000', (string) $entries[2]->new_cost);
        $this->assertSame($user->id, (int) $entries[2]->user_id);

        $this->assertDatabaseHas('audit_log', [
            'company_id' => $company->id,
            'action' => 'productive_resource.updated',
            'entity' => 'productive_resource',
            'entity_id' => $resourceId,
        ]);
    }

    public function test_update_without_cost_change_does_not_append_history(): void
    {
        [, , $token] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $resourceId = $this->createResource($token, ['code' => 'BIND-01', 'hourly_cost' => 80]);

        $this->asUser($token)
            ->putJson("/api/v1/productive-resources/{$resourceId}", $this->resourcePayload([
                'code' => 'BIND-01',
                'name' => 'Encadernadora atualizada',
                'hourly_cost' => 80,
                'model' => 'Perfect Bind 200',
            ]))
            ->assertOk()
            ->assertJsonPath('data.hourly_cost', '80.0000')
            ->assertJsonPath('data.cost_history_count', 1)
            ->assertJsonPath('data.model', 'Perfect Bind 200');

        $this->assertSame(
            1,
            DB::table('productive_resource_cost_history')
                ->where('productive_resource_id', $resourceId)
                ->count(),
            'Sem mudança de custo, o histórico não deve crescer.'
        );
    }
    public function test_status_change_keeps_history_and_removes_resource_from_options(): void
    {
        [, $company, $token] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $resourceId = $this->createResource($token, ['code' => 'LARGE-01', 'hourly_cost' => 60]);

        $this->asUser($token)
            ->patchJson("/api/v1/productive-resources/{$resourceId}/status", ['status' => 'inactive'])
            ->assertOk()
            ->assertJsonPath('data.status', 'inactive')
            ->assertJsonPath('data.status_label', 'Inativo')
            ->assertJsonPath('data.cost_history_count', 1);

        $this->assertDatabaseHas('productive_resources', [
            'id' => $resourceId,
            'company_id' => $company->id,
            'status' => 'inactive',
            'deleted_at' => null,
        ]);

        $this->assertSame(
            1,
            DB::table('productive_resource_cost_history')
                ->where('productive_resource_id', $resourceId)
                ->count(),
            'A inativação não pode apagar o histórico de custo.'
        );

        $this->assertDatabaseHas('audit_log', [
            'company_id' => $company->id,
            'action' => 'productive_resource.status_changed',
            'entity_id' => $resourceId,
        ]);

        $this->asUser($token)
            ->getJson('/api/v1/productive-resources/options')
            ->assertOk()
            ->assertJsonCount(0, 'data');

        $this->asUser($token)
            ->patchJson("/api/v1/productive-resources/{$resourceId}/status", ['status' => 'active'])
            ->assertOk()
            ->assertJsonPath('data.status', 'active');
    }

    public function test_index_supports_search_status_type_and_pagination(): void
    {
        [, , $token] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $digital = $this->createResource($token, [
            'code' => 'DIG-01',
            'name' => 'Impressora digital Xerox',
            'type' => 'digital_printing',
            'capacity_per_hour' => 3000,
            'capacity_unit' => 'sheets',
            'hourly_cost' => 90,
        ]);

        $cutter = $this->createResource($token, [
            'code' => 'CUT-01',
            'name' => 'Guilhotina Polar',
            'type' => 'cutting',
            'capacity_per_hour' => 800,
            'capacity_unit' => 'sheets',
            'hourly_cost' => 40,
        ]);

        $this->createResource($token, [
            'code' => 'BIND-01',
            'name' => 'Encadernadora',
            'type' => 'binding',
            'capacity_per_hour' => 300,
            'capacity_unit' => 'units',
            'hourly_cost' => 55,
        ]);

        $this->asUser($token)
            ->patchJson("/api/v1/productive-resources/{$cutter}/status", ['status' => 'inactive'])
            ->assertOk();

        $filtered = $this->asUser($token)
            ->getJson('/api/v1/productive-resources?per_page=2&page=1&sort=code&direction=asc')
            ->assertOk()
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('meta.per_page', 2)
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonPath('meta.current_page', 1)
            ->assertJsonPath('meta.from', 1)
            ->assertJsonPath('meta.to', 2)
            ->assertJsonCount(2, 'data')
            ->json('data');

        $this->assertSame('BIND-01', $filtered[0]['code']);
        $this->assertSame('CUT-01', $filtered[1]['code']);

        $this->asUser($token)
            ->getJson('/api/v1/productive-resources?search=guilhotina')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $cutter);

        $this->asUser($token)
            ->getJson('/api/v1/productive-resources?status=active')
            ->assertOk()
            ->assertJsonPath('meta.total', 2);

        $this->asUser($token)
            ->getJson('/api/v1/productive-resources?type=digital_printing')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $digital);

        $this->asUser($token)
            ->getJson('/api/v1/productive-resources?capacity_unit=units')
            ->assertOk()
            ->assertJsonPath('meta.total', 1);
    }

    public function test_index_and_show_are_isolated_between_companies(): void
    {
        [, $companyA, $tokenA] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Gráfica A');
        [$userB, $companyB, $tokenB] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Gráfica B');

        $resourceA = $this->createResource($tokenA, ['code' => 'ISO-01']);

        $this->asUser($tokenB)
            ->getJson('/api/v1/productive-resources')
            ->assertOk()
            ->assertJsonPath('meta.total', 0)
            ->assertJsonCount(0, 'data');

        $this->asUser($tokenB)
            ->getJson("/api/v1/productive-resources/{$resourceA}")
            ->assertNotFound();

        $this->asUser($tokenB)
            ->getJson("/api/v1/productive-resources/{$resourceA}/cost-history")
            ->assertNotFound();

        $this->asUser($tokenB)
            ->getJson('/api/v1/productive-resources/options')
            ->assertOk()
            ->assertJsonCount(0, 'data');

        $this->asUser($tokenA)
            ->getJson("/api/v1/productive-resources/{$resourceA}")
            ->assertOk()
            ->assertJsonPath('data.id', $resourceA)
            ->assertJsonPath('data.code', 'ISO-01');

        $this->assertNotSame($companyA->id, $companyB->id);
        $this->assertSame(0, DB::table('productive_resources')->where('company_id', $companyB->id)->count());
        $this->assertSame($userB->id, (int) DB::table('users')->where('id', $userB->id)->value('id'));
    }

    public function test_update_and_status_change_are_isolated_between_companies(): void
    {
        [, , $tokenA] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ], 'Gráfica A');
        [, , $tokenB] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ], 'Gráfica B');

        $resourceA = $this->createResource($tokenA, ['code' => 'ISO-02', 'hourly_cost' => 70]);

        $this->asUser($tokenB)
            ->putJson("/api/v1/productive-resources/{$resourceA}", $this->resourcePayload([
                'code' => 'ISO-02',
                'hourly_cost' => 999,
            ]))
            ->assertNotFound();

        $this->asUser($tokenB)
            ->patchJson("/api/v1/productive-resources/{$resourceA}/status", ['status' => 'inactive'])
            ->assertNotFound();

        $this->assertDatabaseHas('productive_resources', [
            'id' => $resourceA,
            'status' => 'active',
            'hourly_cost' => 70.0000,
        ]);
    }

    public function test_view_permission_is_required(): void
    {
        [, , $token] = $this->createResourcesUser([
            'can_view' => false,
            'can_create' => true,
            'can_update' => true,
        ]);

        $this->asUser($token)
            ->getJson('/api/v1/productive-resources')
            ->assertStatus(403);

        $this->asUser($token)
            ->getJson('/api/v1/productive-resources/options')
            ->assertStatus(403);

        $this->asUser($token)
            ->getJson('/api/v1/productive-resources/permissions')
            ->assertStatus(403);
    }

    public function test_create_and_update_permissions_are_enforced(): void
    {
        [, , $token] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => false,
            'can_update' => false,
        ]);

        $this->asUser($token)
            ->postJson('/api/v1/productive-resources', $this->resourcePayload(['code' => 'PERM-01']))
            ->assertStatus(403);

        [, , $managerToken] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => false,
        ], 'Gráfica Gestão');

        $resourceId = $this->createResource($managerToken, ['code' => 'PERM-02']);

        $this->asUser($managerToken)
            ->putJson("/api/v1/productive-resources/{$resourceId}", $this->resourcePayload([
                'code' => 'PERM-02',
                'hourly_cost' => 88,
            ]))
            ->assertStatus(403);

        $this->asUser($managerToken)
            ->patchJson("/api/v1/productive-resources/{$resourceId}/status", ['status' => 'inactive'])
            ->assertStatus(403);

        $this->assertSame(
            0,
            DB::table('productive_resources')->where('code', 'PERM-01')->count(),
            'Sem permissão de criação o recurso não pode ser gravado.'
        );
    }


    public function test_permissions_endpoint_reports_user_abilities(): void
    {
        [, , $token] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => false,
            'can_delete' => false,
        ]);

        $this->asUser($token)
            ->getJson('/api/v1/productive-resources/permissions')
            ->assertOk()
            ->assertJsonPath('data.view', true)
            ->assertJsonPath('data.create', true)
            ->assertJsonPath('data.update', false)
            ->assertJsonPath('data.delete', false);
    }

    public function test_resource_has_no_delete_route_and_is_never_physically_removed(): void
    {
        [, , $token] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
            'can_delete' => true,
        ]);

        $resourceId = $this->createResource($token, ['code' => 'NODEL-01']);

        $this->asUser($token)
            ->deleteJson("/api/v1/productive-resources/{$resourceId}")
            ->assertStatus(405);

        $this->assertDatabaseHas('productive_resources', [
            'id' => $resourceId,
            'deleted_at' => null,
        ]);
    }

    public function test_cost_history_endpoint_paginates_newest_first_with_user_and_variation(): void
    {
        [$user, , $token] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $resourceId = $this->createResource($token, ['code' => 'HIST-01', 'hourly_cost' => 50]);

        $this->asUser($token)
            ->putJson("/api/v1/productive-resources/{$resourceId}", $this->resourcePayload([
                'code' => 'HIST-01',
                'hourly_cost' => 60,
            ]))
            ->assertOk();

        $response = $this->asUser($token)
            ->getJson("/api/v1/productive-resources/{$resourceId}/cost-history?per_page=1&page=1")
            ->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('meta.per_page', 1)
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.new_cost', '60.0000')
            ->assertJsonPath('data.0.previous_cost', '50.0000')
            ->assertJsonPath('data.0.variation_percent', 20)
            ->assertJsonPath('data.0.user.id', $user->id);

        $this->assertSame('HIST-01', DB::table('productive_resources')->where('id', $resourceId)->value('code'));

        $this->asUser($token)
            ->getJson("/api/v1/productive-resources/{$resourceId}/cost-history?per_page=1&page=2")
            ->assertOk()
            ->assertJsonPath('data.0.new_cost', '50.0000')
            ->assertJsonPath('data.0.previous_cost', null)
            ->assertJsonPath('data.0.variation_percent', null);
    }

    public function test_options_list_only_active_resources_in_alphabetical_order(): void
    {
        [, , $token] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $zebra = $this->createResource($token, ['code' => 'OPT-01', 'name' => 'Zebra Z9']);

        $this->createResource($token, ['code' => 'OPT-02', 'name' => 'Alpha Cutter']);

        $inactive = $this->createResource($token, ['code' => 'OPT-03', 'name' => 'Beta Binder']);

        $this->asUser($token)
            ->patchJson("/api/v1/productive-resources/{$inactive}/status", ['status' => 'inactive'])
            ->assertOk();

        $this->asUser($token)
            ->getJson('/api/v1/productive-resources/options')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.name', 'Alpha Cutter')
            ->assertJsonPath('data.1.name', 'Zebra Z9');

        $this->assertNotSame($zebra, $inactive);
    }

    public function test_core_module_seeder_provisions_productive_resources_navigation(): void
    {
        $this->seed(CoreModuleSeeder::class);

        $productive = Module::query()->where('slug', 'productive')->first();
        $resources = Module::query()->where('slug', 'productive.resources')->first();

        $this->assertNotNull($productive, 'O agrupador Recursos produtivos deve ser provisionado.');
        $this->assertNull($productive->route, 'O agrupador não deve ser navegável.');

        $this->assertNotNull($resources, 'A funcionalidade productive.resources deve existir.');
        $this->assertSame('Máquinas e equipamentos', $resources->name);
        $this->assertSame('/recursos-produtivos', $resources->route);
        $this->assertSame((int) $productive->id, (int) $resources->parent_id);
        $this->assertTrue((bool) $resources->is_active);
        $this->assertTrue((bool) $resources->is_permissionable);
    }


    public function test_store_persists_technical_capacity_fields_and_fixed_setup_cost(): void
    {
        [$user, $company, $token] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $resourceId = (int) $this->asUser($token)
            ->postJson('/api/v1/productive-resources', $this->resourcePayload([
                'code' => 'dig-02.1',
                'capacity_per_hour' => null,
                'capacity_unit' => null,
                'max_width_mm' => 330,
                'max_height_mm' => '487.5',
                'nominal_speed' => 3600,
                'speed_unit' => 'SHEETS',
                'setup_time_minutes' => 15,
                'hourly_cost' => 45.5,
                'fixed_setup_cost' => 12.25,
            ]))
            ->assertCreated()
            ->assertJsonPath('data.max_width_mm', '330.00')
            ->assertJsonPath('data.max_height_mm', '487.50')
            ->assertJsonPath('data.nominal_speed', '3600.00')
            ->assertJsonPath('data.speed_unit', 'sheets')
            ->assertJsonPath('data.speed_unit_label', 'Folhas por hora')
            ->assertJsonPath('data.setup_time_minutes', '15.00')
            ->assertJsonPath('data.fixed_setup_cost', '12.2500')
            ->assertJsonPath('data.capacity_per_hour', null)
            ->assertJsonPath('data.capacity_review_required', false)
            ->json('data.id');

        $this->assertDatabaseHas('productive_resources', [
            'id' => $resourceId,
            'company_id' => $company->id,
            'max_width_mm' => 330,
            'max_height_mm' => 487.5,
            'nominal_speed' => 3600,
            'speed_unit' => 'sheets',
            'setup_time_minutes' => 15,
            'fixed_setup_cost' => 12.25,
            'capacity_review_required' => false,
            'created_by' => $user->id,
        ]);

        $initialEntry = DB::table('productive_resource_cost_history')
            ->where('productive_resource_id', $resourceId)
            ->first();

        $this->assertNotNull($initialEntry, 'O cadastro deve gerar a primeira linha do histórico.');
        $this->assertSame('45.5000', (string) $initialEntry->new_cost);
        $this->assertNull($initialEntry->previous_fixed_setup_cost);
        $this->assertSame('12.2500', (string) $initialEntry->new_fixed_setup_cost);

        $this->asUser($token)
            ->getJson("/api/v1/productive-resources/{$resourceId}/cost-history")
            ->assertOk()
            ->assertJsonPath('data.0.new_fixed_setup_cost', '12.2500')
            ->assertJsonPath('data.0.changed_components', ['hourly_cost', 'fixed_setup_cost']);
    }

    public function test_legacy_capacity_with_speed_equivalent_unit_is_bridged_without_conversion(): void
    {
        [, , $token] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $resourceId = $this->createResource($token, [
            'code' => 'BRIDGE-01',
            'capacity_per_hour' => 1200,
            'capacity_unit' => 'units',
        ]);

        $this->asUser($token)
            ->getJson("/api/v1/productive-resources/{$resourceId}")
            ->assertOk()
            ->assertJsonPath('data.capacity_per_hour', '1200.00')
            ->assertJsonPath('data.capacity_unit', 'units')
            ->assertJsonPath('data.nominal_speed', '1200.00')
            ->assertJsonPath('data.speed_unit', 'units')
            ->assertJsonPath('data.speed_unit_label', 'Unidades por hora')
            ->assertJsonPath('data.capacity_review_required', false);
    }

    public function test_impressions_capacity_is_preserved_and_flagged_until_nominal_speed_is_informed(): void
    {
        [, , $token] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $resourceId = $this->createResource($token, [
            'code' => 'REVIEW-01',
            'capacity_per_hour' => 5000,
            'capacity_unit' => 'impressions',
        ]);

        $this->asUser($token)
            ->getJson("/api/v1/productive-resources/{$resourceId}")
            ->assertOk()
            ->assertJsonPath('data.capacity_per_hour', '5000.00')
            ->assertJsonPath('data.capacity_unit', 'impressions')
            ->assertJsonPath('data.nominal_speed', null)
            ->assertJsonPath('data.speed_unit', null)
            ->assertJsonPath('data.capacity_review_required', true);

        // Atualização sem as chaves legadas: o valor de GRAF-BASE-02 é preservado
        // e a velocidade nominal informada resolve a pendência de revisão.
        $payload = $this->resourcePayload([
            'code' => 'REVIEW-01',
            'nominal_speed' => 1800,
            'speed_unit' => 'sheets',
        ]);
        unset($payload['capacity_per_hour'], $payload['capacity_unit']);

        $this->asUser($token)
            ->putJson("/api/v1/productive-resources/{$resourceId}", $payload)
            ->assertOk()
            ->assertJsonPath('data.nominal_speed', '1800.00')
            ->assertJsonPath('data.speed_unit', 'sheets')
            ->assertJsonPath('data.capacity_per_hour', '5000.00')
            ->assertJsonPath('data.capacity_unit', 'impressions')
            ->assertJsonPath('data.capacity_review_required', false);
    }

    public function test_nominal_speed_requires_unit_and_rejects_impressions_as_speed_unit(): void
    {
        [, , $token] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $this->asUser($token)
            ->postJson('/api/v1/productive-resources', $this->resourcePayload([
                'code' => 'SPEED-01',
                'nominal_speed' => 3600,
                'speed_unit' => null,
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['speed_unit']);

        $this->asUser($token)
            ->postJson('/api/v1/productive-resources', $this->resourcePayload([
                'code' => 'SPEED-02',
                'nominal_speed' => null,
                'speed_unit' => 'sheets',
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['nominal_speed']);

        $this->asUser($token)
            ->postJson('/api/v1/productive-resources', $this->resourcePayload([
                'code' => 'SPEED-03',
                'capacity_per_hour' => null,
                'capacity_unit' => null,
                'nominal_speed' => 3600,
                'speed_unit' => 'impressions',
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['speed_unit']);
    }

    public function test_update_records_one_history_row_per_operation_with_both_cost_components(): void
    {
        [$user, , $token] = $this->createResourcesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $resourceId = $this->createResource($token, [
            'code' => 'DUAL-01',
            'hourly_cost' => 100,
            'fixed_setup_cost' => 20,
        ]);

        $this->asUser($token)
            ->putJson("/api/v1/productive-resources/{$resourceId}", $this->resourcePayload([
                'code' => 'DUAL-01',
                'hourly_cost' => 120,
                'fixed_setup_cost' => 30,
                'cost_updated_at' => '2026-10-12',
            ]))
            ->assertOk()
            ->assertJsonPath('data.hourly_cost', '120.0000')
            ->assertJsonPath('data.fixed_setup_cost', '30.0000')
            ->assertJsonPath('data.cost_history_count', 2);

        $this->asUser($token)
            ->putJson("/api/v1/productive-resources/{$resourceId}", $this->resourcePayload([
                'code' => 'DUAL-01',
                'hourly_cost' => 120,
                'fixed_setup_cost' => 45,
                'cost_updated_at' => null,
            ]))
            ->assertOk()
            ->assertJsonPath('data.hourly_cost', '120.0000')
            ->assertJsonPath('data.fixed_setup_cost', '45.0000')
            ->assertJsonPath('data.cost_history_count', 3);

        $entries = DB::table('productive_resource_cost_history')
            ->where('productive_resource_id', $resourceId)
            ->orderBy('id')
            ->get();

        $this->assertCount(3, $entries, 'Cada operação com mudança de custo gera UMA linha.');
        $this->assertSame('100.0000', (string) $entries[1]->previous_cost);
        $this->assertSame('120.0000', (string) $entries[1]->new_cost);
        $this->assertSame('20.0000', (string) $entries[1]->previous_fixed_setup_cost);
        $this->assertSame('30.0000', (string) $entries[1]->new_fixed_setup_cost);
        $this->assertSame('120.0000', (string) $entries[2]->previous_cost);
        $this->assertSame('120.0000', (string) $entries[2]->new_cost);
        $this->assertSame('30.0000', (string) $entries[2]->previous_fixed_setup_cost);
        $this->assertSame('45.0000', (string) $entries[2]->new_fixed_setup_cost);
        $this->assertSame($user->id, (int) $entries[2]->user_id);

        $this->asUser($token)
            ->getJson("/api/v1/productive-resources/{$resourceId}/cost-history?per_page=1&page=1")
            ->assertOk()
            ->assertJsonPath('data.0.previous_cost', '120.0000')
            ->assertJsonPath('data.0.new_cost', '120.0000')
            ->assertJsonPath('data.0.variation_percent', 0)
            ->assertJsonPath('data.0.previous_fixed_setup_cost', '30.0000')
            ->assertJsonPath('data.0.new_fixed_setup_cost', '45.0000')
            ->assertJsonPath('data.0.changed_components', ['fixed_setup_cost']);

        $this->asUser($token)
            ->getJson("/api/v1/productive-resources/{$resourceId}/cost-history?per_page=1&page=2")
            ->assertOk()
            ->assertJsonPath('data.0.variation_percent', 20)
            ->assertJsonPath('data.0.changed_components', ['hourly_cost', 'fixed_setup_cost']);
    }

    /**
     * Cria empresa, perfil, usuário e token com as permissões informadas no
     * escopo do módulo `productive.resources`.
     *
     * @return array{0: User, 1: Company, 2: string}
     */
    private function createResourcesUser(array $permissionOverrides, string $label = 'Recursos produtivos'): array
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
            'name' => 'Usuário de Recursos produtivos',
            'email' => 'recursos-' . uniqid() . '@example.com',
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

        foreach ($this->productiveResourceModules() as $module) {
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
     * Garante o agrupador `productive` e a funcionalidade `productive.resources`
     * sem depender do provisionamento completo do núcleo. Espelha o estado
     * gravado pela migration de navegação e pelo `CoreModuleSeeder`.
     *
     * @return array<int, Module>
     */
    private function productiveResourceModules(): array
    {
        $parent = Module::query()->firstOrCreate(
            ['slug' => 'productive'],
            ['name' => 'Recursos produtivos', 'is_active' => true, 'order' => 3]
        );

        $resources = Module::query()->firstOrCreate(
            ['slug' => 'productive.resources'],
            [
                'name' => 'Máquinas e equipamentos',
                'parent_id' => $parent->id,
                'route' => '/recursos-produtivos',
                'is_active' => true,
                'order' => 3,
            ]
        );

        $resources->forceFill([
            'parent_id' => $parent->id,
            'route' => '/recursos-produtivos',
            'is_active' => true,
        ])->save();

        return [$resources];
    }


    private function createResource(string $token, array $overrides = []): int
    {
        return (int) $this->asUser($token)
            ->postJson('/api/v1/productive-resources', $this->resourcePayload($overrides))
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

    private function resourcePayload(array $overrides = []): array
    {
        return array_merge([
            'code' => 'IMP-01',
            'name' => 'Impressora offset Heidelberg',
            'description' => 'Impressora offset de formato médio',
            'type' => 'offset_printing',
            'manufacturer' => 'Heidelberg',
            'model' => 'Speedmaster CD 102',
            'serial_number' => 'SN-102-2020',
            'capacity_per_hour' => 13000,
            'capacity_unit' => 'sheets',
            'hourly_cost' => 185.75,
            'cost_updated_at' => '2026-10-01',
            'status' => 'active',
            'notes' => 'Recurso criado pela suíte de testes.',
        ], $overrides);
    }

}
