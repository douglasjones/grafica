<?php

namespace App\Modules\Commercial\Services;

use App\Modules\Commercial\Models\PricingPolicyItemMarkup;
use App\Modules\Commercial\Models\PricingPolicyVersion;
use App\Modules\Commercial\Models\QuoteItemCostSnapshot;
use App\Modules\Commercial\Support\Pricing\PriceResult;
use App\Modules\Commercial\Support\Pricing\PricingCodes;
use App\Modules\Commercial\Support\Pricing\PricingException;
use App\Modules\Commercial\Support\Pricing\PricingHasher;
use App\Modules\Commercial\Support\Pricing\PricingMechanism;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §4.12 — **motor** de precificação (entregável
 * **F6-A**), `D-F6-01`/`D-F6-02` homologados em 11-nov-2026.
 *
 * O serviço faz **uma** coisa: aplica o markup efetivo ao custo **congelado** e
 * devolve o preço com a prova do que usou. Ele não calcula custo (isso é L3, por
 * `TechnicalSheetCostService`), não relê o motor (§6.1: o snapshot é a verdade),
 * não elege política (§4.12.1: a versão chega **por id**) e não grava nada — quem
 * grava é `QuoteItemPriceSnapshotService`.
 *
 * ## Nenhum número de negócio (DA-03, `T-PZ-04`)
 *
 * Não existe margem, alíquota, piso, percentual de despesa nem markup provisório
 * nesta classe, e **não** existe arredondamento configurável: modo e escala são
 * constantes de {@see PricingMechanism} (HALF_UP, 2 — `D-F6-02`) e a única
 * aritmética é delegada a ele. Todo parâmetro vem da **versão da política**:
 * `default_markup_percent` substituído pela linha de
 * `pricing_policy_item_markups` do item, quando existir.
 *
 * ```text
 * total_price = HALF_UP(snapshot.result.totals.total × (1 + markup_efetivo / 100), 2)
 * ```
 *
 * ## `0.0000` ≠ ausente
 *
 * Override `0.0000` é decisão registrada ("vender pelo custo") e vale; o que cai
 * em `422 pricing.policy_incomplete` é a **ausência** — versão sem
 * `default_markup_percent` **e** sem linha do item. Não existe default de
 * sistema: `null` nunca vira zero (§4.12.2).
 *
 * ## Quantidade: só a do snapshot (`FINAL-01`)
 *
 * `quote()` recebe **dois** argumentos — snapshot e versão. A quantidade base é
 * `quote_item_cost_snapshots.quantity` (a mesma que o `cost_hash` cobriu) e a
 * quantidade comercial é derivada dela e de `result.commercial_unit_factor`.
 * `result.base_quantity` é o **lote** da ficha e **não** entra na conta
 * (`P-B1-21`): trocá-la erra por mil quando o item é vendido por milheiro.
 *
 * ## Sem realimentação (`T-PZ-08`)
 *
 * O preço **não** é lido por regra de custo: nenhuma condição de
 * `item_cost_effect_rules` consulta preço, e criar/versionar política não altera
 * `cost_hash` nem `composition_hash`. A cadeia é de mão única — L3 → snapshot de
 * custo → preço.
 *
 * ## `[F6-A]` Sem superfície HTTP
 *
 * Não há rota nesta fase (`CB1-E12`…`CB1-E16` são **F6-B**). Quem chama é o L2
 * do orçamento (B2) ou o teste; `PricingException` já carrega `status`, `code` e
 * âncora para o controller de F6-B apenas renderizar (§11.5).
 */
final class PricingService
{
    /** Escala da quantidade congelada (`quote_item_cost_snapshots.quantity` — §6.2). */
    private const QUANTITY_SCALE = 4;

    public function __construct(private readonly PricingHasher $hasher)
    {
    }

