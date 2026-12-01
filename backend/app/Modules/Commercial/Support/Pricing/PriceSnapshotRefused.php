<?php

namespace App\Modules\Commercial\Support\Pricing;

use RuntimeException;

/**
 * Recusa de **congelamento** do preço (SPEC GRAF-COM-B1-ARQ-02 §6.5 aplicado ao
 * preço, `D-F6-01`).
 *
 * Mesmo desenho de {@see \App\Modules\Commercial\Support\Cost\CostSnapshotRefused},
 * e pela mesma razão: o snapshot de preço registra o que o motor **executou**, e
 * quando a gravação é impossível a falha não é de formulário. Das três recusas
 * do custo, só **uma** existe aqui:
 *
 * | Fábrica | Quando | `status` | `code` |
 * | --- | --- | --- | --- |
 * | `chainClosed` | o snapshot indicado em `supersedes_id` já foi corrigido — a correção **encadeia**, não ramifica (§6.5) | `409` | interno (sem endpoint em B1) |
 *
 * `version_not_active` e R-16 **não** aparecem: nem um nem outro chegam ao preço
 * como recusa própria. Quem os detecta é o snapshot de **custo** (F5), e o preço
 * os recebe já congelados — quando o custo não tem `result`, a resposta é
 * `422 pricing.cost_unavailable` com os bloqueios do motor **encaminhados** em
 * `errors.calculation_blockers` (§11.5). Reemitir `cost.blocked` aqui criaria
 * dois códigos para o mesmo fato.
 *
 * Quem grava é `QuoteItemPriceSnapshotService`; quando B2/B3 expuserem a
 * correção de preço, o chamador traduz `status` para HTTP — não há código novo
 * de §11.5 a inventar.
 */
final class PriceSnapshotRefused extends RuntimeException
{
    /** Correção de preço já aplicada por outro snapshot (§6.5). */
    public const CODE_CHAIN_CLOSED = 'pricing_snapshot.chain_closed';

    private function __construct(
        public readonly int $status,
        // `Exception::$code` não serve: é int e já existe. O motivo vai em
        // `pricingSnapshotCode`, como `CostSnapshotRefused::$costCode`.
        public readonly string $pricingSnapshotCode,
        string $message
    ) {
        parent::__construct($message);
    }

    /**
     * A cadeia de `supersedes_id` é linear: cada preço é corrigido **uma** vez.
     * Sem esta guarda, duas correções concorrentes ramificariam o histórico e
     * nenhuma delas seria o preço do orçamento.
     */
    public static function chainClosed(int $snapshotId): self
    {
        return new self(
            409,
            self::CODE_CHAIN_CLOSED,
            sprintf(
                'O preço #%d já foi corrigido por outro snapshot; a correção encadeia, não ramifica.',
                $snapshotId
            )
        );
    }
}
