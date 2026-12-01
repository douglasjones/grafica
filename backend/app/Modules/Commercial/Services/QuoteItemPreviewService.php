<?php

namespace App\Modules\Commercial\Services;

use App\Modules\Commercial\Models\PricingPolicyVersion;
use App\Modules\Commercial\Models\QuoteItemCostSnapshot;
use App\Modules\Commercial\Support\Cost\QuoteItemMeasureResolver;
use App\Modules\Commercial\Support\Pricing\PricingCodes;
use App\Modules\Commercial\Support\Pricing\PricingException;
use App\Modules\Commercial\Support\Pricing\PricingMechanism;
use App\Modules\Commercial\Support\Quote\QuoteItemSourceGate;
use App\Modules\TechnicalSheets\Support\BcMath;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostComposition;

/**
 * `GRAF-COM-B2-ORC-FINAL-01` — **prévia** de custo e preço do item, sem gravar
 * nada (`D-AUD-07`/`D-AUD-08`).
 *
 * A tela do orçamento só sabia o preço **depois** de gravar: `POST /items`
 * congela custo e preço no mesmo ato e, até esta entrega, não havia como
 * simular — as duas rotas de prévia existentes exigem `configurations,update` e
 * `pricing,create`, permissões que o vendedor não tem (e não deveria ter).
 *
 * ## Regra de ouro: não reimplementar cálculo
 *
 * A prévia **delega**, na mesma ordem da escrita:
 *
 * 1. {@see QuoteItemSourceGate} — o **mesmo** portão do `QuoteService::addItem`
 *    (configuração da empresa, não arquivada, item coerente com o pin);
 * 2. {@see CompositionAssembler::trace()} — o mesmo pipeline de L3 + regras de
 *    L2 que o snapshot de custo usa (`QuoteItemCostSnapshotService::snapshot`);
 * 3. {@see PricingService::quote()} — o **mesmo** motor de preço, alimentado por
 *    um snapshot **em memória** montado com os campos que o snapshot de custo
 *    gravaria. Sem isso `quote()` recusaria a prévia (`cost_unavailable`), e
 *    duplicar a aritmética criaria o segundo preço do mesmo cálculo.
 *
 * ## Por que o snapshot em memória é aceitável (e o que ele **não** prova)
 *
 * `QuoteItemCostSnapshot` não é salvo: nenhuma linha nasce, nenhum id de
 * sequência é consumido, nenhuma auditoria é escrita. O `id` sintético `0`
 * existe apenas porque `PricingService::costEvidence()` recusa `id` nulo — é
 * como o motor distingue snapshot persistido de objeto solto —, e por isso o
 * `price_hash` da prévia **não é publicado**: hash é prova de registro, e a
 * prévia não é registro. `total_price`, `unit_price`, `commercial_unit_price`,
 * `markup_percent` e `markup_source` são idênticos aos da gravação, porque saem
 * da mesma função sobre a mesma entrada (provado em `QuoteHttpTest` T-OR-16).
 *
 * ## Custo bloqueado é **dado**, não erro
 *
 * Quando R-16 ou D-2 impedem o cálculo, a prévia responde `200` com
 * `cost.ready = false`, os bloqueios do motor e `price = null` — o operador
 * precisa ver **por que** não há número para corrigir a configuração ou a
 * quantidade. A escrita, essa, continua recusando (`422 cost.*`). Política
 * ausente ou incompleta é diferente: não há número **por decisão de preço**, e
 * o `422 pricing.policy_missing`/`policy_incomplete` sobe com o código do
 * catálogo — é o que permite a tela oferecer o próximo passo (`P-UX-7`).
 */
final class QuoteItemPreviewService
{
    /**
     * `id` do snapshot **em memória**.
     *
     * Não é id de linha e nunca será gravado: `0` atravessa `PricingService`
     * sem colidir com o menor id real (`1`) e sem inventar registro.
     */
    private const PREVIEW_SNAPSHOT_ID = 0;

