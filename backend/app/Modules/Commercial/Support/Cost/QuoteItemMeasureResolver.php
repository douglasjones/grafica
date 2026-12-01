<?php

namespace App\Modules\Commercial\Support\Cost;

use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Presenters\QuoteItemConfigurationPresenter;
use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\Commercial\Support\ItemConfigurationException;
use App\Modules\Commercial\Support\ItemCostCodes;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §4.3 / CB1-13 — geometria da configuração de item.
 *
 * Responde a **uma** pergunta: qual é a medida (`width_m`, `height_m`,
 * `area_m2`) desta configuração? A resposta vem de `width_m`/`height_m`
 * declarados na configuração; `area_m2` é **derivada**, nunca declarada, e sai
 * da mesma aritmética que a tela mostra
 * ({@see QuoteItemConfigurationPresenter::areaM2()} — bcmath, 4 casas, meio
 * para cima).
 *
 * ## Limites da camada (D-3)
 *
 * - **Não** faz aritmética monetária: só geometria (`bcmul`/`bcadd`/`bcdiv`
 *   sobre medidas). Nenhum custo é lido aqui.
 * - **Não** impõe/aproveita material e **não** altera `base_quantity` da ficha:
 *   a conversão "medida → quantidade consumida" (§4.3) só troca a **quantidade
 *   declarada de um vínculo**, decidida por `ItemCostEffectApplier`.
 * - **Não** consulta banco: recebe strings já lidas (a configuração) e devolve
 *   strings. É por isso que `T-CF-09` roda sem fixture.
 *
 * ## Por que `area_m2` é a única medida derivada
 *
 * `width_m` e `height_m` são dado declarado (`decimal(12,4)`); `area_m2` é
 * produto. Guardar a área seria criar duas verdades para a mesma grandeza —
 * `D-B1-08` proíbe recalcular com `float` e a área persistida poderia divergir
 * da largura × altura vigente. A área é sempre recalculada, aqui e no presenter.
 */
final class QuoteItemMeasureResolver
{
    /** A medida veio da **linha** do orçamento (declaração explícita do item). */
    public const SOURCE_LINE = 'line';

    /** A medida veio da **configuração** do item (comportamento histórico). */
    public const SOURCE_CONFIGURATION = 'configuration';

    /** Não há medida declarada em lugar nenhum — a geometria é ausente. */
    public const SOURCE_NONE = 'none';

    /** Lista fechada de {@see QuoteItemMeasureResolver::forConfiguration()}. */
    public const SOURCES = [
        self::SOURCE_LINE,
        self::SOURCE_CONFIGURATION,
        self::SOURCE_NONE,
    ];

    /**
     * Medida **efetiva** do item: `linha > configuração > ausente`.
     *
     * ## Por que a linha vence
     *
     * A configuração é compartilhável: a mesma configuração pode descrever duas
     * linhas do mesmo orçamento. Quando o preço depende da área (regra de custo
     * com `measure_field`, `CB1-13`), prender a geometria só à configuração
     * obrigava o operador a criar uma configuração nova para cada tamanho — e
     * duas linhas da mesma configuração não podiam ter números diferentes. A
     * linha passa a poder declarar a medida, e o declarado na linha vence.
     *
     * ## `source` diz **de onde** veio a geometria
     *
     * A procedência é congelada junto com a medida (`quote_item_cost_snapshots.measures`)
     * para que o número continue auditável depois: um snapshot com
     * `source = line` não dependia da configuração, e um com
     * `source = configuration` acompanha o que a configuração declarava naquele
     * momento.
     *
     * A origem é decidida pela **declaração**, não pelo valor derivado:
     *
     * - `line`          → a linha declarou o par (a escrita exige par completo,
     *                     `StoreQuoteItemRequest`; medida pela metade não entra);
     * - `configuration` → pelo menos uma das duas medidas existe na configuração
     *                     (configuração parcial continua sendo declaração dela —
     *                     `area_m2` é que fica `null`);
     * - `none`          → ninguém declarou nada.
     *
     * ## Puro, como o resto da classe
     *
     * Recebe a configuração **já carregada** e as duas medidas da linha como
     * strings (ou `null`): nenhuma consulta, nenhuma escrita e nenhum acesso a
     * atributo que dispare *lazy load*.
     *
     * @param  string|null  $lineWidth  `quote_items.width_m` (medida da linha)
     * @param  string|null  $lineHeight  `quote_items.height_m` (medida da linha)
     * @return array{width_m: ?string, height_m: ?string, area_m2: ?string, source: string}
     */
    public function forConfiguration(
        QuoteItemConfiguration $configuration,
        ?string $lineWidth = null,
        ?string $lineHeight = null
    ): array {
        $configuredWidth = $configuration->width_m !== null ? (string) $configuration->width_m : null;
        $configuredHeight = $configuration->height_m !== null ? (string) $configuration->height_m : null;

        $width = $lineWidth ?? $configuredWidth;
        $height = $lineHeight ?? $configuredHeight;

        if ($lineWidth !== null && $lineHeight !== null) {
            $source = self::SOURCE_LINE;
        } elseif ($configuredWidth !== null || $configuredHeight !== null) {
            $source = self::SOURCE_CONFIGURATION;
        } else {
            $source = self::SOURCE_NONE;
        }

        return $this->measures($width, $height) + ['source' => $source];
    }

