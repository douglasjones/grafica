<?php

namespace App\Modules\TechnicalSheets\Support;

/**
 * SPEC GRAF-BASE-04.B §3.9 — vocabulário único de unidades e dimensões.
 *
 * A ficha técnica não reutiliza `CatalogItem::UNITS`, `Material::UNITS` nem
 * `ProductiveResource::CAPACITY_UNITS`: os dois primeiros são subconjuntos e o
 * último descreve velocidade de máquina (plurais), não unidade de consumo ou de
 * saída. A união tipada vive aqui, com dimensão explícita, para que o serviço
 * recuse conversões fisicamente impossíveis sem inventar fatores (DA-07/DA-10).
 *
 * A duplicação em relação às constantes dos outros módulos é intencional e é
 * protegida por teste que exige a presença de todos os valores daqueles
 * vocabulários (CA-27).
 */
class UnitVocabulary
{
    public const DIMENSION_COUNT = 'count';

    public const DIMENSION_MASS = 'mass';

    public const DIMENSION_VOLUME = 'volume';

    public const DIMENSION_LENGTH = 'length';

    public const DIMENSION_AREA = 'area';

    public const DIMENSION_SERVICE = 'service';

    /**
     * Rótulos de exibição — o frontend não duplica dicionário (§5.8, regra 3).
     *
     * @var array<string, string>
     */
    public const LABELS = [
        'unit' => 'Unidade (un)',
        'thousand' => 'Milheiro',
        'sheet' => 'Folha',
        'ream' => 'Resma',
        'kilogram' => 'Quilograma (kg)',
        'gram' => 'Grama (g)',
        'liter' => 'Litro (L)',
        'milliliter' => 'Mililitro (mL)',
        'linear_meter' => 'Metro linear (m)',
        'square_meter' => 'Metro quadrado (m²)',
        'service' => 'Serviço',
    ];

    /**
     * Dimensão física de cada unidade. Só unidades da mesma dimensão podem ser
     * convertidas por fator (R-05).
     *
     * @var array<string, string>
     */
    public const DIMENSIONS = [
        'unit' => self::DIMENSION_COUNT,
        'thousand' => self::DIMENSION_COUNT,
        'sheet' => self::DIMENSION_COUNT,
        'ream' => self::DIMENSION_COUNT,
        'kilogram' => self::DIMENSION_MASS,
        'gram' => self::DIMENSION_MASS,
        'liter' => self::DIMENSION_VOLUME,
        'milliliter' => self::DIMENSION_VOLUME,
        'linear_meter' => self::DIMENSION_LENGTH,
        'square_meter' => self::DIMENSION_AREA,
        'service' => self::DIMENSION_SERVICE,
    ];

    /**
     * @var array<string, string>
     */
    public const DIMENSION_LABELS = [
        self::DIMENSION_COUNT => 'Contagem',
        self::DIMENSION_MASS => 'Massa',
        self::DIMENSION_VOLUME => 'Volume',
        self::DIMENSION_LENGTH => 'Comprimento',
        self::DIMENSION_AREA => 'Área',
        self::DIMENSION_SERVICE => 'Serviço',
    ];

    /**
     * @return array<int, string>
     */
    public static function codes(): array
    {
        return array_keys(self::LABELS);
    }

    public static function labelOf(?string $unit): ?string
    {
        if ($unit === null) {
            return null;
        }

        return self::LABELS[$unit] ?? $unit;
    }

    public static function dimensionOf(?string $unit): ?string
    {
        if ($unit === null) {
            return null;
        }

        return self::DIMENSIONS[$unit] ?? null;
    }

    public static function dimensionLabelOf(?string $unit): ?string
    {
        $dimension = self::dimensionOf($unit);

        return $dimension === null ? null : (self::DIMENSION_LABELS[$dimension] ?? $dimension);
    }

    public static function isValid(?string $unit): bool
    {
        return $unit !== null && isset(self::LABELS[$unit]);
    }

    /**
     * Duas unidades são conversíveis quando ambas são conhecidas e pertencem à
     * mesma dimensão. Dimensão desconhecida nunca é considerada conversível.
     */
    public static function sameDimension(?string $left, ?string $right): bool
    {
        $leftDimension = self::dimensionOf($left);
        $rightDimension = self::dimensionOf($right);

        return $leftDimension !== null && $leftDimension === $rightDimension;
    }

    /**
     * Payload de `GET /options.units` (§5.11).
     *
     * @return array<int, array{code: string, label: string, dimension: string}>
     */
    public static function toOptions(): array
    {
        $options = [];

        foreach (self::LABELS as $code => $label) {
            $options[] = [
                'code' => $code,
                'label' => $label,
                'dimension' => self::DIMENSIONS[$code],
            ];
        }

        return $options;
    }
}
