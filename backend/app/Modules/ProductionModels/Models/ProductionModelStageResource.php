<?php

namespace App\Modules\ProductionModels\Models;

use App\Modules\ProductiveResources\Models\ProductiveResource;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * SPEC GRAF-FT-MODELO-F1 §3 — recurso exigido pela etapa do modelo.
 *
 * `quantity` é multiplicidade simultânea (máquinas/pessoas), não consumo por
 * unidade, e no máximo um recurso é `is_primary` por etapa — a unicidade é de
 * `(stage, resource)` no banco e a de primário é regra de payload (§5.6).
 */
class ProductionModelStageResource extends Model
{
    protected $fillable = [
        'company_id',
        'production_model_stage_id',
        'productive_resource_id',
        'quantity',
        'is_primary',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'productive_resource_id' => 'integer',
            'quantity' => 'decimal:4',
            'is_primary' => 'boolean',
        ];
    }

    public function stage(): BelongsTo
    {
        return $this->belongsTo(ProductionModelStage::class, 'production_model_stage_id');
    }

    public function resource(): BelongsTo
    {
        return $this->belongsTo(ProductiveResource::class, 'productive_resource_id');
    }
}
