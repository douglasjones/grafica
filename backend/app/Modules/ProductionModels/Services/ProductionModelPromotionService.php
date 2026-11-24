<?php

namespace App\Modules\ProductionModels\Services;

use App\Modules\ProductionModels\Models\ProductionModel;
use App\Modules\ProductionModels\Models\ProductionModelRevision;
use App\Modules\ProductionModels\Models\ProductionModelStage;
use App\Modules\ProductionModels\Models\ProductionModelVariable;
use App\Modules\ProductiveProcesses\Models\ProductiveProcess;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Services\Audit\AuditLogService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * SPEC GRAF-FT-MODELO-F1 §5.4 — promoção de ficha técnica ativa a modelo.
 *
 * É o **caminho de entrada** do recurso: o gerente tem fichas maduras e não
 * vai redigitar o roteiro. A cópia é **campo a campo, sem conversão** (C-02),
 * porque as escalas do modelo são deliberadamente idênticas às da ficha
 * (§5.3); as únicas transformações são as normalizações declaradas:
 *
 * - **C-10** modalidade de preparação normalizada (`null`/fora do vocabulário →
 *   `stage`), nunca copiada bruta;
 * - **C-12** variável de atributo de item vira variável **manual**, com o valor
 *   em `suggested_value` e o vínculo com o atributo descartado;
 * - **C-05** `value` → `suggested_value` (o valor da ficha é sugestão no modelo).
 *
 * **Não copiado nunca:** `commercial_unit_factor`, `effective_from`, `status`,
 * `origin_version_id` (C-07); `outsourced_cost` (C-03);
 * `catalog_item_attribute_id` (C-04); `catalog_item_id` (o modelo não tem item).
 *
 * **Não se exige aptidão** (C-01): uma versão ativa que responde 422 ao `/cost`
 * pode ser promovida — o modelo descreve o roteiro e o custo é do item.
 */
