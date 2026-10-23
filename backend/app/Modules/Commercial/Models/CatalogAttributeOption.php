<?php

namespace App\Modules\Commercial\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * SPEC GRAF-COM-02 §3.3 — opção pré-definida de uma característica técnica.
 */
class CatalogAttributeOption extends Model
{
    protected $fillable = [
        'company_id',
        'catalog_item_attribute_id',
        'value',
        'position',
    ];

    protected function casts(): array
    {
        return [
            'position' => 'integer',
        ];
    }

    public function attribute(): BelongsTo
    {
        return $this->belongsTo(CatalogItemAttribute::class, 'catalog_item_attribute_id');
    }
}
