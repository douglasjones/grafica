<?php

namespace App\Modules\Commercial\Support\Cost;

use App\Modules\Commercial\Models\ItemCostEffectRule;
use App\Modules\Commercial\Models\ItemCostEffectRuleOption;
use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Models\QuoteItemConfigurationChoice;
use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\Commercial\Support\ItemConfigurationException;
use App\Modules\Commercial\Support\ItemCostCodes;
use App\Modules\TechnicalSheets\Support\BcMath;
use Illuminate\Support\Collection;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §4.5 — avaliação da **condição** de uma regra.
 *
 * A regra só altera a composição quando a condição é satisfeita (§4.1); este
 * avaliador responde `bool` e **não** aplica nada. Separar as duas
 * responsabilidades é o que permite `T-RL-08` (regra inativa/inaplicável) ser
 * provado sem compor efeito nenhum.
 *
 * ## Contexto é dado, não consulta
 *
 * O contexto é montado **uma vez** por {@see CostRuleConditionEvaluator::contextFromConfiguration()}
 * e reaproveitado por todas as regras do item (`T-RL-06`: N regras, uma leitura
 * de escolhas). Forma:
 *
 * ```php
 * [
 *   'choices' => [12 => ['option_id' => 34, 'value_number' => '2.5000', 'value_boolean' => null]],
 *   'width_m' => '0.9000',
 *   'height_m' => '0.4500',
 * ]
 * ```
 *
 * A chave de `choices` é `catalog_item_attribute_id`: a configuração tem no
 * máximo **uma** escolha por atributo (§4.2), então a chave é única por
 * construção e a busca é O(1).
 *
 * ## Condição desconhecida nunca é "verdadeira"
 *
 * `has_customer_material` não tem fonte de dado (ver `CostRuleVocabulary`) e o
 * cadastro a recusa. Se uma linha antiga chegar aqui com condição fora do
 * vocabulário avaliável, a resposta é `422 configuration.rule_condition_invalid`
 * — jamais `true` (aplicaria efeito indevido) nem `false` (ignoraria regra em
 * silêncio, §4.4).
 *
 * ## Dado de apoio ausente também é erro, nunca "sempre verdadeiro"
 *
 * O `CostRuleValidator` exige a **forma** de cada condição no cadastro (§4.5).
 * Esta classe repete a exigência na **leitura**, pela mesma razão que
 * {@see ItemCostEffectApplier} revalida o efeito: uma linha gravada fora do
 * cadastro (importação, seed, edição manual) não pode virar regra muda nem,
 * pior, regra eterna — sem os dois limites, `attribute_number_between` seria
 * satisfeita por **qualquer** valor e sem `measure_field` válido
 * `measure_between` nunca seria satisfeita. Os dois casos são dado inválido
 * (`422 configuration.rule_condition_invalid`, §8.2 linha 12), não
 * "não se aplica". A lista de exigências é a **mesma** do validador: nenhuma
 * coluna é opcional de um lado e obrigatória do outro.
 */
final class CostRuleConditionEvaluator
{
    public function __construct(private readonly QuoteItemMeasureResolver $measureResolver)
    {
    }

