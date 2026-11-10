<?php

namespace App\Modules\Commercial\Support;

/**
 * SPEC GRAF-COM-B1-F4 §4.4/§4.5 — vocabulário **fechado** das regras de custo.
 *
 * A regra de custo é "condição → efeito" sobre a composição (§4.1) e não carrega
 * dinheiro (§4.9, proibição 1). Este arquivo é a **única** fonte das duas listas
 * fechadas — efeitos e condições —, para que cadastro (`CostRuleValidator`),
 * cálculo (`CostRuleConditionEvaluator`/`ItemCostEffectApplier`) e teste não
 * discordem sobre o que existe (§4.4: "tipo desconhecido ⇒ 422, nunca ignora").
 *
 * ## `add_stage` está fora do vocabulário **ativo**
 *
 * `D-B1-11` continua pendente do Gerente (§3.5.1, §4.4, §4.8): sem
 * `setup_cost_mode` explícito, a etapa criada por regra nasceria na modalidade
 * legada `stage` e cairia **sempre** em `stage.setup_cost_missing`. Enquanto a
 * decisão não existir, o contrato manda desabilitar o efeito
 * (`commercial.cost_rules.effects.add_stage = false`). Ele fica **nomeado** em
 * {@see CostRuleVocabulary::DISABLED_EFFECTS} para que a recusa seja explícita e
 * testável — e não é aceito em {@see CostRuleVocabulary::EFFECTS}.
 *
 * ## Condição `has_customer_material` sem fonte de dado
 *
 * §4.5 descreve a condição como "item exige material do cliente (atributo
 * `boolean` marcado no item)", mas **não existe** coluna de marcação em
 * `catalog_items` nem em `catalog_item_attributes` (as migrations da F2 não
 * criam nenhuma, e esta fase não pode criar migration). Inventar a marcação —
 * por nome de atributo, por convenção de código — seria presumir comportamento
 * ausente (§4.9 proibição 3). Por isso a condição é reconhecida como
 * **documentada** e **recusada** no cadastro (`CostRuleValidator`), com a
 * pendência registrada no relatório da fase.
 */
final class CostRuleVocabulary
{
    // ---------------------------------------------------------------------
    // Efeitos (§4.4) — oito ativos, `add_stage` desabilitado por D-B1-11
    // ---------------------------------------------------------------------

    public const EFFECT_REPLACE_MATERIAL = 'replace_material';

    public const EFFECT_SET_MATERIAL_CONSUMPTION = 'set_material_consumption';

    public const EFFECT_SET_MATERIAL_UNIT = 'set_material_unit';

    public const EFFECT_SET_RUN_TIME = 'set_run_time';

    public const EFFECT_SET_SETUP_TIME = 'set_setup_time';

    public const EFFECT_ADD_STAGE = 'add_stage';

    public const EFFECT_REMOVE_STAGE = 'remove_stage';

    public const EFFECT_ADD_RESOURCE = 'add_resource';

    public const EFFECT_REMOVE_RESOURCE = 'remove_resource';

    /**
     * Efeitos aceitos no cadastro a partir do F4 (§4.4 #1-#5 e #7-#9).
     *
     * `add_stage` (#6) **não** está aqui: ver o cabeçalho.
     *
     * @var array<int, string>
     */
    public const EFFECTS = [
        self::EFFECT_REPLACE_MATERIAL,
        self::EFFECT_SET_MATERIAL_CONSUMPTION,
        self::EFFECT_SET_MATERIAL_UNIT,
        self::EFFECT_SET_RUN_TIME,
        self::EFFECT_SET_SETUP_TIME,
        self::EFFECT_REMOVE_STAGE,
        self::EFFECT_ADD_RESOURCE,
        self::EFFECT_REMOVE_RESOURCE,
    ];

    /**
     * Efeitos nomeados no contrato e desabilitados nesta fase (`D-B1-11`).
     *
     * @var array<int, string>
     */
    public const DISABLED_EFFECTS = [
        self::EFFECT_ADD_STAGE,
    ];

    /** Alvo do efeito é uma etapa persistida (`target_stage_id`). */
    public const TARGET_STAGE = 'stage';

