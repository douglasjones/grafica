<?php

namespace App\Modules\Commercial\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * SPEC GRAF-COM-02 §3.3 — característica técnica do item de catálogo.
 * SPEC GRAF-COM-02.1 §3 — tipagem do valor aceito pela característica.
 *
 * `is_required` indica que a característica deve ser considerada
 * obrigatoriamente na personalização/negociação do item. `value_type` define o
 * contrato do valor no orçamento e só `single_select` admite opções
 * pré-definidas (`catalog_attribute_options`).
 */
class CatalogItemAttribute extends Model
{
    public const VALUE_TYPE_TEXT = 'text';

    public const VALUE_TYPE_NUMBER = 'number';

    public const VALUE_TYPE_SINGLE_SELECT = 'single_select';

    public const VALUE_TYPE_BOOLEAN = 'boolean';

    /**
     * Tipos de valor aceitos pela característica (`value_type`).
     *
     * @var array<int, string>
     */
    public const VALUE_TYPES = [
        self::VALUE_TYPE_TEXT,
        self::VALUE_TYPE_NUMBER,
        self::VALUE_TYPE_SINGLE_SELECT,
        self::VALUE_TYPE_BOOLEAN,
    ];

    /**
     * @var array<string, string>
     */
    private const VALUE_TYPE_LABELS = [
        self::VALUE_TYPE_TEXT => 'Texto livre',
        self::VALUE_TYPE_NUMBER => 'Numérico',
        self::VALUE_TYPE_SINGLE_SELECT => 'Seleção única',
        self::VALUE_TYPE_BOOLEAN => 'Sim/Não',
    ];

    protected $fillable = [
        'company_id',
        'catalog_item_id',
        'name',
        'is_required',
        'value_type',
        'position',
    ];

    protected function casts(): array
    {
        return [
            'is_required' => 'boolean',
            'position' => 'integer',
        ];
    }

    public static function valueTypeLabel(?string $valueType): string
    {
        return self::VALUE_TYPE_LABELS[$valueType ?? self::VALUE_TYPE_TEXT]
            ?? self::VALUE_TYPE_LABELS[self::VALUE_TYPE_TEXT];
    }

    public function supportsOptions(): bool
    {
        return $this->value_type === self::VALUE_TYPE_SINGLE_SELECT;
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(CatalogItem::class, 'catalog_item_id');
    }

    public function options(): HasMany
    {
        return $this->hasMany(CatalogAttributeOption::class, 'catalog_item_attribute_id')
            ->orderBy('position')
            ->orderBy('id');
    }
}
