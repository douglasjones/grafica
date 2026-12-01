<?php

namespace App\Modules\Commercial\Support\Pricing;

/**
 * Saída de `PricingService::quote()` — o preço **calculado**, nunca a regra
 * (SPEC GRAF-COM-B1-ARQ-02 §4.12.2/§6.3.2).
 *
 * O objeto carrega três coisas de naturezas diferentes, e a separação é
 * deliberada:
 *
 * | Grupo | Campos | Papel |
 * | --- | --- | --- |
 * | **autoritativo** | `totalPrice` (`decimal(12,2)`) | é o preço: já arredondado uma única vez (`HALF_UP`, escala 2) e é o que entra no `price_hash` |
 * | **derivados informativos** | `unitPrice`, `commercialUnitPrice` (6 casas) | calculados **do total já arredondado**; nunca realimentam o total nem entram no hash |
 * | **prova** | `costHash`, `compositionHash`, `policyHash`, `priceHash` | identificam custo, estrutura e regra que produziram o número (§6.3.2) |
 *
 * `baseQuantity` é a quantidade **base** congelada no snapshot de custo
 * (`quote_item_cost_snapshots.quantity`, que é `result.quantity` do motor) —
 * **não** é `result.base_quantity`, que é o **lote** da ficha. Esta é a
 * confusão que `P-B1-21` registra: trocar as duas erra por 1.000× quando o
 * fator comercial é milheiro.
 *
 * Imutável por construção (`readonly`): o preço gravado no snapshot precisa ser
 * exatamente o que foi devolvido, senão a auditoria de B3 não reproduz o valor.
 */
final class PriceResult
{
    /**
     * As **15** chaves do payload canônico de `price_hash` (§6.3.2), na ordem
     * documentada no contrato.
     *
     * @var array<int, string>
     */
    public const HASH_PAYLOAD_KEYS = [
        'hash_version',
        'cost_snapshot_id',
        'cost_hash',
        'composition_hash',
        'pricing_policy_version_id',
        'policy_hash',
        'markup_percent',
        'markup_source',
        'base_quantity',
        'base_unit',
        'commercial_factor',
        'rounding_mode',
        'rounding_scale',
        'total_price',
        'currency',
    ];

    public function __construct(
        public readonly int $costSnapshotId,
        public readonly string $costHash,
        public readonly string $compositionHash,
        public readonly int $pricingPolicyVersionId,
        public readonly string $policyHash,
        public readonly string $priceHash,
        public readonly string $markupPercent,
        public readonly string $markupSource,
        public readonly string $baseQuantity,
        public readonly string $baseUnit,
        public readonly ?string $commercialFactor,
        public readonly string $totalPrice,
        public readonly string $unitPrice,
        public readonly ?string $commercialUnitPrice,
        public readonly string $currency = PricingMechanism::CURRENCY,
        public readonly string $roundingMode = PricingMechanism::ROUNDING_MODE,
        public readonly int $roundingScale = PricingMechanism::ROUNDING_SCALE,
    ) {
    }

    /**
     * Payload canônico do `price_hash` (§6.3.2) — **exatamente** 15 chaves.
     *
     * `unit_price`/`commercial_unit_price` **não** entram (são derivados e
     * criariam dois hashes para o mesmo preço) e `price_hash` também não
     * (um hash não se hasheia).
     *
     * @return array<string, mixed>
     */
    public function hashPayload(): array
    {
        return [
            'hash_version' => PricingMechanism::HASH_VERSION,
            'cost_snapshot_id' => $this->costSnapshotId,
            'cost_hash' => $this->costHash,
            'composition_hash' => $this->compositionHash,
            'pricing_policy_version_id' => $this->pricingPolicyVersionId,
            'policy_hash' => $this->policyHash,
            'markup_percent' => $this->markupPercent,
            'markup_source' => $this->markupSource,
            'base_quantity' => $this->baseQuantity,
            'base_unit' => $this->baseUnit,
            'commercial_factor' => $this->commercialFactor,
            'rounding_mode' => $this->roundingMode,
            'rounding_scale' => $this->roundingScale,
            'total_price' => $this->totalPrice,
            'currency' => $this->currency,
        ];
    }

    /**
     * Forma de apresentação/registro: o payload do hash **mais** o que ficou de
     * fora dele, com os nomes das colunas de `quote_item_price_snapshots`
     * (§9.7). Nenhum campo calculado aqui: é cópia.
     *
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return $this->hashPayload() + [
            'price_hash' => $this->priceHash,
            'unit_price' => $this->unitPrice,
            'commercial_unit_price' => $this->commercialUnitPrice,
        ];
    }
}