    /**
     * §4.12 — precifica o custo congelado com a versão de política **explícita**.
     *
     * A assinatura é a do contrato: `(snapshot, policyVersion)`, sem quantidade
     * (`FINAL-01`) e sem "a versão vigente" (§4.12.1).
     *
     * @throws PricingException `policy_not_found` (versão de outra empresa),
     *                          `policy_incomplete` (sem markup),
     *                          `cost_unavailable` (snapshot bloqueado/inconsistente),
     *                          `invalid_result` (invariante interno violado)
     */
    public function quote(QuoteItemCostSnapshot $snapshot, PricingPolicyVersion $policyVersion): PriceResult
    {
        // §8.6: versão de outra empresa é indistinguível de inexistente — e a
        // checagem é aqui também porque `quote()` recebe objetos já carregados.
        if ((int) $policyVersion->company_id !== (int) $snapshot->company_id) {
            throw PricingException::forCode(PricingCodes::POLICY_NOT_FOUND, 'pricing_policy_version_id');
        }

        $cost = $this->costEvidence($snapshot);
        $markup = $this->effectiveMarkup($snapshot, $policyVersion);
        $policyHash = $this->policyHash($policyVersion);

        // `D-F6-02` — o **único** arredondamento da conta acontece aqui dentro.
        $totalPrice = PricingMechanism::totalPrice($cost['total'], $markup['percent']);

        $payload = [
            'hash_version' => PricingMechanism::HASH_VERSION,
            'cost_snapshot_id' => (int) $snapshot->id,
            'cost_hash' => $cost['cost_hash'],
            'composition_hash' => $cost['composition_hash'],
            'pricing_policy_version_id' => (int) $policyVersion->id,
            'policy_hash' => $policyHash,
            'markup_percent' => $markup['percent'],
            'markup_source' => $markup['source'],
            'base_quantity' => $cost['quantity'],
            'base_unit' => $cost['unit'],
            'commercial_factor' => $cost['factor'],
            'rounding_mode' => PricingMechanism::ROUNDING_MODE,
            'rounding_scale' => PricingMechanism::ROUNDING_SCALE,
            'total_price' => $totalPrice,
            'currency' => PricingMechanism::CURRENCY,
        ];

        $result = new PriceResult(
            costSnapshotId: (int) $snapshot->id,
            costHash: $cost['cost_hash'],
            compositionHash: $cost['composition_hash'],
            pricingPolicyVersionId: (int) $policyVersion->id,
            policyHash: $policyHash,
            priceHash: $this->hasher->priceHash($payload),
            markupPercent: $markup['percent'],
            markupSource: $markup['source'],
            baseQuantity: $cost['quantity'],
            baseUnit: $cost['unit'],
            commercialFactor: $cost['factor'],
            totalPrice: $totalPrice,
            // Derivados **do total já arredondado** (§4.12.2), informativos.
            unitPrice: PricingMechanism::unitPrice($totalPrice, $cost['quantity']),
            commercialUnitPrice: PricingMechanism::commercialUnitPrice(
                $totalPrice,
                $cost['quantity'],
                $cost['factor']
            ),
        );

        $this->assertReproducible($result, $payload);

        return $result;
    }

    /**
     * Ponte da superfície de precificação (§5.7, **F6-B**): resolve snapshot e
     * versão **por id**, sempre com `company_id` na consulta (§8.6).
     *
     * `$policyVersionId` nulo **não** faz o serviço procurar política: ele
     * significa "não há versão utilizável para este item" (§11.5) e responde
     * `422 pricing.policy_missing`. Eleger "a mais recente" é proibido por
     * §4.12.1 — precificar com a política de hoje mudaria o preço de um orçamento
     * em andamento sem decisão registrada.
     *
     * @throws PricingException `cost_unavailable` (snapshot ausente para a
     *                          empresa), `policy_missing`, `policy_not_found`
     */
    public function quoteForCompany(int $companyId, int $costSnapshotId, ?int $policyVersionId): PriceResult
    {
        $snapshot = QuoteItemCostSnapshot::query()
            ->forCompany($companyId)
            ->find($costSnapshotId);

        // Snapshot de outra empresa cai aqui: "ausente" é a única leitura que
        // §8.6 permite devolver.
        if ($snapshot === null) {
            throw PricingException::forCode(PricingCodes::COST_UNAVAILABLE, 'cost_snapshot_id');
        }

        if ($policyVersionId === null) {
            throw PricingException::forCode(PricingCodes::POLICY_MISSING, 'pricing_policy_version_id');
        }

        $policyVersion = PricingPolicyVersion::query()
            ->forCompany($companyId)
            ->find($policyVersionId);

        if ($policyVersion === null) {
            throw PricingException::forCode(PricingCodes::POLICY_NOT_FOUND, 'pricing_policy_version_id');
        }

        return $this->quote($snapshot, $policyVersion);
    }

