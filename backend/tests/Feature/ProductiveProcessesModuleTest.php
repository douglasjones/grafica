<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Materials\Models\Material;
use App\Modules\Materials\Models\MaterialCategory;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use App\Modules\ProductiveResources\Models\ProductiveResource;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * SPEC GRAF-BASE-03 — processos produtivos, categorias de processo e operações
 * (incluindo acabamentos) vinculadas a recursos produtivos e materiais.
 *
 * Cobre §3 (modelo e regras de integridade), §4 (contratos, filtros, paginação,
 * ausência de exclusão física), §5 (isolamento multiempresa, vínculos
 * congelados e serialização decimal) e §6 (permissões, auditoria e navegação).
 */
class ProductiveProcessesModuleTest extends TestCase
{
    use DatabaseTransactions;

    public function test_store_category_normalizes_name_and_registers_audit(): void
    {
        [$user, $company, $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $response = $this->asUser($token)
            ->postJson('/api/v1/productive-process-categories', [
                'name' => '  Pré-impressão  ',
                'description' => '  Etapas anteriores à impressão  ',
                'status' => 'ACTIVE',
            ])
            ->assertCreated()
            ->assertJsonPath('data.name', 'Pré-impressão')
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.status_label', 'Ativa')
            ->assertJsonPath('data.processes_count', 0);

        $categoryId = (int) $response->json('data.id');

        $this->assertDatabaseHas('productive_process_categories', [
            'id' => $categoryId,
            'company_id' => $company->id,
            'name' => 'Pré-impressão',
            'description' => 'Etapas anteriores à impressão',
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $this->assertDatabaseHas('audit_log', [
            'company_id' => $company->id,
            'user_id' => $user->id,
            'action' => 'productive_process_category.created',
            'entity' => 'productive_process_category',
            'entity_id' => $categoryId,
        ]);
    }

    public function test_category_name_is_unique_per_company_but_reusable_across_companies(): void
    {
        [, , $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $this->asUser($token)
            ->postJson('/api/v1/productive-process-categories', $this->categoryPayload(['name' => 'Impressão']))
            ->assertCreated();

        $this->asUser($token)
            ->postJson('/api/v1/productive-process-categories', $this->categoryPayload(['name' => ' impressão ']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name']);

        [, , $otherToken] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Empresa B');

        $this->asUser($otherToken)
            ->postJson('/api/v1/productive-process-categories', $this->categoryPayload(['name' => 'Impressão']))
            ->assertCreated();
    }

    public function test_category_inactivation_preserves_linked_processes(): void
    {
        [, $company, $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $categoryId = $this->createCategory($token, ['name' => 'Acabamento']);
        $processId = $this->createProcess($token, ['productive_process_category_id' => $categoryId]);

        $this->asUser($token)
            ->patchJson("/api/v1/productive-process-categories/{$categoryId}/status", ['status' => 'inactive'])
            ->assertOk()
            ->assertJsonPath('data.status', 'inactive')
            ->assertJsonPath('data.status_label', 'Inativa');

        $this->assertDatabaseHas('productive_processes', [
            'id' => $processId,
            'company_id' => $company->id,
            'productive_process_category_id' => $categoryId,
            'status' => 'active',
        ]);

        $this->assertDatabaseHas('audit_log', [
            'company_id' => $company->id,
            'action' => 'productive_process_category.status_changed',
            'entity' => 'productive_process_category',
            'entity_id' => $categoryId,
        ]);
    }

    public function test_store_process_uppercases_code_and_links_active_category(): void
    {
        [, $company, $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $categoryId = $this->createCategory($token, ['name' => 'Impressão']);

        $response = $this->asUser($token)
            ->postJson('/api/v1/productive-processes', $this->processPayload([
                'code' => ' off-01 ',
                'name' => '  Offset  ',
                'productive_process_category_id' => $categoryId,
                'sequence' => 2,
            ]))
            ->assertCreated()
            ->assertJsonPath('data.code', 'OFF-01')
            ->assertJsonPath('data.name', 'Offset')
            ->assertJsonPath('data.category_id', $categoryId)
            ->assertJsonPath('data.category_name', 'Impressão')
            ->assertJsonPath('data.sequence', 2)
            ->assertJsonPath('data.status', 'active');

        $processId = (int) $response->json('data.id');

        $this->assertDatabaseHas('productive_processes', [
            'id' => $processId,
            'company_id' => $company->id,
            'productive_process_category_id' => $categoryId,
            'code' => 'OFF-01',
            'status' => 'active',
        ]);

        $this->asUser($token)
            ->getJson("/api/v1/productive-processes/{$processId}")
            ->assertOk()
            ->assertJsonPath('data.operations_count', 0);

        $this->assertDatabaseHas('audit_log', [
            'company_id' => $company->id,
            'action' => 'productive_process.created',
            'entity' => 'productive_process',
            'entity_id' => $processId,
        ]);
    }

    public function test_process_code_is_unique_per_company_and_reusable_across_companies(): void
    {
        [, , $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $this->asUser($token)
            ->postJson('/api/v1/productive-processes', $this->processPayload(['code' => 'CORTE']))
            ->assertCreated();

        $this->asUser($token)
            ->postJson('/api/v1/productive-processes', $this->processPayload(['code' => ' corte ']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['code']);

        [, , $otherToken] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Empresa B');

        $this->asUser($otherToken)
            ->postJson('/api/v1/productive-processes', $this->processPayload(['code' => 'CORTE']))
            ->assertCreated();
    }

    /**
     * SPEC GRAF-BASE-03-FIX-01 (FIX-02) — o nome do processo é único na empresa
     * mesmo quando muda caixa, acentuação ou espaçamento interno.
     */
    public function test_process_name_is_unique_per_company_ignoring_case_accent_and_extra_spaces(): void
    {
        [, , $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $processId = $this->createProcess($token, [
            'code' => 'IMP-01',
            'name' => 'Impressão offset',
        ]);

        $variants = [' impressao   offset ', 'IMPRESSÃO OFFSET', 'Impressao Offset'];

        foreach ($variants as $index => $variant) {
            $this->asUser($token)
                ->postJson('/api/v1/productive-processes', $this->processPayload([
                    'code' => 'IMP-1' . $index,
                    'name' => $variant,
                ]))
                ->assertStatus(422)
                ->assertJsonValidationErrors(['name']);
        }

        // O próprio registro continua editável mantendo o nome canônico.
        $this->asUser($token)
            ->putJson("/api/v1/productive-processes/{$processId}", $this->processPayload([
                'code' => 'IMP-01',
                'name' => ' impressão   offset ',
                'description' => 'Descrição revisada sem renomear.',
            ]))
            ->assertOk()
            ->assertJsonPath('data.name', 'impressão   offset');

        // O nome é reutilizável em outra empresa.
        [, , $otherToken] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Empresa B');

        $this->asUser($otherToken)
            ->postJson('/api/v1/productive-processes', $this->processPayload([
                'code' => 'IMP-01',
                'name' => 'Impressão offset',
            ]))
            ->assertCreated();
    }

    public function test_process_rejects_category_from_another_company_and_inactive_category(): void
    {
        [, , $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        [, , $otherToken] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ], 'Empresa B');

        $foreignCategoryId = $this->createCategory($otherToken, ['name' => 'Categoria alheia']);

        $this->asUser($token)
            ->postJson('/api/v1/productive-processes', $this->processPayload([
                'code' => 'EXT-01',
                'productive_process_category_id' => $foreignCategoryId,
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['productive_process_category_id']);

        $inactiveCategoryId = $this->createCategory($token, ['name' => 'Categoria inativa']);

        $this->asUser($token)
            ->patchJson("/api/v1/productive-process-categories/{$inactiveCategoryId}/status", ['status' => 'inactive'])
            ->assertOk();

        $this->asUser($token)
            ->postJson('/api/v1/productive-processes', $this->processPayload([
                'code' => 'EXT-02',
                'productive_process_category_id' => $inactiveCategoryId,
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['productive_process_category_id']);

        $this->assertSame(
            0,
            DB::table('productive_processes')->whereIn('code', ['EXT-01', 'EXT-02'])->count()
        );
    }

    public function test_process_update_keeps_its_own_inactive_category(): void
    {
        [, , $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $categoryId = $this->createCategory($token, ['name' => 'Acabamento']);
        $processId = $this->createProcess($token, ['productive_process_category_id' => $categoryId]);

        $this->asUser($token)
            ->patchJson("/api/v1/productive-process-categories/{$categoryId}/status", ['status' => 'inactive'])
            ->assertOk();

        // O vínculo já existente continua aceito ao editar outros campos.
        $this->asUser($token)
            ->putJson("/api/v1/productive-processes/{$processId}", $this->processPayload([
                'code' => 'ACAB',
                'name' => 'Acabamento gráfico',
                'productive_process_category_id' => $categoryId,
                'status' => 'active',
            ]))
            ->assertOk()
            ->assertJsonPath('data.name', 'Acabamento gráfico')
            ->assertJsonPath('data.category_id', $categoryId);

        // Uma categoria inativa que ainda não está vinculada é recusada.
        $otherCategoryId = $this->createCategory($token, ['name' => 'Categoria inativa']);

        $this->asUser($token)
            ->patchJson("/api/v1/productive-process-categories/{$otherCategoryId}/status", ['status' => 'inactive'])
            ->assertOk();

        $this->asUser($token)
            ->putJson("/api/v1/productive-processes/{$processId}", $this->processPayload([
                'code' => 'ACAB',
                'name' => 'Acabamento gráfico',
                'productive_process_category_id' => $otherCategoryId,
                'status' => 'active',
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['productive_process_category_id']);

        $this->assertDatabaseHas('productive_processes', [
            'id' => $processId,
            'productive_process_category_id' => $categoryId,
        ]);
    }

    public function test_process_inactivation_keeps_operations_available(): void
    {
        [, , $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $processId = $this->createProcess($token, ['code' => 'CORTE']);
        $operationId = $this->createOperation($token, ['productive_process_id' => $processId]);

        $this->asUser($token)
            ->patchJson("/api/v1/productive-processes/{$processId}/status", ['status' => 'inactive'])
            ->assertOk()
            ->assertJsonPath('data.status', 'inactive');

        $this->asUser($token)
            ->getJson("/api/v1/productive-processes/{$processId}")
            ->assertOk()
            ->assertJsonPath('data.operations_count', 1);

        $this->asUser($token)
            ->getJson("/api/v1/productive-operations/{$operationId}")
            ->assertOk()
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.process_id', $processId);

        $this->assertDatabaseHas('audit_log', [
            'action' => 'productive_process.status_changed',
            'entity' => 'productive_process',
            'entity_id' => $processId,
        ]);
    }

    public function test_store_operation_persists_runtimes_and_links_with_primary_resource(): void
    {
        [, $company, $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $processId = $this->createProcess($token, ['code' => 'IMP-01', 'name' => 'Impressão offset']);
        $resourceId = $this->createResource($company, ['code' => 'IMP-A', 'name' => 'Impressora A']);
        $materialId = $this->createMaterial($company, [
            'code' => 'PAP-01',
            'name' => 'Papel couchê',
            'unit' => 'kilogram',
        ]);

        $response = $this->asUser($token)
            ->postJson('/api/v1/productive-operations', $this->operationPayload([
                'productive_process_id' => $processId,
                'code' => ' imp-01 ',
                'name' => '  Impressão frente  ',
                'setup_time_minutes' => 10,
                'run_time_minutes' => 0.5,
                'resources' => [
                    ['id' => $resourceId, 'quantity' => 2],
                ],
                'materials' => [
                    ['id' => $materialId, 'quantity' => 1.5],
                ],
            ]))
            ->assertCreated()
            ->assertJsonPath('data.code', 'IMP-01')
            ->assertJsonPath('data.name', 'Impressão frente')
            ->assertJsonPath('data.process_id', $processId)
            ->assertJsonPath('data.process_code', 'IMP-01')
            ->assertJsonPath('data.setup_time_minutes', '10.00')
            ->assertJsonPath('data.run_time_minutes', '0.5000')
            ->assertJsonPath('data.resources.0.id', $resourceId)
            ->assertJsonPath('data.resources.0.quantity', '2.0000')
            ->assertJsonPath('data.resources.0.is_primary', true)
            ->assertJsonPath('data.materials.0.id', $materialId)
            ->assertJsonPath('data.materials.0.quantity', '1.5000')
            ->assertJsonPath('data.materials.0.unit', 'kilogram')
            ->assertJsonPath('data.resources_count', 1)
            ->assertJsonPath('data.materials_count', 1);

        $operationId = (int) $response->json('data.id');

        $this->assertDatabaseHas('productive_operation_resources', [
            'company_id' => $company->id,
            'productive_operation_id' => $operationId,
            'productive_resource_id' => $resourceId,
            'quantity' => 2,
            'is_primary' => true,
        ]);

        $this->assertDatabaseHas('productive_operation_materials', [
            'company_id' => $company->id,
            'productive_operation_id' => $operationId,
            'material_id' => $materialId,
            'unit' => 'kilogram',
        ]);

        $this->assertDatabaseHas('audit_log', [
            'company_id' => $company->id,
            'action' => 'productive_operation.created',
            'entity' => 'productive_operation',
            'entity_id' => $operationId,
        ]);
    }

    public function test_operation_material_unit_defaults_to_material_unit(): void
    {
        [, $company, $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $processId = $this->createProcess($token);
        $materialId = $this->createMaterial($company, [
            'code' => 'TIN-01',
            'name' => 'Tinta ciano',
            'unit' => 'liter',
        ]);

        $this->asUser($token)
            ->postJson('/api/v1/productive-operations', $this->operationPayload([
                'productive_process_id' => $processId,
                'code' => 'TINTA',
                'materials' => [['id' => $materialId, 'quantity' => 3]],
            ]))
            ->assertCreated()
            ->assertJsonPath('data.materials.0.unit', 'liter')
            ->assertJsonPath('data.materials.0.unit_label', 'Litro (L)')
            ->assertJsonPath('data.materials.0.quantity', '3.0000');
    }

    public function test_operation_code_is_unique_within_process_and_reusable_in_another_process(): void
    {
        [, , $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $cutProcessId = $this->createProcess($token, ['code' => 'CORTE', 'name' => 'Corte']);
        $finishProcessId = $this->createProcess($token, ['code' => 'ACAB', 'name' => 'Acabamento']);

        $this->createOperation($token, [
            'productive_process_id' => $cutProcessId,
            'code' => 'REFILE',
        ]);

        $this->asUser($token)
            ->postJson('/api/v1/productive-operations', $this->operationPayload([
                'productive_process_id' => $cutProcessId,
                'code' => ' refile ',
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['code']);

        $this->asUser($token)
            ->postJson('/api/v1/productive-operations', $this->operationPayload([
                'productive_process_id' => $finishProcessId,
                'code' => 'REFILE',
            ]))
            ->assertCreated()
            ->assertJsonPath('data.code', 'REFILE');
    }

    /**
     * SPEC GRAF-BASE-03-FIX-01 (FIX-02) — o nome da operação é único dentro do
     * processo (mesma normalização), mas homônimas em processos distintos são
     * legítimas: são operações diferentes na mesma etapa de outro fluxo.
     */
    public function test_operation_name_is_unique_within_process_and_reusable_in_another_process(): void
    {
        [, , $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $cutProcessId = $this->createProcess($token, ['code' => 'CORTE', 'name' => 'Corte']);
        $finishProcessId = $this->createProcess($token, ['code' => 'ACAB', 'name' => 'Acabamento']);

        $operationId = $this->createOperation($token, [
            'productive_process_id' => $cutProcessId,
            'code' => 'REFILE',
            'name' => 'Refile de aparas',
        ]);

        foreach ([' refile   de aparas ', 'REFILE DE APARAS', 'Refile de Aparas'] as $index => $variant) {
            $this->asUser($token)
                ->postJson('/api/v1/productive-operations', $this->operationPayload([
                    'productive_process_id' => $cutProcessId,
                    'code' => 'REF-' . $index,
                    'name' => $variant,
                ]))
                ->assertStatus(422)
                ->assertJsonValidationErrors(['name']);
        }

        // Mesmo nome em outro processo é permitido.
        $this->asUser($token)
            ->postJson('/api/v1/productive-operations', $this->operationPayload([
                'productive_process_id' => $finishProcessId,
                'code' => 'REFILE',
                'name' => 'Refile de aparas',
            ]))
            ->assertCreated()
            ->assertJsonPath('data.name', 'Refile de aparas');

        // O próprio registro continua editável mantendo o nome canônico.
        $this->asUser($token)
            ->putJson("/api/v1/productive-operations/{$operationId}", $this->operationPayload([
                'productive_process_id' => $cutProcessId,
                'code' => 'REFILE',
                'name' => ' refile de aparas ',
                'description' => 'Descrição revisada sem renomear.',
            ]))
            ->assertOk()
            ->assertJsonPath('data.name', 'refile de aparas');
    }

    /**
     * SPEC GRAF-BASE-03-FIX-01 (FIX-01) — descrição e observações são
     * persistidas, devolvidas no detalhe e podem ser limpas na edição.
     */
    public function test_process_and_operation_persist_description_and_notes(): void
    {
        [, $company, $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $processResponse = $this->asUser($token)
            ->postJson('/api/v1/productive-processes', $this->processPayload([
                'code' => 'DESC-01',
                'name' => 'Processo com descrição',
                'description' => '  Corte, vinco e acabamento do impresso  ',
                'notes' => '  Conferir faca e registro antes de rodar  ',
            ]))
            ->assertCreated()
            ->assertJsonPath('data.description', 'Corte, vinco e acabamento do impresso')
            ->assertJsonPath('data.notes', 'Conferir faca e registro antes de rodar');

        $processId = (int) $processResponse->json('data.id');

        $this->assertDatabaseHas('productive_processes', [
            'id' => $processId,
            'company_id' => $company->id,
            'description' => 'Corte, vinco e acabamento do impresso',
            'notes' => 'Conferir faca e registro antes de rodar',
        ]);

        $operationResponse = $this->asUser($token)
            ->postJson('/api/v1/productive-operations', $this->operationPayload([
                'productive_process_id' => $processId,
                'code' => 'VINCO',
                'name' => 'Vinco',
                'description' => '  Vinco com faca específica  ',
                'notes' => '  Validar alinhamento na primeira peça  ',
            ]))
            ->assertCreated()
            ->assertJsonPath('data.description', 'Vinco com faca específica')
            ->assertJsonPath('data.notes', 'Validar alinhamento na primeira peça');

        $operationId = (int) $operationResponse->json('data.id');

        $this->assertDatabaseHas('productive_operations', [
            'id' => $operationId,
            'company_id' => $company->id,
            'description' => 'Vinco com faca específica',
            'notes' => 'Validar alinhamento na primeira peça',
        ]);

        // Campos opcionais podem ser limpos (string vazia -> null).
        $this->asUser($token)
            ->putJson("/api/v1/productive-operations/{$operationId}", $this->operationPayload([
                'productive_process_id' => $processId,
                'code' => 'VINCO',
                'name' => 'Vinco',
                'description' => '',
                'notes' => '',
            ]))
            ->assertOk()
            ->assertJsonPath('data.description', null)
            ->assertJsonPath('data.notes', null);

        $this->assertDatabaseHas('productive_operations', [
            'id' => $operationId,
            'description' => null,
            'notes' => null,
        ]);
    }


    public function test_operation_rejects_links_from_another_company(): void
    {
        [, , $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        [, $otherCompany, $otherToken] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Empresa B');

        $processId = $this->createProcess($token);
        $foreignResourceId = $this->createResource($otherCompany, ['code' => 'EXT-R', 'name' => 'Recurso alheio']);
        $foreignMaterialId = $this->createMaterial($otherCompany, ['code' => 'EXT-M', 'name' => 'Material alheio']);

        $this->asUser($token)
            ->postJson('/api/v1/productive-operations', $this->operationPayload([
                'productive_process_id' => $processId,
                'code' => 'EXT-01',
                'resources' => [['id' => $foreignResourceId]],
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['resources']);

        $this->asUser($token)
            ->postJson('/api/v1/productive-operations', $this->operationPayload([
                'productive_process_id' => $processId,
                'code' => 'EXT-02',
                'materials' => [['id' => $foreignMaterialId]],
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['materials']);

        $this->assertSame(
            0,
            DB::table('productive_operation_resources')
                ->where('productive_resource_id', $foreignResourceId)
                ->count()
        );
        $this->assertSame(
            0,
            DB::table('productive_operation_materials')
                ->where('material_id', $foreignMaterialId)
                ->count()
        );

        // O outro tenant continua sem enxergar o processo criado aqui.
        $this->asUser($otherToken)
            ->getJson("/api/v1/productive-operations/options")
            ->assertOk()
            ->assertJsonCount(0, 'data.processes');
    }

    public function test_operation_rejects_new_inactive_links_but_preserves_existing_ones(): void
    {
        [, $company, $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $processId = $this->createProcess($token);
        $resourceId = $this->createResource($company, ['code' => 'OFF-A', 'name' => 'Offset A']);
        $materialId = $this->createMaterial($company, ['code' => 'PAP-A', 'name' => 'Papel A']);

        $operationId = $this->createOperation($token, [
            'productive_process_id' => $processId,
            'resources' => [['id' => $resourceId, 'quantity' => 1]],
            'materials' => [['id' => $materialId, 'quantity' => 1]],
        ]);

        DB::table('productive_resources')->where('id', $resourceId)->update(['status' => 'inactive']);
        DB::table('materials')->where('id', $materialId)->update(['status' => 'inactive']);

        // O vínculo já existente continua aceito na edição da operação.
        $this->asUser($token)
            ->putJson("/api/v1/productive-operations/{$operationId}", $this->operationPayload([
                'productive_process_id' => $processId,
                'code' => 'REFILE',
                'resources' => [['id' => $resourceId, 'quantity' => 2]],
                'materials' => [['id' => $materialId, 'quantity' => 2]],
            ]))
            ->assertOk()
            ->assertJsonPath('data.resources.0.id', $resourceId)
            ->assertJsonPath('data.resources.0.is_active', false)
            ->assertJsonPath('data.resources.0.quantity', '2.0000')
            ->assertJsonPath('data.materials.0.id', $materialId)
            ->assertJsonPath('data.materials.0.quantity', '2.0000');

        // Em uma operação nova o vínculo inativo é recusado.
        $this->asUser($token)
            ->postJson('/api/v1/productive-operations', $this->operationPayload([
                'productive_process_id' => $processId,
                'code' => 'NOVA-01',
                'name' => 'Operação com recurso inativo',
                'resources' => [['id' => $resourceId]],
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['resources']);

        $this->asUser($token)
            ->postJson('/api/v1/productive-operations', $this->operationPayload([
                'productive_process_id' => $processId,
                'code' => 'NOVA-02',
                'name' => 'Operação com material inativo',
                'materials' => [['id' => $materialId]],
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['materials']);
    }

    public function test_operation_rejects_more_than_one_primary_resource(): void
    {
        [, $company, $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $processId = $this->createProcess($token);
        $firstResource = $this->createResource($company, ['code' => 'REC-A', 'name' => 'Recurso A']);
        $secondResource = $this->createResource($company, ['code' => 'REC-B', 'name' => 'Recurso B']);

        $this->asUser($token)
            ->postJson('/api/v1/productive-operations', $this->operationPayload([
                'productive_process_id' => $processId,
                'code' => 'DOIS-PRINCIPAIS',
                'resources' => [
                    ['id' => $firstResource, 'is_primary' => true],
                    ['id' => $secondResource, 'is_primary' => true],
                ],
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['resources']);

        $this->assertSame(0, DB::table('productive_operations')->count());
    }

    public function test_operation_update_resyncs_links_removing_omitted_ones(): void
    {
        [, $company, $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $processId = $this->createProcess($token);
        $firstResource = $this->createResource($company, ['code' => 'REC-A', 'name' => 'Recurso A']);
        $secondResource = $this->createResource($company, ['code' => 'REC-B', 'name' => 'Recurso B']);
        $materialId = $this->createMaterial($company, ['code' => 'PAP-A', 'name' => 'Papel A']);

        $operationId = $this->createOperation($token, [
            'productive_process_id' => $processId,
            'code' => 'REFILE',
            'resources' => [
                ['id' => $firstResource, 'is_primary' => true],
                ['id' => $secondResource],
            ],
            'materials' => [['id' => $materialId, 'quantity' => 2]],
        ]);

        $previousLinkIds = DB::table('productive_operation_resources')
            ->where('productive_operation_id', $operationId)
            ->pluck('id')
            ->map(fn ($value) => (int) $value)
            ->all();

        $this->asUser($token)
            ->putJson("/api/v1/productive-operations/{$operationId}", $this->operationPayload([
                'productive_process_id' => $processId,
                'code' => 'REFILE',
                'name' => 'Refile final',
                'resources' => [['id' => $secondResource]],
                'materials' => [],
            ]))
            ->assertOk()
            ->assertJsonPath('data.name', 'Refile final')
            ->assertJsonPath('data.resources_count', 1)
            ->assertJsonPath('data.materials_count', 0)
            ->assertJsonPath('data.resources.0.id', $secondResource)
            ->assertJsonPath('data.resources.0.is_primary', true);

        $this->assertSame(
            [$secondResource],
            DB::table('productive_operation_resources')
                ->where('productive_operation_id', $operationId)
                ->pluck('productive_resource_id')
                ->map(fn ($value) => (int) $value)
                ->all()
        );

        $newLinkIds = DB::table('productive_operation_resources')
            ->where('productive_operation_id', $operationId)
            ->pluck('id')
            ->map(fn ($value) => (int) $value)
            ->all();

        $this->assertSame([], array_values(array_intersect($previousLinkIds, $newLinkIds)));
        $this->assertSame(0, DB::table('productive_operation_materials')
            ->where('productive_operation_id', $operationId)
            ->count());

        $this->assertDatabaseHas('audit_log', [
            'company_id' => $company->id,
            'action' => 'productive_operation.updated',
            'entity' => 'productive_operation',
            'entity_id' => $operationId,
        ]);
    }

    public function test_operation_index_filters_by_process_status_and_search(): void
    {
        [, , $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $cutProcessId = $this->createProcess($token, ['code' => 'CORTE', 'name' => 'Corte']);
        $finishProcessId = $this->createProcess($token, ['code' => 'ACAB', 'name' => 'Acabamento']);

        $this->createOperation($token, [
            'productive_process_id' => $cutProcessId,
            'code' => 'REFILE',
            'name' => 'Refile de aparas',
        ]);
        $this->createOperation($token, [
            'productive_process_id' => $finishProcessId,
            'code' => 'DOBRA',
            'name' => 'Dobradeira',
        ]);
        $inactiveOperationId = $this->createOperation($token, [
            'productive_process_id' => $finishProcessId,
            'code' => 'LAMINA',
            'name' => 'Laminação fosca',
        ]);

        $this->asUser($token)
            ->patchJson("/api/v1/productive-operations/{$inactiveOperationId}/status", ['status' => 'inactive'])
            ->assertOk()
            ->assertJsonPath('data.status', 'inactive');

        $this->asUser($token)
            ->getJson("/api/v1/productive-operations?process_id={$cutProcessId}")
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.code', 'REFILE');

        $this->asUser($token)
            ->getJson('/api/v1/productive-operations?status=inactive')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.code', 'LAMINA');

        $this->asUser($token)
            ->getJson('/api/v1/productive-operations?search=dobra')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.code', 'DOBRA');

        $this->asUser($token)
            ->getJson('/api/v1/productive-operations?per_page=1')
            ->assertOk()
            ->assertJsonPath('meta.per_page', 1)
            ->assertJsonPath('meta.total', 3)
            ->assertJsonCount(1, 'data');

        $this->assertDatabaseHas('audit_log', [
            'action' => 'productive_operation.status_changed',
            'entity' => 'productive_operation',
            'entity_id' => $inactiveOperationId,
        ]);
    }

    /**
     * SPEC GRAF-BASE-03-FIX-01 (FIX-04) — contrato usado pela interface para
     * sugerir a próxima ordem: listar as operações de um processo ordenadas por
     * `sequence` desc e ler o primeiro registro.
     */
    public function test_operation_index_suggests_next_sequence_per_process(): void
    {
        [, , $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $processId = $this->createProcess($token, ['code' => 'CORTE', 'name' => 'Corte']);
        $otherProcessId = $this->createProcess($token, ['code' => 'ACAB', 'name' => 'Acabamento']);

        foreach ([1, 2, 7] as $index => $sequence) {
            $this->createOperation($token, [
                'productive_process_id' => $processId,
                'code' => 'SEQ-' . $index,
                'name' => 'Operação sequencial ' . $index,
                'sequence' => $sequence,
            ]);
        }

        $this->createOperation($token, [
            'productive_process_id' => $otherProcessId,
            'code' => 'SEQ-OUTRO',
            'name' => 'Operação de outro processo',
            'sequence' => 99,
        ]);

        $response = $this->asUser($token)
            ->getJson("/api/v1/productive-operations?process_id={$processId}&sort=sequence&direction=desc&page=1&per_page=1")
            ->assertOk()
            ->assertJsonPath('meta.total', 3)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.sequence', 7);

        // A interface soma 1 ao maior valor do processo (7 + 1 = 8).
        $this->assertSame(8, (int) $response->json('data.0.sequence') + 1);
    }

    public function test_records_are_isolated_per_company(): void
    {
        [, , $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $categoryId = $this->createCategory($token, ['name' => 'Categoria do tenant A']);
        $processId = $this->createProcess($token, [
            'code' => 'OFF-01',
            'productive_process_category_id' => $categoryId,
        ]);
        $operationId = $this->createOperation($token, [
            'productive_process_id' => $processId,
            'code' => 'IMPRIME',
        ]);

        [, , $otherToken] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ], 'Empresa B');

        $this->asUser($otherToken)
            ->getJson('/api/v1/productive-process-categories')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        $this->asUser($otherToken)
            ->getJson('/api/v1/productive-processes')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        $this->asUser($otherToken)
            ->getJson('/api/v1/productive-operations')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        foreach ([
            "/api/v1/productive-process-categories/{$categoryId}",
            "/api/v1/productive-processes/{$processId}",
            "/api/v1/productive-operations/{$operationId}",
        ] as $route) {
            $this->asUser($otherToken)->getJson($route)->assertStatus(404);
        }
    }

    public function test_options_expose_only_active_records_and_permissions_matrix(): void
    {
        [, $company, $token] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $activeCategory = $this->createCategory($token, ['name' => 'Categoria ativa']);
        $inactiveCategory = $this->createCategory($token, ['name' => 'Categoria inativa']);
        $activeProcess = $this->createProcess($token, ['code' => 'ATIVO', 'name' => 'Processo ativo']);
        $inactiveProcess = $this->createProcess($token, ['code' => 'INATIVO', 'name' => 'Processo inativo']);
        $this->createResource($company, ['code' => 'REC-ATIVO']);
        $inactiveResource = $this->createResource($company, ['code' => 'REC-INATIVO']);
        $this->createMaterial($company, ['code' => 'MAT-ATIVO']);
        $inactiveMaterial = $this->createMaterial($company, ['code' => 'MAT-INATIVO']);

        $this->asUser($token)
            ->patchJson("/api/v1/productive-process-categories/{$inactiveCategory}/status", ['status' => 'inactive'])
            ->assertOk();
        $this->asUser($token)
            ->patchJson("/api/v1/productive-processes/{$inactiveProcess}/status", ['status' => 'inactive'])
            ->assertOk();

        DB::table('productive_resources')->where('id', $inactiveResource)->update(['status' => 'inactive']);
        DB::table('materials')->where('id', $inactiveMaterial)->update(['status' => 'inactive']);

        $categories = $this->asUser($token)
            ->getJson('/api/v1/productive-process-categories/options')
            ->assertOk()
            ->json('data');

        $this->assertSame([$activeCategory], array_column($categories, 'id'));

        $processes = $this->asUser($token)
            ->getJson('/api/v1/productive-processes/options')
            ->assertOk()
            ->json('data');

        $this->assertSame([$activeProcess], array_column($processes, 'id'));

        $operationOptions = $this->asUser($token)
            ->getJson('/api/v1/productive-operations/options')
            ->assertOk()
            ->json('data');

        $this->assertSame([$activeProcess], array_column($operationOptions['processes'], 'id'));
        $this->assertSame(1, count($operationOptions['resources']));
        $this->assertSame('REC-ATIVO', $operationOptions['resources'][0]['code']);
        $this->assertSame(1, count($operationOptions['materials']));
        $this->assertSame('MAT-ATIVO', $operationOptions['materials'][0]['code']);

        $this->asUser($token)
            ->getJson('/api/v1/productive-processes/permissions')
            ->assertOk()
            ->assertJsonPath('data.view', true)
            ->assertJsonPath('data.create', true)
            ->assertJsonPath('data.update', true)
            ->assertJsonPath('data.delete', false);

        $this->asUser($token)
            ->getJson('/api/v1/productive-operations/permissions')
            ->assertOk()
            ->assertJsonPath('data.view', true)
            ->assertJsonPath('data.delete', false);
    }

    public function test_module_permission_is_required_and_no_delete_route_exists(): void
    {
        [, , $token] = $this->createProcessesUser([], 'Sem permissão');

        $this->asUser($token)
            ->getJson('/api/v1/productive-processes')
            ->assertStatus(403);

        $this->asUser($token)
            ->getJson('/api/v1/productive-operations')
            ->assertStatus(403);

        [, , $fullToken] = $this->createProcessesUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
            'can_delete' => true,
        ], 'Com permissão total');

        $categoryId = $this->createCategory($fullToken, ['name' => 'Categoria']);
        $processId = $this->createProcess($fullToken, ['productive_process_category_id' => $categoryId]);
        $operationId = $this->createOperation($fullToken, ['productive_process_id' => $processId]);

        $this->asUser($fullToken)
            ->deleteJson("/api/v1/productive-process-categories/{$categoryId}")
            ->assertStatus(405);

        $this->asUser($fullToken)
            ->deleteJson("/api/v1/productive-processes/{$processId}")
            ->assertStatus(405);

        $this->asUser($fullToken)
            ->deleteJson("/api/v1/productive-operations/{$operationId}")
            ->assertStatus(405);

        $this->assertDatabaseHas('productive_process_categories', ['id' => $categoryId, 'deleted_at' => null]);
        $this->assertDatabaseHas('productive_processes', ['id' => $processId, 'deleted_at' => null]);
        $this->assertDatabaseHas('productive_operations', ['id' => $operationId, 'deleted_at' => null]);
    }

    /**
     * Cria empresa, grupo, usuário e permissões dos dois escopos do módulo.
     *
     * @param  array{can_view?: bool, can_create?: bool, can_update?: bool, can_delete?: bool}  $permissionOverrides
     * @return array{0: User, 1: Company, 2: string}
     */
    private function createProcessesUser(array $permissionOverrides, string $label = 'Processos produtivos'): array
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
            'name' => 'Usuário de Processos produtivos',
            'email' => 'processos-' . uniqid() . '@example.com',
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

        foreach ($this->processModules() as $module) {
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
     * Garante as funcionalidades `productive.processes` e `productive.operations`
     * sem depender do provisionamento completo do núcleo, espelhando o estado
     * gravado pela migration de navegação e pelo `CoreModuleSeeder`.
     *
     * @return array<int, Module>
     */
    private function processModules(): array
    {
        $parent = Module::query()->firstOrCreate(
            ['slug' => 'productive'],
            ['name' => 'Recursos produtivos', 'is_active' => true, 'order' => 3]
        );

        $modules = [];

        foreach ([
            ['slug' => 'productive.processes', 'name' => 'Processos de produção', 'route' => '/processos-produtivos', 'order' => 4],
            ['slug' => 'productive.operations', 'name' => 'Operações e acabamentos', 'route' => '/operacoes-produtivas', 'order' => 5],
        ] as $definition) {
            $module = Module::query()->firstOrCreate(
                ['slug' => $definition['slug']],
                [
                    'name' => $definition['name'],
                    'parent_id' => $parent->id,
                    'route' => $definition['route'],
                    'is_active' => true,
                    'order' => $definition['order'],
                ]
            );

            $module->forceFill([
                'parent_id' => $parent->id,
                'route' => $definition['route'],
                'is_active' => true,
            ])->save();

            $modules[] = $module;
        }

        return $modules;
    }

    private function createCategory(string $token, array $overrides = []): int
    {
        return (int) $this->asUser($token)
            ->postJson('/api/v1/productive-process-categories', $this->categoryPayload($overrides))
            ->assertCreated()
            ->json('data.id');
    }

    private function createProcess(string $token, array $overrides = []): int
    {
        return (int) $this->asUser($token)
            ->postJson('/api/v1/productive-processes', $this->processPayload($overrides))
            ->assertCreated()
            ->json('data.id');
    }

    private function createOperation(string $token, array $overrides = []): int
    {
        return (int) $this->asUser($token)
            ->postJson('/api/v1/productive-operations', $this->operationPayload($overrides))
            ->assertCreated()
            ->json('data.id');
    }

    /**
     * Cria um recurso produtivo diretamente no banco: as permissões concedidas
     * nesta suíte são apenas as de processos/operações, e o vínculo precisa
     * existir previamente para ser exercitado pelo contrato de operações.
     */
    private function createResource(Company $company, array $overrides = []): int
    {
        return (int) ProductiveResource::create(array_merge([
            'company_id' => $company->id,
            'code' => 'REC-01',
            'name' => 'Recurso de teste',
            'type' => ProductiveResource::TYPE_OFFSET_PRINTING,
            'capacity_per_hour' => 1000,
            'capacity_unit' => ProductiveResource::CAPACITY_UNIT_SHEETS,
            'nominal_speed' => 1000,
            'speed_unit' => ProductiveResource::CAPACITY_UNIT_SHEETS,
            'setup_time_minutes' => 15,
            'hourly_cost' => 100,
            'fixed_setup_cost' => 50,
            'cost_updated_at' => '2026-10-01',
            'status' => ProductiveResource::STATUS_ACTIVE,
        ], $overrides))->id;
    }

    private function createMaterial(Company $company, array $overrides = []): int
    {
        $category = MaterialCategory::query()->firstOrCreate(
            ['company_id' => $company->id, 'name' => 'Categoria de testes'],
            ['status' => MaterialCategory::STATUS_ACTIVE]
        );

        return (int) Material::create(array_merge([
            'company_id' => $company->id,
            'material_category_id' => $category->id,
            'code' => 'MAT-01',
            'name' => 'Material de teste',
            'type' => Material::TYPE_PAPER,
            'unit' => Material::UNIT_KILOGRAM,
            'reference_cost' => 12.5,
            'cost_updated_at' => '2026-10-01',
            'status' => Material::STATUS_ACTIVE,
        ], $overrides))->id;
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

    private function categoryPayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Pré-impressão',
            'description' => 'Categoria criada pela suíte de processos produtivos.',
            'status' => 'active',
        ], $overrides);
    }

    private function processPayload(array $overrides = []): array
    {
        return array_merge([
            'code' => 'PROC-01',
            'name' => 'Processo de teste',
            'description' => 'Processo criado pela suíte de testes.',
            'sequence' => 1,
            'status' => 'active',
        ], $overrides);
    }

    private function operationPayload(array $overrides = []): array
    {
        return array_merge([
            'code' => 'REFILE',
            'name' => 'Refile',
            'description' => 'Operação criada pela suíte de testes.',
            'sequence' => 1,
            'setup_time_minutes' => 10,
            'run_time_minutes' => 5.5,
            'status' => 'active',
        ], $overrides);
    }
}
