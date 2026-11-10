<?php

namespace App\Modules\Commercial\Support\Cost;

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