    /** Alvo do efeito é um vínculo de material (`target_material_link_id`). */
    public const TARGET_MATERIAL_LINK = 'material_link';

    /**
     * Alvo estrutural de cada efeito aceito (§4.4).
     *
     * @var array<string, string>
     */
    public const TARGETS = [
        self::EFFECT_REPLACE_MATERIAL => self::TARGET_MATERIAL_LINK,
        self::EFFECT_SET_MATERIAL_CONSUMPTION => self::TARGET_MATERIAL_LINK,
        self::EFFECT_SET_MATERIAL_UNIT => self::TARGET_MATERIAL_LINK,
        self::EFFECT_SET_RUN_TIME => self::TARGET_STAGE,
        self::EFFECT_SET_SETUP_TIME => self::TARGET_STAGE,
        self::EFFECT_REMOVE_STAGE => self::TARGET_STAGE,
        self::EFFECT_ADD_RESOURCE => self::TARGET_STAGE,
        self::EFFECT_REMOVE_RESOURCE => self::TARGET_STAGE,
    ];

    // ---------------------------------------------------------------------
    // Condições (§4.5)
    // ---------------------------------------------------------------------

    public const CONDITION_ALWAYS = 'always';

    public const CONDITION_ATTRIBUTE_OPTION_IS = 'attribute_option_is';

    public const CONDITION_ATTRIBUTE_OPTION_IN = 'attribute_option_in';

    public const CONDITION_ATTRIBUTE_NUMBER_BETWEEN = 'attribute_number_between';

    public const CONDITION_ATTRIBUTE_BOOLEAN_IS = 'attribute_boolean_is';

    public const CONDITION_MEASURE_BETWEEN = 'measure_between';

    public const CONDITION_HAS_CUSTOMER_MATERIAL = 'has_customer_material';

    /**
     * Condições do vocabulário (§4.5), na ordem do contrato.
     *
     * @var array<int, string>
     */
    public const CONDITIONS = [
        self::CONDITION_ALWAYS,
        self::CONDITION_ATTRIBUTE_OPTION_IS,
        self::CONDITION_ATTRIBUTE_OPTION_IN,
        self::CONDITION_ATTRIBUTE_NUMBER_BETWEEN,
        self::CONDITION_ATTRIBUTE_BOOLEAN_IS,
        self::CONDITION_MEASURE_BETWEEN,
        self::CONDITION_HAS_CUSTOMER_MATERIAL,
    ];

    /**
     * Condições que dependem de um atributo do item
     * (`catalog_item_attribute_id` obrigatório).
     *
     * @var array<int, string>
     */
    public const CONDITIONS_REQUIRING_ATTRIBUTE = [
        self::CONDITION_ATTRIBUTE_OPTION_IS,
        self::CONDITION_ATTRIBUTE_OPTION_IN,
        self::CONDITION_ATTRIBUTE_NUMBER_BETWEEN,
        self::CONDITION_ATTRIBUTE_BOOLEAN_IS,
    ];

    /**
     * Condições que dependem do conjunto de apoio
     * `item_cost_effect_rule_options`.
     *
     * @var array<int, string>
     */
    public const CONDITIONS_USING_OPTION_SET = [
        self::CONDITION_ATTRIBUTE_OPTION_IN,
    ];

    /**
     * Condições documentadas em §4.5 **sem fonte de dado** no schema atual.
     *
     * Ver o cabeçalho: recusadas no cadastro, com pendência registrada.
     *
     * @var array<int, string>
     */
    public const CONDITIONS_WITHOUT_DATA_SOURCE = [
        self::CONDITION_HAS_CUSTOMER_MATERIAL,
    ];

    // ---------------------------------------------------------------------
    // Medidas (§4.3) e consumo por geometria
    // ---------------------------------------------------------------------

    public const MEASURE_WIDTH = 'width_m';

    public const MEASURE_HEIGHT = 'height_m';

    public const MEASURE_AREA = 'area_m2';

    /**
     * Campos de medida aceitos em `measure_field` (§4.5).
     *
     * @var array<int, string>
     */
    public const MEASURE_FIELDS = [
        self::MEASURE_WIDTH,
        self::MEASURE_HEIGHT,
        self::MEASURE_AREA,
    ];