    /**
     * Contexto de avaliação a partir da configuração já carregada.
     *
     * Não toca o banco: exige `choices` carregado (`with('choices')`) e falha de
     * forma explícita se as medidas não vierem — o custo de uma leitura
     * silenciosa aqui seria uma regra de área decidindo sobre medida `null`.
     *
     * ## Medida efetiva (Task 5 / Pacote 1A)
     *
     * Quando `$effectiveMeasures` é informado — o resultado de
     * {@see QuoteItemMeasureResolver::forConfiguration()}, isto é,
     * `linha > configuração > ausente` —, **é ele** que alimenta
     * `width_m`/`height_m`. Sem o parâmetro o contexto é o histórico: as medidas
     * da própria configuração. O parâmetro entra opcional de propósito, para que
     * todo chamador que ainda raciocina por configuração
     * (`CompositionAssembler::applyCostRules`) continue com a leitura anterior,
     * sem medida de linha nenhuma.
     *
     * @param  array{width_m?: ?string, height_m?: ?string}|null  $effectiveMeasures
     * @return array{choices: array<int, array{option_id: ?int, value_number: ?string, value_boolean: ?bool}>, width_m: ?string, height_m: ?string}
     */
    public static function contextFromConfiguration(
        QuoteItemConfiguration $configuration,
        ?array $effectiveMeasures = null
    ): array {
        $choices = [];

        $loaded = $configuration->relationLoaded('choices') ? $configuration->choices : collect();

        /** @var QuoteItemConfigurationChoice $choice */
        foreach ($loaded as $choice) {
            $choices[(int) $choice->catalog_item_attribute_id] = [
                'option_id' => $choice->catalog_attribute_option_id !== null
                    ? (int) $choice->catalog_attribute_option_id
                    : null,
                'value_number' => $choice->value_number !== null ? (string) $choice->value_number : null,
                'value_boolean' => $choice->value_boolean !== null ? (bool) $choice->value_boolean : null,
            ];
        }

        $width = $effectiveMeasures !== null
            ? ($effectiveMeasures['width_m'] ?? null)
            : ($configuration->width_m !== null ? (string) $configuration->width_m : null);

        $height = $effectiveMeasures !== null
            ? ($effectiveMeasures['height_m'] ?? null)
            : ($configuration->height_m !== null ? (string) $configuration->height_m : null);

        return [
            'choices' => $choices,
            'width_m' => $width,
            'height_m' => $height,
        ];
    }

    /**
     * A condição da regra é satisfeita pelo contexto?
     *
     * `always` é a única condição sem dependência (§4.5). Todas as demais
     * dependem de uma escolha do item ou das medidas, e todas respondem `false`
     * quando o dado exigido **não existe** na configuração: ausência não é
     * satisfação. A exceção é a condição fora do vocabulário avaliável — e a
     * condição cujo **dado de apoio** está incompleto —, que é erro de dado
     * (`422`), não `false`.
     *
     * @param  array<string, mixed>  $context  ver {@see CostRuleConditionEvaluator::contextFromConfiguration()}
     *
     * @throws ItemConfigurationException `422 configuration.rule_condition_invalid`
     */
    public function matches(ItemCostEffectRule $rule, array $context): bool
    {
        $condition = (string) $rule->condition_type;

        if (! CostRuleVocabulary::isConditionEvaluable($condition)) {
            // Cobre tanto o tipo fora da lista quanto `has_customer_material`
            // (documentada, sem fonte de dado): nenhuma das duas pode ser
            // tratada como "não se aplica".
            throw ItemConfigurationException::forCode(
                ItemCostCodes::RULE_CONDITION_INVALID,
                'condition_type'
            );
        }

        $this->assertConditionData($rule, $condition);

        return match ($condition) {
            CostRuleVocabulary::CONDITION_ALWAYS => true,
            CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IS => $this->optionIs($rule, $context),
            CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN => $this->optionIn($rule, $context),
            CostRuleVocabulary::CONDITION_ATTRIBUTE_NUMBER_BETWEEN => $this->numberBetween($rule, $context),
            CostRuleVocabulary::CONDITION_ATTRIBUTE_BOOLEAN_IS => $this->booleanIs($rule, $context),
            CostRuleVocabulary::CONDITION_MEASURE_BETWEEN => $this->measureBetween($rule, $context),
            default => throw ItemConfigurationException::forCode(
                ItemCostCodes::RULE_CONDITION_INVALID,
                'condition_type'
            ),
        };
    }

