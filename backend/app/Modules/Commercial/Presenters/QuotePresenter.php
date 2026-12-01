<?php

namespace App\Modules\Commercial\Presenters;

use App\Modules\Commercial\Models\Quote;
use App\Modules\Commercial\Models\QuoteItem;
use App\Modules\Commercial\Support\Cost\QuoteItemMeasureResolver;

/**
 * GRAF-COM-B2-ORC-01 — contrato de resposta do **orçamento em rascunho**.
 *
 * Campos explícitos, nunca `Model::toArray()` (§5.1 do DEV-07). O envelope é
 * `{"data": {...}}` e o mesmo presenter serve `201` (criação) e `200`
 * (consulta): a forma do recurso não muda com o status — só `items` vem vazia
 * na criação, porque ainda não há linha.
 *
 * ## Cabeçalho — oito campos
 *
 * `id`, `customer_id`, `status`, `currency`, `subtotal`, `total`,
 * `created_at` e `updated_at`.
 *
 * Ficam **fora**, e cada um por um motivo:
 *
 * | Campo | Por quê |
 * | --- | --- |
 * | `company_id` | a empresa é contexto da requisição, não dado do recurso (§8.4) |
 * | `created_by`/`updated_by` | autoria é auditoria (§8.6), não contrato de leitura |
 * | `deleted_at` | o orçamento desta fase não tem exclusão |
 *
 * ## Linha — os valores **congelados**
 *
 * `id`, `catalog_item_id`, `quote_item_configuration_id`,
 * `quote_item_cost_snapshot_id`, `quote_item_price_snapshot_id`,
 * `quantity`, `cost_hash`, `price_hash`, `pricing_policy_version_id`,
 * `markup_percent`, `markup_source`, `total_price`, `unit_price`,
 * `commercial_unit_price`, `cost_created_at`, `cost_calculated_at` e
 * `price_calculated_at`.
 *
 * As três datas são **aditivas** (`GRAF-COM-B2-ORC-FINAL-01`, `D-AUD-11`): sem
 * elas um rascunho de três semanas exibe preço sobre custo velho com a mesma
 * aparência de um cálculo de hoje. Elas vêm gravadas nos snapshots e não são
 * recalculadas.
 *
 * Duas regras de leitura, aplicadas aqui sem reinterpretação:
 *
 * 1. **`quantity` vem do snapshot de custo**, na escala da coluna
 *    (`decimal(12,4)` → `"1000.0000"`). `quote_items` não tem coluna de
 *    quantidade (`FINAL-01`/`D-F6-02`) e este presenter não inventa uma;
 * 2. **dinheiro é o valor persistido**, como string na escala da coluna:
 *    `total_price` `decimal(12,2)`, `unit_price`/`commercial_unit_price`
 *    `decimal(16,6)`, `markup_percent` `decimal:4`. Nenhuma conta é refeita —
 *    os totais do cabeçalho são a soma gravada pelo serviço, não uma soma
 *    recalculada na leitura.
 *
 * Ficam **fora** da linha: `company_id` (contexto), `quote_id` (é o recurso
 * pai), `created_by`/`updated_by` (auditoria) e todo o conteúdo interno dos
 * snapshots (`insumos`, `applied_rules`, `substitutions`, `blockers`, `result`,
 * `policy_hash`) — são a prova do número e continuam publicados pelo
 * `CostSnapshotPresenter`, no seu próprio contrato.
 *
 * Exceção deliberada desde a Task 5 / Pacote 1A: do bloco `measures` publicado
 * ficam **somente** a medida efetiva já congelada (`width_m`, `height_m`,
 * `area_m2`) e a procedência (`measure_source`). É o mínimo que a tela precisa
 * para explicar de qual geometria o número saiu, e são valores que o motor já
 * usou — nenhum é recalculado aqui. O resto de `measures` continua interno.
 */
