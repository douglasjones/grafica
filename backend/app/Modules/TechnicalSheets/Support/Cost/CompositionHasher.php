<?php

namespace App\Modules\TechnicalSheets\Support\Cost;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §6.3 / D-B1-06 — os **dois** hashes da composição.
 *
 * `composition_hash` responde "é a **mesma estrutura**?"; `cost_hash` responde
 * "é o **mesmo dinheiro**?". São dois de propósito: se o hash de composição
 * carregasse custo, todo reajuste de `reference_cost` faria a aprovação de B3
 * (vinculada a `payload_fingerprint`, DA-07/DA-08) parecer adulterada — e o gate
 * perderia a confiança para a qual existe (§6.3, `[INFERÊNCIA]`).
 *
 * ## Formato (fechado nesta fase)
 *
 * - `sha256` do **JSON canônico**: `ksort` recursivo, sem espaços
 *   (`JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE`), `null` explícito.
 * - Decimais **sempre string** na escala do domínio (4 casas; 6 nos fatores de
 *   unidade) — nunca `float` (`D-B1-08`): `0.5` vira `"0.5000"` e `2` vira
 *   `"2.0000"`, de modo que a mesma grandeza não gere dois hashes.
 * - Resultado: **64 caracteres hexadecimais minúsculos**, sem prefixo — é o que
 *   a coluna `char(64)` de `quote_item_cost_snapshots` aceita (§9.5).
 * - **Nunca** inclui `calculated_at`, `now()`, nome de arquivo ou ordem de
 *   consulta: `cost_hash` ordena os insumos por `(type, id)` antes de hashear,
 *   então duas leituras em ordens diferentes produzem o mesmo hash (T-HS-02).
 *
 * ## O que fica **fora** do `composition_hash`, e por quê
 *
 * | Campo do DTO | Fora porque |
 * | --- | --- |
 * | `source_sheet_id`, `source_version_id`, `source_version_number` | identificam **procedência**, não estrutura: duas versões com a mesma composição têm a mesma estrutura, e é isso que o `drift` compara (§6.4) |
 * | `version_status` | é estado da versão (rascunho/ativa), não composição — ativar uma versão mudaria o hash sem nada estrutural mudar (§2.1: status "só para o envelope") |
 * | `setup_cost`, `outsourced_cost` | são **valores** declarados (dinheiro); §6.3 proíbe custo no hash de composição — eles entram no `cost_hash` via `totals` |
 *
 * `outsourced_cost_basis` **fica dentro**: é a base de cobrança
 * (`per_unit`/`per_batch`), estrutura que muda a conta.
 *
 * ## Camada (SPEC GRAF-COM-B1-ARQ-FIX-02 §3.3)
 *
 * L3: o hash é **função pura** dos DTOs da composição e da projeção monetária —
 * nenhum modelo, nenhuma consulta, nenhum vocabulário comercial. Ele vive aqui
 * porque quem publica `composition_hash`/`cost_hash` no resultado é o motor
 * (§3.9), e um motor que importa L2 para hashear reinstala a dependência que
 * esta SPEC corta. L2 consome a mesma função: o `QuoteItemCostSnapshotService`
 * apenas **persiste** o valor (§6.3.1) e usa `canonicalJson()` para hashear o
 * registro do snapshot, sem recalcular custo.
 */
final class CompositionHasher
{
    public const ALGORITHM = 'sha256';

    /** Escala dos decimais do domínio (§2.5.1). */
    public const SCALE = 4;

    /** Escala dos fatores de unidade (`decimal(16,6)`). */
    public const FACTOR_SCALE = 6;

    /**
     * `composition_hash` — estrutura apenas.
     */
    public function compositionHash(TechnicalSheetCostComposition $composition): string
    {
        return $this->hash($this->structure($composition));
    }

    /**
     * `cost_hash` — dinheiro apenas (`quantity` + `totals` + `insumos[].unit_cost`).
     *
     * **`quantity` é a quantidade na UNIDADE BASE** (`result.quantity`), não a
     * quantidade comercial (`result.commercial_quantity`, que é `Q ÷ f_c` e é
     * `null` quando não há fator). A distinção é a errata `P-B1-21`/`ACH-01`: o
     * envelope publica as duas grandezas e tratá-las como a mesma produz erro
     * silencioso de **1.000×** com fator milheiro. `snapshot.quantity` repete a
     * mesma grandeza (base), porque é a coluna que o Comercial congela.
     *
     * @param  string  $quantity  quantidade **na unidade base** da execução (`result.quantity`)
     * @param  array<string, string|int|null>  $totals  `result.totals` do envelope do motor
     * @param  array<int, array{type?: string, id?: int, unit_cost?: string|null}>  $insumos
     *                                                                                       custos unitários usados na execução (material/recurso), em qualquer ordem
     */
    public function costHash(string $quantity, array $totals, array $insumos = []): string
    {
        return $this->hash($this->money($quantity, $totals, $insumos));
    }

