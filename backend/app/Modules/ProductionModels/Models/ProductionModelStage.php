<?php

namespace App\Modules\ProductionModels\Models;

use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * SPEC GRAF-FT-MODELO-F1 §3 — etapa do roteiro do modelo.
 *
 * Mesma gramática da etapa da ficha (BASE-04.B §3.5): `run_time_minutes` por
 * unidade-base, `setup_time_minutes`/`setup_cost` por lote, `null` diferente de
 * `0`. A diferença é que o modelo **não** guarda `outsourced_cost` (`C-03`):
 * custo é do caminho de custo, e o modelo apenas declara que a etapa é
 * terceirizada, com que base e com quem (`C-11`).
 *
 * A modalidade de preparação reaproveita as constantes e a normalização da
 * ficha por **leitura** (§5.8): duplicar o vocabulário criaria duas verdades
 * para o mesmo campo.
 */
class ProductionModelStage extends Model
{
    public const SETUP_COST_MODE_STAGE = TechnicalSheetStage::SETUP_COST_MODE_STAGE;

    public const SETUP_COST_MODE_RESOURCE = TechnicalSheetStage::SETUP_COST_MODE_RESOURCE;

    public const SETUP_COST_MODE_STAGE_PLUS_RESOURCE = TechnicalSheetStage::SETUP_COST_MODE_STAGE_PLUS_RESOURCE;

    /**
     * @var array<int, string>
     */
    public const SETUP_COST_MODES = TechnicalSheetStage::SETUP_COST_MODES;

    /**
     * @var array<string, string>
     */
    public const SETUP_COST_MODE_LABELS = TechnicalSheetStage::SETUP_COST_MODE_LABELS;

    /**
     * @var array<int, string>
     */
    public const SETUP_COST_MODES_REQUIRING_DECLARED_COST = TechnicalSheetStage::SETUP_COST_MODES_REQUIRING_DECLARED_COST;

    public const OUTSOURCED_BASES = TechnicalSheetStage::OUTSOURCED_BASES;

    protected $fillable = [
        'company_id',
        'production_model_revision_id',
        'sequence',
        'productive_operation_id',
        'label',
        'setup_time_minutes',
        'setup_cost',
        'setup_cost_mode',
        'run_time_minutes',
        'is_parallelizable',
        'is_outsourced',
        'outsourced_cost_basis',
        'outsourced_supplier_name',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'sequence' => 'integer',
            'productive_operation_id' => 'integer',
            'setup_time_minutes' => 'decimal:2',
            'setup_cost' => 'decimal:4',
            'run_time_minutes' => 'decimal:4',
            'is_parallelizable' => 'boolean',
            'is_outsourced' => 'boolean',
        ];
    }

    /**
     * Modalidade efetiva (nunca `null`) — delegada à ficha (`C-10`).
     */
    public function setupCostMode(): string
    {
        return TechnicalSheetStage::normalizeSetupCostMode($this->setup_cost_mode);
    }

    /**
     * Normalização **estática** da modalidade, para a escrita (promoção e
     * `PUT`) usar exatamente a regra de leitura da ficha (`C-10`).
     */
    public static function normalizeSetupCostMode(?string $mode): string
    {
        return TechnicalSheetStage::normalizeSetupCostMode($mode);
    }

    public static function setupCostModeLabel(?string $mode): string
    {
        return TechnicalSheetStage::setupCostModeLabel($mode);
    }

    public function chargesDeclaredSetupCost(): bool
    {
        return in_array($this->setupCostMode(), self::SETUP_COST_MODES_REQUIRING_DECLARED_COST, true);
    }

    public function revision(): BelongsTo
    {
        return $this->belongsTo(ProductionModelRevision::class, 'production_model_revision_id');
    }

    public function operation(): BelongsTo
    {
        return $this->belongsTo(ProductiveOperation::class, 'productive_operation_id');
    }

    public function resources(): HasMany
    {
        return $this->hasMany(ProductionModelStageResource::class)
            ->orderByDesc('is_primary')
            ->orderBy('id');
    }

    public function materials(): HasMany
    {
        return $this->hasMany(ProductionModelStageMaterial::class)->orderBy('id');
    }
}