    /**
     * O custo que a conta vai usar, lido **apenas** do snapshot (§6.1).
     *
     * Nada aqui consulta o motor: `totals.total`, a quantidade base, a unidade e
     * o fator comercial vêm do envelope congelado por F5. Snapshot bloqueado por
     * R-16/D-2 tem `result` nulo (NUL-10) e por isso não precifica — os
     * bloqueios do motor são **encaminhados** em `calculation_blockers`, não
     * renomeados (§11.5).
     *
     * @return array{total: string, quantity: string, unit: string, factor: ?string, cost_hash: string, composition_hash: string}
     *
     * @throws PricingException `cost_unavailable` quando o custo não está íntegro
     */
    private function costEvidence(QuoteItemCostSnapshot $snapshot): array
    {
        $result = $snapshot->result;
        $result = is_array($result) ? $result : [];

        $total = $result['totals']['total'] ?? null;
        $unit = $result['base_unit'] ?? null;
        $factor = $result['commercial_unit_factor'] ?? null;
        $costHash = $result['cost_hash'] ?? null;
        $compositionHash = $result['composition_hash'] ?? $snapshot->composition_hash;
        $quantity = is_string($snapshot->quantity) ? $snapshot->quantity : null;

        // Divergência entre a coluna congelada e o envelope é snapshot
        // inconsistente — nunca motivo para recalcular (§6.1).
        $echoed = $result['quantity'] ?? null;

        $broken = $snapshot->id === null
            || $quantity === null
            || ! PricingMechanism::isDecimal($quantity)
            || bccomp($quantity, '0', self::QUANTITY_SCALE) <= 0
            || ! is_string($total)
            || ! PricingMechanism::isDecimal($total)
            || ! is_string($unit)
            || $unit === ''
            || ! is_string($costHash)
            || ! is_string($compositionHash)
            || ($factor !== null && (
                ! is_string($factor)
                || ! PricingMechanism::isDecimal($factor)
                || bccomp($factor, '0', PricingMechanism::PRODUCT_SCALE) <= 0
            ))
            || ($echoed !== null && is_string($echoed) && bccomp($echoed, $quantity, self::QUANTITY_SCALE) !== 0);

        if ($broken) {
            throw $this->costUnavailable($snapshot);
        }

        return [
            'total' => (string) $total,
            'quantity' => (string) $quantity,
            'unit' => (string) $unit,
            'factor' => $factor === null ? null : (string) $factor,
            'cost_hash' => (string) $costHash,
            'composition_hash' => (string) $compositionHash,
        ];
    }

    /**
     * §11.5 — `422 pricing.cost_unavailable`, com os bloqueios do motor no
     * `errors` quando existirem.
     *
     * A mensagem é a do catálogo (nunca a do motor): o `code` do motor continua
     * sendo a resposta dele, e aqui ele é apenas **encaminhado**.
     */
    private function costUnavailable(QuoteItemCostSnapshot $snapshot): PricingException
    {
        $blockers = $snapshot->blockers;
        $messages = [];

        foreach (is_array($blockers) ? $blockers : [] as $blocker) {
            $message = is_array($blocker) ? ($blocker['message'] ?? null) : null;

            if (is_string($message) && $message !== '') {
                $messages[] = $message;
            }
        }

        return PricingException::forCode(
            PricingCodes::COST_UNAVAILABLE,
            'cost_snapshot_id',
            $messages === [] ? [] : ['calculation_blockers' => $messages]
        );
    }

