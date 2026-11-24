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
use App\Modules\ProductionModels\Models\ProductionModelStage;
use App\Modules\ProductionModels\Models\ProductionModelStageMaterial;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use RuntimeException;
use Tests\TestCase;

/**
 * SPEC GRAF-FT-MODELO-F1 §5.9 — modelos produtivos (persistência + promoção).
 *
 * Cobre os **21 testes** `T-F1-01`…`T-F1-21` do contrato: criação por payload,
 * promoção de versão ativa, substituição total do conteúdo, isolamento
 * multiempresa (pai e filhas), autorização, exclusão restrita, auditoria e
 * invariantes de schema.
 *
 * Permissão: `productive.technical_sheets` (`E-03`), a mesma das fichas — o
 * fixture provisiona o módulo como `TechnicalSheetsModuleTest` faz, sem depender
 * do provisionamento completo do núcleo.
 *
 * Nenhum teste publica, arquiva ou confirma: a F1 nasce e morre em `draft`
 * (§5.10), e a revisão publicada é semeada por `UPDATE` direto quando o caso é
 * provar que o `DELETE` a recusa.
 */
class ProductionModelsModuleTest extends TestCase
{
    use DatabaseTransactions;

    /**
     * `T-F1-01` — `POST` cria modelo + revisão 1 `draft` com conteúdo completo.
     */
    public function test_store_creates_model_with_draft_revision_and_content(): void
    {
        $fixture = $this->createFixture();

        $response = $this->asUser($fixture['token'])
            ->postJson('/api/v1/production-models', $this->modelPayload($fixture))
            ->assertCreated()
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonPath('data.published_revision_id', null)
            ->assertJsonPath('data.revisions_count', 1)
            ->assertJsonPath('data.revisions.0.revision_number', 1)
            ->assertJsonPath('data.revisions.0.status', 'draft')
            ->assertJsonPath('data.revisions.0.is_editable', true)
            ->assertJsonPath('data.revisions.0.stages_count', 1)
            ->assertJsonPath('data.revisions.0.resources_count', 1)
            ->assertJsonPath('data.revisions.0.materials_count', 1)
            ->assertJsonPath('data.revisions.0.variables_count', 1)
            ->assertJsonPath('data.revisions.0.stages.0.sequence', 1)
            ->assertJsonPath('data.revisions.0.stages.0.setup_cost', '20.0000')
            ->assertJsonPath('data.revisions.0.stages.0.setup_cost_mode', 'stage')
            ->assertJsonPath('data.revisions.0.stages.0.resources.0.is_primary', true)
            ->assertJsonPath('data.revisions.0.source_technical_sheet_id', null);

        $modelId = (int) $response->json('data.id');
        $revisionId = (int) $response->json('data.revisions.0.id');

        $this->assertDatabaseHas('production_models', [
            'id' => $modelId,
            'company_id' => $fixture['company']->id,
            'productive_process_id' => $fixture['process']->id,
            'code' => 'MOD-ACM-001',
            'status' => 'draft',
            'published_revision_id' => null,
            'created_by' => $fixture['user']->id,
        ]);

        // `draft_guard = 1` é a vaga única da revisão de trabalho (`R1-03`).
        $this->assertDatabaseHas('production_model_revisions', [
            'id' => $revisionId,
            'company_id' => $fixture['company']->id,
            'production_model_id' => $modelId,
            'revision_number' => 1,
            'status' => 'draft',
            'draft_guard' => 1,
            'published_guard' => null,
        ]);

        $this->assertSame(1, DB::table('production_model_stages')
            ->where('production_model_revision_id', $revisionId)->count());
        $this->assertSame(1, DB::table('production_model_stage_resources')
            ->where('production_model_stage_id', $response->json('data.revisions.0.stages.0.id'))->count());
        $this->assertSame(1, DB::table('production_model_stage_materials')
            ->where('production_model_stage_id', $response->json('data.revisions.0.stages.0.id'))->count());
        $this->assertSame(1, DB::table('production_model_variables')
            ->where('production_model_revision_id', $revisionId)->count());

        $this->assertDatabaseHas('audit_log', [
            'company_id' => $fixture['company']->id,
            'user_id' => $fixture['user']->id,
            'action' => 'production_model.created',
            'entity' => 'production_model',
            'entity_id' => $modelId,
            'origin' => 'api',
        ]);
    }

    /**
     * `T-F1-02` — promoção de versão `active` copia o conteúdo **sem** conversão
     * de escala: `1.8590` continua `1.8590` (§5.4, `C-02`).
     */
    public function test_promotion_copies_active_version_content_without_scale_conversion(): void
    {
        $fixture = $this->createFixture();

        $sheet = $this->createActiveSheet($fixture, [
            'stages' => [
                $this->sheetStage($fixture, 1, [
                    'materials' => [[
                        'material_id' => $fixture['material']->id,
                        'consumption_mode' => 'per_unit',
                        'quantity' => 1.859,
                        'unit' => 'sheet',
                        'material_unit_factor' => 0.5,
                        'base_unit_factor' => 0.001,
                        'waste_percent' => 1.86,
                    ]],
                ]),
                $this->sheetStage($fixture, 2, [
                    'productive_operation_id' => $fixture['operation2']->id,
                    'label' => 'Acabamento',
                    'resources' => [[
                        'productive_resource_id' => $fixture['resource']->id,
                        'quantity' => 2,
                        'is_primary' => true,
                    ]],
                    'materials' => [],
                ]),
            ],
        ]);

        $response = $this->asUser($fixture['token'])
            ->postJson('/api/v1/production-models/from-technical-sheet', [
                'technical_sheet_version_id' => $sheet['version_id'],
                'code' => 'MOD-PROM-001',
                'name' => 'Modelo promovido da ficha',
                'productive_process_id' => $fixture['process']->id,
                'application_scope' => 'Placas ACM promovidas',
            ])
            ->assertCreated()
            ->assertJsonPath('data.revisions.0.revision_number', 1)
            ->assertJsonPath('data.revisions.0.stages_count', 2)
            ->assertJsonPath('data.revisions.0.resources_count', 2)
            ->assertJsonPath('data.revisions.0.materials_count', 1)
            ->assertJsonPath('data.revisions.0.variables_count', 1)
            ->assertJsonPath('data.revisions.0.source_technical_sheet_id', $sheet['sheet_id'])
            ->assertJsonPath('data.revisions.0.source_technical_sheet_version_id', $sheet['version_id'])
            ->assertJsonPath('data.revisions.0.source_missing', false);

        $revisionId = (int) $response->json('data.revisions.0.id');

        $originStage = DB::table('technical_sheet_stages')
            ->where('technical_sheet_version_id', $sheet['version_id'])
            ->orderBy('sequence')
            ->first();

        $copiedStage = DB::table('production_model_stages')
            ->where('production_model_revision_id', $revisionId)
            ->orderBy('sequence')
            ->first();

        foreach ([
            'productive_operation_id',
            'label',
            'setup_time_minutes',
            'setup_cost',
            'setup_cost_mode',
            'run_time_minutes',
            'is_parallelizable',
            'is_outsourced',
        ] as $column) {
            $this->assertSame(
                (string) $originStage->{$column},
                (string) $copiedStage->{$column},
                "A coluna {$column} da etapa não foi copiada com a mesma escala."
            );
        }

        $originMaterial = DB::table('technical_sheet_stage_materials')
            ->where('technical_sheet_stage_id', $originStage->id)
            ->first();

        $copiedMaterial = DB::table('production_model_stage_materials')
            ->where('production_model_stage_id', $copiedStage->id)
            ->first();

        foreach ([
            'material_id',
            'consumption_mode',
            'quantity',
            'unit',
            'material_unit_factor',
            'base_unit_factor',
            'waste_percent',
        ] as $column) {
            $this->assertSame(
                (string) $originMaterial->{$column},
                (string) $copiedMaterial->{$column},
                "A coluna {$column} do material não foi copiada com a mesma escala."
            );
        }

        // A escala é a prova do `C-02`: nada de arredondar na promoção.
        $this->assertSame('1.8590', (string) $copiedMaterial->quantity);
        $this->assertSame('1.86', (string) $copiedMaterial->waste_percent);

        $originVersion = DB::table('technical_sheet_versions')->where('id', $sheet['version_id'])->first();
        $copiedRevision = DB::table('production_model_revisions')->where('id', $revisionId)->first();

        $this->assertSame((string) $originVersion->base_quantity, (string) $copiedRevision->base_quantity);
        $this->assertSame((string) $originVersion->base_unit, (string) $copiedRevision->base_unit);

        // `effective_from` é da ficha e não existe no modelo (`C-07`).
        $this->assertFalse(Schema::hasColumn('production_model_revisions', 'effective_from'));
    }


