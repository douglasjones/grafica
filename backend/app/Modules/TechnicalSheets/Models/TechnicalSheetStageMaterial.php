<?php

namespace App\Modules\TechnicalSheets\Models;

use App\Modules\Materials\Models\Material;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * SPEC GRAF-BASE-04.B §3.7 — consumo de material por etapa.
 *
 * `unit` é congelada no vínculo; `material_unit_factor` (f_m) converte a
 * unidade de consumo na unidade cadastrada do material e `base_unit_factor`
 * (f_b) declara o rendimento até a unidade de saída. Nenhum fator é derivado,
 * sugerido ou arredondado (DA-07).
 *
 * `waste_percent` é apenas armazenado nesta fase: o cálculo pertence à 04.C.
 */
class TechnicalSheetStageMaterial extends Model
{
    public const CONSUMPTION_MODE_PER_UNIT = 'per_unit';

    public const CONSUMPTION_MODE_PER_BATCH = 'per_batch';

    /**
     * @var array<int, string>
     */
    public const CONSUMPTION_MODES = [
        self::CONSUMPTION_MODE_PER_UNIT,
        self::CONSUMPTION_MODE_PER_BATCH,
    ];

    /**
     * @var array<string, string>
     */
    public const CONSUMPTION_MODE_LABELS = [
        self::CONSUMPTION_MODE_PER_UNIT => 'Por unidade produzida',
        self::CONSUMPTION_MODE_PER_BATCH => 'Por lote base',
    ];

    protected $fillable = [
        'company_id',
        'technical_sheet_stage_id',
        'material_id',
        'consumption_mode',
        'quantity',
        'unit',
        'material_unit_factor',
        'base_unit_factor',
        'waste_percent',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'decimal:4',
            'material_unit_factor' => 'decimal:6',
            'base_unit_factor' => 'decimal:6',
            'waste_percent' => 'decimal:2',
        ];
    }

    public static function consumptionModeLabel(?string $mode): string
    {
        return self::CONSUMPTION_MODE_LABELS[$mode ?? self::CONSUMPTION_MODE_PER_UNIT]
            ?? self::CONSUMPTION_MODE_LABELS[self::CONSUMPTION_MODE_PER_UNIT];
    }

    public function stage(): BelongsTo
    {
        return $this->belongsTo(TechnicalSheetStage::class, 'technical_sheet_stage_id');
    }

    public function material(): BelongsTo
    {
        return $this->belongsTo(Material::class);
    }
}