class QuotePresenter
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Quote $quote): array
    {
        return [
            'id' => (int) $quote->id,
            'customer_id' => $quote->customer_id === null ? null : (int) $quote->customer_id,
            'status' => $quote->status,
            'currency' => $quote->currency,
            'subtotal' => (string) $quote->subtotal,
            'total' => (string) $quote->total,
            'created_at' => $quote->created_at?->toIso8601String(),
            'updated_at' => $quote->updated_at?->toIso8601String(),
            'items' => $quote->items
                ->map(fn (QuoteItem $item): array => $this->itemToArray($item))
                ->all(),
        ];
    }

    /**
     * Linha **resumida** para a listagem (`GET /quotes`).
     *
     * Envelope próprio — a grade não precisa das linhas nem dos snapshots, e
     * mandá-los faria a lista carregar o orçamento inteiro por página. O nome do
     * cliente vem da relação carregada pelo serviço (`with('customer')`) e a
     * contagem de itens de `withCount('items')`: nenhuma soma é feita aqui.
     *
     * `customer_name` é `null` quando o orçamento não tem cliente **ou** quando
     * o cadastro foi encerrado (`nullOnDelete`) — a tela mostra o rótulo de "sem
     * cliente", nunca inventa nome.
     *
     * @return array<string, mixed>
     */
    public function toSummaryArray(Quote $quote): array
    {
        return [
            'id' => (int) $quote->id,
            'customer_id' => $quote->customer_id === null ? null : (int) $quote->customer_id,
            'customer_name' => $quote->customer?->name,
            'status' => $quote->status,
            'currency' => $quote->currency,
            'item_count' => (int) ($quote->items_count ?? 0),
            'subtotal' => (string) $quote->subtotal,
            'total' => (string) $quote->total,
            'created_at' => $quote->created_at?->toIso8601String(),
            'updated_at' => $quote->updated_at?->toIso8601String(),
        ];
    }

    /**
     * Linha com os valores congelados — os dois snapshots são a fonte.
     *
     * A linha sempre chega com `costSnapshot` e `priceSnapshot` carregados pelo
     * serviço (as FKs são `restrict` e NOT NULL, logo a ausência seria corrupção
     * de dado, não estado possível). Por isso a leitura usa `?->` apenas como
     * defesa de tipo, sem inventar valor substituto.
     *
     * ## Medida efetiva (Task 5 / Pacote 1A)
     *
     * `width_m`, `height_m` e `area_m2` são publicados a partir do **snapshot de
     * custo** (`measures`), isto é, da medida que o motor realmente usou — não da
     * coluna `quote_items.width_m`, que é só a declaração da linha. Publicar a
     * declaração no lugar do efetivo faria a tela mostrar uma geometria que o
     * número talvez não tenha usado (linha sem medida herdando a configuração).
     *
     * `measure_source` diz de onde a geometria veio (`line`/`configuration`/
     * `none`). Snapshots gravados **antes** desta fase não têm `source`: eles só
     * podiam ser resolvidos pela configuração (a medida de linha não existia),
     * então a leitura devolve `configuration` — sem inferir nada do valor.
     *
     * @return array<string, mixed>
     */
    public function itemToArray(QuoteItem $item): array
    {
        $cost = $item->costSnapshot;
        $price = $item->priceSnapshot;

        // `measures` é JSON livre no banco (append-only, gravado por versões
        // diferentes do produto): a leitura é defensiva e nunca presume chave.
        $measures = is_array($cost?->measures) ? $cost->measures : [];

        return [
            'id' => (int) $item->id,
            'catalog_item_id' => (int) $item->catalog_item_id,
            'quote_item_configuration_id' => (int) $item->quote_item_configuration_id,
            'quote_item_cost_snapshot_id' => (int) $item->quote_item_cost_snapshot_id,
            'quote_item_price_snapshot_id' => (int) $item->quote_item_price_snapshot_id,
            'quantity' => $cost === null ? null : (string) $cost->quantity,
            'width_m' => $measures['width_m'] ?? null,
            'height_m' => $measures['height_m'] ?? null,
            'area_m2' => $measures['area_m2'] ?? null,
            'measure_source' => $measures['source'] ?? QuoteItemMeasureResolver::SOURCE_CONFIGURATION,
            'cost_hash' => $cost?->cost_hash,
            'price_hash' => (string) $price?->price_hash,
            'pricing_policy_version_id' => $price?->pricing_policy_version_id === null
                ? null
                : (int) $price->pricing_policy_version_id,
            'markup_percent' => $price === null ? null : (string) $price->markup_percent,
            'markup_source' => $price?->markup_source,
            'total_price' => $price === null ? null : (string) $price->total_price,
            'unit_price' => $price === null ? null : (string) $price->unit_price,
            'commercial_unit_price' => $price?->commercial_unit_price === null
                ? null
                : (string) $price->commercial_unit_price,
            // `D-AUD-11`: quando o custo foi congelado e quando o motor o
            // calculou. Datas publicadas como ISO, sem nenhuma conta — a tela
            // mostra "custo de dd/mm/aaaa" e pode avisar defasagem a partir
            // delas (`P-AUD-07` segue em aberto: o limite é decisão do Gerente).
            'cost_created_at' => $cost?->created_at?->toIso8601String(),
            'cost_calculated_at' => $cost?->calculated_at?->toIso8601String(),
            'price_calculated_at' => $price?->calculated_at?->toIso8601String(),
        ];
    }
}
