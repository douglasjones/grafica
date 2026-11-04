<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Commercial\Models\CatalogAttributeOption;
use App\Modules\Commercial\Models\CatalogCategory;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\CatalogItemAttribute;
use App\Modules\Materials\Models\Material;
use App\Modules\Materials\Models\MaterialCategory;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use App\Modules\ProductiveProcesses\Models\ProductiveProcess;
use App\Modules\ProductiveResources\Models\ProductiveResource;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * SPEC GRAF-BASE-04.B — fichas técnicas e roteiros produtivos.
 *
 * Cobre §5.1 (rotas e permissões), §5.3/§5.3.1 (ficha), §5.4 (nova versão por
 * clonagem), §5.6/§5.7 (edição e ciclo de vida do rascunho), §5.8 (histórico e
 * status derivado), §5.10 (aptidão para cálculo) e R-08 (referências ativas e da
 * mesma empresa na ativação).
 */
class TechnicalSheetsModuleTest extends TestCase
{
    use DatabaseTransactions;

    public function test_store_creates_sheet_with_draft_version_and_audit(): void
    {
        $fixture = $this->createTechnicalSheetsUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $response = $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture))
            ->assertCreated()
            ->assertJsonPath('data.code', 'FT-ACM-001')
            ->assertJsonPath('data.name', 'Ficha técnica da placa ACM')
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonPath('data.status_label', 'Rascunho')
            ->assertJsonPath('data.last_version_number', 1)
            ->assertJsonPath('data.versions_count', 1)
            ->assertJsonPath('data.current_version.version', 1)
            ->assertJsonPath('data.current_version.status', 'draft')
            ->assertJsonPath('data.current_version.is_editable', true)
            ->assertJsonPath('data.current_version.calculation_ready', true)
            ->assertJsonPath('data.current_version.stages_count', 1)
            ->assertJsonPath('data.current_version.resources_count', 1)
            ->assertJsonPath('data.current_version.materials_count', 0)
            ->assertJsonPath('data.current_version.stages.0.sequence', 1)
            ->assertJsonPath('data.current_version.stages.0.setup_cost', '20.0000')
            ->assertJsonPath('data.current_version.stages.0.resources.0.is_primary', true);

        $sheetId = (int) $response->json('data.id');

        $this->assertDatabaseHas('technical_sheets', [
            'id' => $sheetId,
            'company_id' => $fixture['company']->id,
            'catalog_item_id' => $fixture['item']->id,
            'code' => 'FT-ACM-001',
            'last_version_number' => 1,
            'created_by' => $fixture['user']->id,
            'deleted_at' => null,
        ]);

        $this->assertDatabaseHas('technical_sheet_versions', [
            'technical_sheet_id' => $sheetId,
            'version' => 1,
            'status' => 'draft',
            'draft_guard' => 1,
            'active_guard' => null,
            'created_by' => $fixture['user']->id,
        ]);

        $this->assertDatabaseHas('technical_sheet_stages', [
            'technical_sheet_version_id' => (int) $response->json('data.current_version.id'),
            'sequence' => 1,
            'productive_operation_id' => $fixture['operation']->id,
        ]);

        $this->assertDatabaseHas('audit_log', [
            'company_id' => $fixture['company']->id,
            'user_id' => $fixture['user']->id,
            'action' => 'technical_sheet.created',
            'entity' => 'technical_sheet',
            'entity_id' => $sheetId,
        ]);
    }

    public function test_store_accepts_variables_without_position_and_assigns_payload_order(): void
    {
        $fixture = $this->createTechnicalSheetsUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $response = $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture, [
                'version' => [
                    'variables' => [
                        ['name' => 'Cores', 'source' => 'manual', 'value_type' => 'text', 'value' => '4/0'],
                        ['name' => 'Formato final', 'source' => 'manual', 'value_type' => 'text', 'value' => '90x48 mm'],
                    ],
                ],
            ]))
            ->assertCreated()
            ->assertJsonPath('data.current_version.variables_count', 2)
            ->assertJsonPath('data.current_version.variables.0.name', 'Cores')
            ->assertJsonPath('data.current_version.variables.0.position', 1)
            ->assertJsonPath('data.current_version.variables.1.name', 'Formato final')
            ->assertJsonPath('data.current_version.variables.1.position', 2);

        // R-05/§5.3: `position` é opcional no contrato; a coluna é NOT NULL, por
        // isso a ordem do payload precisa ser materializada sem erro 500.
        $this->assertDatabaseHas('technical_sheet_variables', [
            'technical_sheet_version_id' => (int) $response->json('data.current_version.id'),
            'name' => 'Cores',
            'position' => 1,
        ]);

        $this->assertDatabaseHas('technical_sheet_variables', [
            'technical_sheet_version_id' => (int) $response->json('data.current_version.id'),
            'name' => 'Formato final',
            'position' => 2,
        ]);
    }

    public function test_store_rejects_duplicated_code_and_missing_catalog_item(): void
    {
        $fixture = $this->createTechnicalSheetsUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture))
            ->assertCreated();

        $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture, [
                'name' => 'Outra ficha do mesmo código',
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['code']);

        $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture, [
                'catalog_item_id' => null,
                'code' => 'FT-ACM-002',
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['catalog_item_id']);

        $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture, [
                'code' => 'FT-ACM-003',
                'version' => ['base_unit' => 'nao_existe'],
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['version.base_unit']);
    }

    public function test_activation_is_blocked_when_version_has_no_stages(): void
    {
        $fixture = $this->createTechnicalSheetsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $sheet = $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture, [
                'version' => ['stages' => []],
            ]))
            ->assertCreated()
            ->assertJsonPath('data.current_version.calculation_ready', false)
            ->assertJsonPath('data.current_version.calculation_blockers.0.code', 'version.no_stages');

        $versionId = (int) $sheet->json('data.current_version.id');

        $this->asUser($fixture['token'])
            ->patchJson("/api/v1/technical-sheets/{$sheet->json('data.id')}/versions/{$versionId}/status", [
                'status' => 'active',
            ])
            ->assertStatus(422)
            ->assertJsonPath('message', 'A versão não está pronta para ser ativada.')
            ->assertJsonPath('errors.calculation_blockers.0.code', 'version.no_stages')
            ->assertJsonPath('errors.calculation_blockers.0.path', 'stages');

        $this->assertDatabaseHas('technical_sheet_versions', [
            'id' => $versionId,
            'status' => 'draft',
            'activated_at' => null,
        ]);
    }

    public function test_activation_blocks_inactive_operation_and_rejects_foreign_references(): void
    {
        $fixture = $this->createTechnicalSheetsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $sheet = $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture))
            ->assertCreated();

        $sheetId = (int) $sheet->json('data.id');
        $versionId = (int) $sheet->json('data.current_version.id');

        // R-08: a operação deixa de estar ativa depois da criação do rascunho.
        $fixture['operation']->forceFill(['status' => 'inactive'])->save();

        $this->asUser($fixture['token'])
            ->patchJson("/api/v1/technical-sheets/{$sheetId}/versions/{$versionId}/status", [
                'status' => 'active',
            ])
            ->assertStatus(422)
            ->assertJsonPath('errors.calculation_blockers.0.code', 'stage.operation_inactive');

        $fixture['operation']->forceFill(['status' => 'active'])->save();

        // Referência de outro tenant é recusada na escrita, sem vazar dados.
        $other = $this->createTechnicalSheetsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ], 'Empresa B');

        $this->asUser($fixture['token'])
            ->putJson("/api/v1/technical-sheets/{$sheetId}/versions/{$versionId}", [
                'base_quantity' => 1000,
                'base_unit' => 'thousand',
                'stages' => [[
                    'sequence' => 1,
                    'productive_operation_id' => $other['operation']->id,
                    'resources' => [],
                ]],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['stages.0.productive_operation_id']);
    }

    public function test_activation_freezes_version_and_new_version_clones_content(): void
    {
        $fixture = $this->createTechnicalSheetsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $created = $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture))
            ->assertCreated();

        $sheetId = (int) $created->json('data.id');
        $firstVersionId = (int) $created->json('data.current_version.id');

        $activated = $this->asUser($fixture['token'])
            ->patchJson("/api/v1/technical-sheets/{$sheetId}/versions/{$firstVersionId}/status", [
                'status' => 'active',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.is_editable', false)
            ->assertJsonPath('message', 'Versão ativada com sucesso.');

        $this->assertNotNull($activated->json('data.activated_at'));

        // INV-12: versão ativa é imutável.
        $this->asUser($fixture['token'])
            ->putJson("/api/v1/technical-sheets/{$sheetId}/versions/{$firstVersionId}", [
                'base_quantity' => 500,
                'base_unit' => 'thousand',
                'stages' => [],
            ])
            ->assertStatus(409);

        $this->asUser($fixture['token'])
            ->deleteJson("/api/v1/technical-sheets/{$sheetId}/versions/{$firstVersionId}")
            ->assertStatus(409);

        // §5.4: nova versão clona a versão ativa corrente.
        $cloned = $this->asUser($fixture['token'])
            ->postJson("/api/v1/technical-sheets/{$sheetId}/versions", [])
            ->assertCreated()
            ->assertJsonPath('data.version', 2)
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonPath('data.origin_version_id', $firstVersionId)
            ->assertJsonPath('data.stages_count', 1)
            ->assertJsonPath('data.calculation_ready', true);

        $secondVersionId = (int) $cloned->json('data.id');

        $this->assertDatabaseHas('technical_sheet_versions', [
            'id' => $secondVersionId,
            'technical_sheet_id' => $sheetId,
            'origin_version_id' => $firstVersionId,
            'status' => 'draft',
            'draft_guard' => 1,
        ]);

        // Rascunho único por ficha (§4.3).
        $this->asUser($fixture['token'])
            ->postJson("/api/v1/technical-sheets/{$sheetId}/versions", [])
            ->assertStatus(409);
    }

    public function test_activation_of_new_version_supersedes_previous_and_exposes_history(): void
    {
        $fixture = $this->createTechnicalSheetsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $created = $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture))
            ->assertCreated();

        $sheetId = (int) $created->json('data.id');
        $firstVersionId = (int) $created->json('data.current_version.id');

        $this->asUser($fixture['token'])
            ->patchJson("/api/v1/technical-sheets/{$sheetId}/versions/{$firstVersionId}/status", [
                'status' => 'active',
            ])
            ->assertOk();

        $secondVersionId = (int) $this->asUser($fixture['token'])
            ->postJson("/api/v1/technical-sheets/{$sheetId}/versions", [])
            ->assertCreated()
            ->json('data.id');

        $this->asUser($fixture['token'])
            ->patchJson("/api/v1/technical-sheets/{$sheetId}/versions/{$secondVersionId}/status", [
                'status' => 'active',
            ])
            ->assertOk()
            ->assertJsonPath('data.version', 2)
            ->assertJsonPath('data.status', 'active');

        $this->assertDatabaseHas('technical_sheet_versions', [
            'id' => $firstVersionId,
            'status' => 'inactive',
        ]);

        $history = $this->asUser($fixture['token'])
            ->getJson("/api/v1/technical-sheets/{$sheetId}/versions")
            ->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0.version', 2)
            ->assertJsonPath('data.0.status', 'active')
            ->assertJsonPath('data.1.version', 1)
            ->assertJsonPath('data.1.status', 'inactive');

        $this->assertNotNull($history->json('data.1.inactivated_at'));

        $this->asUser($fixture['token'])
            ->getJson("/api/v1/technical-sheets/{$sheetId}")
            ->assertOk()
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.status_label', 'Ativa')
            ->assertJsonPath('data.current_version.version', 2)
            ->assertJsonPath('data.versions_count', 2);

        // Somente a versão mais recente pode ser reativada (§4.4).
        $this->asUser($fixture['token'])
            ->patchJson("/api/v1/technical-sheets/{$sheetId}/versions/{$firstVersionId}/status", [
                'status' => 'active',
            ])
            ->assertStatus(409);
    }

    public function test_discard_draft_and_sheet_deletion_rules(): void
    {
        $fixture = $this->createTechnicalSheetsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
            'can_delete' => true,
        ]);

        $created = $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture))
            ->assertCreated();

        $sheetId = (int) $created->json('data.id');
        $firstVersionId = (int) $created->json('data.current_version.id');

        // A única versão da ficha não pode ser descartada.
        $this->asUser($fixture['token'])
            ->deleteJson("/api/v1/technical-sheets/{$sheetId}/versions/{$firstVersionId}")
            ->assertStatus(409);

        // Ficha nunca ativada pode ser excluída.
        $this->asUser($fixture['token'])
            ->deleteJson("/api/v1/technical-sheets/{$sheetId}")
            ->assertOk()
            ->assertJsonPath('message', 'Ficha técnica excluída com sucesso.');

        $this->assertSoftDeleted('technical_sheets', ['id' => $sheetId]);

        $this->assertDatabaseHas('audit_log', [
            'company_id' => $fixture['company']->id,
            'action' => 'technical_sheet.deleted',
            'entity' => 'technical_sheet',
            'entity_id' => $sheetId,
        ]);

        // Ficha com versão já ativada não pode ser excluída; o rascunho posterior é
        // descartável (§5.7).
        $second = $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture, [
                'code' => 'FT-ACM-002',
                'name' => 'Ficha técnica do letreiro luminoso',
            ]))
            ->assertCreated();

        $secondId = (int) $second->json('data.id');
        $secondVersionId = (int) $second->json('data.current_version.id');

        $this->asUser($fixture['token'])
            ->patchJson("/api/v1/technical-sheets/{$secondId}/versions/{$secondVersionId}/status", [
                'status' => 'active',
            ])
            ->assertOk();

        $draftId = (int) $this->asUser($fixture['token'])
            ->postJson("/api/v1/technical-sheets/{$secondId}/versions", [])
            ->assertCreated()
            ->json('data.id');

        $this->asUser($fixture['token'])
            ->deleteJson("/api/v1/technical-sheets/{$secondId}/versions/{$draftId}")
            ->assertOk()
            ->assertJsonPath('message', 'Rascunho descartado com sucesso.');

        $this->assertDatabaseMissing('technical_sheet_versions', ['id' => $draftId]);

        $this->asUser($fixture['token'])
            ->deleteJson("/api/v1/technical-sheets/{$secondId}")
            ->assertStatus(409);
    }

    public function test_activation_requires_explicit_material_conversion_factor(): void
    {
        $fixture = $this->createTechnicalSheetsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $stage = [
            'sequence' => 1,
            'productive_operation_id' => $fixture['operation']->id,
            'setup_time_minutes' => 15,
            'setup_cost' => 20,
            'run_time_minutes' => 0.5,
            'resources' => [[
                'productive_resource_id' => $fixture['resource']->id,
                'is_primary' => true,
            ]],
            'materials' => [[
                'material_id' => $fixture['material']->id,
                'consumption_mode' => 'per_unit',
                'quantity' => 1,
                'unit' => 'sheet',
                'waste_percent' => 5,
            ]],
        ];

        // R-05: `u != b` na mesma dimensão exige rendimento declarado — nada é
        // inferido (DA-07). Os erros de domínio nascem no bloco da versão, com a
        // mesma chave usada em `PUT .../versions/{id}` (§5.9, último parágrafo).
        $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture, [
                'version' => ['stages' => [$stage]],
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['stages.0.materials.0.base_unit_factor'])
            // A chave do erro contém pontos; `assertJsonFragment` compara o
            // objeto `errors` literalmente (assertJsonPath trataria como caminho).
            ->assertJsonFragment([
                'stages.0.materials.0.base_unit_factor' => [
                    'Informe o rendimento entre a unidade de consumo e a unidade de saída.',
                ],
            ]);

        $stage['materials'][0]['base_unit_factor'] = 0.001;

        $sheet = $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture, [
                'version' => ['stages' => [$stage]],
            ]))
            ->assertCreated()
            ->assertJsonPath('data.current_version.materials_count', 1)
            ->assertJsonPath('data.current_version.calculation_ready', true)
            ->assertJsonPath('data.current_version.stages.0.materials.0.base_unit_factor', '0.001000');

        $sheetId = (int) $sheet->json('data.id');
        $versionId = (int) $sheet->json('data.current_version.id');
        $materialLinkId = (int) $sheet->json('data.current_version.stages.0.materials.0.id');

        // Rascunho legado (fator não declarado) continua legível e bloqueia a
        // ativação pela aptidão derivada, sem inventar conversão (R-16/DA-07).
        DB::table('technical_sheet_stage_materials')
            ->where('id', $materialLinkId)
            ->update(['base_unit_factor' => null]);

        $this->asUser($fixture['token'])
            ->getJson("/api/v1/technical-sheets/{$sheetId}/versions/{$versionId}")
            ->assertOk()
            ->assertJsonPath('data.calculation_ready', false)
            ->assertJsonPath(
                'data.calculation_blockers.0.code',
                'material.base_unit_factor_missing'
            )
            ->assertJsonPath(
                'data.calculation_blockers.0.path',
                'stages.0.materials.0.base_unit_factor'
            );

        $this->asUser($fixture['token'])
            ->patchJson("/api/v1/technical-sheets/{$sheetId}/versions/{$versionId}/status", [
                'status' => 'active',
            ])
            ->assertStatus(422)
            ->assertJsonPath('message', 'A versão não está pronta para ser ativada.')
            ->assertJsonPath(
                'errors.calculation_blockers.0.path',
                'stages.0.materials.0.base_unit_factor'
            );
    }

    /**
     * SPEC GRAF-BASE-04.R13-F4.2-B3-FIX — a unicidade de recurso e de material é
     * **por etapa** (§3.5): repetir o mesmo item em etapas diferentes é legítimo,
     * repetir dentro da mesma etapa continua inválido.
     *
     * A regra `distinct` do Laravel compara o caminho inteiro a partir da raiz
     * explícita (`stages`), então tratava todas as etapas como um único conjunto.
     */
    public function test_same_stage_item_is_allowed_across_stages_and_rejected_within_a_stage(): void
    {
        $fixture = $this->createTechnicalSheetsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $stage = [
            'productive_operation_id' => $fixture['operation']->id,
            'setup_time_minutes' => 15,
            'setup_cost' => 20,
            'run_time_minutes' => 0.5,
            'resources' => [[
                'productive_resource_id' => $fixture['resource']->id,
                'quantity' => 1,
                'is_primary' => true,
            ]],
            'materials' => [[
                'material_id' => $fixture['material']->id,
                'consumption_mode' => 'per_unit',
                'quantity' => 1,
                'unit' => 'sheet',
                'base_unit_factor' => 0.001,
                'waste_percent' => 5,
            ]],
        ];

        // O mesmo recurso e o mesmo material nas duas etapas: aceito.
        $sheet = $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture, [
                'version' => ['stages' => [
                    array_merge($stage, ['sequence' => 1, 'label' => 'Impressão']),
                    array_merge($stage, ['sequence' => 2, 'label' => 'Acabamento']),
                ]],
            ]))
            ->assertCreated()
            ->assertJsonPath('data.current_version.stages_count', 2)
            ->assertJsonPath('data.current_version.resources_count', 2)
            ->assertJsonPath('data.current_version.materials_count', 2);

        $sheetId = (int) $sheet->json('data.id');
        $versionId = (int) $sheet->json('data.current_version.id');

        // Recurso duplicado dentro da mesma etapa continua recusado, com a mesma
        // chave e a mesma mensagem do contrato anterior.
        $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture, [
                'code' => 'FT-ACM-002',
                'version' => ['stages' => [array_merge($stage, [
                    'sequence' => 1,
                    'resources' => array_fill(0, 2, $stage['resources'][0]),
                    'materials' => [],
                ])]],
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['version.stages.0.resources.1.productive_resource_id'])
            ->assertJsonFragment([
                'version.stages.0.resources.1.productive_resource_id' => [
                    'O recurso está repetido na etapa.',
                ],
            ]);

        // Material duplicado dentro da mesma etapa, pelo caminho de atualização do
        // rascunho (§5.9), que não tem o envelope `version`.
        $this->asUser($fixture['token'])
            ->putJson("/api/v1/technical-sheets/{$sheetId}/versions/{$versionId}", [
                'base_quantity' => 1000,
                'base_unit' => 'thousand',
                'stages' => [array_merge($stage, [
                    'sequence' => 1,
                    'resources' => [$stage['resources'][0]],
                    'materials' => array_fill(0, 2, $stage['materials'][0]),
                ])],
                'variables' => [],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['stages.0.materials.1.material_id'])
            ->assertJsonFragment([
                'stages.0.materials.1.material_id' => [
                    'O material já está vinculado a esta etapa.',
                ],
            ]);

        // Nada foi gravado pelas tentativas recusadas: a versão mantém as duas etapas
        // com o mesmo item nas duas.
        $this->asUser($fixture['token'])
            ->getJson("/api/v1/technical-sheets/{$sheetId}/versions/{$versionId}")
            ->assertOk()
            ->assertJsonPath('data.stages_count', 2)
            ->assertJsonPath('data.resources_count', 2)
            ->assertJsonPath('data.materials_count', 2)
            ->assertJsonPath('data.stages.0.resources.0.productive_resource_id', $fixture['resource']->id)
            ->assertJsonPath('data.stages.1.resources.0.productive_resource_id', $fixture['resource']->id)
            ->assertJsonPath('data.stages.0.materials.0.material_id', $fixture['material']->id)
            ->assertJsonPath('data.stages.1.materials.0.material_id', $fixture['material']->id);
    }

    /**
     * SPEC GRAF-BASE-04.R13-F4.2-B3-FIX — payload original da MO (Etapa A §4.3):
     * uma ficha, uma versão com três etapas (as três modalidades de preparação) e
     * o **mesmo** recurso e o **mesmo** material nas três.
     *
     * Reutiliza a estrutura de `r13f42b-b3-payload-mo.json`, com as referências e a
     * conversão de material do fixture da suíte.
     */
    public function test_original_mo_payload_with_three_stages_is_accepted(): void
    {
        $fixture = $this->createTechnicalSheetsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $stage = static fn (
            int $sequence,
            string $label,
            int $setupTime,
            int $setupCost,
            string $mode,
            float $runTime,
            float $quantity,
            int $waste
        ): array => [
            'sequence' => $sequence,
            'productive_operation_id' => $fixture['operation']->id,
            'label' => $label,
            'setup_time_minutes' => $setupTime,
            'setup_cost' => $setupCost,
            'setup_cost_mode' => $mode,
            'run_time_minutes' => $runTime,
            'is_parallelizable' => false,
            'is_outsourced' => false,
            'resources' => [[
                'productive_resource_id' => $fixture['resource']->id,
                'quantity' => 1,
                'is_primary' => true,
            ]],
            'materials' => [[
                'material_id' => $fixture['material']->id,
                'consumption_mode' => 'per_unit',
                'quantity' => $quantity,
                'unit' => 'sheet',
                'material_unit_factor' => null,
                'base_unit_factor' => 0.001,
                'waste_percent' => $waste,
            ]],
        ];

        // A ficha nasce sem etapas, como na MO; o roteiro entra pela atualização da
        // versão 1 (`PUT .../versions/{id}`).
        $sheet = $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture, [
                'version' => ['stages' => []],
            ]))
            ->assertCreated();

        $sheetId = (int) $sheet->json('data.id');
        $versionId = (int) $sheet->json('data.current_version.id');

        $this->asUser($fixture['token'])
            ->putJson("/api/v1/technical-sheets/{$sheetId}/versions/{$versionId}", [
                'base_quantity' => 1,
                'base_unit' => 'thousand',
                'commercial_unit_factor' => null,
                'effective_from' => '2026-10-27',
                'notes' => 'HML-R13F42-MOD - tres modalidades de preparacao (sec 4.3 da Etapa A).',
                'stages' => [
                    $stage(1, 'Etapa 1 - custo da etapa', 15, 40, 'stage', 2.5, 1.05, 5),
                    $stage(2, 'Etapa 2 - custo dos recursos', 30, 60, 'resource', 45, 1, 0),
                    $stage(3, 'Etapa 3 - etapa + recursos', 25, 35, 'stage_plus_resource', 60, 2, 0),
                ],
                'variables' => [],
            ])
            ->assertOk()
            ->assertJsonPath('message', 'Versão atualizada com sucesso.')
            ->assertJsonPath('data.stages_count', 3)
            ->assertJsonPath('data.resources_count', 3)
            ->assertJsonPath('data.materials_count', 3)
            ->assertJsonPath('data.stages.0.setup_cost_mode', 'stage')
            ->assertJsonPath('data.stages.1.setup_cost_mode', 'resource')
            ->assertJsonPath('data.stages.2.setup_cost_mode', 'stage_plus_resource')
            ->assertJsonPath('data.stages.1.resources.0.productive_resource_id', $fixture['resource']->id)
            ->assertJsonPath('data.stages.2.materials.0.material_id', $fixture['material']->id);

        // Os três vínculos existem de fato, com o mesmo item em cada etapa.
        $stageIds = DB::table('technical_sheet_stages')
            ->where('company_id', $fixture['company']->id)
            ->pluck('id');

        $this->assertCount(3, $stageIds);

        $this->assertSame(3, DB::table('technical_sheet_stage_resources')
            ->whereIn('technical_sheet_stage_id', $stageIds)
            ->where('productive_resource_id', $fixture['resource']->id)
            ->count());

        $this->assertSame(3, DB::table('technical_sheet_stage_materials')
            ->whereIn('technical_sheet_stage_id', $stageIds)
            ->where('material_id', $fixture['material']->id)
            ->count());
    }

    public function test_index_filters_permissions_options_and_company_isolation(): void
    {
        $fixture = $this->createTechnicalSheetsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $first = $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture))
            ->assertCreated();

        $sheetId = (int) $first->json('data.id');

        $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture, [
                'code' => 'FT-LUM-001',
                'name' => 'Ficha técnica do letreiro luminoso',
            ]))
            ->assertCreated();

        $this->asUser($fixture['token'])
            ->getJson('/api/v1/technical-sheets')
            ->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertJsonCount(2, 'data');

        $this->asUser($fixture['token'])
            ->getJson('/api/v1/technical-sheets?q=letreiro')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.code', 'FT-LUM-001');

        // Status filtrado é o derivado das versões (§5.8), não uma coluna.
        $this->asUser($fixture['token'])
            ->getJson('/api/v1/technical-sheets?status=draft')
            ->assertOk()
            ->assertJsonPath('meta.total', 2);

        $this->asUser($fixture['token'])
            ->getJson('/api/v1/technical-sheets?status=active')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        $this->asUser($fixture['token'])
            ->getJson('/api/v1/technical-sheets?status=arquivada')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['status']);

        $this->asUser($fixture['token'])
            ->getJson('/api/v1/technical-sheets/permissions')
            ->assertOk()
            ->assertJsonPath('data.view', true)
            ->assertJsonPath('data.create', true)
            ->assertJsonPath('data.update', true)
            ->assertJsonPath('data.delete', false);

        $options = $this->asUser($fixture['token'])
            ->getJson('/api/v1/technical-sheets/options?catalog_item_id=' . $fixture['item']->id)
            ->assertOk()
            ->assertJsonPath('data.items.0.id', $fixture['item']->id)
            ->assertJsonPath('data.items.0.unit_label', 'Milheiro')
            ->assertJsonPath('data.operations.0.id', $fixture['operation']->id)
            ->assertJsonPath('data.resources.0.id', $fixture['resource']->id)
            ->assertJsonPath('data.materials.0.id', $fixture['material']->id)
            ->assertJsonPath('data.attributes.0.name', 'Dimensão')
            ->assertJsonPath('data.attributes.0.options.0.value', 'A3');

        // R13-F2: o editor da etapa recebe o custo fixo do recurso já na escolha...
        $options->assertJsonPath('data.resources.0.fixed_setup_cost', '50.0000');

        // ...e o vocabulário da modalidade vem do modelo, não da tela.
        $this->assertSame(
            ['stage', 'resource', 'stage_plus_resource'],
            array_column($options->json('data.setup_cost_modes'), 'value'),
        );
        $this->assertSame(
            ['Somente custo da etapa', 'Somente custo dos recursos', 'Etapa + recursos'],
            array_column($options->json('data.setup_cost_modes'), 'label'),
        );

        $this->assertNotEmpty($options->json('data.units'));

        // Sem `catalog_item_id` as características não são carregadas (§5.11).
        $this->asUser($fixture['token'])
            ->getJson('/api/v1/technical-sheets/options')
            ->assertOk()
            ->assertJsonPath('data.attributes', []);

        // Isolamento por empresa: 404 e listagem vazia, sem vazar dados.
        $other = $this->createTechnicalSheetsUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Empresa B');

        $this->asUser($other['token'])
            ->getJson('/api/v1/technical-sheets')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        $this->asUser($other['token'])
            ->getJson("/api/v1/technical-sheets/{$sheetId}")
            ->assertNotFound();

        $this->asUser($other['token'])
            ->getJson("/api/v1/technical-sheets/{$sheetId}/versions")
            ->assertNotFound();
    }

    public function test_status_endpoint_and_module_permission_are_enforced(): void
    {
        $fixture = $this->createTechnicalSheetsUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $sheet = $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture))
            ->assertCreated();

        $sheetId = (int) $sheet->json('data.id');
        $versionId = (int) $sheet->json('data.current_version.id');

        // O contrato só conhece `active` e `inactive`; `draft` não é acionável.
        foreach (['draft', 'archived', ''] as $status) {
            $this->asUser($fixture['token'])
                ->patchJson("/api/v1/technical-sheets/{$sheetId}/versions/{$versionId}/status", [
                    'status' => $status,
                ])
                ->assertStatus(422)
                ->assertJsonPath('message', "Status inválido. Use 'active' ou 'inactive'.");
        }

        // Sem token não há acesso; sem a habilidade exigida a rota responde 403.
        $this->asGuest()->getJson('/api/v1/technical-sheets')->assertUnauthorized();

        $viewer = $this->createTechnicalSheetsUser([
            'can_view' => true,
        ], 'Empresa somente leitura');

        $this->asUser($viewer['token'])
            ->getJson('/api/v1/technical-sheets')
            ->assertOk();

        $this->asUser($viewer['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($viewer))
            ->assertForbidden();

        $this->asUser($viewer['token'])
            ->deleteJson('/api/v1/technical-sheets/' . $sheetId)
            ->assertForbidden();
    }

    /**
     * Empresa, usuário, grupo e referências mínimas de uma ficha técnica.
     *
     * As referências são criadas diretamente no banco porque a suíte só recebe
     * permissão de `productive.technical_sheets`; a existência delas é
     * pré-requisito do contrato de §5.9 e não do teste de permissões.
     *
     * @return array{user: User, company: Company, token: string, item: CatalogItem, operation: ProductiveOperation, resource: ProductiveResource, material: Material}
     */
    private function createTechnicalSheetsUser(array $permissionOverrides, string $label = 'Fichas técnicas'): array
    {
        $company = $this->createCompany($label);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Engenharia ' . uniqid(),
            'is_active' => true,
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Usuário de fichas técnicas',
            'email' => 'fichas-' . uniqid() . '@example.com',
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

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $this->technicalSheetsModule()->id,
            'can_view' => (bool) ($permissionOverrides['can_view'] ?? false),
            'can_create' => (bool) ($permissionOverrides['can_create'] ?? false),
            'can_update' => (bool) ($permissionOverrides['can_update'] ?? false),
            'can_delete' => (bool) ($permissionOverrides['can_delete'] ?? false),
        ]);

        return [
            'user' => $user,
            'company' => $company,
            'token' => $this->login($user, $company),
            'item' => $this->createCatalogItem($company),
            'operation' => $this->createOperation($company),
            'resource' => $this->createResource($company),
            'material' => $this->createMaterial($company),
        ];
    }

    /**
     * Garante a funcionalidade `productive.technical_sheets` sem depender do
     * provisionamento completo do núcleo, como nos demais testes de módulo.
     */
    private function technicalSheetsModule(): Module
    {
        $parent = Module::query()->firstOrCreate(
            ['slug' => 'productive'],
            ['name' => 'Recursos produtivos', 'is_active' => true, 'order' => 3]
        );

        $module = Module::query()->firstOrCreate(
            ['slug' => 'productive.technical_sheets'],
            [
                'name' => 'Fichas técnicas',
                'parent_id' => $parent->id,
                'level' => 3,
                'is_permissionable' => true,
                'route' => '/fichas-tecnicas',
                'is_active' => true,
                'order' => 6,
            ]
        );

        $module->forceFill([
            'parent_id' => $parent->id,
            'level' => 3,
            'is_permissionable' => true,
            'route' => '/fichas-tecnicas',
            'is_active' => true,
            'order' => 6,
        ])->save();

        return $module;
    }

    private function createCatalogItem(Company $company): CatalogItem
    {
        $category = CatalogCategory::create([
            'company_id' => $company->id,
            'name' => 'Impressos ' . uniqid(),
            'description' => 'Categoria criada pela suíte de fichas técnicas.',
            'status' => 'active',
        ]);

        $item = CatalogItem::create([
            'company_id' => $company->id,
            'catalog_category_id' => $category->id,
            'code' => 'PLACA-ACM',
            'name' => 'Placa ACM personalizada',
            'description' => 'Item usado nas fichas técnicas de homologação.',
            'modality' => CatalogItem::MODALITY_CUSTOMIZABLE,
            'unit' => CatalogItem::UNIT_THOUSAND,
            'status' => CatalogItem::STATUS_ACTIVE,
        ]);

        $attribute = CatalogItemAttribute::create([
            'company_id' => $company->id,
            'catalog_item_id' => $item->id,
            'name' => 'Dimensão',
            'is_required' => true,
            'value_type' => CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT,
            'position' => 1,
        ]);

        CatalogAttributeOption::create([
            'company_id' => $company->id,
            'catalog_item_attribute_id' => $attribute->id,
            'value' => 'A3',
            'position' => 1,
        ]);

        return $item;
    }

    private function createOperation(Company $company): ProductiveOperation
    {
        $process = ProductiveProcess::create([
            'company_id' => $company->id,
            'code' => 'PROC-LUM',
            'name' => 'Processo de comunicação visual',
            'description' => 'Processo criado pela suíte de fichas técnicas.',
            'sequence' => 1,
            'status' => ProductiveProcess::STATUS_ACTIVE,
        ]);

        return ProductiveOperation::create([
            'company_id' => $company->id,
            'productive_process_id' => $process->id,
            'code' => 'IMPR-LUM',
            'name' => 'Impressão de comunicação visual',
            'description' => 'Operação criada pela suíte de fichas técnicas.',
            'sequence' => 1,
            'setup_time_minutes' => 10,
            'run_time_minutes' => 1.5,
            'status' => ProductiveOperation::STATUS_ACTIVE,
        ]);
    }

    private function createResource(Company $company): ProductiveResource
    {
        return ProductiveResource::create([
            'company_id' => $company->id,
            'code' => 'REC-LUM',
            'name' => 'Impressora de formato amplo',
            'type' => ProductiveResource::TYPE_LARGE_FORMAT,
            'capacity_per_hour' => 30,
            'capacity_unit' => ProductiveResource::CAPACITY_UNIT_SQUARE_METERS,
            'nominal_speed' => 30,
            'speed_unit' => ProductiveResource::CAPACITY_UNIT_SQUARE_METERS,
            'setup_time_minutes' => 15,
            'hourly_cost' => 120,
            'fixed_setup_cost' => 50,
            'cost_updated_at' => '2026-10-01',
            'status' => ProductiveResource::STATUS_ACTIVE,
        ]);
    }

    private function createMaterial(Company $company): Material
    {
        $category = MaterialCategory::query()->firstOrCreate(
            ['company_id' => $company->id, 'name' => 'Categoria de testes'],
            ['status' => MaterialCategory::STATUS_ACTIVE]
        );

        return Material::create([
            'company_id' => $company->id,
            'material_category_id' => $category->id,
            'code' => 'MAT-LUM',
            'name' => 'Chapa ACM',
            'type' => Material::TYPE_PAPER,
            'unit' => Material::UNIT_SHEET,
            'reference_cost' => 85.5,
            'cost_updated_at' => '2026-10-01',
            'status' => Material::STATUS_ACTIVE,
        ]);
    }

    /**
     * Payload de §5.3/§5.9: ficha com a versão 1 pronta para ativação.
     *
     * `base_unit` igual à unidade do item dispensa fator comercial; a etapa traz
     * preparação, execução e recurso principal para não gerar blockers.
     *
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function sheetPayload(array $fixture, array $overrides = []): array
    {
        $payload = [
            'catalog_item_id' => $fixture['item']->id,
            'code' => 'FT-ACM-001',
            'name' => 'Ficha técnica da placa ACM',
            'notes' => 'Roteiro homologado pela suíte de fichas técnicas.',
            'version' => [
                'base_quantity' => 1000,
                'base_unit' => 'thousand',
                'effective_from' => '2026-10-21',
                'notes' => 'Versão inicial.',
                'stages' => [[
                    'sequence' => 1,
                    'productive_operation_id' => $fixture['operation']->id,
                    'label' => 'Impressão',
                    'setup_time_minutes' => 15,
                    'setup_cost' => 20,
                    'run_time_minutes' => 0.5,
                    'resources' => [[
                        'productive_resource_id' => $fixture['resource']->id,
                        'quantity' => 1,
                        'is_primary' => true,
                    ]],
                    'materials' => [],
                ]],
                'variables' => [],
            ],
        ];

        if (isset($overrides['version']) && is_array($overrides['version'])) {
            // `array_merge` é rasa: o bloco `version` é combinado antes de o
            // restante dos overrides substituir chaves da raiz (§5.3/§5.9).
            $payload['version'] = array_merge($payload['version'], $overrides['version']);
            unset($overrides['version']);
        }

        return array_merge($payload, $overrides);
    }

    /**
     * Alterna o usuário autenticado da requisição.
     *
     * O container é reaproveitado entre requisições nos testes de feature; sem
     * descartar os guards, o `RequestGuard` do Sanctum devolveria o usuário da
     * requisição anterior e mascararia o isolamento por empresa.
     */
    private function asUser(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($token);
    }

    /**
     * Remove credenciais e guards resolvidos para exercitar as rotas sem sessão.
     */
    private function asGuest(): static
    {
        $this->app['auth']->forgetGuards();
        $this->flushHeaders();

        return $this;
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
}

