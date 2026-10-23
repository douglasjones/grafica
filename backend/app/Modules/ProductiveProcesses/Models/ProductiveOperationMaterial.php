<?php

namespace App\Modules\ProductiveProcesses\Models;

use App\Modules\Materials\Models\Material;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * SPEC GRAF-BASE-03 §3.5 — material consumido por uma operação.
 *
 * `quantity` é o consumo previsto por unidade executada e `unit` congela a
 * unidade de consumo do vínculo (default: unidade do material, copiada pelo
 * serviço). Revisar a unidade do material não altera operações já
 * parametrizadas.
 */
class ProductiveOperationMaterial extends Model
{
    protected $fillable = [
        'company_id',
        'productive_operation_id',
        'material_id',
        'quantity',
        'unit',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'decimal:4',
        ];
    }

    public function operation(): BelongsTo
    {
        return $this->belongsTo(ProductiveOperation::class, 'productive_operation_id');
    }

    public function material(): BelongsTo
    {
        return $this->belongsTo(Material::class);
    }
}
