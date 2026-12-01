<?php

namespace App\Modules\Commercial\Presenters;

use App\Modules\Commercial\Models\QuoteItemCostSnapshot;

/**
 * SPEC GRAF-COM-B2-DEV-07 (ARQ-02 **R9** §5.8) — contrato de resposta do
 * **custo congelado** (`PC-1`).
 *
 * Oito campos, exatamente os aprovados: `id`, `quote_item_configuration_id`,
 * `technical_sheet_version_id`, `quantity`, `result`, `cost_hash`,
 * `composition_hash` e `calculated_at`. Campos explícitos, nunca
 * `Model::toArray()` (§5.1).
 *
 * Ficam **fora** da resposta, e cada um por um motivo diferente:
 *
 * | Campo do registro | Por quê |
 * | --- | --- |
 * | `company_id` | a empresa é contexto da requisição, não dado do recurso (§8.4) |
 * | `catalog_item_id`, `technical_sheet_id` | já são alcançáveis pela configuração e pela versão publicadas aqui; repetir abriria três fontes para o mesmo vínculo |
 * | `created_by` | autoria é auditoria (§8.6), não contrato de leitura |
 * | `insumos`, `applied_rules`, `substitutions`, `measures` | são a **prova** interna do número e alimentam `drift`/`ruleSetHash` (§6.3.1/`D-B1-10`); publicá-los agora criaria consumidor para uma forma que ainda não foi contratada |
 * | `blockers` | ver nota abaixo |
 * | `supersedes_id` | a correção encadeada não tem rota nesta entrega (`DEV-07-P03`) |
 *
 * **Nenhum valor é recalculado**: `quantity` sai como **string** na escala da
 * coluna (`decimal(12,4)` → `"1000.0000"`), os hashes saem como o serviço
 * gravou e `result` é o envelope do motor **byte a byte** (§6.3.1: L2 não
 * recalcula nada).
 *
 * **Estado bloqueado (NUL-10)** — quando o motor grava sem resultado,
 * `result`, `cost_hash` e `calculated_at` saem **nulos em conjunto** e
 * `composition_hash` continua presente (a composição existe; o custo é que não).
 * Isso é legível por construção, e é a razão de `blockers` **não** ser
 * publicado: o motivo da pendência já é público em `CB1-E07` (`preview`) e o
 * registro guarda a lista para auditoria. Publicá-la aqui criaria um nono campo
 * fora da lista aprovada em `PC-1` — decisão registrada em `DEV-07-P01`.
 */
class CostSnapshotPresenter
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(QuoteItemCostSnapshot $snapshot): array
    {
        return [
            'id' => (int) $snapshot->id,
            'quote_item_configuration_id' => (int) $snapshot->quote_item_configuration_id,
            'technical_sheet_version_id' => (int) $snapshot->technical_sheet_version_id,
            'quantity' => (string) $snapshot->quantity,
            'result' => $snapshot->result,
            'cost_hash' => $snapshot->cost_hash,
            'composition_hash' => $snapshot->composition_hash,
            'calculated_at' => $snapshot->calculated_at?->toIso8601String(),
        ];
    }
}