    /** Escala das quantidades declaradas (`decimal(12,4)`, §6.2). */
    private const QUANTITY_SCALE = 4;

    public function __construct(
        private readonly QuoteItemSourceGate $itemSource,
        private readonly CompositionAssembler $assembler,
        private readonly PricingService $pricing,
    ) {
    }

    /**
     * Custo e preço que a inclusão produziria — sem persistir.
     *
     * @param  array<string, mixed>  $data  `quote_item_configuration_id`,
     *                                      `catalog_item_id`, `quantity`,
     *                                      `pricing_policy_version_id` (opcional)
     *                                      e `width_m`/`height_m` (opcionais,
     *                                      Task 5 / Pacote 1A)
     * @return array<string, mixed> envelope da prévia (ver o docblock da classe)
     *
     * @throws \App\Modules\Commercial\Support\ItemConfigurationException
     *         configuração inexistente/estrangeira (404)
     * @throws \App\Modules\Commercial\Support\Quote\QuoteException
     *         configuração arquivada, item inexistente ou divergente (422)
     * @throws \Illuminate\Validation\ValidationException quantidade não positiva
     * @throws PricingException política ausente/incompleta (422)
     */
    public function preview(int $companyId, array $data): array
    {
        $configuration = $this->itemSource->resolve(
            $companyId,
            (int) $data['quote_item_configuration_id'],
            (int) $data['catalog_item_id']
        );

        // Task 5 / Pacote 1A — a prévia passa a medida da linha pelo **mesmo**
        // rastro da escrita (`CompositionAssembler::trace`), então o que a tela
        // mostra antes de gravar é exatamente o que `QuoteService::addItem`
        // congelaria: mesma resolução `linha > configuração > ausente`, mesmas
        // regras por medida, mesmo `measures`. Uma prévia que ignorasse a medida
        // da linha prometeria um número e gravaria outro.
        $trace = $this->assembler->trace(
            $companyId,
            $configuration,
            $data['quantity'],
            QuoteItemMeasureResolver::lineMeasure($data, 'width_m'),
            QuoteItemMeasureResolver::lineMeasure($data, 'height_m')
        );

        /** @var array<string, mixed>|null $result */
        $result = is_array($trace['result']) ? $trace['result'] : null;
        $quantity = $this->quantityOf($data['quantity'], $result);

        $envelope = [
            'configuration_id' => (int) $configuration->id,
            'catalog_item_id' => (int) $configuration->catalog_item_id,
            'technical_sheet_id' => (int) $trace['version']->technical_sheet_id,
            'technical_sheet_version_id' => (int) $trace['version']->id,
            'quantity' => $quantity,
            'persisted' => false,
            'cost' => [
                'ready' => (bool) $trace['ready'],
                'status' => (string) $trace['status'],
                'blockers' => array_values($trace['blockers']),
                'total' => $result['totals']['total'] ?? null,
                'unit_cost' => $result['totals']['unit_cost'] ?? null,
                'calculated_at' => $result['calculated_at'] ?? null,
                // A medida **efetiva** com a procedência — o mesmo bloco que o
                // snapshot grava e que o `QuotePresenter` publica na leitura da
                // linha. Publicado também quando o custo está bloqueado: a
                // geometria que o motor tentou usar é diagnóstico, não resultado.
                'measures' => $trace['measures'],
            ],
            'price' => null,
        ];

        // Custo bloqueado: não há preço a formar e não há erro a levantar — o
        // motivo está em `cost.blockers` (§5.4 do ARQ-02).
        if ($result === null || ! $trace['composition'] instanceof TechnicalSheetCostComposition) {
            return $envelope;
        }

        $policyVersion = $this->policyVersion($companyId, $this->policyVersionId($data));

        $price = $this->pricing->quote(
            $this->draftSnapshot($companyId, $configuration->catalog_item_id, $quantity, $result, $trace),
            $policyVersion
        );

        $envelope['price'] = [
            'pricing_policy_version_id' => $price->pricingPolicyVersionId,
            'pricing_policy_version' => (int) $policyVersion->version,
            'markup_percent' => $price->markupPercent,
            'markup_source' => $price->markupSource,
            'total_price' => $price->totalPrice,
            'unit_price' => $price->unitPrice,
            'commercial_unit_price' => $price->commercialUnitPrice,
            'base_quantity' => $price->baseQuantity,
            'base_unit' => $price->baseUnit,
            'commercial_factor' => $price->commercialFactor,
            'currency' => PricingMechanism::CURRENCY,
        ];

        return $envelope;
    }

