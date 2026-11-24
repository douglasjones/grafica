<?php

namespace App\Modules\ProductionModels\Models;

use App\Modules\TechnicalSheets\Models\TechnicalSheetVariable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * SPEC GRAF-FT-MODELO-F1 §3 — variável sugerida pelo modelo.
 *
 * Variável aqui é **sugestão**, não valor: `source` é sempre `manual` (`C-12`)
 * e o valor copiado da ficha mora em `suggested_value`. A decisão de qual
 * valor vale fica na ficha/item, com o catálogo (`C-05`), por isso a coluna
 * `catalog_item_attribute_id` não existe neste lado.
 */
class ProductionModelVariable extends Model
{
    public const SOURCE_MANUAL = TechnicalSheetVariable::SOURCE_MANUAL;

    /**
     * Tipos aceitos no modelo: `single_select` não entra, porque a lista de
     * opções pertence ao atributo do item, e o modelo não tem item (`C-04`).
     *
     * @var array<int, string>
     */
    public const VALUE_TYPES = TechnicalSheetVariable::MANUAL_VALUE_TYPES;

    public const VALUE_TYPE_TEXT = TechnicalSheetVariable::VALUE_TYPE_TEXT;

    public const VALUE_TYPE_NUMBER = TechnicalSheetVariable::VALUE_TYPE_NUMBER;

    public const VALUE_TYPE_BOOLEAN = TechnicalSheetVariable::VALUE_TYPE_BOOLEAN;

    /**
     * @var array<string, string>
     */
    public const VALUE_TYPE_LABELS = TechnicalSheetVariable::VALUE_TYPE_LABELS;

    protected $fillable = [
        'company_id',
        'production_model_revision_id',
        'name',
        'source',
        'value_type',
        'suggested_value',
        'unit',
        'position',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'position' => 'integer',
        ];
    }

    /**
     * Normaliza um tipo lido da ficha para o vocabulário do modelo: qualquer
     * coisa fora de texto/numérico/booleano vira texto, e o valor original é
     * preservado em `suggested_value` (`C-12`).
     */
    public static function normalizeValueType(?string $valueType): string
    {
        $normalized = is_string($valueType) ? trim($valueType) : '';

        return in_array($normalized, self::VALUE_TYPES, true)
            ? $normalized
            : self::VALUE_TYPE_TEXT;
    }

    /**
     * Rótulo do tipo, com fallback para texto — o vocabulário da ficha inclui
     * `single_select`, que a F1 **não** aceita; tipo legado aparece como texto
     * e o valor original continua em `suggested_value` (`C-12`).
     */
    public static function valueTypeLabel(?string $valueType): string
    {
        return self::VALUE_TYPE_LABELS[$valueType ?? self::VALUE_TYPE_TEXT]
            ?? self::VALUE_TYPE_LABELS[self::VALUE_TYPE_TEXT];
    }

    public function revision(): BelongsTo
    {
        return $this->belongsTo(ProductionModelRevision::class, 'production_model_revision_id');
    }
}
