<?php

namespace App\Modules\TechnicalSheets\Models;

use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * SPEC GRAF-BASE-04.B §3.5 — etapa do roteiro produtivo da versão.
 *
 * `run_time_minutes` é sempre por 1 unidade-base (R-04); `setup_time_minutes` e
 * `setup_cost` são por lote. `null` (não declarado) é diferente de `0`
 * (declarado) e essa distinção é preservada em todas as camadas.
 *
 * `is_parallelizable` é descritivo e não altera cálculo (I-10). A mesma
 * operação pode aparecer em mais de uma etapa; a unicidade é de `sequence`.
 *
 * `setup_cost_mode` (SPEC GRAF-BASE-04.R13-F1) decide **de onde** sai o custo de
 * preparação do lote. A coluna tem default `'stage'` e modalidade inválida ou
 * ausente é lida como `'stage'` (comportamento histórico do 04.C1), de modo que
 * nenhuma leitura dependa de backfill.
 */
class TechnicalSheetStage extends Model
{
    public const SETUP_COST_MODE_STAGE = 'stage';

    public const SETUP_COST_MODE_RESOURCE = 'resource';

    public const SETUP_COST_MODE_STAGE_PLUS_RESOURCE = 'stage_plus_resource';

    /**
     * Modalidade aplicada quando a etapa não declara uma (legado do 04.C1).
     */
    public const SETUP_COST_MODE_LEGACY = self::SETUP_COST_MODE_STAGE;

    /**
     * @var array<int, string>
     */
    public const SETUP_COST_MODES = [
        self::SETUP_COST_MODE_STAGE,
        self::SETUP_COST_MODE_RESOURCE,
        self::SETUP_COST_MODE_STAGE_PLUS_RESOURCE,
    ];

    /**
     * @var array<string, string>
     */
    public const SETUP_COST_MODE_LABELS = [
        self::SETUP_COST_MODE_STAGE => 'Somente custo da etapa',
        self::SETUP_COST_MODE_RESOURCE => 'Somente custo dos recursos',
        self::SETUP_COST_MODE_STAGE_PLUS_RESOURCE => 'Etapa + recursos',
    ];

    /**
     * Modalidades em que o `setup_cost` declarado na etapa é obrigatório: só
     * elas o transformam em custo cobrado.
     *
     * @var array<int, string>
     */
    public const SETUP_COST_MODES_REQUIRING_DECLARED_COST = [
        self::SETUP_COST_MODE_STAGE,
        self::SETUP_COST_MODE_STAGE_PLUS_RESOURCE,
    ];

    public const OUTSOURCED_BASIS_PER_UNIT = 'per_unit';

    public const OUTSOURCED_BASIS_PER_BATCH = 'per_batch';

    /**
     * @var array<int, string>
     */
    public const OUTSOURCED_BASES = [
        self::OUTSOURCED_BASIS_PER_UNIT,
        self::OUTSOURCED_BASIS_PER_BATCH,
    ];

    /**
     * @var array<string, string>
     */
    public const OUTSOURCED_BASIS_LABELS = [
        self::OUTSOURCED_BASIS_PER_UNIT => 'Por unidade produzida',
        self::OUTSOURCED_BASIS_PER_BATCH => 'Por lote base',
    ];

    protected $fillable = [
        'company_id',
        'technical_sheet_version_id',
        'sequence',
        'productive_operation_id',
        'label',
        'setup_time_minutes',
        'setup_cost',
        'setup_cost_mode',
        'run_time_minutes',
        'is_parallelizable',
        'is_outsourced',
        'outsourced_cost',
        'outsourced_cost_basis',
        'outsourced_supplier_name',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'sequence' => 'integer',
            'setup_time_minutes' => 'decimal:2',
            'setup_cost' => 'decimal:4',
            'run_time_minutes' => 'decimal:4',
            'is_parallelizable' => 'boolean',
            'is_outsourced' => 'boolean',
            'outsourced_cost' => 'decimal:4',
        ];
    }

    public static function outsourcedBasisLabel(?string $basis): ?string
    {
        if ($basis === null) {
            return null;
        }

        return self::OUTSOURCED_BASIS_LABELS[$basis] ?? $basis;
    }

    /**
     * Normaliza a modalidade lida do banco/payload para uma das três válidas.
     *
     * Valor ausente ou desconhecido cai na modalidade legada (`stage`): o motor
     * de custo nunca deve inventar cobrança de recurso para dado que não a
     * declarou (R-16 preservado, nenhum backfill necessário).
     */
    public static function normalizeSetupCostMode(?string $mode): string
    {
        $normalized = is_string($mode) ? trim($mode) : '';

        return in_array($normalized, self::SETUP_COST_MODES, true)
            ? $normalized
            : self::SETUP_COST_MODE_LEGACY;
    }

    public static function setupCostModeLabel(?string $mode): string
    {
        $normalized = self::normalizeSetupCostMode($mode);

        return self::SETUP_COST_MODE_LABELS[$normalized];
    }

    /**
     * Modalidade efetiva da etapa (nunca `null`).
     */
    public function setupCostMode(): string
    {
        return self::normalizeSetupCostMode($this->setup_cost_mode);
    }

    /**
     * A etapa entra no cálculo com o `setup_cost` declarado?
     */
    public function chargesDeclaredSetupCost(): bool
    {
        return in_array($this->setupCostMode(), self::SETUP_COST_MODES_REQUIRING_DECLARED_COST, true);
    }

    /**
     * A etapa entra no cálculo com o custo fixo dos recursos vinculados?
     */
    public function chargesResourceSetupCost(): bool
    {
        return $this->setupCostMode() !== self::SETUP_COST_MODE_STAGE;
    }

    public function version(): BelongsTo
    {
        return $this->belongsTo(TechnicalSheetVersion::class, 'technical_sheet_version_id');
    }

    public function operation(): BelongsTo
    {
        return $this->belongsTo(ProductiveOperation::class, 'productive_operation_id');
    }

    public function resources(): HasMany
    {
        return $this->hasMany(TechnicalSheetStageResource::class)
            ->orderByDesc('is_primary')
            ->orderBy('id');
    }

    public function materials(): HasMany
    {
        return $this->hasMany(TechnicalSheetStageMaterial::class)->orderBy('id');
    }

    public function hasPrimaryResource(): bool
    {
        return $this->resources->contains(fn (TechnicalSheetStageResource $resource) => $resource->is_primary);
    }
}
