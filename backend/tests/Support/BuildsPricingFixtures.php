<?php

namespace Tests\Support;

use App\Modules\Commercial\Models\PricingPolicy;
use App\Modules\Commercial\Models\PricingPolicyItemMarkup;
use App\Modules\Commercial\Models\PricingPolicyVersion;
use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Models\QuoteItemCostSnapshot;
use App\Modules\Commercial\Services\PricingService;
use App\Modules\Commercial\Services\QuoteItemCostSnapshotService;
use App\Modules\Commercial\Services\QuoteItemPriceSnapshotService;
use App\Modules\Commercial\Support\Pricing\PricingHasher;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Services\TechnicalSheetCostService;

/**
 * SPEC GRAF-COM-B1-F6-A §13.9 — cenários de **preço** para `T-PZ-01…08`.
 *
 * A política é de **fixture** por decisão de contrato (`H1`, §19.1): em B1
 * nenhum valor de markup foi aprovado (`P-B1-11`) e a superfície de escrita
 * (`CB1-E15`/`CB1-E16`) é **F6-B**. Por isso a versão nasce aqui, no teste, e
 * não por serviço de produto — não existe serviço de escrita de política nesta
 * fase, e inventar um seria exatamente o que a F6-B entrega.
 *
 * O que **não** é fixture: o custo. O caminho é o oficial de F5 — ficha e
 * versão por `TechnicalSheetService::create`, configuração por
 * `ItemConfigurationService::create` e snapshot por
 * `QuoteItemCostSnapshotService::snapshot()`. Os números do cenário são os
 * homologados do 04.C1 (`T-RL-01`): para Q = 1.000, materiais R$ 188,10, tempo
 * R$ 1.030,00, preparação R$ 20,00 e **total R$ 1.238,10** — expectativa escrita
 * à mão nos testes, nunca derivada do código sob teste.
 *
 * `policy_hash` é calculado pelo `PricingHasher` **de produção** porque é ele
 * quem define a canonicalização (§6.3.2); a conferência de que o hash é o
 * `sha256` do JSON canônico esperado é feita **à mão** em `T-PZ-03`, com o JSON
 * escrito no teste — senão o fixture e o serviço concordariam por construção.
 */
trait BuildsPricingFixtures
{
    use BuildsItemCostFixtures;

    /**
     * Cenário completo de precificação: ficha ativa, configuração comercial
     * pinada na versão ativa e snapshot de **custo** já congelado.
     *
     * @param  array{
     *     quantity?: string,
     *     width?: string|null,
     *     height?: string|null,
     *     stageCount?: int,
     *     stageOverrides?: array<string, mixed>,
     *     commercialFactor?: string|null
     * }  $options
     *     `quantity` é a quantidade **base** do snapshot (§6.2), não o lote da
     *     ficha; `commercialFactor` entra por `update` direto porque a
     *     validação de dimensão de unidade (R-05) é da **tela**, não do motor
     *
     * @return array{
     *     cost: QuoteItemCostSnapshot,
     *     fixture: array{sheet: mixed, version: TechnicalSheetVersion, stages: array<int, mixed>},
     *     configuration: QuoteItemConfiguration,
     *     context: array<string, mixed>
     * }
     */
    private function pricingScenario(string $label, array $options = []): array
    {
        $context = $this->costContext($label);

        $fixture = $this->costSheet(
            $context,
            (int) ($options['stageCount'] ?? 1),
            (array) ($options['stageOverrides'] ?? [])
        );

        if (array_key_exists('commercialFactor', $options)) {
            TechnicalSheetVersion::query()
                ->where('id', (int) $fixture['version']->id)
                ->update(['commercial_unit_factor' => $options['commercialFactor']]);

            $fixture['version'] = $fixture['version']->refresh();
        }

        $configuration = $this->costConfiguration(
            $context,
            $options['width'] ?? '0.9000',
            $options['height'] ?? '0.5000'
        );

        $cost = $this->costSnapshots()->snapshot(
            (int) $context['company']->id,
            (int) $configuration->id,
            (string) ($options['quantity'] ?? '1000'),
            (int) $context['user']->id
        );

        return [
            'cost' => $cost,
            'fixture' => $fixture,
            'configuration' => $configuration,
            'context' => $context,
        ];
    }

    /**
     * Política da empresa do cenário — só o **nome**; a regra mora na versão.
     */
    private function pricingPolicy(array $context, string $name = 'Política comercial'): PricingPolicy
    {
        return PricingPolicy::create([
            'company_id' => (int) $context['company']->id,
            'name' => $name . ' ' . uniqid(),
            'created_by' => (int) $context['user']->id,
        ]);
    }

    /**
     * Versão **imutável** da política, com `policy_hash` calculado pelo hasher
     * de produção sobre o que foi gravado.
     *
     * @param  array<int, array{catalog_item_id: int, markup_percent: string}>  $itemMarkups
     */
    private function pricingVersion(
        PricingPolicy $policy,
        ?string $defaultMarkup = null,
        array $itemMarkups = [],
        int $number = 1
    ): PricingPolicyVersion {
        $rows = [];

        foreach ($itemMarkups as $row) {
            $rows[] = [
                'catalog_item_id' => (int) $row['catalog_item_id'],
                'markup_percent' => (string) $row['markup_percent'],
            ];
        }

        $version = PricingPolicyVersion::create([
            'company_id' => (int) $policy->company_id,
            'pricing_policy_id' => (int) $policy->id,
            'version' => $number,
            'default_markup_percent' => $defaultMarkup,
            'policy_hash' => $this->pricingHasher()->policyHash(
                (int) $policy->id,
                $number,
                $defaultMarkup,
                $rows
            ),
            'created_by' => (int) $policy->created_by,
        ]);

        foreach ($rows as $row) {
            $this->pricingMarkupRow(
                (int) $policy->company_id,
                (int) $version->id,
                $row['catalog_item_id'],
                $row['markup_percent']
            );
        }

        return $version->refresh();
    }

    /**
     * Linha de `pricing_policy_item_markups` — o override do item (§4.12.2).
     *
     * `$companyId` é explícito porque um dos cenários grava a linha com a
     * empresa **errada** de propósito, para provar que ela **não** entra na
     * política aplicada (`T-PZ-07`).
     */
    private function pricingMarkupRow(
        int $companyId,
        int $versionId,
        int $itemId,
        string $markupPercent
    ): PricingPolicyItemMarkup {
        return PricingPolicyItemMarkup::create([
            'company_id' => $companyId,
            'pricing_policy_version_id' => $versionId,
            'catalog_item_id' => $itemId,
            'markup_percent' => $markupPercent,
        ]);
    }

    private function pricingHasher(): PricingHasher
    {
        return $this->app->make(PricingHasher::class);
    }

    private function pricingService(): PricingService
    {
        return $this->app->make(PricingService::class);
    }

    /**
     * Motor de **custo** (F5) — usado pelo teste que prova a ausência de
     * realimentação (`T-PZ-08`): o preço não muda o custo.
     */
    private function pricingCostEngine(): TechnicalSheetCostService
    {
        return $this->app->make(TechnicalSheetCostService::class);
    }

    private function priceSnapshots(): QuoteItemPriceSnapshotService
    {
        return $this->app->make(QuoteItemPriceSnapshotService::class);
    }

    private function costSnapshots(): QuoteItemCostSnapshotService
    {
        return $this->app->make(QuoteItemCostSnapshotService::class);
    }
}
