<?php

namespace App\Modules\Commercial\Presenters;

use App\Modules\Commercial\Models\CatalogAttributeOption;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\CatalogItemAttribute;
use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Models\QuoteItemConfigurationChoice;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;

/**
 * SPEC GRAF-COM-B1-ARQ-02 R4 §5.3/§5.5 — contrato de resposta das configurações
 * de item comercial.
 *
 * Campos explícitos, nunca `Model::toArray()` (§5.1). `company_id`,
 * `created_by`, `updated_by` e `technical_sheet_version_id` **não** saem: a
 * empresa é contexto (§8.4/§8.6), a autoria é auditoria e a versão pinada é
 * exposta dentro de `technical_sheet`, com o estado que o cliente precisa para
 * saber se a configuração continua calculável (§5.5, D-B1-09).
 *
 * Nenhum valor monetário é produzido aqui: não existe coluna de custo em L2
 * (§5.5, DA-03) e a geometria derivada (`area_m2`) é aritmética declarada, não
 * custo.
 */
class QuoteItemConfigurationPresenter
{
    /** Espelho de `decimal(12,4)`: as medidas da configuração têm 4 casas. */
    public const AREA_SCALE = 4;

    /** Meio para cima na quarta casa, aplicado sobre o produto exato. */
    private const AREA_HALF = '0.00005';

    /** Produto de duas medidas de 4 casas tem no máximo 8 casas — escala exata. */
    private const AREA_PRODUCT_SCALE = 8;

