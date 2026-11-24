<?php

namespace App\Modules\ProductionModels\Models;

use App\Modules\Materials\Models\Material;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageMaterial;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * SPEC GRAF-FT-MODELO-F1 §3 — consumo de material por etapa do modelo.
 *
 * A unidade de consumo é congelada no vínculo e os dois fatores são
 * **declarados**: a promoção copia o que a ficha declarou e o `PUT` grava o
 * que veio no payload, sem derivar, sugerir ou arredondar (`C-02`/DA-07).
 *
 * `waste_percent` é armazenado e não aplicado aqui: cálculo é do caminho de
 * custo, não do cadastro (F1 não calcula nada).
 */
class ProductionModelStageMaterial extends Model
{
    public const CONSUMPTION_MODES = TechnicalSheetStageMaterial::CONSUMPTION_MODES;

    protected $fillable = [
        'company_id',
        'production_model_stage_id',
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
            'material_id' => 'integer',
            'quantity' => 'decimal:4',
            'material_unit_factor' => 'decimal:6',
            'base_unit_factor' => 'decimal:6',
            'waste_percent' => 'decimal:2',
        ];
    }

    public function stage(): BelongsTo
    {
        return $this->belongsTo(ProductionModelStage::class, 'production_model_stage_id');
    }

    public function material(): BelongsTo
    {
        return $this->belongsTo(Material::class);
    }
}
