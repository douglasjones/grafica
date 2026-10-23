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
 */
class TechnicalSheetStage extends Model
{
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
