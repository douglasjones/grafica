<?php

namespace App\Modules\Commercial\Services;

use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use Illuminate\Support\Collection;

/**
 * SPEC GRAF-COM-B1-ARQ-02 R4 §5.2 (CB1-08) — modelo de leitura do
 * `GET /api/v1/commercial/configurations/options`.
 *
 * A rota devolve **o que pode ser configurado**: itens ativos da empresa que têm
 * ficha técnica com versão ativa, com os atributos e as opções de cada item.
 *
 * **Por que um serviço próprio.** O `ItemConfigurationService` é a autoridade de
 * escrita e não é aberto nesta fase: a camada HTTP não pode alterá-lo sem STOP
 * (ele é o sujeito de `F3-CF-02B`/`F3-CF-02D`, com 18 testes de domínio). Esta
 * classe é **somente leitura**, não valida nada e não decide existência — a
 * resposta de `POST` continua sendo decidida pelo serviço de escrita, que é
 * quem emite `configuration.item_without_active_version` (§8.2 linha 2) e
 * `configuration.item_multiple_active_versions` (linha 16).
 *
 * **Contagem de versões ativas (§8.2, R4).** A leitura devolve `active_versions`
 * junto ao item e **nunca** escolhe uma versão: com 0 fichas ativas o item fica
 * fora da lista (T-CF-07); com 1, a versão é a que o `POST` vai pinar; com 2 ou
 * mais, nenhuma é eleita — o item continua listado e a criação é que responde
 * `422 configuration.item_multiple_active_versions`. A decisão do critério para
 * item ambíguo em `/options` é a pendência aberta `F3-CF-02-P03`; aqui ela está
 * travada em teste e não escolhe por conta própria (P12).
 *
 * Consultas: 3 fixas (versões ativas + fichas, itens, atributos) + 1 das opções
 * dos atributos — nenhuma dentro de laço.
 */
class ItemConfigurationOptionsService
{
    /**
     * Itens configuráveis da empresa, com a(s) versão(ões) ativa(s) carregada(s)
     * na relação em memória `activeVersions`.
     *
     * @return Collection<int, CatalogItem>
     */
    public function items(int $companyId): Collection
    {
        $versionsByItem = $this->activeVersionsByItem($companyId);

        if ($versionsByItem === []) {
            return collect();
        }

        $items = CatalogItem::query()
            ->forCompany($companyId)
            ->where('status', CatalogItem::STATUS_ACTIVE)
            ->whereIn('id', array_keys($versionsByItem))
            ->with([
                'attributes' => static fn ($query) => $query->orderBy('position')->orderBy('id'),
                'attributes.options' => static fn ($query) => $query->orderBy('position')->orderBy('id'),
            ])
            ->orderBy('name')
            ->orderBy('id')
            ->get();

        return $items->each(static function (CatalogItem $item) use ($versionsByItem): void {
            $item->setRelation('activeVersions', collect($versionsByItem[$item->id] ?? []));
        });
    }

    /**
     * Versões ativas da empresa agrupadas por `catalog_item_id` (o dono é a
     * **ficha**, então o item vem de `sheet.catalog_item_id`).
     *
     * @return array<int, array<int, TechnicalSheetVersion>>
     */
    private function activeVersionsByItem(int $companyId): array
    {
        $versions = TechnicalSheetVersion::query()
            ->where('company_id', $companyId)
            ->where('status', TechnicalSheetVersion::STATUS_ACTIVE)
            ->whereHas('sheet', static fn ($query) => $query->where('company_id', $companyId))
            ->with('sheet:id,catalog_item_id')
            ->orderBy('id')
            ->get();

        $versionsByItem = [];

        foreach ($versions as $version) {
            $itemId = (int) ($version->sheet?->catalog_item_id ?? 0);

            if ($itemId > 0) {
                $versionsByItem[$itemId][] = $version;
            }
        }

        return $versionsByItem;
    }
}
