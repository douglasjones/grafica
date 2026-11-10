<?php

namespace App\Modules\Commercial\Requests;

/**
 * SPEC GRAF-COM-B1-ARQ-02 R6.1 §5.6.3 — camada 1 do
 * `PUT /api/v1/commercial/cost-rules/{id}`.
 *
 * Mesma whitelist fechada do `POST` (29 chaves, `D-9`): só muda o que o `PUT`
 * muda. Três diferenças, todas de §5.6.3:
 *
 * 1. **imutáveis** deixam de ser obrigatórios — `catalog_item_id`,
 *    `technical_sheet_version_id` e `code` só aceitam o valor já persistido
 *    (eco idempotente). Omitir **não** é alterar: o serviço repõe o valor do
 *    banco; mandar valor diferente responde `422 errors.<campo>` **sem** `code`
 *    (camada 1). Trocar item/versão é **outra** regra, não uma edição;
 * 2. `precedence` continua **obrigatória** — a unicidade é verificada ignorando
 *    a própria regra (`validate($payload, $ignoreRuleId)`);
 * 3. `is_active` continua **rejeitada**: o `PUT` preserva o estado lido do
 *    banco, nunca do corpo (`D-8`).
 *
 * O corpo é o **conjunto completo** das chaves que o `condition_type`/
 * `effect_type` de destino exigem; campo opcional **omitido** é gravado como
 * `null` (limpo), porque num `PUT` parcial “ausente” e “nulo” seriam
 * indistinguíveis (`D-3`). Quem lê o payload assim é
 * {@see StoreItemCostRuleRequest::rulePayload()}.
 */
class UpdateItemCostRuleRequest extends StoreItemCostRuleRequest
{
    /**
     * `code` idem: imutável depois do `POST` — é a chave de endereçamento do
     * erro (`errors.rules.{code}`, §4.13.2).
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return array_merge(parent::rules(), [
            'code' => ['nullable', 'string', 'max:40'],
        ]);
    }

    /**
     * Escopo imutável: opcional no corpo, conferido contra o banco pelo serviço.
     *
     * @return array<string, mixed>
     */
    protected function scopeRules(): array
    {
        return [
            'catalog_item_id' => ['nullable', 'integer', 'min:1'],
            'technical_sheet_version_id' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