    /**
     * JSON canônico de um payload arbitrário (§6.3).
     *
     * Exposto porque F5 grava `applied_rules`/`substitutions` e o `drift`
     * precisa comparar pelo mesmo critério — duplicar `ksort` + flags em outro
     * arquivo reabriria a porta para dois "canônicos" diferentes.
     *
     * @param  array<string, mixed>  $payload
     */
    public function canonicalJson(array $payload): string
    {
        $sorted = $this->sortKeys($payload);

        return (string) json_encode($sorted, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }

    /**
     * Projeção **estrutural** do DTO — a única entrada de `composition_hash`.
     *
     * @return array<string, mixed>
     */
    public function structure(TechnicalSheetCostComposition $composition): array
    {
        return [
            'base_quantity' => $this->decimal($composition->baseQuantity, self::SCALE),
            'base_unit' => $composition->baseUnit,
            'commercial_unit_factor' => $this->decimal($composition->commercialUnitFactor, self::SCALE),
            'stages' => array_map(
                fn (CompositionStage $stage): array => $this->stage($stage),
                $composition->stages
            ),
        ];
    }

    /**
     * Projeção de uma etapa (sem `setup_cost`, que é dinheiro).
     *
     * @return array<string, mixed>
     */
    private function stage(CompositionStage $stage): array
    {
        return [
            'sequence' => $stage->sequence,
            'label' => $stage->label,
            'productive_operation_id' => $stage->productiveOperationId,
            'run_time_minutes' => $this->decimal($stage->runTimeMinutes, self::SCALE),
            'setup_time_minutes' => $this->decimal($stage->setupTimeMinutes, self::SCALE),
            // Modalidade **resolvida** (`resolvedSetupCostMode()`): legado e
            // mode novo com a mesma modalidade precisam gerar o mesmo hash.
            'setup_cost_mode' => $stage->resolvedSetupCostMode(),
            'is_outsourced' => $stage->isOutsourced,
            'outsourced_cost_basis' => $stage->outsourcedCostBasis,
            'origin_rule_code' => $stage->originRuleCode,
            'materials' => array_map(
                fn (CompositionMaterialLink $link): array => [
                    'material_id' => $link->materialId,
                    'declared_quantity' => $this->decimal($link->declaredQuantity, self::SCALE),
                    'unit' => $link->unit,
                    'material_unit_factor' => $this->decimal($link->materialUnitFactor, self::FACTOR_SCALE),
                    'base_unit_factor' => $this->decimal($link->baseUnitFactor, self::FACTOR_SCALE),
                    'waste_percent' => $this->decimal($link->wastePercent, self::SCALE),
                    'consumption_mode' => $link->consumptionMode,
                    'origin_rule_code' => $link->originRuleCode,
                ],
                $stage->materials
            ),
            'resources' => array_map(
                fn (CompositionResourceLink $link): array => [
                    'productive_resource_id' => $link->productiveResourceId,
                    'multiplicity' => $this->decimal($link->multiplicity, self::SCALE),
                    'is_primary' => $link->isPrimary,
                    'origin_rule_code' => $link->originRuleCode,
                ],
                $stage->resources
            ),
        ];
    }

    /**
     * Projeção monetária — a única entrada de `cost_hash`.
     *
     * `totals` é hasheado com as chaves ordenadas (`ksort`); os insumos são
     * ordenados por `(type, id)` **antes** de virar lista, para que a ordem de
     * uma consulta sem `ORDER BY` não mude o hash.
     *
     * @param  array<string, string|int|null>  $totals
     * @param  array<int, array{type?: string, id?: int, unit_cost?: string|null}>  $insumos
     * @return array<string, mixed>
     */
    private function money(string $quantity, array $totals, array $insumos): array
    {
        $rows = [];

        foreach ($insumos as $insumo) {
            $rows[] = [
                'type' => (string) ($insumo['type'] ?? ''),
                'id' => (int) ($insumo['id'] ?? 0),
                'unit_cost' => $this->decimal($insumo['unit_cost'] ?? null, self::SCALE),
            ];
        }

        usort($rows, static function (array $left, array $right): int {
            return [$left['type'], $left['id']] <=> [$right['type'], $right['id']];
        });

        $amounts = [];

        foreach ($totals as $key => $value) {
            $amounts[(string) $key] = $this->decimal($value === null ? null : (string) $value, self::SCALE);
        }

        ksort($amounts);

        return [
            'quantity' => $this->decimal($quantity, self::SCALE),
            'totals' => $amounts,
            'insumos' => $rows,
        ];
    }

    /**
     * Decimal como string de escala fixa — sem `float` em nenhum passo.
     *
     * `bcadd($valor, '0', $escala)` formata com zeros à direita e **trunca** o
     * excedente; como todo valor que chega aqui já está na escala da coluna de
     * origem (`decimal(…,4)` ou `decimal(…,6)`), o truncamento nunca perde
     * dígito significativo. `null` continua `null` (explícito, §6.3).
     */
    private function decimal(?string $value, int $scale): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }

        return bcadd($value, '0', $scale);
    }

    /**
     * `ksort` recursivo (§6.3: "chaves ordenadas").
     *
     * @param  array<mixed>  $payload
     * @return array<mixed>
     */
    private function sortKeys(array $payload): array
    {
        $isList = array_is_list($payload);

        foreach ($payload as $key => $value) {
            if (is_array($value)) {
                $payload[$key] = $this->sortKeys($value);
            }
        }

        if (! $isList) {
            ksort($payload);
        }

        return $payload;
    }

    /**
     * @param  array<mixed>  $payload
     */
    private function hash(array $payload): string
    {
        return hash(self::ALGORITHM, $this->canonicalJson($payload));
    }
}