    /**
     * §4.5 — o dado de apoio da condição existe e é coerente?
     *
     * Espelha, no lado da leitura, o que o
     * {@see \App\Modules\Commercial\Services\CostRuleValidator} exige no
     * cadastro: mesma lista de exigências, mesmo `field` de recusa. O `422` é
     * a única barreira contra a regra que **parece** válida e age como
     * "sempre verdadeira" (faixa sem limites) ou como "nunca se aplica"
     * (campo de medida desconhecido) — as duas alterariam custo por engano.
     *
     * @throws ItemConfigurationException `422 configuration.rule_condition_invalid`
     */
    private function assertConditionData(ItemCostEffectRule $rule, string $condition): void
    {
        if (in_array($condition, CostRuleVocabulary::CONDITIONS_REQUIRING_ATTRIBUTE, true)
            && $this->attributeIdOf($rule) === 0) {
            $this->rejectCondition('catalog_item_attribute_id');
        }

        switch ($condition) {
            case CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IS:
                if ($rule->compare_option_id === null) {
                    $this->rejectCondition('compare_option_id');
                }

                return;

            case CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN:
                // Conjunto vazio nunca é satisfeito e a regra ficaria muda no
                // cadastro — erro de dado, não "não se aplica" (§4.4).
                if ($this->allowedOptionsOf($rule)->isEmpty()) {
                    $this->rejectCondition('option_ids');
                }

                return;

            case CostRuleVocabulary::CONDITION_ATTRIBUTE_NUMBER_BETWEEN:
                $this->assertRange($rule);

                return;

            case CostRuleVocabulary::CONDITION_MEASURE_BETWEEN:
                if (! in_array($this->measureFieldOf($rule), CostRuleVocabulary::MEASURE_FIELDS, true)) {
                    $this->rejectCondition('measure_field');
                }

                $this->assertRange($rule);

                return;

            case CostRuleVocabulary::CONDITION_ATTRIBUTE_BOOLEAN_IS:
                if ($rule->compare_boolean === null) {
                    $this->rejectCondition('compare_boolean');
                }

                return;
        }
    }

    /**
     * Faixa fechada: **os dois** limites e `min <= max` (§4.5).
     *
     * Faixa invertida nunca é satisfeita e limite ausente era, até esta
     * revisão, o único caminho capaz de tornar a condição sempre verdadeira.
     *
     * @throws ItemConfigurationException `422 configuration.rule_condition_invalid`
     */
    private function assertRange(ItemCostEffectRule $rule): void
    {
        if ($rule->compare_number_min === null) {
            $this->rejectCondition('compare_number_min');
        }

        if ($rule->compare_number_max === null) {
            $this->rejectCondition('compare_number_max');
        }

        if (BcMath::compare((string) $rule->compare_number_min, (string) $rule->compare_number_max) > 0) {
            $this->rejectCondition('compare_number_min');
        }
    }

    /**
     * @throws ItemConfigurationException `422 configuration.rule_condition_invalid`
     */
    private function rejectCondition(string $column): void
    {
        throw ItemConfigurationException::forCode(ItemCostCodes::RULE_CONDITION_INVALID, $column);
    }

    /** Id do atributo da regra, `0` quando não declarado. */
    private function attributeIdOf(ItemCostEffectRule $rule): int
    {
        return $rule->catalog_item_attribute_id !== null ? (int) $rule->catalog_item_attribute_id : 0;
    }

    private function measureFieldOf(ItemCostEffectRule $rule): ?string
    {
        return $rule->measure_field !== null ? (string) $rule->measure_field : null;
    }

    /**
     * Conjunto de apoio `item_cost_effect_rule_options` (§4.5).
     *
     * `loadMissing` mantém a promessa de `T-RL-06`: com `with('options')` no
     * carregamento em lote, nenhuma consulta nova; sem ele, no máximo uma por
     * regra, memorizada na própria instância.
     *
     * @return Collection<int, ItemCostEffectRuleOption>
     */
    private function allowedOptionsOf(ItemCostEffectRule $rule): Collection
    {
        $rule->loadMissing('options');

        return $rule->options;
    }

    /**
     * Escolha do atributo da regra, ou `null` quando o item não foi configurado
     * para ele.
     *
     * @param  array<string, mixed>  $context
     * @return array{option_id: ?int, value_number: ?string, value_boolean: ?bool}|null
     */
    private function choiceOf(ItemCostEffectRule $rule, array $context): ?array
    {
        $attributeId = $this->attributeIdOf($rule);

        if ($attributeId <= 0) {
            return null;
        }

        $choice = $context['choices'][$attributeId] ?? null;

        return is_array($choice) ? $choice : null;
    }

