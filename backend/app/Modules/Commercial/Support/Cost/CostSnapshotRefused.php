<?php

namespace App\Modules\Commercial\Support\Cost;

use App\Modules\TechnicalSheets\Services\TechnicalSheetCostService;
use RuntimeException;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §6.1/§6.5 — recusa de **congelamento** do snapshot.
 *
 * O snapshot é a verdade do orçamento, então ele só pode registrar o que o motor
 * **executou**. Três situações impedem o registro, e nenhuma delas é erro de
 * formulário:
 *
 * | Fábrica | Quando | `status` | `code` |
 * | --- | --- | --- | --- |
 * | `versionNotActive` | a versão pinada deixou de ser ativa (D-5) | `409` | `version.not_active` (§11.2) |
 * | `notComputable` | R-16: a versão não é estruturalmente calculável, logo não há composição a congelar | `422` | `cost.blocked` (§5.4) |
 * | `chainClosed` | o snapshot indicado em `supersedes_id` já foi corrigido — a correção **encadeia**, não ramifica (§6.5) | `409` | interno (sem endpoint em B1) |
 *
 * Os dois primeiros **reusam** códigos que o produto já publica: esta classe não
 * inventa superfície de erro nova (§11.1 continua sendo a única fonte dos
 * `configuration.*`). Bloqueio de **custo** (D-2) não está aqui de propósito —
 * com composição montada o snapshot é gravado com `result`/`cost_hash`/
 * `calculated_at` nulos, exatamente o estado previsto por NUL-10.
 *
 * Quem grava é L2 (§6.1); quando B2 expuser o endpoint, ele traduz `status` e
 * `blockers` para HTTP usando o mesmo envelope de §5.4.
 */
final class CostSnapshotRefused extends RuntimeException
{
    /** Correção de snapshot já aplicada por outro snapshot (§6.5). */
    public const CODE_CHAIN_CLOSED = 'cost.snapshot_already_superseded';

    /**
     * @param  array<int, array{code: string, message: string, path: string}>  $blockers
     */
    private function __construct(
        public readonly int $status,
        // `Exception::$code` já existe (não readonly): o motivo vai em
        // `costCode`, no mesmo padrão de `ItemConfigurationException::itemCostCode()`.
        public readonly string $costCode,
        public readonly array $blockers,
        string $message
    ) {
        parent::__construct($message);
    }

    /**
     * D-5: a versão pinada não é mais ativa — o snapshot congelaria algo que o
     * motor insiste em recusar.
     *
     * @param  array<int, array{code: string, message: string, path: string}>  $blockers
     */
    public static function versionNotActive(array $blockers): self
    {
        return new self(
            409,
            TechnicalSheetCostService::CODE_VERSION_NOT_ACTIVE,
            $blockers,
            'Somente versões ativas podem ser usadas no cálculo de custo.'
        );
    }

    /**
     * R-16: sem composição não há estrutura para hashear nem insumos para
     * congelar (§6.2 exige `composition_hash`).
     *
     * @param  array<int, array{code: string, message: string, path: string}>  $blockers
     */
    public static function notComputable(array $blockers): self
    {
        return new self(
            422,
            CompositionAssembler::CODE_COST_BLOCKED,
            $blockers,
            'A versão não está pronta para o cálculo de custo.'
        );
    }

    /**
     * A cadeia de `supersedes_id` é linear: cada snapshot é corrigido **uma**
     * vez. Sem esta guarda, duas correções concorrentes ramificariam o histórico
     * e nenhuma delas seria a verdade do orçamento.
     */
    public static function chainClosed(int $snapshotId): self
    {
        return new self(
            409,
            self::CODE_CHAIN_CLOSED,
            [],
            sprintf('O snapshot #%d já foi corrigido por outro snapshot; a correção encadeia, não ramifica.', $snapshotId)
        );
    }
}
