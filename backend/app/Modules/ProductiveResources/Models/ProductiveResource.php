<?php

namespace App\Modules\ProductiveResources\Models;

use App\Modules\Auth\Models\Company;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * SPEC GRAF-BASE-02 §3.2 + SPEC GRAF-BASE-02.1 §3/§4 — recurso produtivo
 * (máquina/equipamento gráfico).
 *
 * O recurso produtivo é o ativo físico que executa uma etapa do processo
 * gráfico (pré-impressão, impressão, corte, acabamento, encadernação...). Cada
 * mudança de `hourly_cost` e/ou `fixed_setup_cost` gera uma linha em
 * `productive_resource_cost_history`, preservando os valores anteriores, os
 * novos valores e o usuário responsável.
 *
 * Representação de capacidade (GRAF-BASE-02.1):
 * - CANÔNICA para novas operações: `nominal_speed` + `speed_unit`;
 * - LEGADA (GRAF-BASE-02), preservada e somente leitura na interface:
 *   `capacity_per_hour` + `capacity_unit`. Continua alimentando o filtro
 *   `capacity_unit` da listagem e os registros já existentes;
 * - quando o cadastro legado usa uma unidade sem equivalência explícita
 *   (`impressions`), `capacity_review_required` fica `true` enquanto não houver
 *   `nominal_speed` e o valor original NÃO é convertido — apenas sinalizado
 *   para revisão humana.
 */
class ProductiveResource extends Model
{
    use SoftDeletes;
    use TracksUserAudit;

    public const STATUS_ACTIVE = 'active';

    public const STATUS_INACTIVE = 'inactive';

    /**
     * @var array<int, string>
     */
    public const STATUSES = [self::STATUS_ACTIVE, self::STATUS_INACTIVE];

    public const TYPE_PREPRESS = 'prepress';

    public const TYPE_DIGITAL_PRINTING = 'digital_printing';

    public const TYPE_OFFSET_PRINTING = 'offset_printing';

    public const TYPE_LARGE_FORMAT = 'large_format';

    public const TYPE_CUTTING = 'cutting';

    public const TYPE_FINISHING = 'finishing';

    public const TYPE_BINDING = 'binding';

    public const TYPE_OTHER = 'other';

    /**
     * @var array<int, string>
     */
    public const TYPES = [
        self::TYPE_PREPRESS,
        self::TYPE_DIGITAL_PRINTING,
        self::TYPE_OFFSET_PRINTING,
        self::TYPE_LARGE_FORMAT,
        self::TYPE_CUTTING,
        self::TYPE_FINISHING,
        self::TYPE_BINDING,
        self::TYPE_OTHER,
    ];

    /**
     * @var array<string, string>
     */
    public const TYPE_LABELS = [
        self::TYPE_PREPRESS => 'Pré-impressão',
        self::TYPE_DIGITAL_PRINTING => 'Impressão digital',
        self::TYPE_OFFSET_PRINTING => 'Impressão offset',
        self::TYPE_LARGE_FORMAT => 'Formato amplo',
        self::TYPE_CUTTING => 'Corte e vinco',
        self::TYPE_FINISHING => 'Acabamento',
        self::TYPE_BINDING => 'Encadernação',
        self::TYPE_OTHER => 'Outro',
    ];

    public const CAPACITY_UNIT_SHEETS = 'sheets';

    public const CAPACITY_UNIT_IMPRESSIONS = 'impressions';

    public const CAPACITY_UNIT_LINEAR_METERS = 'linear_meters';

    public const CAPACITY_UNIT_SQUARE_METERS = 'square_meters';

    public const CAPACITY_UNIT_UNITS = 'units';

    /**
     * @var array<int, string>
     */
    public const CAPACITY_UNITS = [
        self::CAPACITY_UNIT_SHEETS,
        self::CAPACITY_UNIT_IMPRESSIONS,
        self::CAPACITY_UNIT_LINEAR_METERS,
        self::CAPACITY_UNIT_SQUARE_METERS,
        self::CAPACITY_UNIT_UNITS,
    ];

    /**
     * @var array<string, string>
     */
    public const CAPACITY_UNIT_LABELS = [
        self::CAPACITY_UNIT_SHEETS => 'Folhas por hora',
        self::CAPACITY_UNIT_IMPRESSIONS => 'Impressões por hora',
        self::CAPACITY_UNIT_LINEAR_METERS => 'Metros lineares por hora',
        self::CAPACITY_UNIT_SQUARE_METERS => 'Metros quadrados por hora',
        self::CAPACITY_UNIT_UNITS => 'Unidades por hora',
    ];

    /**
     * SPEC GRAF-BASE-02.1 §3 — unidades de velocidade aceitas.
     *
     * São exatamente as unidades de capacidade legadas com equivalência
     * explícita (mesma dimensão, sem fator de conversão). `impressions` fica de
     * fora de propósito: impressões/hora não têm equivalência determinística
     * com folhas/hora e não podem ser convertidas automaticamente.
     *
     * @var array<int, string>
     */
    public const SPEED_UNITS = [
        self::CAPACITY_UNIT_SHEETS,
        self::CAPACITY_UNIT_UNITS,
        self::CAPACITY_UNIT_LINEAR_METERS,
        self::CAPACITY_UNIT_SQUARE_METERS,
    ];

    /**
     * @var array<string, string>
     */
    public const SPEED_UNIT_LABELS = [
        self::CAPACITY_UNIT_SHEETS => 'Folhas por hora',
        self::CAPACITY_UNIT_UNITS => 'Unidades por hora',
        self::CAPACITY_UNIT_LINEAR_METERS => 'Metros lineares por hora',
        self::CAPACITY_UNIT_SQUARE_METERS => 'Metros quadrados por hora',
    ];

    protected $fillable = [
        'company_id',
        'code',
        'name',
        'description',
        'type',
        'manufacturer',
        'model',
        'serial_number',
        'max_width_mm',
        'max_height_mm',
        'capacity_per_hour',
        'capacity_unit',
        'nominal_speed',
        'speed_unit',
        'setup_time_minutes',
        'capacity_review_required',
        'hourly_cost',
        'fixed_setup_cost',
        'cost_updated_at',
        'status',
        'notes',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'max_width_mm' => 'decimal:2',
            'max_height_mm' => 'decimal:2',
            'capacity_per_hour' => 'decimal:2',
            'nominal_speed' => 'decimal:2',
            'setup_time_minutes' => 'decimal:2',
            'capacity_review_required' => 'boolean',
            'hourly_cost' => 'decimal:4',
            'fixed_setup_cost' => 'decimal:4',
            'cost_updated_at' => 'date',
            'deleted_at' => 'datetime',
        ];
    }

    public function scopeForCompany(Builder $query, int $companyId): Builder
    {
        return $query->where('company_id', $companyId);
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function costHistory(): HasMany
    {
        return $this->hasMany(ProductiveResourceCostHistory::class)
            ->orderByDesc('changed_at')
            ->orderByDesc('id');
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }

    /**
     * Indica que o cadastro de capacidade precisa de revisão humana
     * (SPEC GRAF-BASE-02.1 §3): unidade legada sem equivalência explícita com
     * as unidades de velocidade, ou par capacidade/unidade incompleto.
     */
    public function requiresCapacityReview(): bool
    {
        return (bool) $this->capacity_review_required;
    }
}