    /**
     * Snapshot **em memória** com os campos que `QuoteItemCostSnapshotService`
     * gravaria. Nada é salvo: o objeto só atravessa o motor de preço.
     *
     * `composition_hash`/`cost_hash` vêm do envelope do motor (§6.3.1: os hashes
     * são de L2/F4 e não são recalculados), e `blockers` fica vazio porque este
     * ramo só roda com `result` presente.
     *
     * @param  array<string, mixed>  $result
     * @param  array<string, mixed>  $trace
     */
    private function draftSnapshot(
        int $companyId,
        mixed $catalogItemId,
        string $quantity,
        array $result,
        array $trace
    ): QuoteItemCostSnapshot {
        $draft = new QuoteItemCostSnapshot([
            'company_id' => $companyId,
            'catalog_item_id' => (int) $catalogItemId,
            'technical_sheet_id' => (int) $trace['version']->technical_sheet_id,
            'technical_sheet_version_id' => (int) $trace['version']->id,
            'quantity' => $quantity,
            'composition_hash' => (string) $result['composition_hash'],
            'cost_hash' => $result['cost_hash'] ?? null,
            'blockers' => [],
            // A mesma medida efetiva que o snapshot persistido congelaria
            // (Task 5 / Pacote 1A): prévia e escrita não podem divergir aqui.
            'measures' => $trace['measures'],
            'result' => $result,
        ]);

        // Ver o docblock da classe: `0` só existe para `costEvidence()` aceitar
        // o objeto. Não é linha, não é sequência, não é publicado.
        $draft->id = self::PREVIEW_SNAPSHOT_ID;

        return $draft;
    }

    /**
     * Versão de política **escolhida** (`§4.12.1`: não existe política padrão
     * implícita).
     *
     * A resolução repete a de `PricingService::quoteForCompany()` porque aquele
     * caminho exige snapshot persistido; os **códigos** são os do catálogo
     * (`policy_missing`/`policy_not_found`), para que a prévia e a escrita
     * respondam a mesma coisa sobre o mesmo fato.
     *
     * @throws PricingException
     */
    private function policyVersion(int $companyId, ?int $policyVersionId): PricingPolicyVersion
    {
        if ($policyVersionId === null) {
            throw PricingException::forCode(PricingCodes::POLICY_MISSING, 'pricing_policy_version_id');
        }

        $policyVersion = PricingPolicyVersion::query()
            ->forCompany($companyId)
            ->find($policyVersionId);

        if ($policyVersion === null) {
            throw PricingException::forCode(PricingCodes::POLICY_NOT_FOUND, 'pricing_policy_version_id');
        }

        return $policyVersion;
    }

    /**
     * Quantidade da prévia: a **do envelope** quando houve cálculo (é a que o
     * `cost_hash` cobriu e a que o snapshot gravaria), senão a entrada
     * normalizada em 4 casas — mesma regra de
     * `QuoteItemCostSnapshotService::quantityOf()`.
     *
     * @param  array<string, mixed>|null  $result
     */
    private function quantityOf(mixed $quantity, ?array $result): string
    {
        if ($result !== null && isset($result['quantity'])) {
            return (string) $result['quantity'];
        }

        return BcMath::round(BcMath::of($quantity), self::QUANTITY_SCALE);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function policyVersionId(array $data): ?int
    {
        $value = $data['pricing_policy_version_id'] ?? null;

        return $value === null || $value === '' ? null : (int) $value;
    }
}
