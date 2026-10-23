<?php

namespace App\Modules\TechnicalSheets\Models;

use App\Modules\ProductiveResources\Models\ProductiveResource;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * SPEC GRAF-BASE-04.B §3.6 — recurso exigido por uma etapa.
 *
 * `quantity` é multiplicidade simultânea de máquinas/pessoas, não consumo por
 * unidade. No máximo um recurso `is_primary` por etapa (INV-08).
 */
class TechnicalSheetStageResource extends Model
{
    protected $fillable = [
        'company_id',
        'technical_sheet_stage_id',
        'productive_resource_id',
        'quantity',
        'is_primary',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'decimal:4',
            'is_primary' => 'boolean',
        ];
    }

    public function stage(): BelongsTo
    {
        return $this->belongsTo(TechnicalSheetStage::class, 'technical_sheet_stage_id');
    }

    public function resource(): BelongsTo
    {
        return $this->belongsTo(ProductiveResource::class, 'productive_resource_id');
    }
}
