<?php

namespace App\Modules\TechnicalSheets\Presenters;

use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Materials\Models\Material;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageMaterial;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageResource;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVariable;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Services\TechnicalSheetReadinessService;
use App\Modules\TechnicalSheets\Support\UnitVocabulary;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * SPEC GRAF-BASE-04.B §5.8 — contrato de resposta da versão da ficha.
 *
 * - decimais viajam como string na escala da coluna, e `null` permanece `null`
 *   (nunca `"0.0000"`), porque "não declarado" e "zero" são diferentes (R-04);
 * - rótulos acompanham o payload; o frontend não duplica dicionário;
 * - `company_id`, `created_by`, `updated_by` e `deleted_at` não são expostos;
 * - `calculation_ready`/`calculation_blockers` são recalculados a cada resposta.
 */
class TechnicalSheetVersionPresenter
{
    public function __construct(private readonly TechnicalSheetReadinessService $readiness)
    {
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(TechnicalSheetVersion $version, CatalogItem $item): array
    {
        $evaluation = $this->readiness->evaluate($version, $item);

        $stages = $version->stages
            ->map(fn (TechnicalSheetStage $stage) => $this->stage($stage))
            ->values()
            ->all();

        $variables = $version->variables
            ->map(fn (TechnicalSheetVariable $variable) => $this->variable($variable))
            ->values()
            ->all();

        return [
            'id' => $version->id,
            'technical_sheet_id' => $version->technical_sheet_id,
            'version' => (int) $version->version,
            'origin_version_id' => $version->origin_version_id !== null
                ? (int) $version->origin_version_id
                : null,
            'status' => $version->status,
            'status_label' => TechnicalSheetVersion::statusLabel($version->status),
            'is_editable' => $version->isEditable(),
            'base_quantity' => $this->decimal($version->base_quantity, 4),
            'base_unit' => $version->base_unit,
            'base_unit_label' => UnitVocabulary::labelOf($version->base_unit),
            'commercial_unit' => $item->unit,
            'commercial_unit_label' => Material::UNIT_LABELS[$item->unit] ?? $item->unit,
            'commercial_unit_factor' => $this->decimal($version->commercial_unit_factor, 6),
            'notes' => $version->notes,
            'effective_from' => $version->effective_from?->format('Y-m-d'),
            'activated_at' => $version->activated_at?->toIso8601String(),
            'inactivated_at' => $version->inactivated_at?->toIso8601String(),
            'calculation_ready' => $evaluation['ready'],
            'calculation_blockers' => $evaluation['blockers'],
            'stages' => $stages,
            'variables' => $variables,
            'stages_count' => count($stages),
            'resources_count' => array_sum(array_map(
                fn (array $stage) => count($stage['resources']),
                $stages
            )),
            'materials_count' => array_sum(array_map(
                fn (array $stage) => count($stage['materials']),
                $stages
            )),
            'variables_count' => count($variables),
            'created_at' => $version->created_at?->toIso8601String(),
            'updated_at' => $version->updated_at?->toIso8601String(),
        ];
    }

    /**
     * `VersionSummary` de §5.8 — histórico e versão corrente da listagem.
     *
     * @return array<string, mixed>
     */
    public function summary(TechnicalSheetVersion $version, CatalogItem $item): array
    {
        $evaluation = $this->readiness->evaluate($version, $item);

        return [
            'id' => $version->id,
            'version' => (int) $version->version,
            'status' => $version->status,
            'status_label' => TechnicalSheetVersion::statusLabel($version->status),
            'origin_version_id' => $version->origin_version_id !== null
                ? (int) $version->origin_version_id
                : null,
            'base_quantity' => $this->decimal($version->base_quantity, 4),
            'base_unit' => $version->base_unit,
            'base_unit_label' => UnitVocabulary::labelOf($version->base_unit),
            'stages_count' => isset($version->stages_count)
                ? (int) $version->stages_count
                : $version->stages->count(),
            'calculation_ready' => $evaluation['ready'],
            'activated_at' => $version->activated_at?->toIso8601String(),
            'inactivated_at' => $version->inactivated_at?->toIso8601String(),
            'created_at' => $version->created_at?->toIso8601String(),
            'created_by_name' => $version->relationLoaded('creator') ? $version->creator?->name : null,
        ];
    }

    /**
     * @param  iterable<int, TechnicalSheetVersion>  $versions
     * @return array<int, array<string, mixed>>
     */
    public function summaries(iterable $versions, CatalogItem $item): array
    {
        $summaries = [];

        foreach ($versions as $version) {
            $summaries[] = $this->summary($version, $item);
        }

        return $summaries;
    }

    /**
     * @return array<string, mixed>
     */
    public function paginated(LengthAwarePaginator $paginator): array
    {
        return [
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function stage(TechnicalSheetStage $stage): array
    {
        return [
            'id' => $stage->id,
            'sequence' => (int) $stage->sequence,
            'label' => $stage->label,
            'productive_operation_id' => $stage->productive_operation_id,
            'operation_code' => $stage->operation?->code,
            'operation_name' => $stage->operation?->name,
            'operation_is_active' => $stage->operation?->isActive() ?? false,
            'setup_time_minutes' => $this->decimal($stage->setup_time_minutes, 2),
            'setup_cost' => $this->decimal($stage->setup_cost, 4),
            // R13-F1 §2: a modalidade viaja sempre resolvida (nunca `null`), com
            // rótulo pronto — o frontend não duplica dicionário (§5.8).
            'setup_cost_mode' => $stage->setupCostMode(),
            'setup_cost_mode_label' => TechnicalSheetStage::setupCostModeLabel($stage->setup_cost_mode),
            'run_time_minutes' => $this->decimal($stage->run_time_minutes, 4),
            'is_outsourced' => (bool) $stage->is_outsourced,
            'is_parallelizable' => (bool) $stage->is_parallelizable,
            'outsourced_supplier_name' => $stage->outsourced_supplier_name,
            'outsourced_cost' => $this->decimal($stage->outsourced_cost, 4),
            'outsourced_cost_basis' => $stage->outsourced_cost_basis,
            'outsourced_cost_basis_label' => TechnicalSheetStage::outsourcedBasisLabel($stage->outsourced_cost_basis),
            'notes' => $stage->notes,
            'resources' => $stage->resources
                ->map(fn (TechnicalSheetStageResource $resource) => $this->stageResource($resource))
                ->values()
                ->all(),
            'materials' => $stage->materials
                ->map(fn (TechnicalSheetStageMaterial $material) => $this->stageMaterial($material))
                ->values()
                ->all(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function stageResource(TechnicalSheetStageResource $link): array
    {
        $resource = $link->resource;

        return [
            'id' => $link->id,
            'productive_resource_id' => $link->productive_resource_id,
            'resource_code' => $resource?->code,
            'resource_name' => $resource?->name,
            'resource_type' => $resource?->type,
            'resource_is_active' => $resource?->isActive() ?? false,
            'quantity' => $this->decimal($link->quantity, 4),
            'is_primary' => (bool) $link->is_primary,
            // R13-F1 §2: o custo fixo de preparação do recurso é a parcela que a
            // modalidade `resource`/`stage_plus_resource` cobra por lote; sem ele
            // exposto a tela não consegue explicar a diferença entre modalidades.
            'fixed_setup_cost' => $this->decimal($resource?->fixed_setup_cost, 4),
            'notes' => $link->notes,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function stageMaterial(TechnicalSheetStageMaterial $link): array
    {
        $material = $link->material;

        return [
            'id' => $link->id,
            'material_id' => $link->material_id,
            'material_code' => $material?->code,
            'material_name' => $material?->name,
            'material_unit' => $material?->unit,
            'material_unit_label' => $material !== null
                ? (Material::UNIT_LABELS[$material->unit] ?? $material->unit)
                : null,
            'material_is_active' => $material !== null && $material->status === $material::STATUS_ACTIVE,
            'consumption_mode' => $link->consumption_mode,
            'consumption_mode_label' => TechnicalSheetStageMaterial::consumptionModeLabel($link->consumption_mode),
            'quantity' => $this->decimal($link->quantity, 4),
            'unit' => $link->unit,
            'unit_label' => UnitVocabulary::labelOf($link->unit),
            'material_unit_factor' => $this->decimal($link->material_unit_factor, 6),
            'base_unit_factor' => $this->decimal($link->base_unit_factor, 6),
            'waste_percent' => $this->decimal($link->waste_percent, 2),
            'notes' => $link->notes,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function variable(TechnicalSheetVariable $variable): array
    {
        $attribute = $variable->attribute;

        return [
            'id' => $variable->id,
            'name' => $variable->name,
            'source' => $variable->source,
            'source_label' => TechnicalSheetVariable::sourceLabel($variable->source),
            'catalog_item_attribute_id' => $variable->catalog_item_attribute_id !== null
                ? (int) $variable->catalog_item_attribute_id
                : null,
            'attribute_name' => $attribute?->name,
            'attribute_value_type' => $attribute?->value_type,
            'value_type' => $variable->value_type,
            'value_type_label' => TechnicalSheetVariable::valueTypeLabel($variable->value_type),
            'value' => $variable->value,
            'unit' => $variable->unit,
            'unit_label' => UnitVocabulary::labelOf($variable->unit),
            'position' => (int) $variable->position,
            'notes' => $variable->notes,
        ];
    }

    private function decimal(mixed $value, int $scale): ?string
    {
        if ($value === null) {
            return null;
        }

        return number_format((float) $value, $scale, '.', '');
    }
}