    /** Escala declarada da medida e da quantidade consumida (§4.3). */
    public const MEASURE_SCALE = 4;

    public const CONSUMPTION_FIXED = 'fixed';

    public const CONSUMPTION_AREA = 'area';

    /**
     * `consumption_source` de `set_material_consumption` (§4.4 #2).
     *
     * @var array<int, string>
     */
    public const CONSUMPTION_SOURCES = [
        self::CONSUMPTION_FIXED,
        self::CONSUMPTION_AREA,
    ];

    // ---------------------------------------------------------------------
    // Proibições (§4.9 proibição 5 / T-RL-07)
    // ---------------------------------------------------------------------

    /**
     * Tokens que denunciam **dinheiro** em qualquer profundidade do payload.
     *
     * §4.9 proíbe que a regra altere `reference_cost`, `hourly_cost`,
     * `fixed_setup_cost`, `setup_cost`, `outsourced_cost`, preço, margem,
     * desconto, imposto ou arredondamento. A varredura é por **token** (não por
     * lista fechada de nomes) justamente para pegar a tentativa nova
     * (`unit_price`, `value_cost`, `margin_percent`) sem precisar de revisão.
     *
     * @var array<int, string>
     */
    public const MONETARY_TOKENS = [
        'cost',
        'price',
        'preco',
        'margin',
        'margem',
        'markup',
        'discount',
        'desconto',
        'tax',
        'imposto',
        'currency',
        'moeda',
        'rounding',
        'arredondamento',
    ];

    /**
     * Efeito aceito no cadastro? (§4.4)
     */
    public static function isEffectSupported(?string $effect): bool
    {
        return in_array($effect, self::EFFECTS, true);
    }

    /**
     * Efeito nomeado no contrato e desabilitado por decisão pendente?
     */
    public static function isEffectDisabled(?string $effect): bool
    {
        return in_array($effect, self::DISABLED_EFFECTS, true);
    }

    /**
     * Condição conhecida — inclusive as sem fonte de dado.
     */
    public static function isConditionKnown(?string $condition): bool
    {
        return in_array($condition, self::CONDITIONS, true);
    }

    /**
     * Condição avaliável hoje?
     */
    public static function isConditionEvaluable(?string $condition): bool
    {
        return self::isConditionKnown($condition)
            && !in_array($condition, self::CONDITIONS_WITHOUT_DATA_SOURCE, true);
    }

    /**
     * Alvo estrutural do efeito (`stage` ou `material_link`).
     */
    public static function targetOf(?string $effect): ?string
    {
        return self::TARGETS[$effect] ?? null;
    }

    /**
     * O efeito é destrutivo (§4.8)? Só estes entram no registro de decisão do
     * orçamento (§7.6) — registro do B2, não desta fase.
     */
    public static function isDestructive(?string $effect): bool
    {
        return in_array($effect, [self::EFFECT_REMOVE_STAGE, self::EFFECT_REMOVE_RESOURCE], true);
    }

    /**
     * Lista canônica de efeitos para a tela de cadastro (F7) — nunca inclui os
     * desabilitados.
     *
     * @return array<int, array{value: string, label: string}>
     */
    public static function effectOptions(): array
    {
        $labels = [
            self::EFFECT_REPLACE_MATERIAL => 'Substituir material',
            self::EFFECT_SET_MATERIAL_CONSUMPTION => 'Alterar consumo do material',
            self::EFFECT_SET_MATERIAL_UNIT => 'Alterar unidade de consumo',
            self::EFFECT_SET_RUN_TIME => 'Alterar tempo de execução',
            self::EFFECT_SET_SETUP_TIME => 'Alterar tempo de preparação',
            self::EFFECT_REMOVE_STAGE => 'Remover etapa',
            self::EFFECT_ADD_RESOURCE => 'Acrescentar recurso',
            self::EFFECT_REMOVE_RESOURCE => 'Remover recurso',
        ];

        $options = [];

        foreach (self::EFFECTS as $effect) {
            $options[] = ['value' => $effect, 'label' => $labels[$effect]];
        }

        return $options;
    }
}
