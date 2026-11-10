<?php

namespace App\Modules\Commercial\Support\Cost;

use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostComposition;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §4.11 — resultado do passo 7 (composição efetiva).
 *
 * Carrega a composição **já transformada** e o registro do que a transformou.
 * Existe para que o cálculo (passo 10) e o snapshot (passo 11) recebam a mesma
 * coisa: o motor não precisa saber que houve regra, e o snapshot não precisa
 * reavaliar condição para saber o que aconteceu.
 *
 * ## Só leitura
 *
 * `composition` é uma **cópia** (a original nunca é tocada — `T-HS-02` depende
 * disso), e `appliedRules`/`substitutions` são listas imutáveis por convenção:
 * nenhum item é removido depois. F5 serializa este objeto; F4 só o produz.
 */
final class AppliedCostComposition
{
    /**
     * @param  array<int, array{code: string, name: ?string, effect_type: string, precedence: int, destructive: bool, rule_id: ?int}>  $appliedRules
     *                                                                                                                                                regras que **de fato** alteraram algo, na ordem de aplicação
     * @param  array<int, array{rule_code: ?string, stage_sequence: int, material_link_id: ?int, from_material_id: ?int, to_material_id: ?int}>  $substitutions
     *                                                                                                                                                                                                    substituições de material (§4.7), para auditoria
     */
    public function __construct(
        public readonly TechnicalSheetCostComposition $composition,
        public readonly array $appliedRules = [],
        public readonly array $substitutions = [],
    ) {
    }

    /**
     * Houve alguma regra aplicada?
     *
     * `false` é o estado de "mesma composição da ficha" — o que permite `T-RL-08`
     * comparar por hash em vez de comparar objeto por objeto.
     */
    public function hasAppliedRules(): bool
    {
        return $this->appliedRules !== [];
    }

    /**
     * Códigos das regras aplicadas, na ordem de aplicação (para o snapshot).
     *
     * @return array<int, string>
     */
    public function ruleCodes(): array
    {
        return array_values(array_map(
            static fn (array $rule): string => (string) $rule['code'],
            $this->appliedRules
        ));
    }

    /**
     * Houve efeito destrutivo (`remove_stage`/`remove_resource`)?
     *
     * §7.6: só estes entram no registro de decisão do orçamento (B2). O
     * indicador é calculado aqui para que a regra "o que é destrutivo" fique em
     * {@see CostRuleVocabulary}, não repetida em cada camada.
     */
    public function isDestructive(): bool
    {
        foreach ($this->appliedRules as $rule) {
            if (($rule['destructive'] ?? false) === true) {
                return true;
            }
        }

        return false;
    }
}
