<?php

namespace App\Modules\Commercial\Support\Cost;

use App\Modules\Commercial\Models\ItemCostEffectRule;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §4.5 / §1.3 — quais regras **valem** para este item.
 *
 * É o passo 6 do pipeline (§4.11): depois de montar o contexto da configuração
 * (`CostRuleConditionEvaluator::contextFromConfiguration()`), esta classe decide
 * *quais* regras alteram a composição. Quem altera é
 * {@see ItemCostEffectApplier} — aqui nada é aplicado.
 *
 * ## Uma leitura para N regras (`T-RL-06`)
 *
 * `load()` faz **duas** consultas fixas — a lista de regras e o conjunto de
 * apoio `item_cost_effect_rule_options` (por `with('options')`), independente do
 * número de regras. Sem o *eager load* a condição `attribute_option_in` faria
 * uma consulta por regra, e o custo do cálculo passaria a depender do cadastro.
 * O filtro fino (condição satisfeita) roda em memória sobre o contexto montado
 * uma única vez.
 *
 * ## Isolamento multiempresa
 *
 * `forCompany()` é **obrigatório** e não tem valor padrão: a versão da ficha já
 * é resolvida com `company_id` em L3 (D-B1-03), mas a regra é dado do Comercial
 * e precisa do próprio pré-filtro (§1.4, "defesa em profundidade"). Regra de
 * outra empresa não só não aparece: ela nunca é carregada.
 *
 * ## Regra inativa não é erro
 *
 * `is_active = false` sai da consulta, portanto a composição resultante é
 * idêntica à da ficha — o que `T-RL-08` prova comparando os dois hashes, em vez
 * de comparar objeto por objeto.
 */
final class ItemCostRuleMatcher
{
    public function __construct(private readonly CostRuleConditionEvaluator $evaluator)
    {
    }

    /**
     * Regras do item+versão cuja condição é satisfeita, na ordem de aplicação
     * (`precedence`, depois tipo e id — ordem total, sem empate).
     *
     * @param  array<string, mixed>  $context  ver {@see CostRuleConditionEvaluator::contextFromConfiguration()}
     * @return array<int, ItemCostEffectRule>
     *
     * @throws \App\Modules\Commercial\Support\ItemConfigurationException `422 configuration.rule_condition_invalid`
     */
    public function applicable(int $companyId, int $catalogItemId, int $versionId, array $context): array
    {
        $applicable = [];

        foreach ($this->load($companyId, $catalogItemId, $versionId) as $rule) {
            if ($this->evaluator->matches($rule, $context)) {
                $applicable[] = $rule;
            }
        }

        return $applicable;
    }

    /**
     * Leitura em lote das regras ativas do item+versão da empresa.
     *
     * @return \Illuminate\Support\Collection<int, ItemCostEffectRule>
     */
    public function load(int $companyId, int $catalogItemId, int $versionId)
    {
        return ItemCostEffectRule::query()
            ->forCompany($companyId)
            ->where('catalog_item_id', $catalogItemId)
            ->where('technical_sheet_version_id', $versionId)
            ->where('is_active', true)
            ->with('options')
            ->orderBy('precedence')
            ->orderBy('effect_type')
            ->orderBy('id')
            ->get();
    }
}
