<?php

namespace App\Modules\ProductiveProcesses\Models;

use App\Modules\ProductiveResources\Models\ProductiveResource;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * SPEC GRAF-BASE-03 §3.4 — recurso produtivo exigido por uma operação.
 *
 * `quantity` indica quantas unidades do recurso a operação exige e
 * `is_primary` destaca o recurso principal (máquina central do acabamento).
 */
class ProductiveOperationResource extends Model
{
    protected $fillable = [
        'company_id',
        'productive_operation_id',
        'productive_resource_id',
        'quantity',
        'is_primary',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'decimal:4',
            'is_primary' => 'boolean',
        ];
    }

    public function operation(): BelongsTo
    {
        return $this->belongsTo(ProductiveOperation::class, 'productive_operation_id');
    }

    public function resource(): BelongsTo
    {
        return $this->belongsTo(ProductiveResource::class, 'productive_resource_id');
    }
}