    /**
     * Medida declarada **na linha** do payload, normalizada para o contrato
     * decimal — o único ponto que traduz o corpo do pedido em medida.
     *
     * Três estados continuam distintos, e precisam continuar:
     *
     * - **ausente** ou `null` → `null`, a linha herda a medida da configuração
     *   (comportamento histórico, e o que mantém os hashes dos orçamentos já
     *   gravados byte a byte iguais);
     * - **string decimal** → normalizada em 4 casas (`1.5` → `1.5000`,
     *   `0.9000` continua `0.9000`), exatamente como a configuração faz em
     *   `ItemConfigurationService::measure()`: o snapshot congelaria `1.5` e a
     *   coluna `decimal(10,4)` leria `1.5000` — duas grafias do mesmo número no
     *   mesmo registro é o começo de uma segunda verdade;
     * - **par incompleto** nunca chega aqui: `StoreQuoteItemRequest` recusa com
     *   `422` de validação (`required_with`), então não existe linha com largura
     *   sem altura.
     *
     * Zero e negativo também não chegam (`gt:0`): a coluna aceitaria, mas a área
     * não — e área zero afirmaria uma geometria que ninguém declarou. Aqui a
     * conversão é `bcadd` (D-B1-08: nenhum `float` toca medida), sem arredondar
     * o que a validação já recusou.
     *
     * Estático e puro de propósito: a prévia (`QuoteItemPreviewService`) e a
     * escrita (`QuoteService`) normalizam o **mesmo** corpo, e duas cópias da
     * regra divergiriam na primeira correção — a prévia prometeria um número e a
     * escrita gravaria outro.
     *
     * @param  array<string, mixed>  $data  payload já validado
     */
    public static function lineMeasure(array $data, string $key): ?string
    {
        $value = $data[$key] ?? null;

        if ($value === null || $value === '') {
            return null;
        }

        return bcadd(trim((string) $value), '0', CostRuleVocabulary::MEASURE_SCALE);
    }

    /**
     * Medidas da configuração, na forma do contrato (`null` explícito).
     *
     * `area_m2` é `null` quando falta largura **ou** altura — a ausência é
     * propagada como ausência, nunca como zero (`0` seria uma área legítima e
     * silenciosa).
     *
     * @return array{width_m: ?string, height_m: ?string, area_m2: ?string}
     */
    public function measures(?string $width, ?string $height): array
    {
        return [
            CostRuleVocabulary::MEASURE_WIDTH => $width,
            CostRuleVocabulary::MEASURE_HEIGHT => $height,
            CostRuleVocabulary::MEASURE_AREA => QuoteItemConfigurationPresenter::areaM2($width, $height),
        ];
    }

    /**
     * Uma medida específica, por `measure_field` (§4.5).
     *
     * Campo desconhecido devolve `null` (e o chamador trata como "sem medida"):
     * a lista fechada de `measure_field` é validada no cadastro, então chegar
     * aqui com campo inválido significa regra gravada fora do vocabulário — o
     * que a avaliação recusa antes, em `CostRuleConditionEvaluator`.
     */
    public function measure(?string $field, ?string $width, ?string $height): ?string
    {
        if ($field === null) {
            return null;
        }

        return $this->measures($width, $height)[$field] ?? null;
    }

    /**
     * Área exigida por uma regra que consome por geometria (T-CF-09).
     *
     * Sem largura **ou** altura a resposta é `422 configuration.measure_missing`,
     * com o rótulo da regra na mensagem (§11.1) — não se assume 1 m², não se
     * assume medida padrão e não se ignora a regra: a configuração fica
     * incompleta e o contrato diz isso.
     *
     * @param  string  $ruleLabel  `code` ou `name` da regra, para a mensagem pt-BR
     *
     * @throws ItemConfigurationException `422 configuration.measure_missing`
     */
    public function requireArea(?string $width, ?string $height, string $ruleLabel): string
    {
        $area = QuoteItemConfigurationPresenter::areaM2($width, $height);

        if ($area === null) {
            throw ItemConfigurationException::forCode(
                ItemCostCodes::MEASURE_MISSING,
                'measures',
                ['{regra}' => $ruleLabel]
            );
        }

        return $area;
    }
}