class ProductionModelPromotionService
{
    public function __construct(
        private readonly ProductionModelService $models,
        private readonly AuditLogService $auditLogService,
    ) {
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function promote(int $companyId, array $payload, ?int $userId, Request $request): ProductionModel
    {
        $versionId = (int) $payload['technical_sheet_version_id'];
        $processId = (int) $payload['productive_process_id'];

        // §5.4 #4 — processo informado, **ativo** e da empresa (422, chave do campo).
        $this->assertProcessSelectable($companyId, $processId);

        $model = DB::transaction(function () use ($companyId, $payload, $versionId, $processId, $userId, $request): ProductionModel {
            $version = TechnicalSheetVersion::query()
                ->where('company_id', $companyId)
                ->lockForUpdate()
                ->find($versionId);

            // §5.4 #1 — versão da empresa e ficha não descartada. A relação
            // `sheet` respeita o soft delete da ficha: ficha descartada ⇒ null ⇒ 404.
            if ($version === null || $version->sheet === null) {
                abort(404, 'Versão de ficha técnica não encontrada.');
            }

            // §5.4 #2 — só versão `active` serve de modelo (409).
            if (!$version->isActive()) {
                abort(409, 'Somente versão ativa pode ser promovida a modelo produtivo.');
            }

            $content = $this->copyContent($version);

            $model = ProductionModel::create([
                'company_id' => $companyId,
                'code' => trim((string) $payload['code']),
                'name' => trim((string) $payload['name']),
                'productive_process_id' => $processId,
                'application_scope' => trim((string) $payload['application_scope']),
                'status' => ProductionModel::STATUS_DRAFT,
            ]);

            // Mesmo caminho de escrita do `POST` por payload: sem duplicar o
            // mapeamento de colunas nem a derivação de `sequence`/`position`.
            $revision = $this->models->insertRevision(
                $model,
                1,
                $content,
                (int) $version->technical_sheet_id,
                (int) $version->id
            );

            $summary = [
                'code' => $model->code,
                'name' => $model->name,
                'productive_process_id' => $model->productive_process_id,
                'source_technical_sheet_id' => (int) $version->technical_sheet_id,
                'source_technical_sheet_version_id' => (int) $version->id,
                'revision_id' => $revision->id,
                'stages_count' => count($content['stages']),
                'variables_count' => count($content['variables']),
            ];

            // §"auditoria": a promoção grava **dois** eventos com `entity_id` real.
            $this->auditLogService->log(
                $userId,
                $companyId,
                'production_model.created',
                $request,
                'production_model',
                $model->id,
                null,
                $summary
            );

            $this->auditLogService->log(
                $userId,
                $companyId,
                'production_model_revision.created',
                $request,
                'production_model_revision',
                $revision->id,
                null,
                [
                    'production_model_id' => $model->id,
                    'revision_number' => (int) $revision->revision_number,
                    'status' => ProductionModelRevision::STATUS_DRAFT,
                    'source_technical_sheet_version_id' => (int) $version->id,
                ]
            );

            return $model;
        });

        return $this->models->find($companyId, $model->id);
    }

    /**
     * Cópia determinística do conteúdo da versão (§5.4):
     * etapas por `sequence` → recursos por `id` → materiais por `id` →
     * variáveis por `position`.
     *
     * @return array<string, mixed>
     */
    private function copyContent(TechnicalSheetVersion $version): array
    {
        $stages = [];

        foreach ($version->stages()->with(['resources', 'materials'])->get() as $stage) {
            $resources = [];

            foreach ($stage->resources->sortBy('id') as $resource) {
                $resources[] = [
                    'productive_resource_id' => (int) $resource->productive_resource_id,
                    'quantity' => $resource->quantity,
                    'is_primary' => (bool) $resource->is_primary,
                    'notes' => $resource->notes,
                ];
            }

            $materials = [];

            foreach ($stage->materials->sortBy('id') as $material) {
                $materials[] = [
                    'material_id' => (int) $material->material_id,
                    'consumption_mode' => (string) $material->consumption_mode,
                    'quantity' => $material->quantity,
                    'unit' => (string) $material->unit,
                    'material_unit_factor' => $material->material_unit_factor,
                    'base_unit_factor' => $material->base_unit_factor,
                    'waste_percent' => $material->waste_percent,
                    'notes' => $material->notes,
                ];
            }

            $stages[] = [
                'productive_operation_id' => (int) $stage->productive_operation_id,
                'label' => $stage->label,
                'setup_time_minutes' => $stage->setup_time_minutes,
                'setup_cost' => $stage->setup_cost,
                // C-10: normaliza (`null`/fora do vocabulário → `stage`).
                'setup_cost_mode' => ProductionModelStage::normalizeSetupCostMode($stage->setup_cost_mode),
                'run_time_minutes' => $stage->run_time_minutes,
                'is_parallelizable' => (bool) $stage->is_parallelizable,
                'is_outsourced' => (bool) $stage->is_outsourced,
                'outsourced_cost_basis' => $stage->outsourced_cost_basis,
                'outsourced_supplier_name' => $stage->outsourced_supplier_name,
                'notes' => $stage->notes,
                'resources' => $resources,
                'materials' => $materials,
            ];
        }

        $variables = [];
        $seen = [];

        foreach ($version->variables as $variable) {
            $name = trim((string) $variable->name);

            // `name` é único por revisão no modelo; a ficha não tem essa
            // unicidade, então a primeira ocorrência vence (a ordem é a da
            // `position`, que é a ordem declarada pelo usuário na ficha).
            if ($name === '' || isset($seen[$name])) {
                continue;
            }

            $seen[$name] = true;

            $variables[] = [
                'name' => $name,
                // C-12: `single_select` (só existe com atributo de item) vira
                // `text`; o vínculo com o atributo não é copiado.
                'value_type' => ProductionModelVariable::normalizeValueType($variable->value_type),
                // C-05: o valor da ficha é **sugestão** no modelo.
                'suggested_value' => $variable->value,
                'unit' => $variable->unit,
                'position' => (int) $variable->position,
                'notes' => $variable->notes,
            ];
        }

        return [
            'base_quantity' => $version->base_quantity,
            'base_unit' => (string) $version->base_unit,
            'notes' => $version->notes,
            'stages' => $stages,
            'variables' => $variables,
        ];
    }

    /**
     * §5.4 #4 — processo informado, **ativo** e da empresa.
     */
    private function assertProcessSelectable(int $companyId, int $processId): void
    {
        $process = ProductiveProcess::query()
            ->where('company_id', $companyId)
            ->whereKey($processId)
            ->first();

        if ($process === null) {
            throw ValidationException::withMessages([
                'productive_process_id' => 'O processo produtivo informado não pertence à empresa.',
            ]);
        }

        if (!$process->isActive()) {
            throw ValidationException::withMessages([
                'productive_process_id' => 'O processo produtivo informado está inativo.',
            ]);
        }
    }
}
