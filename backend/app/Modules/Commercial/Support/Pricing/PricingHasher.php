<?php

namespace App\Modules\Commercial\Support\Pricing;

use App\Modules\TechnicalSheets\Support\Cost\CompositionHasher;

/**
 * `policy_hash` e `price_hash` — canonicalização determinística (SPEC
 * GRAF-COM-B1-ARQ-02 §6.3.2, `R7-05`).
 *
 * Mesma disciplina dos hashes de custo (§6.3): `sha256` do **JSON canônico**
 * (`ksort` recursivo, sem espaços, `JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE`,
 * `null` explícito), decimais sempre **string** na escala do domínio, e nenhum
 * campo volátil — nada de `now()`, `calculated_at`, `request_id` ou ordem de
 * consulta. A canonicalização é **a mesma função** que os hashes de custo usam
 * ({@see CompositionHasher::canonicalJson()}): dois canonicalizadores seriam
 * duas verdades sobre "o mesmo conteúdo".
 *
 * ## `policy_hash` — "é a mesma **regra** de preço?"
 *
 * Payload de §6.3.2, sem nenhuma coluna de banco que não seja regra:
 * `hash_version`, `pricing_policy_id`, `policy_version`,
 * `default_markup_percent` (string de 4 casas **ou** `null`) e
 * `item_markups[]` **ordenado por `catalog_item_id`** (ordem de consulta não
 * pode mudar hash). Nome da política e `created_at` ficam **fora**: renomear não
 * muda a regra, e uma versão nova já muda o hash por `policy_version`.
 *
 * ## `price_hash` — "é o mesmo **preço**?"
 *
 * O payload é montado por {@see PriceResult::hashPayload()} (15 campos), porque
 * é o resultado quem sabe o que compôs o número. `unit_price` e
 * `commercial_unit_price` **não** entram: são derivados do total e incluí-los
 * criaria dois hashes para o mesmo preço. `total_price` entra **já arredondado**,
 * e `rounding_mode`/`rounding_scale` entram mesmo sendo fixos, para que uma
 * mudança futura de régua não reutilize hashes antigos.
 */
final class PricingHasher
{
    /** `sha256` hexadecimal — o que `char(64)` guarda (§9.7). */
    public const ALGORITHM = CompositionHasher::ALGORITHM;

    /**
     * `policy_hash` da versão (§6.3.2).
     *
     * @param  array<int, array{catalog_item_id: int|string, markup_percent: string}>  $itemMarkups
     *     linhas da versão em **qualquer** ordem — a ordenação é feita aqui
     */
    public function policyHash(
        int $policyId,
        int $policyVersion,
        ?string $defaultMarkupPercent,
        array $itemMarkups
    ): string {
        $rows = [];

        foreach ($itemMarkups as $row) {
            $rows[] = [
                'catalog_item_id' => (int) $row['catalog_item_id'],
                'markup_percent' => $this->decimal($row['markup_percent'], PricingMechanism::MARKUP_SCALE),
            ];
        }

        usort($rows, static fn (array $left, array $right): int => $left['catalog_item_id'] <=> $right['catalog_item_id']);

        return $this->hash([
            'hash_version' => PricingMechanism::HASH_VERSION,
            'pricing_policy_id' => $policyId,
            'policy_version' => $policyVersion,
            'default_markup_percent' => $defaultMarkupPercent === null
                ? null
                : $this->decimal($defaultMarkupPercent, PricingMechanism::MARKUP_SCALE),
            'item_markups' => $rows,
        ]);
    }

    /**
     * `price_hash` do resultado (§6.3.2) — payload de {@see PriceResult::hashPayload()}.
     *
     * @param  array<string, mixed>  $payload
     */
    public function priceHash(array $payload): string
    {
        return $this->hash($payload);
    }

    /**
     * JSON canônico de qualquer payload (usado também pelos testes de hash).
     *
     * @param  array<mixed>  $payload
     */
    public function canonicalJson(array $payload): string
    {
        return (new CompositionHasher())->canonicalJson($payload);
    }

    /**
     * Decimal como string de escala fixa — nunca `float` (`D-B1-08`).
     *
     * `bcmul($valor, '1', $escala)` formata zeros à direita e arredonda como o
     * `INSERT` na coluna `decimal(…,4)` faria: o hash cobre exatamente o valor
     * que o banco vai guardar.
     */
    private function decimal(string $value, int $scale): string
    {
        return PricingMechanism::scale($value, $scale);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function hash(array $payload): string
    {
        return hash(self::ALGORITHM, $this->canonicalJson($payload));
    }
}
