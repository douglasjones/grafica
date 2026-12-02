<?php

namespace App\Modules\Commercial\Services;

use App\Modules\Commercial\Models\CatalogAttributeOption;
use App\Modules\Commercial\Models\CatalogItemAttribute;
use App\Modules\Commercial\Models\ItemCostEffectRule;
use App\Modules\Commercial\Support\Cost\QuoteItemMeasureResolver;
use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\Commercial\Support\ItemConfigurationException;
use App\Modules\Commercial\Support\ItemCostCodes;
use App\Modules\TechnicalSheets\Support\BcMath;
use Illuminate\Validation\ValidationException;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §4.4/§4.9 — validação de **escrita** da regra.
 *
 * A regra é declarativa e vive fora do motor (§1.4). O cadastro é o único lugar
 * onde uma linha errada pode entrar, então é aqui que o vocabulário fechado é
 * imposto: efeito fora de {@see CostRuleVocabulary::EFFECTS}, condição sem fonte
 * de dado, alvo que não é do tipo do efeito, valor obrigatório faltando,
 * precedência repetida e **qualquer** chave monetária no payload.
 *
 * ## O que este validador **não** faz
 *
 * - **Não** aplica a regra nem lê a composição: aplicabilidade é
 *   {@see \App\Modules\Commercial\Support\Cost\ItemCostRuleMatcher} +
 *   {@see \App\Modules\Commercial\Support\Cost\CostRuleConditionEvaluator}, e
 *   efeito é {@see \App\Modules\Commercial\Support\Cost\ItemCostEffectApplier}.
 * - **Não** grava nada: devolve o payload normalizado (inteiros como `int`,
 *   decimais como **string** — `D-B1-08`) e quem persiste é a camada de cima.
 * - **Não** verifica pertencimento de **alvo** (`target_stage_id`,
 *   `target_material_link_id`) à empresa e à versão por consulta
 *   (`T-RL-01`/`rule_target_foreign` no cálculo): aqui a checagem do alvo é de
 *   **forma**. O pertencimento real é conferido onde a composição existe, e
 *   isso é intencional — uma regra gravada antes de a etapa ser reescrita não
 *   deve derrubar o `PUT` de outra coisa; ela é recusada no cálculo, com código
 *   próprio (§8.2).
 * - **Verifica**, por consulta, o pertencimento do **dado da condição**: o
 *   atributo precisa ser do item **e** da empresa e a opção precisa ser do
 *   atributo (é a linha explícita de §4.5, "condição sobre atributo inexistente
 *   no item ⇒ `422 rule_condition_invalid`"). Sem isso a regra entra parecendo
 *   válida e **nunca** se aplica — silêncio, que é o que §4.4 proíbe. A
 *   checagem só roda quando `company_id` e `catalog_item_id` vêm no payload,
 *   pela mesma razão de `assertPrecedenceAvailable`: sem escopo não há o que
 *   decidir.
 *
 * ## Códigos (todos de `ItemCostCodes`, nenhum literal)
 *
 * | Situação | Código | HTTP |
 * | --- | --- | --- |
 * | efeito desconhecido **ou** desabilitado (`add_stage`, D-B1-11) | `configuration.rule_effect_unsupported` | 422 |
 * | condição desconhecida **ou** sem fonte de dado (`has_customer_material`) | `configuration.rule_condition_invalid` | 422 |
 * | alvo duplo / alvo do tipo errado / valor obrigatório faltando | `configuration.rule_target_foreign` / `rule_effect_unsupported` | 422 |
 * | chave monetária em qualquer profundidade | `configuration.rule_money_forbidden` | 422 |
 * | `precedence` repetida no item+versão | `configuration.rule_precedence_duplicated` | 422 |
 * | `consumption_source = area` sem `value_quantity` (ou fora de 4 casas) | — (**sem** `code`: erro de forma) | 422 |
 */
final class CostRuleValidator
{
    /** `precedence` é `unsignedSmallInteger` (migration da F2), sem default. */
    public const MIN_PRECEDENCE = 1;

    public const MAX_PRECEDENCE = 65535;

    /**
     * Consumo por m² ausente em `consumption_source = area` (T10-P02).
     *
     * Mensagem de **forma**, em pt-BR, sem `code`: ver
     * {@see CostRuleValidator::assertAreaConsumption()}.
     */
    public const AREA_CONSUMPTION_REQUIRED = 'Informe o consumo por m² da regra.';

    /** Consumo por m² com mais casas do que a coluna `decimal(12,4)` aceita. */
    public const AREA_CONSUMPTION_SCALE = 'O consumo por m² da regra aceita até 4 casas decimais.';

    /** Colunas de `item_cost_effect_rules` que o payload pode trazer (F2). */
    private const COLUMNS = [
        'company_id',
        'catalog_item_id',
        'technical_sheet_version_id',
        'code',
        'name',
        'is_active',
        'condition_type',
        'catalog_item_attribute_id',
        'compare_option_id',
        'compare_number_min',
        'compare_number_max',
        'compare_boolean',
        'measure_field',
        'effect_type',
        'target_stage_id',
        'target_material_link_id',
        'stage_key',
        'value_material_id',
        'value_resource_id',
        'consumption_source',
        'value_quantity',
        'value_unit',
        'factor_material_unit',
        'factor_base_unit',
        'value_minutes',
        'quantity',
        'is_primary',
        'effect_payload',
        'notes',
    ];

    private const INTEGER_COLUMNS = [
        'company_id',
        'catalog_item_id',
        'technical_sheet_version_id',
        'catalog_item_attribute_id',
        'compare_option_id',
        'target_stage_id',
        'target_material_link_id',
        'value_material_id',
        'value_resource_id',
    ];

    private const BOOLEAN_COLUMNS = ['is_active', 'compare_boolean', 'is_primary'];

    private const DECIMAL_COLUMNS = [
        'compare_number_min',
        'compare_number_max',
        'value_quantity',
        'factor_material_unit',
        'factor_base_unit',
        'value_minutes',
        'quantity',
    ];

    private const TEXT_COLUMNS = [
        'code',
        'name',
        'condition_type',
        'measure_field',
        'effect_type',
        'stage_key',
        'consumption_source',
        'value_unit',
        'notes',
    ];

    /**
     * Valida o payload de criação/edição e devolve os valores normalizados.
     *
     * @param  array<string, mixed>  $payload  colunas de `item_cost_effect_rules` já convertidas do request
     * @param  ?int  $ignoreRuleId  regra em edição (não colide consigo mesma)
     * @return array<string, mixed>
     *
     * @throws ItemConfigurationException
     */
    public function validate(array $payload, ?int $ignoreRuleId = null): array
    {
        $effect = $this->text($payload['effect_type'] ?? null);
        $condition = $this->text($payload['condition_type'] ?? null);

        $this->assertEffectSupported($effect);
        $this->assertConditionSupported($condition);
        $this->assertNoMoney($payload);
        $this->assertTarget($effect, $payload);
        $this->assertEffectValues($effect, $payload);
        $this->assertConditionValues($condition, $payload);

        $precedence = $this->assertPrecedence($payload['precedence'] ?? null);

        $this->assertPrecedenceAvailable($payload, $precedence, $ignoreRuleId);

        return $this->normalized($payload, $precedence);
    }

    /**
     * Efeito aceito? `add_stage` é reconhecido e **recusado** (§4.4, D-B1-11).
     *
     * @throws ItemConfigurationException `422 configuration.rule_effect_unsupported`
     */
    public function assertEffectSupported(?string $effect): void
    {
        if ($effect === null || ! CostRuleVocabulary::isEffectSupported($effect)) {
            throw ItemConfigurationException::forCode(
                ItemCostCodes::RULE_EFFECT_UNSUPPORTED,
                'effect_type',
                ['{effect_type}' => (string) ($effect ?? '')]
            );
        }
    }

    /**
     * Condição avaliável? `has_customer_material` é documentada e sem fonte de
     * dado — entra como condição inválida, jamais como "nunca satisfeita".
     *
     * @throws ItemConfigurationException `422 configuration.rule_condition_invalid`
     */
    public function assertConditionSupported(?string $condition): void
    {
        if (! CostRuleVocabulary::isConditionEvaluable($condition)) {
            throw ItemConfigurationException::forCode(
                ItemCostCodes::RULE_CONDITION_INVALID,
                'condition_type'
            );
        }
    }

    // ---------------------------------------------------------------------
    // Proibições (§4.9) e forma do payload
    // ---------------------------------------------------------------------

    /**
     * Nenhuma chave monetária, em **nenhuma** profundidade (§4.9 proibição 1).
     *
     * A varredura é por **token** (`cost`, `price`, `margin`, `markup`,
     * `discount`, `tax`, `rounding`… — {@see CostRuleVocabulary::MONETARY_TOKENS})
     * e não por lista fechada de nomes: assim `unit_price`, `value_cost` ou
     * `margin_percent` são pegos na primeira tentativa, sem revisão do validador.
     * O `field` da exceção é o **caminho** da chave (`effect_payload.setup_cost`)
     * para que a mensagem aponte onde o dinheiro entrou.
     *
     * @param  array<string, mixed>  $payload
     *
     * @throws ItemConfigurationException `422 configuration.rule_money_forbidden`
     */
    private function assertNoMoney(array $payload, string $path = ''): void
    {
        foreach ($payload as $key => $value) {
            $current = is_int($key) ? $path.'[]' : ($path === '' ? (string) $key : $path.'.'.$key);

            if (! is_int($key) && $this->hasMoneyToken((string) $key)) {
                throw ItemConfigurationException::forCode(
                    ItemCostCodes::RULE_MONEY_FORBIDDEN,
                    $current
                );
            }

            if (is_array($value)) {
                $this->assertNoMoney($value, $current);
            }
        }
    }

    /**
     * O alvo declarado é do tipo que o efeito exige, e **só** dele (§4.4).
     *
     * Alvo duplo é proibido pela mesma razão que o conflito de §4.6: a regra não
     * pode prometer alterar duas estruturas e o motor cumprir uma. `stage_key`
     * existe no schema para `add_stage` (etapa que ainda não tem id) e por isso
     * **não** é aceito enquanto `add_stage` estiver desabilitado — um id
     * persistido é a única forma de garantir o pertencimento à versão.
     *
     * @param  array<string, mixed>  $payload
     *
     * @throws ItemConfigurationException `422 configuration.rule_target_foreign`
     */
    private function assertTarget(?string $effect, array $payload): void
    {
        $stageId = $this->integer($payload['target_stage_id'] ?? null);
        $linkId = $this->integer($payload['target_material_link_id'] ?? null);
        $stageKey = $this->text($payload['stage_key'] ?? null);
        $expected = CostRuleVocabulary::targetOf($effect);

        if ($expected === CostRuleVocabulary::TARGET_STAGE) {
            $this->rejectTarget($linkId !== null || $stageKey !== null, 'target_stage_id');
            $this->rejectTarget($stageId === null, 'target_stage_id');

            return;
        }

        $this->rejectTarget($stageId !== null || $stageKey !== null, 'target_material_link_id');
        $this->rejectTarget($linkId === null, 'target_material_link_id');
    }

    /**
     * @throws ItemConfigurationException `422 configuration.rule_target_foreign`
     */
    private function rejectTarget(bool $violation, string $field): void
    {
        if ($violation) {
            throw ItemConfigurationException::forCode(ItemCostCodes::RULE_TARGET_FOREIGN, $field);
        }
    }

    // ---------------------------------------------------------------------
    // Valores exigidos por efeito e por condição
    // ---------------------------------------------------------------------

    /**
     * Valor obrigatório de cada efeito (§4.4).
     *
     * Sem código próprio para "valor faltando" em `ItemCostCodes` (o envelope é
     * fechado, §8.2) e sem inventar código novo, a recusa usa
     * `rule_effect_unsupported` com o motivo no `{effect_type}` — a mesma
     * convenção de {@see \App\Modules\Commercial\Support\Cost\ItemCostEffectApplier}
     * para regra gravada fora do contrato.
     *
     * `remove_stage` dispensa valor: o alvo (a etapa) basta. `remove_resource`
     * **exige** `value_resource_id` — o alvo diz **de onde** o recurso sai, mas
     * quem diz **qual** recurso sai é o valor (matriz por `effect_type` de §5.6.6,
     * `R6.2`). É a mesma falta que a avaliação recusa em
     * `ItemCostEffectApplier::removeResource()` (`A-1`, `P-B1-17(b)`): aceitá-la
     * aqui criava uma regra que **nunca** poderia ser calculada.
     *
     * @param  array<string, mixed>  $payload
     *
     * @throws ItemConfigurationException `422 configuration.rule_effect_unsupported`
     */
    private function assertEffectValues(?string $effect, array $payload): void
    {
        switch ($effect) {
            case CostRuleVocabulary::EFFECT_REPLACE_MATERIAL:
                if ($this->integer($payload['value_material_id'] ?? null) === null) {
                    $this->rejectValue($effect, 'value_material_id');
                }

                return;

            case CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION:
                $source = $this->text($payload['consumption_source'] ?? null);

                if (! in_array($source, CostRuleVocabulary::CONSUMPTION_SOURCES, true)) {
                    $this->rejectValue($effect, 'consumption_source');
                }

                // Os **dois** modos declaram `value_quantity`; o que muda é o
                // papel dela. `fixed`: a quantidade declarada do vínculo.
                // `area`: o consumo **por m²**, e a quantidade passa a ser
                // `value_quantity × area_m2` (§4.3/T-CF-09), como
                // `ItemCostEffectApplier::setMaterialConsumption()` já exige.
                // Aceitar a ausência aqui criava um cadastro que o cálculo
                // jamais aprovava (`T10-P02`, mesma classe de defeito do `A-1`).
                if ($source === CostRuleVocabulary::CONSUMPTION_AREA) {
                    $this->assertAreaConsumption($payload['value_quantity'] ?? null);
                } elseif (! $this->isPositive($payload['value_quantity'] ?? null, false)) {
                    $this->rejectValue($effect, 'value_quantity');
                }

                return;

            case CostRuleVocabulary::EFFECT_SET_MATERIAL_UNIT:
                if ($this->text($payload['value_unit'] ?? null) === null) {
                    $this->rejectValue($effect, 'value_unit');
                }

                return;

            case CostRuleVocabulary::EFFECT_SET_RUN_TIME:
            case CostRuleVocabulary::EFFECT_SET_SETUP_TIME:
                if (! $this->isPositive($payload['value_minutes'] ?? null, true)) {
                    $this->rejectValue($effect, 'value_minutes');
                }

                return;

            case CostRuleVocabulary::EFFECT_ADD_RESOURCE:
                if ($this->integer($payload['value_resource_id'] ?? null) === null) {
                    $this->rejectValue($effect, 'value_resource_id');
                }

                if (($payload['quantity'] ?? null) !== null && ! $this->isPositive($payload['quantity'] ?? null, false)) {
                    $this->rejectValue($effect, 'quantity');
                }

                return;

            case CostRuleVocabulary::EFFECT_REMOVE_RESOURCE:
                // `A-1`: o efeito retira **um** recurso da etapa; sem o valor ele
                // não diz qual. O aplicador já devolve `422 rule_effect_unsupported`
                // para essa regra (`ItemCostEffectApplier:620-624`), então aceitá-la
                // na escrita só produzia um cadastro que o cálculo jamais aprova.
                if ($this->integer($payload['value_resource_id'] ?? null) === null) {
                    $this->rejectValue($effect, 'value_resource_id');
                }

                return;
        }
    }

    /**
     * Consumo **por m²** obrigatório na regra por área (T10-P02).
     *
     * `consumption_source = area` não dispensa `value_quantity`: ela é o consumo
     * por metro quadrado e o aplicador multiplica pela área da configuração
     * (`ItemCostEffectApplier::setMaterialConsumption()`, `declarado =
     * value_quantity × area_m2` em 4 casas). Sem ela — e sem largura/altura — a
     * regra era aceita no cadastro e recusada só no cálculo, com
     * `422 configuration.rule_effect_unsupported`; é a mesma classe de defeito
     * que `A-1` fechou para `remove_resource`, agora na borda de escrita.
     *
     * ## Por que a recusa não carrega `code`
     *
     * O efeito é suportado e o vocabulário é conhecido — o que falta é um
     * **valor obrigatório**. Nenhum `configuration.*` de §8.2 descreve isso sem
     * afirmar que o efeito é inválido, e o envelope de códigos é **fechado**
     * (`ItemCostCodes`: inventar um alargaria §11.1). A recusa sai, portanto, no
     * envelope de camada 1 (`message` + `errors.value_quantity`, **sem**
     * `code`), como a faixa de `precedence` em
     * {@see CostRuleValidator::assertPrecedence()}.
     *
     * O ramo `fixed` **não** muda: continua em `rule_effect_unsupported`,
     * exatamente como antes (`consumption_source = fixed` é contrato fechado).
     *
     * ## Escala
     *
     * A coluna é `decimal(12,4)`. A camada 1 (`StoreItemCostRuleRequest`,
     * `DECIMAL_12_4`) já recusa a quinta casa; a checagem aqui existe para quem
     * chama o validador **sem** o `Request` (serviço, seed, teste) e recusa com
     * a mesma âncora `value_quantity`.
     *
     * @throws ValidationException
     */
    private function assertAreaConsumption(mixed $raw): void
    {
        $decimal = $this->decimalString($raw);

        if ($decimal === null || ! $this->isPositive($decimal, false)) {
            throw ValidationException::withMessages([
                'value_quantity' => [self::AREA_CONSUMPTION_REQUIRED],
            ]);
        }

        if (! $this->fitsScale($decimal, CostRuleVocabulary::MEASURE_SCALE)) {
            throw ValidationException::withMessages([
                'value_quantity' => [self::AREA_CONSUMPTION_SCALE],
            ]);
        }
    }

    /**
     * O decimal cabe na escala da coluna? (texto já validado como decimal)
     *
     * Conta as casas no texto — nenhum `float` toca o valor (`D-B1-08`).
     */
    private function fitsScale(string $decimal, int $scale): bool
    {
        $position = strpos($decimal, '.');

        return $position === false || strlen($decimal) - $position - 1 <= $scale;
    }

    /**
     * @throws ItemConfigurationException `422 configuration.rule_effect_unsupported`
     */
    private function rejectValue(?string $effect, string $column): void
    {
        throw ItemConfigurationException::forCode(
            ItemCostCodes::RULE_EFFECT_UNSUPPORTED,
            $column,
            ['{effect_type}' => (string) $effect.' (falta '.$column.')']
        );
    }

    /**
     * Forma do dado de apoio de cada condição (§4.5) e pertencimento do que ela
     * referencia.
     *
     * `attribute_option_in` exige **ao menos uma** opção: conjunto vazio nunca é
     * satisfeito e a regra ficaria muda no cadastro — erro de dado, não "não se
     * aplica" (§4.4).
     *
     * A forma é checada **antes** do pertencimento: sem `catalog_item_attribute_id`
     * não há o que consultar, e a recusa de forma é a que aponta o campo que o
     * usuário deixou em branco.
     *
     * @param  array<string, mixed>  $payload
     *
     * @throws ItemConfigurationException `422 configuration.rule_condition_invalid`
     */
    private function assertConditionValues(?string $condition, array $payload): void
    {
        if (in_array($condition, CostRuleVocabulary::CONDITIONS_REQUIRING_ATTRIBUTE, true)
            && $this->integer($payload['catalog_item_attribute_id'] ?? null) === null) {
            $this->rejectCondition('catalog_item_attribute_id');
        }

        $this->assertConditionBelonging($condition, $payload);

        switch ($condition) {
            case CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IS:
                if ($this->integer($payload['compare_option_id'] ?? null) === null) {
                    $this->rejectCondition('compare_option_id');
                }

                return;

            case CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN:
                $options = $payload['option_ids'] ?? $payload['compare_option_ids'] ?? [];

                if (! is_array($options) || $options === []) {
                    $this->rejectCondition('option_ids');
                }

                return;

            case CostRuleVocabulary::CONDITION_ATTRIBUTE_NUMBER_BETWEEN:
            case CostRuleVocabulary::CONDITION_MEASURE_BETWEEN:
                if ($condition === CostRuleVocabulary::CONDITION_MEASURE_BETWEEN
                    && ! in_array($this->text($payload['measure_field'] ?? null), CostRuleVocabulary::MEASURE_FIELDS, true)) {
                    $this->rejectCondition('measure_field');
                }

                $min = $this->decimalString($payload['compare_number_min'] ?? null);
                $max = $this->decimalString($payload['compare_number_max'] ?? null);

                if ($min === null || $max === null) {
                    $this->rejectCondition($min === null ? 'compare_number_min' : 'compare_number_max');
                }

                // Faixa invertida nunca é satisfeita: é erro de cadastro (§4.5).
                if (BcMath::compare($min, $max) > 0) {
                    $this->rejectCondition('compare_number_min');
                }

                return;

            case CostRuleVocabulary::CONDITION_ATTRIBUTE_BOOLEAN_IS:
                if (($payload['compare_boolean'] ?? null) === null) {
                    $this->rejectCondition('compare_boolean');
                }

                return;
        }
    }

    /**
     * @throws ItemConfigurationException `422 configuration.rule_condition_invalid`
     */
    private function rejectCondition(string $column): void
    {
        throw ItemConfigurationException::forCode(ItemCostCodes::RULE_CONDITION_INVALID, $column);
    }

    /**
     * §4.5 — o atributo é do item **e** da empresa; a opção é do atributo.
     *
     * No máximo duas consultas (atributo + opção), e nenhuma quando o payload não
     * traz o escopo (`company_id`/`catalog_item_id`) ou quando a condição não é
     * por atributo. É a única checagem por consulta desta classe, e existe porque
     * a regra que referencia atributo alheio **nunca** se aplicaria: entrar em
     * silêncio é pior do que ser recusada (§4.4, §8.4).
     *
     * @param  array<string, mixed>  $payload
     *
     * @throws ItemConfigurationException `422 configuration.rule_condition_invalid`
     */
    private function assertConditionBelonging(?string $condition, array $payload): void
    {
        if (! in_array($condition, CostRuleVocabulary::CONDITIONS_REQUIRING_ATTRIBUTE, true)) {
            return;
        }

        $companyId = $this->integer($payload['company_id'] ?? null);
        $itemId = $this->integer($payload['catalog_item_id'] ?? null);
        $attributeId = $this->integer($payload['catalog_item_attribute_id'] ?? null);

        if ($companyId === null || $itemId === null || $attributeId === null) {
            return;
        }

        $attribute = CatalogItemAttribute::query()
            ->where('company_id', $companyId)
            ->where('catalog_item_id', $itemId)
            ->find($attributeId);

        if (! $attribute instanceof CatalogItemAttribute) {
            $this->rejectCondition('catalog_item_attribute_id');
        }

        if ($condition === CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IS) {
            $optionId = $this->integer($payload['compare_option_id'] ?? null);

            if ($optionId === null || ! $this->optionBelongsTo($companyId, $attributeId, $optionId)) {
                $this->rejectCondition('compare_option_id');
            }

            return;
        }

        if ($condition !== CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN) {
            return;
        }

        $options = $payload['option_ids'] ?? $payload['compare_option_ids'] ?? [];

        if (! is_array($options) || $options === []) {
            // Só a forma: quem recusa o conjunto vazio é o `switch` de
            // `assertConditionValues`, com o mesmo `option_ids`.
            return;
        }

        foreach ($options as $raw) {
            $optionId = $this->integer($raw);

            if ($optionId === null || ! $this->optionBelongsTo($companyId, $attributeId, $optionId)) {
                $this->rejectCondition('option_ids');
            }
        }
    }

    /**
     * A opção é do atributo **e** da empresa.
     *
     * O conjunto de apoio (`item_cost_effect_rule_options`, M4) guarda ids; sem
     * esta checagem, uma opção de outro atributo — ou de outro tenant — daria uma
     * condição que nunca é satisfeita.
     */
    private function optionBelongsTo(int $companyId, int $attributeId, int $optionId): bool
    {
        return CatalogAttributeOption::query()
            ->where('company_id', $companyId)
            ->where('catalog_item_attribute_id', $attributeId)
            ->whereKey($optionId)
            ->exists();
    }

    // ---------------------------------------------------------------------
    // Precedência
    // ---------------------------------------------------------------------

    /**
     * `precedence` inteira e dentro da faixa da coluna.
     *
     * Fora da faixa é **erro de formulário**, não de domínio: não existe código
     * `configuration.*` para isso (§8.2 lista por situação, não por campo), e
     * inventar um alargaria o envelope congelado. A mensagem é a mesma que o
     * `Request` da F7 vai produzir com `integer|between`.
     *
     * @throws ValidationException
     */
    private function assertPrecedence(mixed $raw): int
    {
        $value = $this->integer($raw);

        if ($value === null || $value < self::MIN_PRECEDENCE || $value > self::MAX_PRECEDENCE) {
            throw ValidationException::withMessages([
                'precedence' => [sprintf(
                    'A precedência deve ser um número inteiro entre %d e %d.',
                    self::MIN_PRECEDENCE,
                    self::MAX_PRECEDENCE
                )],
            ]);
        }

        return $value;
    }

    /**
     * Precedência única por item+versão (§4.6, índice `unique` da F2).
     *
     * A checagem existe para devolver `422 configuration.rule_precedence_duplicated`
     * com `{n}` em vez de deixar estourar `UniqueConstraintViolationException`
     * (500). Sem `company_id`/`catalog_item_id`/`technical_sheet_version_id` no
     * payload não há escopo para decidir e a checagem é pulada — o `Request` da
     * F7 torna essas três colunas obrigatórias.
     *
     * @param  array<string, mixed>  $payload
     *
     * @throws ItemConfigurationException `422 configuration.rule_precedence_duplicated`
     */
    private function assertPrecedenceAvailable(array $payload, int $precedence, ?int $ignoreRuleId): void
    {
        $companyId = $this->integer($payload['company_id'] ?? null);
        $itemId = $this->integer($payload['catalog_item_id'] ?? null);
        $versionId = $this->integer($payload['technical_sheet_version_id'] ?? null);

        if ($companyId === null || $itemId === null || $versionId === null) {
            return;
        }

        $query = ItemCostEffectRule::query()
            ->forCompany($companyId)
            ->where('catalog_item_id', $itemId)
            ->where('technical_sheet_version_id', $versionId)
            ->where('precedence', $precedence);

        if ($ignoreRuleId !== null) {
            $query->where('id', '!=', $ignoreRuleId);
        }

        if ($query->exists()) {
            throw ItemConfigurationException::forCode(
                ItemCostCodes::RULE_PRECEDENCE_DUPLICATED,
                'precedence',
                ['{n}' => (string) $precedence]
            );
        }
    }

    // ---------------------------------------------------------------------
    // Normalização do payload e conversões sem `float` (D-B1-08)
    // ---------------------------------------------------------------------

    /**
     * Só as colunas de `item_cost_effect_rules` (F2) saem daqui, com tipo
     * coerente: `int` para ids/precedência, `bool` para flags e **string** para
     * decimal (a coluna é `decimal(…,4)`/`(…,6)` e o motor trabalha com string).
     *
     * `option_ids` fica **fora**: o conjunto de apoio é
     * `item_cost_effect_rule_options`, gravado em tabela própria depois da regra.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    private function normalized(array $payload, int $precedence): array
    {
        $normalized = [];

        foreach (self::COLUMNS as $column) {
            if (! array_key_exists($column, $payload)) {
                continue;
            }

            $value = $payload[$column];

            $normalized[$column] = match (true) {
                in_array($column, self::INTEGER_COLUMNS, true) => $this->integer($value),
                in_array($column, self::BOOLEAN_COLUMNS, true) => $value === null ? null : (bool) $value,
                in_array($column, self::DECIMAL_COLUMNS, true) => $this->decimalString($value),
                in_array($column, self::TEXT_COLUMNS, true) => $this->text($value),
                default => $value,
            };
        }

        $normalized['precedence'] = $precedence;

        return $normalized;
    }

    private function hasMoneyToken(string $key): bool
    {
        $needle = mb_strtolower($key);

        foreach (CostRuleVocabulary::MONETARY_TOKENS as $token) {
            if (str_contains($needle, $token)) {
                return true;
            }
        }

        return false;
    }

    private function integer(mixed $value): ?int
    {
        if (is_int($value)) {
            return $value;
        }

        if (is_bool($value)) {
            return $value ? 1 : 0;
        }

        if (is_float($value)) {
            return floor($value) === $value ? (int) $value : null;
        }

        if (is_string($value) && preg_match('/^-?\d+$/', trim($value)) === 1) {
            return (int) trim($value);
        }

        return null;
    }

    private function text(mixed $value): ?string
    {
        if (is_int($value) || is_float($value)) {
            return (string) $value;
        }

        if (! is_string($value)) {
            return null;
        }

        $trimmed = trim($value);

        return $trimmed === '' ? null : $trimmed;
    }

    /**
     * Decimal como **string**, nunca `float` em trânsito (D-B1-08).
     *
     * Texto que não é número devolve `null` — quem chamou recusa com o código da
     * situação, em vez de arredondar um valor que ninguém digitou.
     */
    private function decimalString(mixed $value): ?string
    {
        if (is_int($value)) {
            return (string) $value;
        }

        if (is_float($value)) {
            return BcMath::of($value);
        }

        if (! is_string($value)) {
            return null;
        }

        $trimmed = trim($value);

        if ($trimmed === '') {
            return null;
        }

        return preg_match('/^-?\d+(\.\d+)?$/', $trimmed) === 1 ? $trimmed : null;
    }

    private function isPositive(mixed $value, bool $allowZero): bool
    {
        $decimal = $this->decimalString($value);

        if ($decimal === null) {
            return false;
        }

        $comparison = BcMath::compare($decimal, '0');

        return $allowZero ? $comparison >= 0 : $comparison > 0;
    }
}
