<?php

namespace App\Modules\Commercial\Support\Cost;

use App\Modules\Commercial\Models\ItemCostEffectRule;
use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\Commercial\Support\ItemConfigurationException;
use App\Modules\Commercial\Support\ItemCostCodes;
use App\Modules\TechnicalSheets\Support\BcMath;
use App\Modules\TechnicalSheets\Support\Cost\AppliedCostComposition;
use App\Modules\TechnicalSheets\Support\Cost\CompositionMaterialLink;
use App\Modules\TechnicalSheets\Support\Cost\CompositionResourceLink;
use App\Modules\TechnicalSheets\Support\Cost\CompositionStage;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostComposition;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §4.6/§4.11 — aplicação determinística dos efeitos.
 *
 * Recebe as regras **já filtradas por condição** ({@see CostRuleConditionEvaluator})
 * e devolve a composição efetiva + o registro do que foi aplicado. Não calcula
 * custo, não lê o banco e não escreve nada (passos 3–7 de §4.11 são puros).
 *
 * ## Ordem (D-B1-05, aprovada)
 *
 * 1. **Conflito primeiro** (§4.6): antes de transformar qualquer coisa, dois
 *    efeitos de **mesmo tipo + mesmo alvo** com valores diferentes ⇒
 *    `409 configuration.rule_conflict`. Nunca "último vence" — um vencedor
 *    silencioso mudaria custos já orçados quando alguém acrescentasse uma regra.
 * 2. **Fases de §4.11**, na ordem do contrato: substituições → quantidade /
 *    unidade / tempo → estrutura. Dentro da fase, `precedence ASC, effect_type, id ASC`.
 *
 * A ordem entre fases não muda o resultado porque cada efeito grava **só o seu
 * próprio campo** e `replace_material` preserva quantidade, unidade, fatores e
 * `waste_percent` (§4.7) — a única combinação que a ordem poderia inverter
 * (`replace_material` + `set_material_unit` no mesmo vínculo) converge para o
 * mesmo estado.
 *
 * ## Idempotência (§4.6, `T-RL-04`)
 *
 * Duas regras de mesmo tipo, mesmo alvo e **mesmos valores** aplicam uma vez,
 * sem erro: a segunda não altera nada e por isso **não** entra em
 * `appliedRules` — o registro lista o que mudou, não o que foi tentado.
 *
 * ## `stage_key` não resolve etapa persistida
 *
 * `stage_key` existe para etapas criadas por `add_stage` (§4.4 #6), desabilitado
 * por `D-B1-11`. Como nenhuma etapa em `technical_sheet_stages` tem chave, um
 * efeito que só traga `stage_key` cai em `422 configuration.rule_target_foreign`
 * — que é a verdade: o alvo não existe nesta composição.
 */
final class ItemCostEffectApplier
{
    /**
     * Fases de §4.11 (passos 5–7), na ordem fixa de aplicação.
     *
     * `add_stage` **não** aparece: está desabilitado (`D-B1-11`) e o vocabulário
     * ativo de {@see CostRuleVocabulary::EFFECTS} não o contém.
     *
     * @var array<int, string>
     */
    private const PHASES = [
        CostRuleVocabulary::EFFECT_REPLACE_MATERIAL,
        CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION,
        CostRuleVocabulary::EFFECT_SET_MATERIAL_UNIT,
        CostRuleVocabulary::EFFECT_SET_RUN_TIME,
        CostRuleVocabulary::EFFECT_SET_SETUP_TIME,
        CostRuleVocabulary::EFFECT_ADD_RESOURCE,
        CostRuleVocabulary::EFFECT_REMOVE_RESOURCE,
        CostRuleVocabulary::EFFECT_REMOVE_STAGE,
    ];

    public function __construct(private readonly QuoteItemMeasureResolver $measureResolver)
    {
    }

    /**
     * Composição efetiva = composição da ficha + regras aplicáveis.
     *
     * A composição recebida **não** é alterada: os DTOs de §2.1 são `readonly` e
     * cada efeito devolve uma composição **reconstruída** (ver `withStages()`),
     * para que o chamador possa hashear a original e a efetiva na mesma execução
     * (`T-HS-01`) sem cópia defensiva extra.
     *
     * @param  array<int, ItemCostEffectRule>  $rules  regras ativas e com condição satisfeita
     * @param  array<string, mixed>  $context  medida **efetiva** (`width_m`/`height_m`, já resolvida por
     *                                         `linha > configuração > ausente`), para `consumption_source = area`
     *
     * @throws ItemConfigurationException `409` conflito; `422` efeito não suportado / alvo fora da versão / medida ausente
     */
    public function apply(TechnicalSheetCostComposition $composition, array $rules, array $context = []): AppliedCostComposition
    {
        $ordered = $this->orderedRules($rules);

        $this->assertNoConflict($ordered);

        // Idempotência (§4.6): mesmo tipo + mesmo alvo + mesmos valores aplicam
        // **uma vez**. Sem isto, dois `remove_stage` idênticos derrubariam a
        // segunda regra em `rule_target_foreign` (a etapa já não existiria) —
        // e o contrato manda "sem erro".
        $unique = [];
        $seen = [];

        foreach ($ordered as $rule) {
            $key = $this->conflictKey($rule).'|'.$this->signature($rule);

            if (isset($seen[$key])) {
                continue;
            }

            $seen[$key] = true;
            $unique[] = $rule;
        }

        $effective = $composition;
        $applied = [];
        $substitutions = [];

        foreach (self::PHASES as $phase) {
            foreach ($unique as $rule) {
                if ((string) $rule->effect_type !== $phase) {
                    continue;
                }

                $outcome = $this->applyOne($effective, $rule, $context);

                $effective = $outcome['composition'];

                if ($outcome['substitution'] !== null) {
                    $substitutions[] = $outcome['substitution'];
                }

                if ($outcome['changed']) {
                    // SPEC GRAF-COM-B1-F5 §6.2: além do resumo (que a ficha usa),
                    // o registro carrega o **detalhe congelado** da regra — código,
                    // prioridade, condição, alvo, valores e parâmetros. O snapshot
                    // guarda a decisão, não a referência a uma regra que pode ser
                    // editada ou desativada depois (§6.4, `T-SN-03`). Aditivo: as
                    // seis chaves originais continuam na mesma ordem, e o hash da
                    // composição não inclui `appliedRules`.
                    $applied[] = [
                        'rule_id' => $rule->getKey() !== null ? (int) $rule->getKey() : null,
                        'code' => (string) $rule->code,
                        'name' => $rule->name !== null ? (string) $rule->name : null,
                        'effect_type' => $phase,
                        'precedence' => (int) $rule->precedence,
                        'destructive' => CostRuleVocabulary::isDestructive($phase),
                    ] + $this->ruleDetail($rule, $context);
                }
            }
        }

        return new AppliedCostComposition($effective, $applied, $substitutions);
    }

    /**
     * §6.2 — detalhe congelado de uma regra que alterou a composição.
     *
     * A composição efetiva diz **o que** foi calculado; o detalhe diz **por quê**.
     * Sem ele, o snapshot apontaria para `item_cost_effect_rules.id` e o "por quê"
     * mudaria junto com a regra — a regra pode ser editada ou desativada e o
     * orçamento já emitido passaria a exibir uma justificativa que nunca foi
     * aplicada (§6.4, `T-SN-03`). Nada aqui é derivado: é o que a regra declarava
     * no instante da aplicação, com a mesma normalização de escala do banco.
     *
     * Campos não usados pelo efeito saem como `null`, e não ausentes: o snapshot é
     * JSON congelado, e chave ausente e chave nula significam coisas diferentes
     * para quem lê o histórico depois.
     *
     * ## Condição **efetivamente avaliada** (`DD-02` / `F5-P07`)
     *
     * `condition_type`, `catalog_item_attribute_id`, `compare_*` e `measure_field`
     * são declarados na regra; `condition_option_ids` e `condition_observed` são
     * o que a avaliação **usou**. A distinção não é cosmética: o conjunto de apoio
     * de `attribute_option_in` mora em tabela filha (`item_cost_effect_rule_options`)
     * e o valor comparado mora na **configuração** — os dois mudam depois, e um
     * orçamento já emitido passaria a exibir uma justificativa que nunca foi
     * aplicada (o mesmo risco que `T-SN-03` cobre para a regra em si).
     *
     * O custo é zero: `$context` já vem montado de `trace()` e a relação
     * `options` já vem carregada em lote por `ItemCostRuleMatcher` — `loadMissing`
     * só consulta quando o chamador não carregou (nunca no caminho de produto),
     * e nenhuma regra é relida.
     *
     * @param  array<string, mixed>  $context  ver {@see CostRuleConditionEvaluator::contextFromConfiguration()}
     * @return array<string, mixed>
     */
    private function ruleDetail(ItemCostEffectRule $rule, array $context = []): array
    {
        return [
            'catalog_item_id' => $rule->catalog_item_id !== null ? (int) $rule->catalog_item_id : null,
            'technical_sheet_version_id' => $rule->technical_sheet_version_id !== null
                ? (int) $rule->technical_sheet_version_id
                : null,
            'condition_type' => $rule->condition_type !== null ? (string) $rule->condition_type : null,
            'catalog_item_attribute_id' => $rule->catalog_item_attribute_id !== null
                ? (int) $rule->catalog_item_attribute_id
                : null,
            'compare_option_id' => $rule->compare_option_id !== null ? (int) $rule->compare_option_id : null,
            'compare_number_min' => $rule->compare_number_min,
            'compare_number_max' => $rule->compare_number_max,
            'compare_boolean' => $rule->compare_boolean !== null ? (bool) $rule->compare_boolean : null,
            'measure_field' => $rule->measure_field !== null ? (string) $rule->measure_field : null,
            'target_stage_id' => $rule->target_stage_id !== null ? (int) $rule->target_stage_id : null,
            'target_material_link_id' => $rule->target_material_link_id !== null
                ? (int) $rule->target_material_link_id
                : null,
            'stage_key' => $rule->stage_key !== null ? (string) $rule->stage_key : null,
            'value_material_id' => $rule->value_material_id !== null ? (int) $rule->value_material_id : null,
            'value_resource_id' => $rule->value_resource_id !== null ? (int) $rule->value_resource_id : null,
            'consumption_source' => $rule->consumption_source !== null ? (string) $rule->consumption_source : null,
            'value_quantity' => $rule->value_quantity,
            'value_unit' => $rule->value_unit !== null ? (string) $rule->value_unit : null,
            'factor_material_unit' => $rule->factor_material_unit,
            'factor_base_unit' => $rule->factor_base_unit,
            'value_minutes' => $rule->value_minutes,
            'quantity' => $rule->quantity,
            'is_primary' => $rule->is_primary !== null ? (bool) $rule->is_primary : null,
            'notes' => $rule->notes !== null ? (string) $rule->notes : null,
            'effect_payload' => $rule->effect_payload,
            // `DD-02` (`F5-P07`): a condição efetiva, aditiva ao detalhe declarado.
            'condition_option_ids' => $this->conditionOptionIds($rule),
            'condition_observed' => $this->observedCondition($rule, $context),
        ];
    }

    /**
     * Conjunto de apoio de `attribute_option_in`, congelado em ordem crescente.
     *
     * A ordem é normalizada (`sort`) porque o hash do conjunto (`ruleSetHash()`)
     * precisa ser determinístico mesmo que a tabela filha devolva as linhas em
     * outra ordem em outro SGBD. Condição sem conjunto de apoio devolve `[]` — a
     * chave existe sempre, e o `[]` diz "não havia opções", não "não foi lido".
     *
     * @return array<int, int>
     */
    private function conditionOptionIds(ItemCostEffectRule $rule): array
    {
        $rule->loadMissing('options');

        $ids = [];

        /** @var \App\Modules\Commercial\Models\ItemCostEffectRuleOption $option */
        foreach ($rule->options as $option) {
            if ($option->catalog_attribute_option_id !== null) {
                $ids[] = (int) $option->catalog_attribute_option_id;
            }
        }

        sort($ids);

        return $ids;
    }

    /**
     * Valor que a **configuração** forneceu para a condição avaliada.
     *
     * `always` não compara nada e devolve `null` — chave nula e chave `[]` são
     * coisas diferentes num JSON congelado. Para condição por atributo, devolve a
     * escolha do cliente; para condição por medida, o valor derivado por
     * {@see QuoteItemMeasureResolver} (mesma fonte que o avaliador usou, então
     * não há segunda aritmética). Nada é consultado: tudo vem do `$context`.
     *
     * @param  array<string, mixed>  $context
     * @return array{option_id: ?int, value_number: ?string, value_boolean: ?bool, measure_value: ?string}|null
     */
    private function observedCondition(ItemCostEffectRule $rule, array $context): ?array
    {
        $attributeId = $rule->catalog_item_attribute_id !== null
            ? (int) $rule->catalog_item_attribute_id
            : null;

        $measureField = $rule->measure_field !== null ? (string) $rule->measure_field : null;

        if ($attributeId === null && $measureField === null) {
            return null;
        }

        $choice = $attributeId !== null ? ($context['choices'][$attributeId] ?? null) : null;
        $choice = is_array($choice) ? $choice : [];

        return [
            'option_id' => $choice['option_id'] ?? null,
            'value_number' => $choice['value_number'] ?? null,
            'value_boolean' => $choice['value_boolean'] ?? null,
            'measure_value' => $this->measureResolver->measure(
                $measureField,
                $context['width_m'] ?? null,
                $context['height_m'] ?? null
            ),
        ];
    }

    /**
     * Um efeito, sobre a composição **efetiva** — devolve a composição seguinte.
     *
     * Nada é mutado: os DTOs são `readonly` (§2.1) e cada efeito reconstrói só a
     * etapa que toca, o que mantém a original intacta e a aplicação determinística.
     *
     * @param  array<string, mixed>  $context
     * @return array{composition: TechnicalSheetCostComposition, changed: bool, substitution: array<string, mixed>|null}
     *
     * @throws ItemConfigurationException
     */
    private function applyOne(TechnicalSheetCostComposition $composition, ItemCostEffectRule $rule, array $context): array
    {
        return match ((string) $rule->effect_type) {
            CostRuleVocabulary::EFFECT_REPLACE_MATERIAL => $this->replaceMaterial($composition, $rule),
            CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION => $this->setMaterialConsumption($composition, $rule, $context),
            CostRuleVocabulary::EFFECT_SET_MATERIAL_UNIT => $this->setMaterialUnit($composition, $rule),
            CostRuleVocabulary::EFFECT_SET_RUN_TIME => $this->setStageMinutes($composition, $rule, true),
            CostRuleVocabulary::EFFECT_SET_SETUP_TIME => $this->setStageMinutes($composition, $rule, false),
            CostRuleVocabulary::EFFECT_ADD_RESOURCE => $this->addResource($composition, $rule),
            CostRuleVocabulary::EFFECT_REMOVE_RESOURCE => $this->removeResource($composition, $rule),
            CostRuleVocabulary::EFFECT_REMOVE_STAGE => $this->removeStage($composition, $rule),
            default => throw $this->invalidRule((string) $rule->effect_type, 'efeito fora do vocabulário'),
        };
    }

    /**
     * §4.7 — troca **só** `material_id` do vínculo.
     *
     * Quantidade, unidade, `waste_percent` e `consumption_mode` são preservados
     * literalmente (a tabela de §4.7 é explícita). Os fatores só mudam quando a
     * regra os declara — e é o que permite reaproveitar o vínculo para um
     * material de outra dimensão sem "adivinhar" conversão (DA-07).
     *
     * @return array{changed: bool, substitution: array<string, mixed>|null}
     */
    private function replaceMaterial(TechnicalSheetCostComposition $composition, ItemCostEffectRule $rule): array
    {
        [$stageIndex, $linkIndex] = $this->locateLink($composition, $rule);

        $materialId = $rule->value_material_id !== null ? (int) $rule->value_material_id : null;

        if ($materialId === null) {
            throw $this->invalidRule(CostRuleVocabulary::EFFECT_REPLACE_MATERIAL, 'sem value_material_id');
        }

        $link = $composition->stages[$stageIndex]->materials[$linkIndex];

        $replacement = new CompositionMaterialLink(
            $link->sourceLinkId,
            $materialId,
            $link->declaredQuantity,
            $link->unit,
            $rule->factor_material_unit !== null ? (string) $rule->factor_material_unit : $link->materialUnitFactor,
            $rule->factor_base_unit !== null ? (string) $rule->factor_base_unit : $link->baseUnitFactor,
            $link->wastePercent,
            $link->consumptionMode,
            $link->originRuleCode ?? $this->ruleCode($rule),
        );

        $changed = $link->materialId === null || (int) $link->materialId !== $materialId
            || $link->materialUnitFactor !== $replacement->materialUnitFactor
            || $link->baseUnitFactor !== $replacement->baseUnitFactor;

        $replaceComposition = $this->withStageLink($composition, $stageIndex, $linkIndex, $replacement);

        return [
            'composition' => $replaceComposition,
            'changed' => $changed,
            'substitution' => [
                'rule_code' => $this->ruleCode($rule),
                'stage_sequence' => $composition->stages[$stageIndex]->sequence,
                'material_link_id' => $link->sourceLinkId,
                'from_material_id' => $link->materialId,
                'to_material_id' => $materialId,
            ],
        ];
    }

    /**
     * §4.4 #2 / §4.3 — quantidade consumida do vínculo.
     *
     * `consumption_source = fixed`: `value_quantity` é a quantidade declarada.
     * `consumption_source = area`: `value_quantity` é o consumo **por m²** e a
     * quantidade declarada passa a ser `value_quantity × area_m2`, em 4 casas,
     * pela aritmética compartilhada. Sem largura/altura o caminho é
     * `422 configuration.measure_missing` (`T-CF-09`) — nunca consumo zero, nunca
     * área presumida.
     *
     * O `consumption_mode` do vínculo (`per_unit`/`per_batch`) **não** é tocado:
     * ele descreve a base de rateio da ficha (§3.11) e é ortogonal à origem da
     * quantidade.
     *
     * @param  array<string, mixed>  $context
     * @return array{changed: bool, substitution: array<string, mixed>|null}
     */
    private function setMaterialConsumption(TechnicalSheetCostComposition $composition, ItemCostEffectRule $rule, array $context): array
    {
        [$stageIndex, $linkIndex] = $this->locateLink($composition, $rule);

        $source = $rule->consumption_source !== null ? (string) $rule->consumption_source : null;

        if ($source === null || ! in_array($source, CostRuleVocabulary::CONSUMPTION_SOURCES, true)) {
            throw $this->invalidRule(CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION, 'consumption_source inválido');
        }

        if ($rule->value_quantity === null) {
            throw $this->invalidRule(CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION, 'sem value_quantity');
        }

        $perUnit = (string) $rule->value_quantity;

        $declared = $source === CostRuleVocabulary::CONSUMPTION_AREA
            ? BcMath::round(
                BcMath::mul(
                    $perUnit,
                    $this->measureResolver->requireArea(
                        $context['width_m'] ?? null,
                        $context['height_m'] ?? null,
                        $this->ruleCode($rule)
                    )
                ),
                CostRuleVocabulary::MEASURE_SCALE
            )
            : BcMath::round($perUnit, CostRuleVocabulary::MEASURE_SCALE);

        $link = $composition->stages[$stageIndex]->materials[$linkIndex];

        $next = $this->withStageLink(
            $composition,
            $stageIndex,
            $linkIndex,
            new CompositionMaterialLink(
                $link->sourceLinkId,
                $link->materialId,
                $declared,
                $link->unit,
                $link->materialUnitFactor,
                $link->baseUnitFactor,
                $link->wastePercent,
                $link->consumptionMode,
                $link->originRuleCode ?? $this->ruleCode($rule),
            )
        );

        return [
            'composition' => $next,
            'changed' => BcMath::compare($link->declaredQuantity, $declared) !== 0,
            'substitution' => null,
        ];
    }

    /**
     * §4.4 #3 — unidade de consumo do vínculo (`value_unit` + fatores).
     *
     * Os fatores são **opcionais**: quando a regra não os declara, os da ficha
     * permanecem. A conversão entre dimensões continua sendo obrigação de R-05 e
     * é bloqueada lá (`material.material_unit_factor_missing`), nunca adivinhada
     * aqui (DA-07).
     *
     * @return array{changed: bool, substitution: array<string, mixed>|null}
     */
    private function setMaterialUnit(TechnicalSheetCostComposition $composition, ItemCostEffectRule $rule): array
    {
        [$stageIndex, $linkIndex] = $this->locateLink($composition, $rule);

        $unit = $rule->value_unit !== null ? trim((string) $rule->value_unit) : '';

        if ($unit === '') {
            throw $this->invalidRule(CostRuleVocabulary::EFFECT_SET_MATERIAL_UNIT, 'sem value_unit');
        }

        $link = $composition->stages[$stageIndex]->materials[$linkIndex];

        $materialUnitFactor = $rule->factor_material_unit !== null
            ? (string) $rule->factor_material_unit
            : $link->materialUnitFactor;

        $baseUnitFactor = $rule->factor_base_unit !== null
            ? (string) $rule->factor_base_unit
            : $link->baseUnitFactor;

        $next = $this->withStageLink(
            $composition,
            $stageIndex,
            $linkIndex,
            new CompositionMaterialLink(
                $link->sourceLinkId,
                $link->materialId,
                $link->declaredQuantity,
                $unit,
                $materialUnitFactor,
                $baseUnitFactor,
                $link->wastePercent,
                $link->consumptionMode,
                $link->originRuleCode ?? $this->ruleCode($rule),
            )
        );

        return [
            'composition' => $next,
            'changed' => $link->unit !== $unit
                || $link->materialUnitFactor !== $materialUnitFactor
                || $link->baseUnitFactor !== $baseUnitFactor,
            'substitution' => null,
        ];
    }

    /**
     * §4.4 #4/#5 — tempo de execução (`run_time`) ou de preparação (`setup`).
     *
     * Regrava só o campo do próprio efeito: o irmão (execução × preparação) fica
     * intacto, porque são campos distintos e por isso não conflitam em §4.6. O
     * tempo é **por unidade** (execução) e **por lote** (preparação), na mesma
     * semântica da ficha — a regra substitui o declarado, não soma.
     *
     * @return array{changed: bool, substitution: array<string, mixed>|null}
     */
    private function setStageMinutes(TechnicalSheetCostComposition $composition, ItemCostEffectRule $rule, bool $runTime): array
    {
        [$stageIndex] = $this->locateStage($composition, $rule);

        if ($rule->value_minutes === null) {
            throw $this->invalidRule(
                $runTime ? CostRuleVocabulary::EFFECT_SET_RUN_TIME : CostRuleVocabulary::EFFECT_SET_SETUP_TIME,
                'sem value_minutes'
            );
        }

        $minutes = BcMath::round((string) $rule->value_minutes, CostRuleVocabulary::MEASURE_SCALE);
        $stage = $composition->stages[$stageIndex];
        $current = $runTime ? $stage->runTimeMinutes : $stage->setupTimeMinutes;

        $next = $this->withStage(
            $composition,
            $stageIndex,
            $this->copyStage($stage, $runTime ? $minutes : null, $runTime ? null : $minutes, null)
        );

        $changed = $current === null || BcMath::compare($current, $minutes) !== 0;

        return ['composition' => $next, 'changed' => $changed, 'substitution' => null];
    }

    /**
     * §4.4 #6 — acrescenta um recurso à etapa.
     *
     * `quantity` é a multiplicidade (default `1`); `is_primary` promove o novo
     * vínculo e **rebaixa** o anterior, porque a etapa tem no máximo um principal
     * (§2.2-C3). Idempotente por natureza: se o recurso já está na etapa, nada é
     * duplicado — reaplicar a mesma composição tem de dar o mesmo resultado
     * (`T-RL-04`).
     *
     * @return array{changed: bool, substitution: array<string, mixed>|null}
     */
    private function addResource(TechnicalSheetCostComposition $composition, ItemCostEffectRule $rule): array
    {
        [$stageIndex] = $this->locateStage($composition, $rule);

        $resourceId = $rule->value_resource_id !== null ? (int) $rule->value_resource_id : null;

        if ($resourceId === null) {
            throw $this->invalidRule(CostRuleVocabulary::EFFECT_ADD_RESOURCE, 'sem value_resource_id');
        }

        $stage = $composition->stages[$stageIndex];
        $isPrimary = (bool) $rule->is_primary;
        $multiplicity = $rule->quantity !== null
            ? BcMath::round((string) $rule->quantity, CostRuleVocabulary::MEASURE_SCALE)
            : '1.0000';

        $resources = [];
        $changed = false;
        $alreadyThere = false;

        foreach ($stage->resources as $link) {
            $sameResource = $link->productiveResourceId !== null && (int) $link->productiveResourceId === $resourceId;
            $becomesPrimary = $sameResource && $isPrimary;
            $demoted = ! $sameResource && $isPrimary && $link->isPrimary;

            if ($sameResource) {
                $alreadyThere = true;
                $changed = $changed || ($isPrimary && ! $link->isPrimary)
                    || BcMath::compare($link->multiplicity, $multiplicity) !== 0;
            }

            $changed = $changed || $demoted;

            $resources[] = new CompositionResourceLink(
                $link->sourceLinkId,
                $link->productiveResourceId,
                $sameResource ? $multiplicity : $link->multiplicity,
                $becomesPrimary ? true : ($demoted ? false : $link->isPrimary),
                $link->originRuleCode,
            );
        }

        if (! $alreadyThere) {
            $resources[] = new CompositionResourceLink(
                null,
                $resourceId,
                $multiplicity,
                $isPrimary,
                $this->ruleCode($rule)
            );

            $changed = true;
        }

        $next = $this->withStageResources($composition, $stageIndex, $resources);

        return ['composition' => $next, 'changed' => $changed, 'substitution' => null];
    }

    /**
     * §4.4 #7 — retira um recurso da etapa.
     *
     * Remover algo que não está lá é **no-op** (não é erro): a regra descreve um
     * "não deve existir" e a composição já satisfaz. Quando remove de fato, é
     * efeito **destrutivo** em §4.8 — o registro de decisão do orçamento (B2)
     * precisa saber que uma capacidade foi retirada do cálculo.
     *
     * @return array{changed: bool, substitution: array<string, mixed>|null}
     */
    private function removeResource(TechnicalSheetCostComposition $composition, ItemCostEffectRule $rule): array
    {
        [$stageIndex] = $this->locateStage($composition, $rule);

        $resourceId = $rule->value_resource_id !== null ? (int) $rule->value_resource_id : null;

        if ($resourceId === null) {
            throw $this->invalidRule(CostRuleVocabulary::EFFECT_REMOVE_RESOURCE, 'sem value_resource_id');
        }

        $stage = $composition->stages[$stageIndex];

        $resources = array_values(array_filter(
            $stage->resources,
            static fn (CompositionResourceLink $link): bool => $link->productiveResourceId === null
                || (int) $link->productiveResourceId !== $resourceId
        ));

        $next = $this->withStageResources($composition, $stageIndex, $resources);

        return [
            'composition' => $next,
            'changed' => count($resources) !== count($stage->resources),
            'substitution' => null,
        ];
    }

    /**
     * §4.4 #8 — remove a etapa inteira (efeito **destrutivo**, §4.10).
     *
     * É o único efeito que altera a lista de etapas. `assertNoConflict()` já
     * garantiu que nenhuma outra regra toca esta etapa, então a remoção não pode
     * apagar efeito de outra regra. A etapa precisa existir na composição —
     * alvo inexistente é `422 configuration.rule_target_foreign`, nunca silêncio.
     *
     * @return array{changed: bool, substitution: array<string, mixed>|null}
     */
    private function removeStage(TechnicalSheetCostComposition $composition, ItemCostEffectRule $rule): array
    {
        [$stageIndex] = $this->locateStage($composition, $rule);

        $stage = $composition->stages[$stageIndex];

        $stages = $composition->stages;
        unset($stages[$stageIndex]);

        $next = $this->withStages($composition, array_values($stages));

        return [
            'composition' => $next,
            'changed' => true,
            'substitution' => [
                'rule_code' => $this->ruleCode($rule),
                'stage_sequence' => $stage->sequence,
                'material_link_id' => null,
                'from_material_id' => null,
                'to_material_id' => null,
            ],
        ];
    }

    /**
     * Ordem total e estável de §4.6: `precedence ASC, effect_type, id ASC`.
     *
     * Também é aqui que o vocabulário é conferido **na leitura**: uma regra
     * gravada com efeito fora da lista ativa (`add_stage` incluído, por
     * `D-B1-11`) não pode ser ignorada em silêncio (§4.4).
     *
     * @param  array<int, ItemCostEffectRule>  $rules
     * @return array<int, ItemCostEffectRule>
     *
     * @throws ItemConfigurationException `422 configuration.rule_effect_unsupported`
     */
    private function orderedRules(array $rules): array
    {
        $ordered = [];

        foreach ($rules as $rule) {
            $effect = (string) $rule->effect_type;

            if (! CostRuleVocabulary::isEffectSupported($effect)) {
                throw ItemConfigurationException::forCode(
                    ItemCostCodes::RULE_EFFECT_UNSUPPORTED,
                    'effect_type',
                    ['{effect_type}' => $effect]
                );
            }

            $ordered[] = $rule;
        }

        usort($ordered, static function (ItemCostEffectRule $left, ItemCostEffectRule $right): int {
            return [
                (int) $left->precedence,
                (string) $left->effect_type,
                (int) ($left->getKey() ?? 0),
            ] <=> [
                (int) $right->precedence,
                (string) $right->effect_type,
                (int) ($right->getKey() ?? 0),
            ];
        });

        return $ordered;
    }

    /**
     * Índice da etapa-alvo na composição em construção.
     *
     * O alvo é o **id persistido** da etapa (`source_stage_id`), não a posição na
     * lista: uma regra que removeu uma etapa anterior muda os índices, e a regra
     * seguinte continua apontando para a mesma etapa física. Etapa fora da versão
     * (`422 configuration.rule_target_foreign`) nunca é "primeira parecida".
     *
     * @return array{0: int}
     *
     * @throws ItemConfigurationException
     */
    private function locateStage(TechnicalSheetCostComposition $composition, ItemCostEffectRule $rule): array
    {
        $stageId = $rule->target_stage_id !== null ? (int) $rule->target_stage_id : null;

        if ($stageId !== null) {
            foreach ($composition->stages as $index => $stage) {
                if ($stage->sourceStageId !== null && (int) $stage->sourceStageId === $stageId) {
                    return [$index];
                }
            }
        }

        throw ItemConfigurationException::forCode(ItemCostCodes::RULE_TARGET_FOREIGN, 'target_stage_id');
    }

    /**
     * Par `[etapa, vínculo]` do material-alvo (`source_link_id` do vínculo).
     *
     * @return array{0: int, 1: int}
     *
     * @throws ItemConfigurationException
     */
    private function locateLink(TechnicalSheetCostComposition $composition, ItemCostEffectRule $rule): array
    {
        $linkId = $rule->target_material_link_id !== null ? (int) $rule->target_material_link_id : null;

        if ($linkId !== null) {
            foreach ($composition->stages as $stageIndex => $stage) {
                foreach ($stage->materials as $linkIndex => $link) {
                    if ($link->sourceLinkId !== null && (int) $link->sourceLinkId === $linkId) {
                        return [$stageIndex, $linkIndex];
                    }
                }
            }
        }

        throw ItemConfigurationException::forCode(ItemCostCodes::RULE_TARGET_FOREIGN, 'target_material_link_id');
    }

    /**
     * Composição com **outra** lista de etapas.
     *
     * É a única forma de "escrever" numa composição: `TechnicalSheetCostComposition`
     * e `CompositionStage` são `readonly` (§2.1), então todo efeito devolve uma
     * instância nova e a composição recebida permanece intacta (`T-HS-01`).
     *
     * @param  array<int, CompositionStage>  $stages
     */
    private function withStages(TechnicalSheetCostComposition $composition, array $stages): TechnicalSheetCostComposition
    {
        return new TechnicalSheetCostComposition(
            $composition->sourceSheetId,
            $composition->sourceVersionId,
            $composition->sourceVersionNumber,
            $composition->baseQuantity,
            $composition->baseUnit,
            $composition->commercialUnitFactor,
            $composition->versionStatus,
            $stages,
        );
    }

    /**
     * Composição com a etapa de índice `$index` trocada por `$stage`.
     */
    private function withStage(
        TechnicalSheetCostComposition $composition,
        int $index,
        CompositionStage $stage
    ): TechnicalSheetCostComposition {
        $stages = $composition->stages;
        $stages[$index] = $stage;

        return $this->withStages($composition, $stages);
    }

    /**
     * Composição com a lista de materiais da etapa trocada.
     *
     * @param  array<int, CompositionMaterialLink>  $materials
     */
    private function withStageMaterials(
        TechnicalSheetCostComposition $composition,
        int $stageIndex,
        array $materials
    ): TechnicalSheetCostComposition {
        return $this->withStage(
            $composition,
            $stageIndex,
            $this->copyStage($composition->stages[$stageIndex], null, null, null, $materials)
        );
    }

    /**
     * Composição com **um** vínculo de material trocado (os demais preservados).
     */
    private function withStageLink(
        TechnicalSheetCostComposition $composition,
        int $stageIndex,
        int $linkIndex,
        CompositionMaterialLink $link
    ): TechnicalSheetCostComposition {
        $materials = $composition->stages[$stageIndex]->materials;
        $materials[$linkIndex] = $link;

        return $this->withStageMaterials($composition, $stageIndex, $materials);
    }

    /**
     * Composição com a lista de recursos da etapa trocada.
     *
     * @param  array<int, CompositionResourceLink>  $resources
     */
    private function withStageResources(
        TechnicalSheetCostComposition $composition,
        int $stageIndex,
        array $resources
    ): TechnicalSheetCostComposition {
        return $this->withStage(
            $composition,
            $stageIndex,
            $this->copyStage($composition->stages[$stageIndex], null, null, $resources)
        );
    }

    /**
     * Cópia da etapa com os campos que o efeito muda (`null` = preservar).
     *
     * `CompositionStage` é `readonly`: a "mutação" é sempre por substituição, e é
     * isso que garante que a composição **original** continue intacta (`T-HS-01`).
     *
     * @param  array<int, CompositionResourceLink>|null  $resources
     * @param  array<int, CompositionMaterialLink>|null  $materials
     */
    private function copyStage(
        CompositionStage $stage,
        ?string $runTimeMinutes,
        ?string $setupTimeMinutes,
        ?array $resources,
        ?array $materials = null
    ): CompositionStage {
        return new CompositionStage(
            $stage->sourceStageId,
            $stage->sequence,
            $stage->label,
            $stage->productiveOperationId,
            $runTimeMinutes ?? $stage->runTimeMinutes,
            $setupTimeMinutes ?? $stage->setupTimeMinutes,
            $stage->setupCost,
            $stage->setupCostMode,
            $stage->isOutsourced,
            $stage->outsourcedCost,
            $stage->outsourcedCostBasis,
            $materials ?? $stage->materials,
            $resources ?? $stage->resources,
            $stage->originRuleCode,
        );
    }

    /** Código da regra, para rastrear a origem do efeito (§4.10). */
    private function ruleCode(ItemCostEffectRule $rule): ?string
    {
        $code = $rule->code !== null ? trim((string) $rule->code) : '';

        return $code === '' ? null : $code;
    }

    /**
     * Regra que **não pode** ser aplicada como está.
     *
     * É sempre `422 configuration.rule_effect_unsupported`: a causa fica no
     * rótulo (`{effect_type}`), porque §11.1 fecha o catálogo e não há código
     * para "efeito sem valor obrigatório" — inventar um `code` novo quebraria o
     * contrato do envelope. A validação de escrita (F4 `CostRuleValidator`)
     * impede que a regra chegue a este ponto; aqui é a rede de segurança da
     * leitura, para regra legada ou gravada fora do cadastro.
     */
    private function invalidRule(string $effectType, string $reason): ItemConfigurationException
    {
        return ItemConfigurationException::forCode(
            ItemCostCodes::RULE_EFFECT_UNSUPPORTED,
            'effect_type',
            ['{effect_type}' => "{$effectType} ({$reason})"]
        );
    }

    /**
     * Conflito explícito (§4.6) — antes de qualquer transformação.
     *
     * Duas checagens, na ordem da tabela de decisão:
     *
     * 1. mesmo tipo + mesmo **campo** do alvo com assinaturas diferentes ⇒ `409`;
     * 2. `remove_stage` + **qualquer** outro efeito na mesma etapa ⇒ `409`
     *    (inclui `add_resource`/`remove_resource`, que a tabela cita
     *    explicitamente).
     *
     * @param  array<int, ItemCostEffectRule>  $rules
     *
     * @throws ItemConfigurationException `409 configuration.rule_conflict`
     */
    private function assertNoConflict(array $rules): void
    {
        $signatures = [];
        $removed = [];
        $touched = [];

        foreach ($rules as $rule) {
            $effect = (string) $rule->effect_type;
            $key = $this->conflictKey($rule);
            $signature = $this->signature($rule);

            if (isset($signatures[$key]) && $signatures[$key] !== $signature) {
                throw ItemConfigurationException::forCode(ItemCostCodes::RULE_CONFLICT, 'rules');
            }

            $signatures[$key] = $signature;

            $stageId = $rule->target_stage_id !== null ? (int) $rule->target_stage_id : null;

            if ($stageId === null) {
                continue;
            }

            if ($effect === CostRuleVocabulary::EFFECT_REMOVE_STAGE) {
                $removed[$stageId] = true;
            } else {
                $touched[$stageId] = true;
            }
        }

        if (array_intersect_key($removed, $touched) !== []) {
            throw ItemConfigurationException::forCode(ItemCostCodes::RULE_CONFLICT, 'rules');
        }
    }

    /**
     * Identidade do **campo** que o efeito escreve (§4.6).
     *
     * `replace_material`, `set_material_consumption` e `set_material_unit`
     * escrevem campos diferentes do mesmo vínculo e por isso não colidem entre
     * si — é o que permite a combinação recomendada em §4.8 ("cliente fornece
     * material" = `replace_material` + `set_material_consumption`).
     */
    private function conflictKey(ItemCostEffectRule $rule): string
    {
        $linkId = $rule->target_material_link_id !== null ? (int) $rule->target_material_link_id : 0;
        $stageId = $rule->target_stage_id !== null ? (int) $rule->target_stage_id : 0;
        $stageKey = $rule->stage_key !== null ? (string) $rule->stage_key : '';
        $resourceId = $rule->value_resource_id !== null ? (int) $rule->value_resource_id : 0;

        return match ((string) $rule->effect_type) {
            CostRuleVocabulary::EFFECT_REPLACE_MATERIAL => "link:{$linkId}:material",
            CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION => "link:{$linkId}:quantity",
            CostRuleVocabulary::EFFECT_SET_MATERIAL_UNIT => "link:{$linkId}:unit",
            CostRuleVocabulary::EFFECT_SET_RUN_TIME => "stage:{$stageId}:run_time",
            CostRuleVocabulary::EFFECT_SET_SETUP_TIME => "stage:{$stageId}:setup_time",
            CostRuleVocabulary::EFFECT_ADD_RESOURCE => "stage:{$stageId}:resource_add:{$resourceId}",
            CostRuleVocabulary::EFFECT_REMOVE_RESOURCE => "stage:{$stageId}:resource_remove:{$resourceId}",
            default => "stage:{$stageId}:key:{$stageKey}:removal",
        };
    }

    /**
     * Valores que o efeito escreve — comparados para decidir 409 vs idempotência.
     */
    private function signature(ItemCostEffectRule $rule): string
    {
        $values = match ((string) $rule->effect_type) {
            CostRuleVocabulary::EFFECT_REPLACE_MATERIAL => [
                $rule->value_material_id,
                $rule->factor_material_unit,
                $rule->factor_base_unit,
            ],
            CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION => [
                $rule->consumption_source,
                $rule->value_quantity,
            ],
            CostRuleVocabulary::EFFECT_SET_MATERIAL_UNIT => [
                $rule->value_unit,
                $rule->factor_material_unit,
                $rule->factor_base_unit,
            ],
            CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            CostRuleVocabulary::EFFECT_SET_SETUP_TIME => [
                $rule->value_minutes,
            ],
            CostRuleVocabulary::EFFECT_ADD_RESOURCE => [
                $rule->quantity,
                (bool) $rule->is_primary,
            ],
            default => [],
        };

        return implode('|', array_map(
            static fn (mixed $value): string => $value === null ? 'null' : (string) $value,
            $values
        ));
    }
}