    /**
     * Markup **efetivo** e sua origem (§4.12.2).
     *
     * A linha de `pricing_policy_item_markups` vence o padrão da versão —
     * inclusive quando vale `0.0000`. Sem linha e sem padrão, **não** há preço:
     * `422 pricing.policy_incomplete` com `errors.markup_percent`.
     *
     * @return array{percent: string, source: string}
     *
     * @throws PricingException `policy_incomplete`
     */
    private function effectiveMarkup(QuoteItemCostSnapshot $snapshot, PricingPolicyVersion $policyVersion): array
    {
        $override = PricingPolicyItemMarkup::query()
            ->forCompany((int) $snapshot->company_id)
            ->where('pricing_policy_version_id', (int) $policyVersion->id)
            ->where('catalog_item_id', (int) $snapshot->catalog_item_id)
            ->first();

        if ($override !== null) {
            return [
                'percent' => (string) $override->markup_percent,
                'source' => PricingMechanism::SOURCE_ITEM_OVERRIDE,
            ];
        }

        if ($policyVersion->default_markup_percent !== null) {
            return [
                'percent' => (string) $policyVersion->default_markup_percent,
                'source' => PricingMechanism::SOURCE_POLICY_DEFAULT,
            ];
        }

        throw PricingException::forCode(PricingCodes::POLICY_INCOMPLETE, 'markup_percent');
    }

    /**
     * `policy_hash` recalculado da versão e **conferido** com o gravado (§6.3.2).
     *
     * A conferência é a prova de que a regra usada é a regra registrada: se a
     * linha foi alterada por fora do caminho oficial, o preço é recusado em vez
     * de propagar um número sem prova. A ordenação dos markups é do hasher —
     * ordem de consulta não muda hash.
     *
     * @throws PricingException `invalid_result` quando o hash não reproduz
     */
    private function policyHash(PricingPolicyVersion $policyVersion): string
    {
        $markups = PricingPolicyItemMarkup::query()
            ->forCompany((int) $policyVersion->company_id)
            ->where('pricing_policy_version_id', (int) $policyVersion->id)
            ->get(['catalog_item_id', 'markup_percent'])
            ->map(static fn (PricingPolicyItemMarkup $row): array => [
                'catalog_item_id' => (int) $row->catalog_item_id,
                'markup_percent' => (string) $row->markup_percent,
            ])
            ->all();

        $expected = $this->hasher->policyHash(
            (int) $policyVersion->pricing_policy_id,
            (int) $policyVersion->version,
            $policyVersion->default_markup_percent !== null
                ? (string) $policyVersion->default_markup_percent
                : null,
            $markups
        );

        if (! hash_equals($expected, (string) $policyVersion->policy_hash)) {
            throw PricingException::forCode(PricingCodes::INVALID_RESULT, 'pricing_policy_version_id');
        }

        return $expected;
    }

    /**
     * §11.5 — `500 pricing.invalid_result`: o resultado não fecha consigo mesmo.
     *
     * Três invariantes, todas de **programação** e nenhuma de entrada: o payload
     * tem exatamente as chaves de §6.3.2, na ordem documentada; o objeto
     * reproduz o payload hasheado; `unit_price`/`commercial_unit_price` são
     * deriváveis do total **já arredondado**, nesta ordem. Nenhum caminho
     * "conserta" o número — o serviço falha.
     *
     * @param  array<string, mixed>  $payload
     *
     * @throws PricingException `invalid_result`
     */
    private function assertReproducible(PriceResult $result, array $payload): void
    {
        if (array_keys($payload) !== PriceResult::HASH_PAYLOAD_KEYS) {
            throw PricingException::forCode(PricingCodes::INVALID_RESULT, 'price_hash');
        }

        if ($result->hashPayload() !== $payload) {
            throw PricingException::forCode(PricingCodes::INVALID_RESULT, 'price_hash');
        }

        if (! hash_equals($this->hasher->priceHash($payload), $result->priceHash)) {
            throw PricingException::forCode(PricingCodes::INVALID_RESULT, 'price_hash');
        }

        if (bccomp($result->totalPrice, '0', PricingMechanism::ROUNDING_SCALE) < 0) {
            throw PricingException::forCode(PricingCodes::INVALID_RESULT, 'total_price');
        }

        $expectedUnitPrice = PricingMechanism::unitPrice($result->totalPrice, $result->baseQuantity);

        if (! hash_equals($expectedUnitPrice, $result->unitPrice)) {
            throw PricingException::forCode(PricingCodes::INVALID_RESULT, 'unit_price');
        }

        $expectedCommercial = PricingMechanism::commercialUnitPrice(
            $result->totalPrice,
            $result->baseQuantity,
            $result->commercialFactor
        );

        if ($expectedCommercial !== $result->commercialUnitPrice) {
            throw PricingException::forCode(PricingCodes::INVALID_RESULT, 'commercial_unit_price');
        }
    }
}