    /**
     * @param  array<string, mixed>  $context
     */
    private function optionIs(ItemCostEffectRule $rule, array $context): bool
    {
        $choice = $this->choiceOf($rule, $context);
        $optionId = $rule->compare_option_id !== null ? (int) $rule->compare_option_id : 0;

        return $choice !== null
            && $choice['option_id'] !== null
            && $optionId > 0
            && $choice['option_id'] === $optionId;
    }

    /**
     * Conjunto de apoio `item_cost_effect_rule_options` (§4.5).
     *
     * A coleção é lida da relação já carregada (`with('options')`): a avaliação
     * de N regras continua sendo **uma** consulta por lote (`T-RL-06`), nunca
     * uma por regra.
     *
     * @param  array<string, mixed>  $context
     */
    private function optionIn(ItemCostEffectRule $rule, array $context): bool
    {
        $choice = $this->choiceOf($rule, $context);

        if ($choice === null || $choice['option_id'] === null) {
            return false;
        }

        $allowed = $this->allowedOptionsOf($rule);

        /** @var ItemCostEffectRuleOption $option */
        foreach ($allowed as $option) {
            if ((int) $option->catalog_attribute_option_id === $choice['option_id']) {
                return true;
            }
        }

        return false;
    }

    /**
     * Faixa **inclusiva** de `value_number` (4 casas).
     *
     * Comparação por `bccomp` na escala da coluna (`decimal(15,4)`) para não
     * passar por `float` (`D-B1-08`). Os dois limites são obrigatórios
     * (`assertRange`), então a faixa nunca é "sempre verdadeira" por omissão.
     *
     * @param  array<string, mixed>  $context
     */
    private function numberBetween(ItemCostEffectRule $rule, array $context): bool
    {
        $choice = $this->choiceOf($rule, $context);

        if ($choice === null || $choice['value_number'] === null) {
            return false;
        }

        return $this->withinRange(
            (string) $choice['value_number'],
            (string) $rule->compare_number_min,
            (string) $rule->compare_number_max
        );
    }

    /**
     * @param  array<string, mixed>  $context
     */
    private function booleanIs(ItemCostEffectRule $rule, array $context): bool
    {
        $choice = $this->choiceOf($rule, $context);

        if ($choice === null || $choice['value_boolean'] === null || $rule->compare_boolean === null) {
            return false;
        }

        return $choice['value_boolean'] === (bool) $rule->compare_boolean;
    }

    /**
     * Faixa inclusiva de uma medida da configuração (`width_m`/`height_m`/`area_m2`).
     *
     * Sem a medida exigida a resposta é `false` — a configuração simplesmente não
     * satisfaz a condição. O `422 configuration.measure_missing` (T-CF-09) é
     * outro caminho: acontece quando a regra **se aplica** e o **efeito** exige
     * área, não quando a própria condição depende dela.
     *
     * @param  array<string, mixed>  $context
     */
    private function measureBetween(ItemCostEffectRule $rule, array $context): bool
    {
        $value = $this->measureResolver->measure(
            $this->measureFieldOf($rule),
            $context['width_m'] ?? null,
            $context['height_m'] ?? null
        );

        if ($value === null) {
            return false;
        }

        return $this->withinRange(
            $value,
            (string) $rule->compare_number_min,
            (string) $rule->compare_number_max
        );
    }

    /**
     * `min <= value <= max`, com os dois limites exigidos por
     * {@see self::assertRange()}.
     *
     * Usa {@see BcMath::compare()} (escala interna 12) em vez de `bccomp` direto:
     * é o mesmo núcleo que compara quantidade e custo no motor, então a decisão de
     * faixa não pode divergir dele por escala.
     */
    private function withinRange(string $value, string $min, string $max): bool
    {
        if (BcMath::compare($value, $min) < 0) {
            return false;
        }

        return BcMath::compare($value, $max) <= 0;
    }
}
