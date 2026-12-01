<?php

namespace App\Modules\Commercial\Services;

use App\Modules\Commercial\Models\QuoteItemPriceSnapshot;
use App\Modules\Commercial\Support\Pricing\PriceResult;
use App\Modules\Commercial\Support\Pricing\PriceSnapshotRefused;
use App\Modules\Commercial\Support\Pricing\PricingException;
use App\Services\Audit\AuditLogService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §6.5 aplicado ao **preço** (entregável **F6-A**).
 *
 * Congela o que o motor de precificação devolveu: o número, a regra que o
 * produziu (`markup_percent` + `markup_source`) e a prova (`policy_hash` e
 * `price_hash`). Depois de gravado, o preço é a verdade do orçamento — a
 * política pode ganhar versão nova que este registro continua apontando a
 * versão antiga (§6.5).
 *
 * ## Append-only
 *
 * Não existe `update` neste serviço e a tabela não tem `updated_at`. A correção
 * é um **novo** snapshot com `supersedes_id` e a cadeia é linear
 * ({@see PriceSnapshotRefused::chainClosed()}).
 *
 * ## O que ele **não** faz
 *
 * - não calcula nada: chama {@see PricingService::quoteForCompany()} **uma** vez
 *   e grava exatamente o que voltou (`$price->totalPrice`, não uma recontagem).
 *   Recalcular na gravação abriria a porta para dois preços do mesmo cálculo;
 * - não escolhe política: `$policyVersionId` nulo é ausência declarada pelo
 *   chamador e vira `422 pricing.policy_missing` (§4.12.1);
 * - não grava preço de custo bloqueado: sem `result` o custo não precifica e a
 *   falha de {@see PricingService} sobe **antes** do `INSERT`.
 *
 * ## Quando é gravado (§6.1)
 *
 * No vínculo item → orçamento (**B2**). Em F6-A o serviço é entregue e testado
 * por unidade: **não existe rota de preço nesta fase** (`CB1-E12`…`CB1-E16` são
 * F6-B), e a auditoria usa um `Request` sintético quando o chamador não informa
 * um, como já faz o snapshot de custo.
 */
final class QuoteItemPriceSnapshotService
{
    public const AUDIT_CREATED = 'quote_item_price_snapshot.created';

    public function __construct(
        private readonly PricingService $pricing,
        private readonly AuditLogService $auditLogService,
    ) {
    }

    /**
     * Grava um snapshot append-only do preço do custo `$costSnapshotId`.
     *
     * @param  int|null  $policyVersionId  versão **escolhida** pelo chamador (§4.12.1); `null` = não há
     * @param  int|null  $supersedesId  correção explícita: aponta o snapshot anterior (§6.5)
     *
     * @throws PricingException `policy_missing`/`policy_not_found`/`policy_incomplete`/`cost_unavailable`/`invalid_result`
     * @throws PriceSnapshotRefused cadeia já fechada (409)
     */
    public function freeze(
        int $companyId,
        int $costSnapshotId,
        ?int $policyVersionId,
        ?int $userId = null,
        ?Request $request = null,
        ?int $supersedesId = null
    ): QuoteItemPriceSnapshot {
        return DB::transaction(function () use (
            $companyId,
            $costSnapshotId,
            $policyVersionId,
            $userId,
            $request,
            $supersedesId
        ): QuoteItemPriceSnapshot {
            $previous = $supersedesId !== null
                ? $this->resolveSuperseded($companyId, $costSnapshotId, $supersedesId)
                : null;

            $price = $this->pricing->quoteForCompany($companyId, $costSnapshotId, $policyVersionId);

            $snapshot = $this->persist($companyId, $price, $userId, $previous);

            $this->auditLogService->log(
                $userId,
                $companyId,
                self::AUDIT_CREATED,
                $request ?? Request::create('/api/v1/commercial/price-snapshots', 'POST'),
                'quote_item_price_snapshot',
                (int) $snapshot->id,
                null,
                $this->auditPayload($snapshot, $price, $previous)
            );

            return $snapshot;
        });
    }

    /**
     * O snapshot que está sendo corrigido: da **mesma** empresa e do **mesmo**
     * custo (cadeia de preço não atravessa orçamento), e ainda **aberto**.
     *
     * @throws PriceSnapshotRefused quando ele já foi corrigido
     */
    private function resolveSuperseded(int $companyId, int $costSnapshotId, int $supersedesId): QuoteItemPriceSnapshot
    {
        $previous = QuoteItemPriceSnapshot::query()
            ->forCompany($companyId)
            ->where('quote_item_cost_snapshot_id', $costSnapshotId)
            ->find($supersedesId);

        if ($previous === null) {
            abort(404, 'Snapshot de preço não encontrado.');
        }

        $alreadyCorrected = QuoteItemPriceSnapshot::query()
            ->forCompany($companyId)
            ->where('supersedes_id', (int) $previous->id)
            ->exists();

        if ($alreadyCorrected) {
            throw PriceSnapshotRefused::chainClosed((int) $previous->id);
        }

        return $previous;
    }

    /**
     * Grava **o que o motor devolveu** — nenhum valor é recontado aqui.
     *
     * `company_id` vem do chamador (não da política nem do custo) para que a
     * linha nasça no tenant certo mesmo que os dois objetos tenham sido
     * carregados fora do escopo; `quote()` já recusa combinação entre empresas.
     */
    private function persist(
        int $companyId,
        PriceResult $price,
        ?int $userId,
        ?QuoteItemPriceSnapshot $previous
    ): QuoteItemPriceSnapshot {
        return QuoteItemPriceSnapshot::create([
            'company_id' => $companyId,
            'quote_item_cost_snapshot_id' => $price->costSnapshotId,
            'pricing_policy_version_id' => $price->pricingPolicyVersionId,
            'markup_percent' => $price->markupPercent,
            'markup_source' => $price->markupSource,
            'total_price' => $price->totalPrice,
            'unit_price' => $price->unitPrice,
            'commercial_unit_price' => $price->commercialUnitPrice,
            'policy_hash' => $price->policyHash,
            'price_hash' => $price->priceHash,
            'calculated_at' => Carbon::now(),
            'created_by' => $userId,
            'supersedes_id' => $previous?->id,
        ]);
    }

    /**
     * Payload de auditoria — reconstrói a decisão sem duplicar o snapshot dentro
     * do log.
     *
     * Os dois hashes são o elo entre o log e a linha: qualquer conferência
     * posterior compara este `price_hash` com o gravado em
     * `quote_item_price_snapshots` (§6.3.2).
     *
     * @return array<string, mixed>
     */
    private function auditPayload(
        QuoteItemPriceSnapshot $snapshot,
        PriceResult $price,
        ?QuoteItemPriceSnapshot $previous
    ): array {
        return [
            'quote_item_cost_snapshot_id' => (int) $snapshot->quote_item_cost_snapshot_id,
            'cost_hash' => $price->costHash,
            'pricing_policy_version_id' => (int) $snapshot->pricing_policy_version_id,
            'policy_hash' => $price->policyHash,
            'markup_percent' => $price->markupPercent,
            'markup_source' => $price->markupSource,
            'total_price' => $price->totalPrice,
            'price_hash' => $price->priceHash,
            'supersedes_id' => $previous?->id,
        ];
    }
}