    /**
     * @return array<string, mixed>
     */
    public function toArray(QuoteItemConfiguration $configuration): array
    {
        $this->loadChoiceRelations($configuration);

        $width = $configuration->width_m;
        $height = $configuration->height_m;

        return [
            'id' => $configuration->id,
            'catalog_item' => $this->catalogItem($configuration->catalogItem),
            'technical_sheet' => $this->technicalSheet($configuration->technicalSheetVersion),
            'width_m' => $width,
            'height_m' => $height,
            'area_m2' => $this->areaM2($width, $height),
            'choices' => $configuration->choices
                ->map(fn (QuoteItemConfigurationChoice $choice) => $this->choice($choice))
                ->values()
                ->all(),
            'status' => $configuration->status,
            'linked_to_quote_item' => (bool) $configuration->linked_to_quote_item,
            'archived_at' => $configuration->archived_at?->toIso8601String(),
            'created_at' => $configuration->created_at?->toIso8601String(),
            'updated_at' => $configuration->updated_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function paginated(LengthAwarePaginator $paginator): array
    {
        return [
            'data' => collect($paginator->items())
                ->map(fn (QuoteItemConfiguration $configuration) => $this->toArray($configuration))
                ->values()
                ->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ];
    }

    /**
     * `GET /options` — itens configuráveis com atributos e opções (§5.2 CB1-08).
     *
     * @param  Collection<int, CatalogItem>  $items
     * @return array<int, array<string, mixed>>
     */
    public function options(Collection $items): array
    {
        return $items
            ->map(fn (CatalogItem $item) => $this->option($item))
            ->values()
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function option(CatalogItem $item): array
    {
        /** @var Collection<int, TechnicalSheetVersion> $versions */
        $versions = $item->relationLoaded('activeVersions')
            ? $item->getRelation('activeVersions')
            : collect();

        // Uma única versão ativa é a que o `POST` vai pinar. Com duas ou mais
        // nenhuma é eleita (§8.2 linha 16, R4): `technical_sheet` fica nulo e
        // `active_versions_count` diz quantas existem.
        $version = $versions->count() === 1 ? $versions->first() : null;

        return [
            'id' => $item->id,
            'code' => $item->code,
            'name' => $item->name,
            'unit' => $item->unit,
            'unit_label' => CatalogItem::unitLabel($item->unit),
            'technical_sheet' => $this->technicalSheet($version),
            'active_versions_count' => $versions->count(),
            'attributes' => $item->relationLoaded('attributes')
                ? $item->attributes
                    ->map(fn (CatalogItemAttribute $attribute) => $this->attribute($attribute))
                    ->values()
                    ->all()
                : [],
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function catalogItem(?CatalogItem $item): ?array
    {
        if ($item === null) {
            return null;
        }

        return [
            'id' => $item->id,
            'code' => $item->code,
            'name' => $item->name,
            'unit' => $item->unit,
            'unit_label' => CatalogItem::unitLabel($item->unit),
            'status' => $item->status,
        ];
    }

    /**
     * Versão da ficha **pinada** na criação, com o estado atual dela (§5.5).
     *
     * @return array<string, mixed>|null
     */
    private function technicalSheet(?TechnicalSheetVersion $version): ?array
    {
        if ($version === null) {
            return null;
        }

        return [
            'id' => $version->technical_sheet_id,
            'code' => $version->sheet?->code,
            'name' => $version->sheet?->name,
            'version_id' => $version->id,
            'version' => (int) $version->version,
            'version_label' => 'v' . $version->version,
            'version_status' => $version->status,
            'base_quantity' => $version->base_quantity,
            'base_unit' => $version->base_unit,
        ];
    }

    /**
     * Uma escolha: o atributo (nome e tipo) e **o valor na coluna que o tipo
     * usa** — opção pré-definida, texto, número ou booleano (nunca duas).
     *
     * @return array<string, mixed>
     */
    private function choice(QuoteItemConfigurationChoice $choice): array
    {
        $attribute = $choice->attribute;

        return [
            'id' => $choice->id,
            'catalog_item_attribute_id' => $choice->catalog_item_attribute_id,
            'attribute' => $attribute?->name,
            'value_type' => $attribute?->value_type,
            'value_type_label' => $attribute !== null
                ? CatalogItemAttribute::valueTypeLabel($attribute->value_type)
                : null,
            'option_id' => $choice->catalog_attribute_option_id,
            'option' => $choice->option?->value,
            'value' => $this->choiceValue($choice),
        ];
    }

    /**
     * Valor escolhido na coluna correspondente ao tipo (`null` se a coluna não
     * foi preenchida — a coerência é da camada 2, não do presenter).
     */
    private function choiceValue(QuoteItemConfigurationChoice $choice): string|bool|null
    {
        if ($choice->catalog_attribute_option_id !== null) {
            return $choice->option?->value;
        }

        if ($choice->value_text !== null) {
            return (string) $choice->value_text;
        }

        if ($choice->value_number !== null) {
            return (string) $choice->value_number;
        }

        return $choice->value_boolean === null ? null : (bool) $choice->value_boolean;
    }

    /**
     * @return array<string, mixed>
     */
    private function attribute(CatalogItemAttribute $attribute): array
    {
        return [
            'id' => $attribute->id,
            'name' => $attribute->name,
            'is_required' => (bool) $attribute->is_required,
            'value_type' => $attribute->value_type,
            'value_type_label' => CatalogItemAttribute::valueTypeLabel($attribute->value_type),
            'position' => (int) $attribute->position,
            'options' => $attribute->relationLoaded('options')
                ? $attribute->options
                    ->map(fn (CatalogAttributeOption $option) => [
                        'id' => $option->id,
                        'value' => $option->value,
                        'position' => (int) $option->position,
                    ])
                    ->values()
                    ->all()
                : [],
        ];
    }

    /**
     * Relações das escolhas: o serviço já carrega `choices.attribute`; a **opção**
     * só é buscada quando alguma escolha aponta uma (um lote, nunca por linha).
     */
    private function loadChoiceRelations(QuoteItemConfiguration $configuration): void
    {
        $configuration->loadMissing('choices.attribute');

        $hasOption = $configuration->choices
            ->contains(static fn (QuoteItemConfigurationChoice $choice) => $choice->catalog_attribute_option_id !== null);

        if ($hasOption) {
            $configuration->loadMissing('choices.option');
        }
    }

    /**
     * `largura × altura` em 4 casas, meio para cima, **sem float** (bcmath).
     *
     * As medidas são `decimal(12,4)` e o produto tem no máximo 8 casas, logo a
     * multiplicação em escala 8 é exata e só a metade soma um deslocamento
     * fixo — o mesmo critério de D-B1-08. A área é **derivada para leitura**:
     * não é persistida e não entra em conta de custo nesta camada.
     *
     * **[F4] `static` e público de propósito:** `QuoteItemMeasureResolver`
     * (`Support/Cost`, CB1-13) usa **esta** função para o consumo por área da
     * regra de custo (§4.3). Duplicar a fórmula abriria a possibilidade de a
     * área exibida e a área consumida divergirem na 4ª casa — divergência que
     * `T-CF-09`/`T-PV-06` não aceitam, porque a quantidade consumida precisa
     * ser reproduzível a partir do que a tela mostra. Continua sem consulta e
     * sem persistência: só aritmética de geometria.
     */
    public static function areaM2(?string $width, ?string $height): ?string
    {
        if ($width === null || $height === null) {
            return null;
        }

        $product = bcmul($width, $height, self::AREA_PRODUCT_SCALE);
        $shifted = bcadd($product, self::AREA_HALF, self::AREA_PRODUCT_SCALE);

        return bcdiv($shifted, '1', self::AREA_SCALE);
    }
}
