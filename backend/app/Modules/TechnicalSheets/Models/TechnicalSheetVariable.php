<?php

namespace App\Modules\TechnicalSheets\Models;

use App\Modules\Commercial\Models\CatalogItemAttribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * SPEC GRAF-BASE-04.B §3.8 — variável descritiva retida pela versão.
 *
 * Variável não altera etapa, material, recurso, tempo ou custo (DA-05): é
 * somente um dado do documento. Quando `source = catalog_attribute`, o
 * atributo precisa pertencer ao mesmo item da ficha e o tipo do valor precisa
 * ser igual ao do atributo; o valor de `single_select` é validado contra as
 * opções já existentes em `catalog_attribute_options`.
 */
class TechnicalSheetVariable extends Model
{
    public const SOURCE_MANUAL = 'manual';

    public const SOURCE_CATALOG_ATTRIBUTE = 'catalog_attribute';

    /**
     * @var array<int, string>
     */
    public const SOURCES = [self::SOURCE_MANUAL, self::SOURCE_CATALOG_ATTRIBUTE];

    /**
     * @var array<string, string>
     */
    public const SOURCE_LABELS = [
        self::SOURCE_MANUAL => 'Manual',
        self::SOURCE_CATALOG_ATTRIBUTE => 'Característica do item',
    ];

    public const VALUE_TYPE_TEXT = 'text';

    public const VALUE_TYPE_NUMBER = 'number';

    public const VALUE_TYPE_BOOLEAN = 'boolean';

    public const VALUE_TYPE_SINGLE_SELECT = 'single_select';

    /**
     * @var array<int, string>
     */
    public const VALUE_TYPES = [
        self::VALUE_TYPE_TEXT,
        self::VALUE_TYPE_NUMBER,
        self::VALUE_TYPE_BOOLEAN,
        self::VALUE_TYPE_SINGLE_SELECT,
    ];

    /**
     * Tipos aceitos por variável manual: não existe lista fechada para validar
     * `single_select` sem atributo (P-B0-04).
     *
     * @var array<int, string>
     */
    public const MANUAL_VALUE_TYPES = [
        self::VALUE_TYPE_TEXT,
        self::VALUE_TYPE_NUMBER,
        self::VALUE_TYPE_BOOLEAN,
    ];

    /**
     * @var array<string, string>
     */
    public const VALUE_TYPE_LABELS = [
        self::VALUE_TYPE_TEXT => 'Texto livre',
        self::VALUE_TYPE_NUMBER => 'Numérico',
        self::VALUE_TYPE_BOOLEAN => 'Sim/Não',
        self::VALUE_TYPE_SINGLE_SELECT => 'Seleção única',
    ];

    protected $fillable = [
        'company_id',
        'technical_sheet_version_id',
        'name',
        'source',
        'catalog_item_attribute_id',
        'value_type',
        'value',
        'unit',
        'position',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'catalog_item_attribute_id' => 'integer',
            'position' => 'integer',
        ];
    }

    public static function sourceLabel(?string $source): string
    {
        return self::SOURCE_LABELS[$source ?? self::SOURCE_MANUAL]
            ?? self::SOURCE_LABELS[self::SOURCE_MANUAL];
    }

    public static function valueTypeLabel(?string $valueType): string
    {
        return self::VALUE_TYPE_LABELS[$valueType ?? self::VALUE_TYPE_TEXT]
            ?? self::VALUE_TYPE_LABELS[self::VALUE_TYPE_TEXT];
    }

    public function version(): BelongsTo
    {
        return $this->belongsTo(TechnicalSheetVersion::class, 'technical_sheet_version_id');
    }

    public function attribute(): BelongsTo
    {
        return $this->belongsTo(CatalogItemAttribute::class, 'catalog_item_attribute_id');
    }
}
