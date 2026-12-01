<?php

namespace App\Modules\Commercial\Support\Quote;

use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Services\ItemConfigurationService;

/**
 * `GRAF-COM-B2-ORC-FINAL-01` — **portão único** do insumo de um item de orçamento.
 *
 * Toda operação que usa uma configuração como insumo — incluir item
 * (`POST /quotes/{id}/items`) e simular (`POST /quotes/preview`) — passa por
 * aqui. A prévia existia para mostrar o número **antes** da escrita; se ela
 * aceitasse um insumo que a escrita recusa (ou o contrário), os dois caminhos
 * divergiriam e o operador veria um preço que não consegue gravar.
 *
 * Três decisões, na ordem em que o contrato as exige:
 *
 * 1. **configuração da empresa** — `ItemConfigurationService::find` responde
 *    `404 configuration.not_found` para ausente **ou** de outro tenant (§8.6) e
 *    a exceção não é traduzida: a família `configuration.*` já é a resposta;
 * 2. **configuração arquivada é recusada** (`422 quote.configuration_archived`,
 *    `D-AUD-01`). `archived` é terminal na configuração e o motor não sabia
 *    disso — congelava custo e preço de uma configuração descartada, com número
 *    aparentemente válido. A recusa fica **aqui**, onde o uso acontece, e não
 *    em `ItemConfigurationService`: arquivar continua sendo ato legítimo da
 *    configuração, e a leitura de configuração arquivada continua possível
 *    (histórico de snapshot, tela de configurações);
 * 3. **item de catálogo** — precisa existir na empresa (`quote.catalog_item_not_found`
 *    quando inexistente ou estrangeiro) **e** ser o pinado na configuração
 *    (`quote.catalog_item_mismatch`). A distinção não vaza dado de outro
 *    tenant: no caso estrangeiro o desfecho é o de “não encontrado”.
 *
 * Nada aqui calcula, escreve ou audita: é leitura com veredito.
 */
final class QuoteItemSourceGate
{
    public function __construct(private readonly ItemConfigurationService $configurations)
    {
    }

    /**
     * Configuração utilizável como insumo, com o item conferido.
     *
     * @throws \App\Modules\Commercial\Support\ItemConfigurationException
     *         configuração inexistente ou de outra empresa (404)
     * @throws QuoteException configuração arquivada (422), item de catálogo
     *                        inexistente (422) ou divergente do pinado (422)
     */
    public function resolve(int $companyId, int $configurationId, int $catalogItemId): QuoteItemConfiguration
    {
        $configuration = $this->configurations->find($companyId, $configurationId);

        if ($configuration->isArchived()) {
            throw QuoteException::forCode(QuoteCodes::CONFIGURATION_ARCHIVED, 'quote_item_configuration_id');
        }

        $this->assertCatalogItem($companyId, $catalogItemId, (int) $configuration->catalog_item_id);

        return $configuration;
    }

    /**
     * Item de catálogo da empresa **e** coerente com a configuração.
     *
     * Dois desfechos distintos de propósito: item inexistente (ou de outro
     * tenant) é `catalog_item_not_found`; item existente que não é o pinado na
     * configuração é `catalog_item_mismatch`.
     */
    private function assertCatalogItem(int $companyId, int $catalogItemId, int $configurationCatalogItemId): void
    {
        $exists = CatalogItem::query()
            ->forCompany($companyId)
            ->whereKey($catalogItemId)
            ->exists();

        if (! $exists) {
            throw QuoteException::forCode(QuoteCodes::CATALOG_ITEM_NOT_FOUND, 'catalog_item_id');
        }

        if ($catalogItemId !== $configurationCatalogItemId) {
            throw QuoteException::forCode(QuoteCodes::CATALOG_ITEM_MISMATCH, 'catalog_item_id');
        }
    }
}