    /**
     * `T-F1-03` — versão em rascunho não é promovida: `409` e zero escrita.
     */
    public function test_promotion_rejects_non_active_version(): void
    {
        $fixture = $this->createFixture();

        $sheet = $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture))
            ->assertCreated();

        $this->asUser($fixture['token'])
            ->postJson('/api/v1/production-models/from-technical-sheet', [
                'technical_sheet_version_id' => (int) $sheet->json('data.current_version.id'),
                'code' => 'MOD-DRAFT-001',
                'name' => 'Modelo de versão em rascunho',
                'productive_process_id' => $fixture['process']->id,
                'application_scope' => 'Nada',
            ])
            ->assertStatus(409)
            ->assertJsonPath('message', 'Somente versão ativa pode ser promovida a modelo produtivo.');

        $this->assertSame(0, DB::table('production_models')
            ->where('company_id', $fixture['company']->id)->count());
        $this->assertSame(0, DB::table('production_model_revisions')
            ->where('company_id', $fixture['company']->id)->count());
    }

    /**
     * `T-F1-04` — versão de outra empresa: `404` (não `403`) e zero escrita.
     */
    public function test_promotion_rejects_version_of_another_company(): void
    {
        $owner = $this->createFixture('Empresa dona da ficha');
        $intruder = $this->createFixture('Empresa que tenta promover');

        $sheet = $this->createActiveSheet($owner);

        $this->asUser($intruder['token'])
            ->postJson('/api/v1/production-models/from-technical-sheet', [
                'technical_sheet_version_id' => $sheet['version_id'],
                'code' => 'MOD-INTRUSO-001',
                'name' => 'Modelo de versão alheia',
                'productive_process_id' => $intruder['process']->id,
                'application_scope' => 'Nada',
            ])
            ->assertNotFound();

        $this->assertSame(0, DB::table('production_models')
            ->where('company_id', $intruder['company']->id)->count());
        $this->assertSame(0, DB::table('production_models')
            ->where('company_id', $owner['company']->id)->count());
    }

    /**
     * `T-F1-05` — `PUT` de conteúdo substitui as coleções **por completo** e a
     * `sequence` é derivada da ordem do array (1..n).
     */
    public function test_update_revision_replaces_collections_and_derives_sequence(): void
    {
        $fixture = $this->createFixture();
        $model = $this->createModel($fixture);

        $oldStageIds = DB::table('production_model_stages')
            ->where('production_model_revision_id', $model['revision_id'])
            ->pluck('id')
            ->all();

        $this->assertCount(1, $oldStageIds);

        $this->asUser($fixture['token'])
            ->putJson("/api/v1/production-models/{$model['model_id']}/revisions/{$model['revision_id']}", [
                'base_quantity' => 500,
                'base_unit' => 'unit',
                'notes' => 'Conteúdo substituído.',
                'stages' => [
                    $this->modelStage($fixture, [
                        'productive_operation_id' => $fixture['operation2']->id,
                        'label' => 'Nova primeira',
                    ]),
                    $this->modelStage($fixture, ['label' => 'Nova segunda']),
                ],
                'variables' => [],
            ])
            ->assertOk()
            ->assertJsonPath('data.revision.stages_count', 2)
            ->assertJsonPath('data.revision.resources_count', 2)
            ->assertJsonPath('data.revision.materials_count', 2)
            ->assertJsonPath('data.revision.variables_count', 0)
            ->assertJsonPath('data.revision.base_quantity', '500.0000')
            ->assertJsonPath('data.revision.base_unit', 'unit')
            ->assertJsonPath('data.revision.stages.0.sequence', 1)
            ->assertJsonPath('data.revision.stages.0.label', 'Nova primeira')
            ->assertJsonPath('data.revision.stages.1.sequence', 2)
            ->assertJsonPath('data.model.status', 'draft');

        $newStageIds = DB::table('production_model_stages')
            ->where('production_model_revision_id', $model['revision_id'])
            ->orderBy('sequence')
            ->pluck('id')
            ->all();

        $this->assertCount(2, $newStageIds);
        $this->assertSame([], array_values(array_intersect($oldStageIds, $newStageIds)));

        // A etapa removida levou junto recursos e materiais (cascade).
        $this->assertSame(0, DB::table('production_model_stage_resources')
            ->whereIn('production_model_stage_id', $oldStageIds)->count());
        $this->assertSame(0, DB::table('production_model_stage_materials')
            ->whereIn('production_model_stage_id', $oldStageIds)->count());

        $this->assertDatabaseHas('audit_log', [
            'action' => 'production_model.revision_content_replaced',
            'entity' => 'production_model_revision',
            'entity_id' => $model['revision_id'],
            'origin' => 'api',
        ]);
    }


    /**
     * `T-F1-06` — `stages` ausente é `422` e o conteúdo anterior fica intacto
     * (`E-08`; nenhuma linha apagada).
     */
    public function test_update_revision_requires_stages_and_keeps_previous_content(): void
    {
        $fixture = $this->createFixture();
        $model = $this->createModel($fixture);

        $before = DB::table('production_model_stages')
            ->where('production_model_revision_id', $model['revision_id'])
            ->orderBy('sequence')
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $this->asUser($fixture['token'])
            ->putJson("/api/v1/production-models/{$model['model_id']}/revisions/{$model['revision_id']}", [
                'base_quantity' => 1000,
                'base_unit' => 'thousand',
                'variables' => [],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['stages']);

        $after = DB::table('production_model_stages')
            ->where('production_model_revision_id', $model['revision_id'])
            ->orderBy('sequence')
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $this->assertSame($before, $after);
        $this->assertCount(1, $after);
        $this->assertSame(1, DB::table('production_model_stage_resources')
            ->where('production_model_stage_id', $after[0])->count());
        $this->assertSame(1, DB::table('production_model_stage_materials')
            ->where('production_model_stage_id', $after[0])->count());
        $this->assertSame(1, DB::table('production_model_variables')
            ->where('production_model_revision_id', $model['revision_id'])->count());
    }


    /**
     * `T-F1-07` — `stages: []` é remoção **intencional**: `200` e contagens zero.
     */
    public function test_update_revision_accepts_empty_stages_as_intentional_removal(): void
    {
        $fixture = $this->createFixture();
        $model = $this->createModel($fixture);

        $this->asUser($fixture['token'])
            ->putJson("/api/v1/production-models/{$model['model_id']}/revisions/{$model['revision_id']}", [
                'base_quantity' => 1000,
                'base_unit' => 'thousand',
                'stages' => [],
                'variables' => [],
            ])
            ->assertOk()
            ->assertJsonPath('data.revision.stages_count', 0)
            ->assertJsonPath('data.revision.resources_count', 0)
            ->assertJsonPath('data.revision.materials_count', 0)
            ->assertJsonPath('data.revision.variables_count', 0);

        $this->assertSame(0, DB::table('production_model_stages')
            ->where('production_model_revision_id', $model['revision_id'])->count());
        $this->assertSame(0, DB::table('production_model_stage_resources')
            ->where('production_model_stage_id', $model['stage_id'])->count());
        $this->assertSame(0, DB::table('production_model_stage_materials')
            ->where('production_model_stage_id', $model['stage_id'])->count());
        $this->assertSame(0, DB::table('production_model_variables')
            ->where('production_model_revision_id', $model['revision_id'])->count());
    }

    /**
     * `T-F1-08` — `id`, `sequence`, `company_id`, `status` e `source_*` no
     * payload são `prohibited`: `422` em cada caso e zero escrita.
     */
    public function test_update_revision_rejects_read_only_keys(): void
    {
        $fixture = $this->createFixture();
        $model = $this->createModel($fixture);

        $url = "/api/v1/production-models/{$model['model_id']}/revisions/{$model['revision_id']}";
        $baseline = $this->contentPayload($fixture);

        $cases = [
            'stages.0.id' => ['stages' => [$this->modelStage($fixture, ['id' => 999999])]],
            'stages.0.sequence' => ['stages' => [$this->modelStage($fixture, ['sequence' => 7])]],
            'company_id' => ['company_id' => $fixture['company']->id + 1],
            'status' => ['status' => 'published'],
            'source_technical_sheet_id' => ['source_technical_sheet_id' => 1],
        ];

        foreach ($cases as $key => $overrides) {
            $this->asUser($fixture['token'])
                ->putJson($url, array_merge($baseline, $overrides))
                ->assertStatus(422)
                ->assertJsonValidationErrors([$key]);
        }

        // Nenhuma tentativa recusada tocou no conteúdo.
        $stages = DB::table('production_model_stages')
            ->where('production_model_revision_id', $model['revision_id'])
            ->orderBy('sequence')
            ->get();

        $this->assertCount(1, $stages);
        $this->assertSame((int) $model['stage_id'], (int) $stages->first()->id);
        $this->assertSame(1, DB::table('production_model_variables')
            ->where('production_model_revision_id', $model['revision_id'])->count());
    }


    /**
     * `T-F1-09` — variável `catalog_attribute` + `single_select` vira variável
     * manual `text`, com o valor em `suggested_value` (`C-12`/`C-05`).
     */
    public function test_promotion_degrades_catalog_attribute_variable_to_manual_text(): void
    {
        $fixture = $this->createFixture();

        $sheet = $this->createActiveSheet($fixture, [
            'variables' => [
                [
                    'name' => 'Dimensão',
                    'source' => 'catalog_attribute',
                    'catalog_item_attribute_id' => $fixture['attribute_id'],
                    'value_type' => 'single_select',
                    'value' => 'A3',
                ],
            ],
        ]);

        $response = $this->asUser($fixture['token'])
            ->postJson('/api/v1/production-models/from-technical-sheet', [
                'technical_sheet_version_id' => $sheet['version_id'],
                'code' => 'MOD-VAR-001',
                'name' => 'Modelo com variável de atributo',
                'productive_process_id' => $fixture['process']->id,
                'application_scope' => 'Placas ACM',
            ])
            ->assertCreated()
            ->assertJsonPath('data.revisions.0.variables_count', 1)
            ->assertJsonPath('data.revisions.0.variables.0.name', 'Dimensão')
            ->assertJsonPath('data.revisions.0.variables.0.source', 'manual')
            ->assertJsonPath('data.revisions.0.variables.0.value_type', 'text')
            ->assertJsonPath('data.revisions.0.variables.0.suggested_value', 'A3');

        $this->assertDatabaseHas('production_model_variables', [
            'production_model_revision_id' => (int) $response->json('data.revisions.0.id'),
            'name' => 'Dimensão',
            'source' => 'manual',
            'value_type' => 'text',
            'suggested_value' => 'A3',
        ]);
    }

    /**
     * `T-F1-10` — modalidade de preparação legada (vazia/fora do vocabulário) na
     * origem é normalizada para `stage` (`C-10`), nunca copiada bruta.
     */
    public function test_promotion_normalizes_legacy_setup_cost_mode(): void
    {
        $fixture = $this->createFixture();

        $sheet = $this->createActiveSheet($fixture, [
            'stages' => [
                $this->sheetStage($fixture, 1),
                $this->sheetStage($fixture, 2, [
                    'productive_operation_id' => $fixture['operation2']->id,
                    'label' => 'Acabamento',
                    'materials' => [],
                ]),
            ],
        ]);

        // A coluna da ficha é `NOT NULL` com default `stage` (R13/F2), então o
        // legado que a leitura precisa tolerar é o **vazio** e o valor fora do
        // vocabulário — os dois normalizam para `stage` (`C-10`).
        DB::table('technical_sheet_stages')
            ->where('technical_sheet_version_id', $sheet['version_id'])
            ->where('sequence', 1)
            ->update(['setup_cost_mode' => '']);

        DB::table('technical_sheet_stages')
            ->where('technical_sheet_version_id', $sheet['version_id'])
            ->where('sequence', 2)
            ->update(['setup_cost_mode' => 'legado_desconhecido']);

        $response = $this->asUser($fixture['token'])
            ->postJson('/api/v1/production-models/from-technical-sheet', [
                'technical_sheet_version_id' => $sheet['version_id'],
                'code' => 'MOD-MODE-001',
                'name' => 'Modelo com modalidade legada',
                'productive_process_id' => $fixture['process']->id,
                'application_scope' => 'Placas ACM',
            ])
            ->assertCreated()
            ->assertJsonPath('data.revisions.0.stages.0.setup_cost_mode', 'stage')
            ->assertJsonPath('data.revisions.0.stages.1.setup_cost_mode', 'stage');

        $modes = DB::table('production_model_stages')
            ->where('production_model_revision_id', (int) $response->json('data.revisions.0.id'))
            ->orderBy('sequence')
            ->pluck('setup_cost_mode')
            ->all();

        $this->assertSame(['stage', 'stage'], $modes);
    }


    /**
     * `T-F1-11` — invariantes de schema (§5.3): guardas únicas, filhas com
     * `company_id` denormalizado e ausência de `effective_from` (`E-01`/`E-02`).
     */
    public function test_schema_invariants_of_model_tables(): void
    {
        foreach ([
            'production_models',
            'production_model_revisions',
            'production_model_stages',
            'production_model_stage_resources',
            'production_model_stage_materials',
            'production_model_variables',
        ] as $table) {
            $this->assertTrue(Schema::hasTable($table), "A tabela {$table} não existe.");

            // `C-07`: `effective_from` é vigência da ficha, não do modelo.
            $this->assertFalse(
                Schema::hasColumn($table, 'effective_from'),
                "A tabela {$table} não deve ter effective_from na F1."
            );
        }

        // `R1-03`: uma revisão de trabalho e uma publicada, no máximo.
        $this->assertTrue(
            $this->hasIndex('production_model_revisions', ['production_model_id', 'revision_number'], true),
            'Falta o índice único do número da revisão.'
        );
        $this->assertTrue(
            $this->hasIndex('production_model_revisions', ['production_model_id', 'draft_guard'], true),
            'Falta o índice único que limita a revisão de trabalho.'
        );
        $this->assertTrue(
            $this->hasIndex('production_model_revisions', ['production_model_id', 'published_guard'], true),
            'Falta o índice único que limita a revisão publicada.'
        );
        $this->assertTrue(
            $this->hasIndex('production_models', ['company_id', 'code'], true),
            'Falta o índice único de código por empresa.'
        );

        // Isolamento não pode depender de JOIN: toda filha carrega company_id.
        foreach ([
            'production_model_stages' => 'production_model_revision_id',
            'production_model_stage_resources' => 'production_model_stage_id',
            'production_model_stage_materials' => 'production_model_stage_id',
            'production_model_variables' => 'production_model_revision_id',
        ] as $table => $parent) {
            $this->assertTrue(Schema::hasColumn($table, 'company_id'), "A tabela {$table} precisa de company_id.");
            $this->assertTrue(Schema::hasColumn($table, $parent), "A tabela {$table} precisa de {$parent}.");
        }
    }

    /**
     * Verifica a existência de um índice com exatamente estas colunas, na ordem.
     *
     * @param  array<int, string>  $columns
     */
    private function hasIndex(string $table, array $columns, bool $unique): bool
    {
        $expected = array_map('strtolower', $columns);

        foreach (collect(DB::select("SHOW INDEX FROM `{$table}`"))->groupBy('Key_name') as $index) {
            $actual = $index->sortBy('Seq_in_index')
                ->pluck('Column_name')
                ->map(fn ($column) => strtolower($column))
                ->values()
                ->all();

            if ($actual === $expected && ((int) $index->first()->Non_unique === 0) === $unique) {
                return true;
            }
        }

        return false;
    }


    /**
     * `T-F1-12` — isolamento do **pai**: outra empresa não vê, não abre, não
     * edita e não exclui; a empresa dona filtra normalmente.
     */
    public function test_model_is_isolated_per_company(): void
    {
        $owner = $this->createFixture('Empresa dona do modelo');
        $intruder = $this->createFixture('Empresa sem o modelo');

        $model = $this->createModel($owner);

        $this->asUser($intruder['token'])
            ->getJson('/api/v1/production-models')
            ->assertOk()
            ->assertJsonPath('meta.total', 0)
            ->assertJsonPath('data', []);

        $show = $this->asUser($intruder['token'])
            ->getJson("/api/v1/production-models/{$model['model_id']}")
            ->assertNotFound();

        $this->assertArrayNotHasKey('data', (array) $show->json());

        $this->asUser($intruder['token'])
            ->putJson("/api/v1/production-models/{$model['model_id']}", $this->modelHeaderPayload($intruder))
            ->assertNotFound();

        $this->asUser($intruder['token'])
            ->putJson(
                "/api/v1/production-models/{$model['model_id']}/revisions/{$model['revision_id']}",
                $this->contentPayload($intruder)
            )
            ->assertNotFound();

        $this->asUser($intruder['token'])
            ->deleteJson("/api/v1/production-models/{$model['model_id']}")
            ->assertNotFound();

        // Nada foi escrito pela empresa estranha e o modelo segue íntegro.
        $this->assertSame(0, DB::table('production_models')
            ->where('company_id', $intruder['company']->id)->count());
        $this->assertDatabaseHas('production_models', [
            'id' => $model['model_id'],
            'company_id' => $owner['company']->id,
            'code' => 'MOD-ACM-001',
        ]);

        // A empresa dona vê, e os filtros da listagem continuam funcionando.
        $this->asUser($owner['token'])
            ->getJson('/api/v1/production-models?search=MOD-ACM-001')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.code', 'MOD-ACM-001')
            ->assertJsonPath('data.0.working_revision.stages_count', 1);

        $this->asUser($owner['token'])
            ->getJson('/api/v1/production-models?status=published')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        $this->asUser($owner['token'])
            ->getJson('/api/v1/production-models?productive_process_id=' . $owner['process']->id)
            ->assertOk()
            ->assertJsonPath('meta.total', 1);
    }

    /**
     * `T-F1-13` — sem a habilidade exigida a rota responde `403` e não escreve,
     * mesmo com o recurso visível na listagem.
     */
    public function test_authorization_without_required_permission_is_forbidden(): void
    {
        $reader = $this->createFixture('Somente leitura', ['can_view' => true]);

        $this->asUser($reader['token'])
            ->postJson('/api/v1/production-models', $this->modelPayload($reader))
            ->assertForbidden();

        $this->asUser($reader['token'])
            ->putJson('/api/v1/production-models/999999', $this->modelHeaderPayload($reader))
            ->assertForbidden();

        $this->asUser($reader['token'])
            ->putJson('/api/v1/production-models/999999/revisions/999999', $this->contentPayload($reader))
            ->assertForbidden();

        $this->asUser($reader['token'])
            ->deleteJson('/api/v1/production-models/999999')
            ->assertForbidden();

        $this->asUser($reader['token'])
            ->postJson('/api/v1/production-models/from-technical-sheet', [
                'technical_sheet_version_id' => 1,
                'code' => 'MOD-FORBIDDEN',
                'name' => 'Modelo proibido',
                'productive_process_id' => $reader['process']->id,
                'application_scope' => 'Placas ACM',
            ])
            ->assertForbidden();

        // A leitura continua liberada e nada foi gravado.
        $this->asUser($reader['token'])
            ->getJson('/api/v1/production-models')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        $this->assertSame(0, DB::table('production_models')
            ->where('company_id', $reader['company']->id)->count());
    }


    /**
     * `T-F1-14` — `DELETE` de modelo nunca publicado: `204` e as seis tabelas
     * ficam sem nenhuma linha do modelo (`cascade`).
     */
    public function test_delete_removes_unpublished_model_and_children(): void
    {
        $fixture = $this->createFixture();
        $model = $this->createModel($fixture);

        $this->asUser($fixture['token'])
            ->deleteJson("/api/v1/production-models/{$model['model_id']}")
            ->assertNoContent();

        $this->assertSame(0, DB::table('production_models')->where('id', $model['model_id'])->count());
        $this->assertSame(0, DB::table('production_model_revisions')
            ->where('production_model_id', $model['model_id'])->count());
        $this->assertSame(0, DB::table('production_model_stages')
            ->where('production_model_revision_id', $model['revision_id'])->count());
        $this->assertSame(0, DB::table('production_model_stage_resources')
            ->where('production_model_stage_id', $model['stage_id'])->count());
        $this->assertSame(0, DB::table('production_model_stage_materials')
            ->where('production_model_stage_id', $model['stage_id'])->count());
        $this->assertSame(0, DB::table('production_model_variables')
            ->where('production_model_revision_id', $model['revision_id'])->count());

        // E a listagem confirma que não sobrou nada.
        $this->asUser($fixture['token'])
            ->getJson('/api/v1/production-models')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);
    }

    /**
     * `T-F1-15` — modelo com revisão publicada **não** é excluído: `409` com o
     * envelope de erro e nenhuma linha removida.
     */
    public function test_delete_rejects_model_with_published_revision(): void
    {
        $fixture = $this->createFixture();
        $model = $this->createModel($fixture);

        // Publicação é F2: o caso semeia o estado por `UPDATE` direto.
        DB::table('production_models')->where('id', $model['model_id'])->update([
            'status' => 'published',
            'published_revision_id' => $model['revision_id'],
        ]);

        DB::table('production_model_revisions')->where('id', $model['revision_id'])->update([
            'status' => 'published',
            'draft_guard' => null,
            'published_guard' => 1,
        ]);

        $response = $this->asUser($fixture['token'])
            ->deleteJson("/api/v1/production-models/{$model['model_id']}")
            ->assertStatus(409)
            ->assertJsonPath(
                'message',
                'Modelo com revisão publicada não pode ser excluído. Use o arquivamento.'
            );

        // O envelope de erro do produto é `{message}` (`abort(409, ...)`): sem
        // `data`, sem `errors` e sem estado novo.
        $this->assertArrayNotHasKey('data', (array) $response->json());
        $this->assertArrayNotHasKey('errors', (array) $response->json());

        $this->assertDatabaseHas('production_models', [
            'id' => $model['model_id'],
            'status' => 'published',
            'published_revision_id' => $model['revision_id'],
        ]);
        $this->assertSame(1, DB::table('production_model_revisions')
            ->where('id', $model['revision_id'])->count());
        $this->assertSame(1, DB::table('production_model_stages')
            ->where('production_model_revision_id', $model['revision_id'])->count());
    }

    /**
     * `T-F1-16` — auditoria: criação/promoção registram `origin = api` com o
     * ator e a empresa, e a exclusão guarda o retrato anterior sem `after`.
     */
    public function test_audit_records_creation_promotion_and_deletion(): void
    {
        $fixture = $this->createFixture();
        $sheet = $this->createActiveSheet($fixture);

        $response = $this->asUser($fixture['token'])
            ->postJson('/api/v1/production-models/from-technical-sheet', [
                'technical_sheet_version_id' => $sheet['version_id'],
                'code' => 'MOD-AUDIT-001',
                'name' => 'Modelo auditado',
                'productive_process_id' => $fixture['process']->id,
                'application_scope' => 'Placas ACM',
            ])
            ->assertCreated();

        $modelId = (int) $response->json('data.id');
        $revisionId = (int) $response->json('data.revisions.0.id');

        $this->assertDatabaseHas('audit_log', [
            'company_id' => $fixture['company']->id,
            'user_id' => $fixture['user']->id,
            'action' => 'production_model.created',
            'entity' => 'production_model',
            'entity_id' => $modelId,
            'origin' => 'api',
        ]);

        $this->assertDatabaseHas('audit_log', [
            'company_id' => $fixture['company']->id,
            'user_id' => $fixture['user']->id,
            'action' => 'production_model_revision.created',
            'entity' => 'production_model_revision',
            'entity_id' => $revisionId,
            'origin' => 'api',
        ]);

        $this->asUser($fixture['token'])
            ->deleteJson("/api/v1/production-models/{$modelId}")
            ->assertNoContent();

        $deleted = DB::table('audit_log')
            ->where('action', 'production_model.deleted')
            ->where('entity_id', $modelId)
            ->first();

        $this->assertNotNull($deleted);
        $this->assertSame('production_model', $deleted->entity);
        $this->assertSame($fixture['company']->id, (int) $deleted->company_id);
        $this->assertSame($fixture['user']->id, (int) $deleted->user_id);
        $this->assertSame('api', $deleted->origin);
        $this->assertNull($deleted->after_json);

        $snapshot = json_decode((string) $deleted->before_json, true);
        $this->assertSame('MOD-AUDIT-001', $snapshot['code']);
        $this->assertSame(1, (int) $snapshot['revisions_count']);
    }


    /**
     * `T-F1-17` — `application_scope` é obrigatório e não aceita vazio: `422`
     * com a chave do campo, no cadastro por payload e na promoção.
     */
    public function test_application_scope_is_required_and_not_empty(): void
    {
        $fixture = $this->createFixture();
        $base = $this->modelPayload($fixture);

        $missing = $base;
        unset($missing['application_scope']);

        $empty = $base;
        $empty['application_scope'] = '';

        foreach (['ausente' => $missing, 'vazio' => $empty] as $case => $payload) {
            $this->asUser($fixture['token'])
                ->postJson('/api/v1/production-models', $payload)
                ->assertStatus(422)
                ->assertJsonValidationErrors(['application_scope']);
        }

        $sheet = $this->createActiveSheet($fixture);

        $header = [
            'technical_sheet_version_id' => $sheet['version_id'],
            'code' => 'MOD-SCOPE-001',
            'name' => 'Modelo sem aplicabilidade',
            'productive_process_id' => $fixture['process']->id,
        ];

        $this->asUser($fixture['token'])
            ->postJson('/api/v1/production-models/from-technical-sheet', $header)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['application_scope']);

        $this->asUser($fixture['token'])
            ->postJson('/api/v1/production-models/from-technical-sheet', array_merge($header, [
                'application_scope' => '',
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['application_scope']);

        $this->assertSame(0, DB::table('production_models')
            ->where('company_id', $fixture['company']->id)->count());
    }

    /**
     * `T-F1-18` — alvo estrangeiro (operação, recurso, material) é recusado
     * **antes** de qualquer escrita (@D-5), com a chave exata do campo.
     */
    public function test_foreign_targets_are_rejected_before_writing(): void
    {
        $owner = $this->createFixture('Empresa dona do cadastro');
        $intruder = $this->createFixture('Empresa dona do alvo estrangeiro');

        $payload = $this->modelPayload($owner);
        $payload['revision']['stages'][0]['materials'][0]['material_id'] = $intruder['material']->id;

        $this->asUser($owner['token'])
            ->postJson('/api/v1/production-models', $payload)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['revision.stages.0.materials.0.material_id']);

        $this->assertSame(0, DB::table('production_models')
            ->where('company_id', $owner['company']->id)->count());

        $model = $this->createModel($owner);
        $url = "/api/v1/production-models/{$model['model_id']}/revisions/{$model['revision_id']}";

        $before = DB::table('production_model_stages')
            ->where('production_model_revision_id', $model['revision_id'])
            ->pluck('id')
            ->all();

        $foreignResource = $this->contentPayload($owner);
        $foreignResource['stages'][0]['resources'][0]['productive_resource_id'] = $intruder['resource']->id;

        $this->asUser($owner['token'])
            ->putJson($url, $foreignResource)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['stages.0.resources.0.productive_resource_id']);

        $foreignOperation = $this->contentPayload($owner);
        $foreignOperation['stages'][0]['productive_operation_id'] = $intruder['operation']->id;

        $this->asUser($owner['token'])
            ->putJson($url, $foreignOperation)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['stages.0.productive_operation_id']);

        // Conteúdo anterior intacto: a recusa aconteceu antes do `DELETE`.
        $this->assertSame($before, DB::table('production_model_stages')
            ->where('production_model_revision_id', $model['revision_id'])
            ->pluck('id')
            ->all());
        $this->assertSame(1, DB::table('production_model_stage_resources')
            ->where('production_model_stage_id', $model['stage_id'])->count());
        $this->assertSame(1, DB::table('production_model_stage_materials')
            ->where('production_model_stage_id', $model['stage_id'])->count());
    }


    /**
     * `T-F1-19` — `company_id` do cliente não é autoritativo: no payload é
     * `prohibited` e **toda** linha gravada carrega a empresa do contexto.
     */
    public function test_client_company_id_is_not_authoritative(): void
    {
        $fixture = $this->createFixture();
        $foreign = $this->createFixture('Empresa forjada no payload');

        $forged = $this->modelPayload($fixture);
        $forged['company_id'] = $foreign['company']->id;

        $this->asUser($fixture['token'])
            ->postJson('/api/v1/production-models', $forged)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['company_id']);

        // Filha também não aceita empresa forjada.
        $forgedStage = $this->modelPayload($fixture);
        $forgedStage['revision']['stages'][0]['company_id'] = $foreign['company']->id;

        $this->asUser($fixture['token'])
            ->postJson('/api/v1/production-models', $forgedStage)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['revision.stages.0.company_id']);

        $this->assertSame(0, DB::table('production_models')
            ->whereIn('company_id', [$fixture['company']->id, $foreign['company']->id])->count());

        // Caminho válido: as seis tabelas gravam a empresa do contexto.
        $model = $this->createModel($fixture);

        $revisionIds = DB::table('production_model_revisions')
            ->where('production_model_id', $model['model_id'])
            ->pluck('id')
            ->all();
        $stageIds = DB::table('production_model_stages')
            ->whereIn('production_model_revision_id', $revisionIds)
            ->pluck('id')
            ->all();

        $this->assertNotEmpty($stageIds);

        $companiesOf = static fn (string $table, string $column, array $ids): array => DB::table($table)
            ->whereIn($column, $ids)
            ->distinct()
            ->pluck('company_id')
            ->map(static fn ($id): int => (int) $id)
            ->values()
            ->all();

        $expected = [$fixture['company']->id];

        $this->assertSame($expected, $companiesOf('production_models', 'id', [$model['model_id']]));
        $this->assertSame($expected, $companiesOf('production_model_revisions', 'id', $revisionIds));
        $this->assertSame($expected, $companiesOf('production_model_stages', 'id', $stageIds));
        $this->assertSame($expected, $companiesOf('production_model_stage_resources', 'production_model_stage_id', $stageIds));
        $this->assertSame($expected, $companiesOf('production_model_stage_materials', 'production_model_stage_id', $stageIds));
        $this->assertSame($expected, $companiesOf('production_model_variables', 'production_model_revision_id', $revisionIds));
    }

    /**
     * `T-F1-20` — falha no meio da gravação não deixa resíduo: a transação
     * desfaz etapa já criada, tanto no `PUT` quanto na promoção.
     */
    public function test_write_failure_rolls_back_partial_content(): void
    {
        $fixture = $this->createFixture();
        $model = $this->createModel($fixture);

        $event = 'eloquent.creating: ' . ProductionModelStage::class;
        $calls = 0;

        $before = DB::table('production_model_stages')
            ->where('production_model_revision_id', $model['revision_id'])
            ->orderBy('sequence')
            ->pluck('id')
            ->all();

        Event::listen($event, function () use (&$calls): void {
            $calls++;

            if ($calls === 2) {
                throw new RuntimeException('Falha induzida no meio da gravação.');
            }
        });

        try {
            $this->asUser($fixture['token'])
                ->putJson("/api/v1/production-models/{$model['model_id']}/revisions/{$model['revision_id']}", [
                    'base_quantity' => 2000,
                    'base_unit' => 'unit',
                    'notes' => 'Conteúdo que não deve sobreviver.',
                    'stages' => [
                        $this->modelStage($fixture, ['label' => 'Nova etapa 1']),
                        $this->modelStage($fixture, [
                            'label' => 'Nova etapa 2',
                            'productive_operation_id' => $fixture['operation2']->id,
                        ]),
                    ],
                    'variables' => [],
                ])
                ->assertStatus(500);
        } finally {
            Event::forget($event);
        }

        $this->assertSame(2, $calls, 'As duas etapas deveriam ter sido criadas antes da falha.');
        $this->assertSame($before, DB::table('production_model_stages')
            ->where('production_model_revision_id', $model['revision_id'])
            ->orderBy('sequence')
            ->pluck('id')
            ->all());
        $this->assertSame('1000.0000', (string) DB::table('production_model_revisions')
            ->where('id', $model['revision_id'])->value('base_quantity'));
        $this->assertSame(1, DB::table('production_model_variables')
            ->where('production_model_revision_id', $model['revision_id'])->count());
        $this->assertSame(1, DB::table('production_model_stage_resources')
            ->where('production_model_stage_id', $before[0])->count());
    }


    /**
     * `T-F1-21` — `/permissions` reflete as habilidades do perfil e a ausência
     * de `delete` bloqueia só a exclusão (`E-03`: mesmo slug das fichas).
     */
    public function test_permissions_reflect_group_abilities(): void
    {
        $fixture = $this->createFixture();

        $this->asUser($fixture['token'])
            ->getJson('/api/v1/production-models/permissions')
            ->assertOk()
            ->assertJsonPath('data.view', true)
            ->assertJsonPath('data.create', true)
            ->assertJsonPath('data.update', true)
            ->assertJsonPath('data.delete', true);

        $noDelete = $this->createFixture('Perfil sem exclusão', [
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
            'can_delete' => false,
        ]);

        $this->asUser($noDelete['token'])
            ->getJson('/api/v1/production-models/permissions')
            ->assertOk()
            ->assertJsonPath('data.view', true)
            ->assertJsonPath('data.create', true)
            ->assertJsonPath('data.update', true)
            ->assertJsonPath('data.delete', false);

        $model = $this->createModel($noDelete);

        $this->asUser($noDelete['token'])
            ->deleteJson("/api/v1/production-models/{$model['model_id']}")
            ->assertForbidden();

        $this->assertDatabaseHas('production_models', ['id' => $model['model_id']]);

        // As demais habilidades seguem liberadas.
        $this->asUser($noDelete['token'])
            ->putJson("/api/v1/production-models/{$model['model_id']}", array_merge(
                $this->modelHeaderPayload($noDelete),
                ['name' => 'Modelo renomeado']
            ))
            ->assertOk()
            ->assertJsonPath('data.name', 'Modelo renomeado');
    }


    /**
     * `HOM-01` — `GET /options` (§5.5; linha 867 do R1): envelope
     * `{data:[{id,code,name,status,revision_id,revision_number,application_scope}]}`,
     * alimentado **só** por modelo com publicação e escopado pela empresa.
     *
     * A publicação é da F2 — que não existe nesta fase —, então o estado
     * publicado é semeado por `UPDATE` direto, exatamente como no `T-F1-15`.
     * Nada de endpoint, regra de publicação ou coluna nova: é cobertura de um
     * contrato já existente, não funcionalidade.
     */
    public function test_options_lists_only_published_models_with_contract_envelope(): void
    {
        $owner = $this->createFixture('Empresa com modelos publicados');
        $intruder = $this->createFixture('Empresa com modelo publicado próprio');

        $publicadoAlfa = $this->createModelWithHeader($owner, 'MOD-OPT-001', 'Modelo publicado alfa');
        $publicadoBeta = $this->createModelWithHeader($owner, 'MOD-OPT-002', 'Modelo publicado beta');
        $this->createModelWithHeader($owner, 'MOD-OPT-003', 'Modelo ainda em rascunho');

        $this->publishModelFixture($publicadoAlfa);
        $this->publishModelFixture($publicadoBeta);

        $foreign = $this->createModelWithHeader($intruder, 'MOD-OPT-EXT-001', 'Modelo de outra empresa');
        $this->publishModelFixture($foreign);

        $response = $this->asUser($owner['token'])
            ->getJson('/api/v1/production-models/options')
            ->assertOk();

        // Envelope do contrato: só `data` — sem `message`, `meta` ou `errors`.
        $this->assertSame(['data'], array_keys((array) $response->json()));

        $options = (array) $response->json('data');

        // Só os dois publicados da empresa: o rascunho e o modelo estrangeiro
        // não aparecem, e a ordem é a do serviço (nome, depois código).
        $this->assertCount(2, $options);
        $this->assertSame(['MOD-OPT-001', 'MOD-OPT-002'], array_column($options, 'code'));
        $this->assertNotContains('MOD-OPT-003', array_column($options, 'code'));
        $this->assertNotContains('MOD-OPT-EXT-001', array_column($options, 'code'));

        // Campos exatos do item (§5.5): nem a mais, nem a menos.
        $this->assertSame(
            ['id', 'code', 'name', 'status', 'revision_id', 'revision_number', 'application_scope'],
            array_keys($options[0])
        );

        $this->assertSame([
            'id' => $publicadoAlfa['model_id'],
            'code' => 'MOD-OPT-001',
            'name' => 'Modelo publicado alfa',
            'status' => 'published',
            'revision_id' => $publicadoAlfa['revision_id'],
            'revision_number' => 1,
            'application_scope' => 'Placas ACM sob medida',
        ], $options[0]);

        // Isolamento no sentido inverso: a outra empresa vê só o próprio.
        $foreignOptions = (array) $this->asUser($intruder['token'])
            ->getJson('/api/v1/production-models/options')
            ->assertOk()
            ->json('data');

        $this->assertSame(['MOD-OPT-EXT-001'], array_column($foreignOptions, 'code'));
    }

    /**
     * `HOM-01` — `GET /options` exige a habilidade **`view`** de
     * `productive.technical_sheets` (`E-03`): perfil sem leitura recebe `403`
     * sem dados; perfil de leitura recebe `200` com lista vazia.
     */
    public function test_options_requires_view_permission(): void
    {
        $blind = $this->createFixture('Perfil sem leitura de modelos', ['can_create' => true]);

        $forbidden = $this->asUser($blind['token'])
            ->getJson('/api/v1/production-models/options')
            ->assertForbidden();

        $this->assertArrayNotHasKey('data', (array) $forbidden->json());

        $reader = $this->createFixture('Perfil somente leitura', ['can_view' => true]);

        $this->asUser($reader['token'])
            ->getJson('/api/v1/production-models/options')
            ->assertOk()
            ->assertJsonPath('data', []);
    }


    /**
     * Empresa + perfil + usuário + token de login real, com o módulo das fichas
     * técnicas concedido — modelo de fixture de `TechnicalSheetsModuleTest`.
     *
     * @param  array<string, bool>  $permissions  vazio = todas as habilidades
     * @return array<string, mixed>
     */
    private function createFixture(string $label = 'Modelos produtivos', array $permissions = []): array
    {
        $permissions = $permissions === []
            ? ['can_view' => true, 'can_create' => true, 'can_update' => true, 'can_delete' => true]
            : $permissions;

        $company = $this->createCompany($label);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Engenharia ' . uniqid(),
            'is_active' => true,
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Usuário de modelos produtivos',
            'email' => 'modelos-' . uniqid() . '@example.com',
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
            'can_view' => (bool) ($permissions['can_view'] ?? false),
            'can_create' => (bool) ($permissions['can_create'] ?? false),
            'can_update' => (bool) ($permissions['can_update'] ?? false),
            'can_delete' => (bool) ($permissions['can_delete'] ?? false),
        ]);

        $process = ProductiveProcess::create([
            'company_id' => $company->id,
            'code' => 'PROC-MOD',
            'name' => 'Processo de comunicação visual',
            'description' => 'Processo criado pela suíte de modelos produtivos.',
            'sequence' => 1,
            'status' => ProductiveProcess::STATUS_ACTIVE,
        ]);

        $operation = ProductiveOperation::create([
            'company_id' => $company->id,
            'productive_process_id' => $process->id,
            'code' => 'IMPR-MOD',
            'name' => 'Impressão de comunicação visual',
            'description' => 'Operação criada pela suíte de modelos produtivos.',
            'sequence' => 1,
            'setup_time_minutes' => 10,
            'run_time_minutes' => 1.5,
            'status' => ProductiveOperation::STATUS_ACTIVE,
        ]);

        $operation2 = ProductiveOperation::create([
            'company_id' => $company->id,
            'productive_process_id' => $process->id,
            'code' => 'ACAB-MOD',
            'name' => 'Acabamento de comunicação visual',
            'description' => 'Segunda operação, usada para provar falha no meio da escrita.',
            'sequence' => 2,
            'setup_time_minutes' => 5,
            'run_time_minutes' => 0.25,
            'status' => ProductiveOperation::STATUS_ACTIVE,
        ]);

        $resource = ProductiveResource::create([
            'company_id' => $company->id,
            'code' => 'REC-MOD',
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

        $material = $this->createMaterial($company);
        $item = $this->createCatalogItem($company);
        $attribute = $this->createItemAttribute($item);

        return [
            'user' => $user,
            'company' => $company,
            'token' => $this->login($user, $company),
            'process' => $process,
            'operation' => $operation,
            'operation2' => $operation2,
            'resource' => $resource,
            'material' => $material,
            'item' => $item,
            'attribute_id' => $attribute->id,
        ];
    }

    /**
     * Garante a funcionalidade `productive.technical_sheets` sem depender do
     * provisionamento completo do núcleo (`E-03`).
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


    private function createMaterial(Company $company): Material
    {
        $category = MaterialCategory::query()->firstOrCreate(
            ['company_id' => $company->id, 'name' => 'Categoria de testes'],
            ['status' => MaterialCategory::STATUS_ACTIVE]
        );

        return Material::create([
            'company_id' => $company->id,
            'material_category_id' => $category->id,
            'code' => 'MAT-MOD',
            'name' => 'Chapa ACM',
            'type' => Material::TYPE_PAPER,
            'unit' => Material::UNIT_SHEET,
            'reference_cost' => 85.5,
            'cost_updated_at' => '2026-10-01',
            'status' => Material::STATUS_ACTIVE,
        ]);
    }

    private function createCatalogItem(Company $company): CatalogItem
    {
        $category = CatalogCategory::create([
            'company_id' => $company->id,
            'name' => 'Impressos ' . uniqid(),
            'description' => 'Categoria criada pela suíte de modelos produtivos.',
            'status' => 'active',
        ]);

        return CatalogItem::create([
            'company_id' => $company->id,
            'catalog_category_id' => $category->id,
            'code' => 'PLACA-MOD',
            'name' => 'Placa ACM personalizada',
            'description' => 'Item usado na promoção de modelos produtivos.',
            'modality' => CatalogItem::MODALITY_CUSTOMIZABLE,
            'unit' => CatalogItem::UNIT_THOUSAND,
            'status' => CatalogItem::STATUS_ACTIVE,
        ]);
    }

    /**
     * Atributo de item com opção, para provar `C-12` na promoção (`T-F1-09`).
     */
    private function createItemAttribute(CatalogItem $item): CatalogItemAttribute
    {
        $attribute = CatalogItemAttribute::create([
            'company_id' => $item->company_id,
            'catalog_item_id' => $item->id,
            'name' => 'Dimensão',
            'is_required' => true,
            'value_type' => CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT,
            'position' => 1,
        ]);

        CatalogAttributeOption::create([
            'company_id' => $item->company_id,
            'catalog_item_attribute_id' => $attribute->id,
            'value' => 'A3',
            'position' => 1,
        ]);

        return $attribute;
    }

    /**
     * `POST /production-models` — cabeçalho + `revision` com conteúdo completo.
     *
     * @param  array<string, mixed>  $fixture
     * @return array<string, mixed>
     */
    private function modelPayload(array $fixture): array
    {
        return [
            'code' => 'MOD-ACM-001',
            'name' => 'Modelo de placa ACM',
            'productive_process_id' => $fixture['process']->id,
            'application_scope' => 'Placas ACM sob medida',
            'revision' => $this->contentPayload($fixture),
        ];
    }

    /**
     * `PUT /production-models/{id}` — só o cabeçalho.
     *
     * @param  array<string, mixed>  $fixture
     * @return array<string, mixed>
     */
    private function modelHeaderPayload(array $fixture): array
    {
        return [
            'code' => 'MOD-ACM-001',
            'name' => 'Modelo de placa ACM',
            'productive_process_id' => $fixture['process']->id,
            'application_scope' => 'Placas ACM sob medida',
        ];
    }

    /**
     * Conteúdo da revisão: uma etapa com preparação cobrada, recurso principal
     * e material, mais uma variável manual.
     *
     * @param  array<string, mixed>  $fixture
     * @return array<string, mixed>
     */
    private function contentPayload(array $fixture): array
    {
        return [
            'base_quantity' => 1000,
            'base_unit' => 'thousand',
            'notes' => 'Revisão de trabalho criada pela suíte de modelos produtivos.',
            'stages' => [$this->modelStage($fixture)],
            'variables' => [[
                'name' => 'Material do cliente',
                'value_type' => 'text',
                'suggested_value' => 'Chapa ACM',
                'position' => 0,
            ]],
        ];
    }


    /**
     * Etapa do modelo com o mínimo que o contrato exige (§5.5.1): modalidade que
     * cobra custo declarado, recurso principal e material com unidade da base.
     *
     * @param  array<string, mixed>  $fixture
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function modelStage(array $fixture, array $overrides = []): array
    {
        $stage = [
            'productive_operation_id' => $fixture['operation']->id,
            'label' => 'Impressão',
            'setup_time_minutes' => 15,
            'setup_cost' => 20,
            'setup_cost_mode' => 'stage',
            'run_time_minutes' => 0.5,
            'is_parallelizable' => false,
            'is_outsourced' => false,
            'notes' => 'Etapa criada pela suíte de modelos produtivos.',
            'resources' => [[
                'productive_resource_id' => $fixture['resource']->id,
                'quantity' => 1,
                'is_primary' => true,
            ]],
            'materials' => [[
                'material_id' => $fixture['material']->id,
                'consumption_mode' => 'per_unit',
                'quantity' => 1.5,
                'unit' => 'sheet',
                'waste_percent' => 0,
                'notes' => 'Consumo por unidade.',
            ]],
        ];

        return array_merge($stage, $overrides);
    }

    /**
     * Cria o modelo pelo caminho de produto e devolve os ids usados nas asserções.
     *
     * @param  array<string, mixed>  $fixture
     * @return array<string, int>
     */
    private function createModel(array $fixture): array
    {
        $response = $this->asUser($fixture['token'])
            ->postJson('/api/v1/production-models', $this->modelPayload($fixture))
            ->assertCreated();

        return [
            'model_id' => (int) $response->json('data.id'),
            'revision_id' => (int) $response->json('data.revisions.0.id'),
            'stage_id' => (int) $response->json('data.revisions.0.stages.0.id'),
        ];
    }

    /**
     * Cria um modelo com código/nome próprios — a `createModel` usa um código
     * fixo e `(company_id, code)` é único.
     *
     * @param  array<string, mixed>  $fixture
     * @return array<string, int>
     */
    private function createModelWithHeader(array $fixture, string $code, string $name): array
    {
        $payload = array_merge($this->modelPayload($fixture), [
            'code' => $code,
            'name' => $name,
        ]);

        $response = $this->asUser($fixture['token'])
            ->postJson('/api/v1/production-models', $payload)
            ->assertCreated();

        return [
            'model_id' => (int) $response->json('data.id'),
            'revision_id' => (int) $response->json('data.revisions.0.id'),
        ];
    }

    /**
     * Semeia o estado publicado de um modelo — a publicação é da F2, então o
     * fixture escreve o que a F2 escreveria: o modelo aponta para a revisão e a
     * revisão ocupa a vaga `published_guard` (`draft_guard` liberado).
     *
     * @param  array<string, int>  $model
     */
    private function publishModelFixture(array $model): void
    {
        DB::table('production_models')->where('id', $model['model_id'])->update([
            'status' => 'published',
            'published_revision_id' => $model['revision_id'],
        ]);

        DB::table('production_model_revisions')->where('id', $model['revision_id'])->update([
            'status' => 'published',
            'draft_guard' => null,
            'published_guard' => 1,
        ]);
    }


    /**
     * Payload de ficha (§5.3): versão 1 com uma etapa apta a ativação — recurso
     * principal, preparação declarada e sem material para não gerar `blockers`.
     *
     * @param  array<string, mixed>  $fixture
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function sheetPayload(array $fixture, array $overrides = []): array
    {
        $payload = [
            'catalog_item_id' => $fixture['item']->id,
            'code' => 'FT-ACM-001',
            'name' => 'Ficha técnica da placa ACM',
            'notes' => 'Roteiro usado na promoção de modelos produtivos.',
            'version' => [
                'base_quantity' => 1000,
                'base_unit' => 'thousand',
                'effective_from' => '2026-10-21',
                'notes' => 'Versão inicial.',
                'stages' => [$this->sheetStage($fixture, 1)],
                'variables' => [[
                    'name' => 'Material do cliente',
                    'source' => 'manual',
                    'value_type' => 'text',
                    'value' => 'Chapa ACM',
                    'position' => 0,
                ]],
            ],
        ];

        if (isset($overrides['version']) && is_array($overrides['version'])) {
            $payload['version'] = array_merge($payload['version'], $overrides['version']);
            unset($overrides['version']);
        }

        return array_merge($payload, $overrides);
    }

    /**
     * Etapa de ficha — mesma forma da etapa do modelo, com `sequence` explícita.
     *
     * @param  array<string, mixed>  $fixture
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function sheetStage(array $fixture, int $sequence, array $overrides = []): array
    {
        $stage = [
            'sequence' => $sequence,
            'productive_operation_id' => $fixture['operation']->id,
            'label' => 'Etapa ' . $sequence,
            'setup_time_minutes' => 15,
            'setup_cost' => 20,
            'setup_cost_mode' => 'stage',
            'run_time_minutes' => 0.5,
            'resources' => [[
                'productive_resource_id' => $fixture['resource']->id,
                'quantity' => 1,
                'is_primary' => true,
            ]],
            'materials' => [],
        ];

        return array_merge($stage, $overrides);
    }



    /**
     * Ficha com a versão 1 ativa — a origem real da promoção (§5.4).
     *
     * @param  array<string, mixed>  $fixture
     * @param  array<string, mixed>  $versionOverrides
     * @return array<string, int>
     */
    private function createActiveSheet(array $fixture, array $versionOverrides = []): array
    {
        $sheet = $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', $this->sheetPayload($fixture, ['version' => $versionOverrides]))
            ->assertCreated();

        $sheetId = (int) $sheet->json('data.id');
        $versionId = (int) $sheet->json('data.current_version.id');

        $this->asUser($fixture['token'])
            ->patchJson("/api/v1/technical-sheets/{$sheetId}/versions/{$versionId}/status", ['status' => 'active'])
            ->assertOk();

        return ['sheet_id' => $sheetId, 'version_id' => $versionId];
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
