<?php

namespace App\Modules\Commercial\Support\Pricing;

use App\Modules\TechnicalSheets\Support\BcMath;
use InvalidArgumentException;

/**
 * Mecânica **fixa** da precificação (SPEC GRAF-COM-B1-ARQ-02 §4.12.2,
 * `D-F6-02`, homologada em 11-nov-2026).
 *
 * Esta classe existe para que a régua da conta seja **uma só** e para que
 * `PricingService` possa não conter nenhum literal de negócio (`T-PZ-04`).
 * Nada aqui é parâmetro: não há campo de arredondamento na política (§9.7) nem
 * argumento no serviço. Mudar `HALF_UP`/2 exige **decisão contratual nova**
 * (`D-F6-02`, STOP 18), e é por isso que o modo e a escala entram no
 * `price_hash` (§6.3.2): se um dia mudarem, o hash antigo não colide com o novo.
 *
 * ## Fórmula (§4.12.2)
 *
 * ```text
 * total_price = HALF_UP(snapshot.result.totals.total × (1 + markup_efetivo / 100), 2)
 * ```
 *
 * ## Precisão — por que 6 na conta e 12 no produto
 *
 * O contrato fixa a **precisão de trabalho em 6 casas**: `(1 + markup/100)` é
 * calculado em `WORK_SCALE`. O **produto**, porém, é feito em `PRODUCT_SCALE`
 * (12) porque `totals.total` tem 4 casas e o fator tem 6: o produto tem no
 * máximo **10** casas decimais, então em 12 ele é **exato** e a truncagem do
 * `bcmul` não tem como empurrar uma borda `…0049999` para fora da metade do
 * centavo. Arredondar o produto antes de 10 casas reintroduziria o duplo
 * arredondamento que `T-PZ-06` proíbe.
 *
 * ## `unit_price` e `commercial_unit_price` são informativos
 *
 * Derivados do total **já arredondado**, em 6 casas, e **nunca** realimentam o
 * total: se recomputassem, um centavo de arredondamento viraria divergência de
 * total em item de preço baixo.
 */
final class PricingMechanism
{
    /** Versão do algoritmo dos hashes de preço (§6.3.2). */
    public const HASH_VERSION = 1;

    /** Modo de arredondamento do `total_price` — único e documentado. */
    public const ROUNDING_MODE = 'half_up';

    /** Escala do `total_price` (`decimal(12,2)` — §9.7). */
    public const ROUNDING_SCALE = 2;

    /** Precisão de trabalho de `(1 + markup/100)` (§4.12.2). */
    public const WORK_SCALE = 6;

    /**
     * Escala do produto e das divisões intermediárias.
     *
     * 12 ≥ 4 (`totals.total`) + 6 (fator): o produto é **exato** nessa escala,
     * logo não há truncagem capaz de mover a metade do centavo.
     */
    public const PRODUCT_SCALE = 12;

    /** Escala do markup declarado (`decimal(9,4)` — §9.7). */
    public const MARKUP_SCALE = 4;

    /** Escala informativa de `unit_price`/`commercial_unit_price` (§9.7). */
    public const UNIT_PRICE_SCALE = 6;

    /** Moeda — enquanto o produto for de uma só, e por isso entra no hash. */
    public const CURRENCY = 'BRL';

    /** Markup aplicado veio de `default_markup_percent` (§4.12.2). */
    public const SOURCE_POLICY_DEFAULT = 'policy_default';

    /** Markup aplicado veio de `pricing_policy_item_markups` (§4.12.2). */
    public const SOURCE_ITEM_OVERRIDE = 'item_override';

    /**
     * `(1 + markup / 100)` na precisão de trabalho — sem arredondamento.
     *
     * @throws InvalidArgumentException quando o markup não é decimal
     */
    public static function markupFactor(string $markupPercent): string
    {
        self::assertDecimal($markupPercent, 'markup');

        return bcadd('1', bcdiv($markupPercent, '100', self::WORK_SCALE), self::WORK_SCALE);
    }

    /**
     * `total_price` — o **único** arredondamento da conta (§4.12.2).
     *
     * @param  string  $costTotal  `snapshot.result.totals.total` (string decimal)
     *
     * @throws InvalidArgumentException quando um dos valores não é decimal
     */
    public static function totalPrice(string $costTotal, string $markupPercent): string
    {
        self::assertDecimal($costTotal, 'cost total');

        $product = bcmul($costTotal, self::markupFactor($markupPercent), self::PRODUCT_SCALE);

        return BcMath::round($product, self::ROUNDING_SCALE);
    }

    /**
     * `unit_price` = `total_price / quantidade base`, informativo em 6 casas.
     *
     * A quantidade é a **da unidade base** congelada no snapshot de custo
     * (`snapshot.quantity` = `result.quantity`, a mesma que o `cost_hash`
     * cobriu) — **não** `result.base_quantity`, que é o **lote** da ficha, e
     * **não** `result.commercial_quantity` (`Q ÷ f_c`). Trocar as três é a
     * errata `P-B1-21`/`ACH-01`: com fator milheiro o erro é 1.000×, silencioso.
     *
     * @throws InvalidArgumentException quando a quantidade não é positiva
     */
    public static function unitPrice(string $totalPrice, string $baseQuantity): string
    {
        self::assertPositive($baseQuantity, 'base quantity');

        return BcMath::round(
            bcdiv($totalPrice, $baseQuantity, self::PRODUCT_SCALE),
            self::UNIT_PRICE_SCALE
        );
    }

    /**
     * `commercial_unit_price` = `total_price / (quantidade base / fator comercial)`.
     *
     * `null` quando o item não tem fator comercial (unidade comercial = unidade
     * base), porque aí não existe preço "por milheiro" a informar.
     *
     * @throws InvalidArgumentException quando quantidade ou fator não são positivos
     */
    public static function commercialUnitPrice(
        string $totalPrice,
        string $baseQuantity,
        ?string $commercialFactor
    ): ?string {
        if ($commercialFactor === null) {
            return null;
        }

        self::assertPositive($commercialFactor, 'commercial factor');

        $commercialQuantity = bcdiv($baseQuantity, $commercialFactor, self::PRODUCT_SCALE);

        return BcMath::round(
            bcdiv($totalPrice, $commercialQuantity, self::PRODUCT_SCALE),
            self::UNIT_PRICE_SCALE
        );
    }

    /**
     * Valor decimal já na escala da coluna de destino (formata zeros à direita).
     *
     * `bcmul($valor, '1', $escala)` arredonda como o MySQL faria no `INSERT` —
     * e por ser a **mesma** forma usada em todos os passos, o que o `price_hash`
     * hasheia é exatamente o que o banco guarda (§6.3.2).
     */
    public static function scale(string $value, int $scale): string
    {
        return bcmul($value, '1', $scale);
    }

    /** A string é um decimal simples (aceita sinal, exige ao menos um dígito). */
    public static function isDecimal(string $value): bool
    {
        return preg_match('/^-?\d+(\.\d+)?$/', $value) === 1;
    }

    /**
     * @throws InvalidArgumentException
     */
    private static function assertDecimal(string $value, string $label): void
    {
        if (! self::isDecimal($value)) {
            throw new InvalidArgumentException("Valor decimal inválido em {$label}: {$value}.");
        }
    }

    /**
     * @throws InvalidArgumentException
     */
    private static function assertPositive(string $value, string $label): void
    {
        self::assertDecimal($value, $label);

        if (bccomp($value, '0', self::PRODUCT_SCALE) <= 0) {
            throw new InvalidArgumentException("Valor não positivo em {$label}: {$value}.");
        }
    }
}
