<?php

namespace App\Modules\Commercial\Requests;

/**
 * SPEC GRAF-COM-B1-ARQ-02 R4 §5.5 — camada 1 do
 * `PUT /api/v1/commercial/configurations/{id}`.
 *
 * O payload é o da criação **menos** o item de catálogo: `catalog_item_id` e
 * `technical_sheet_version_id` são imutáveis depois de criados (§5.5, D-B1-09,
 * T-CF-06) — trocar a versão é criar outra configuração. Por isso o `PUT`
 * **ignora** o item em vez de recusá-lo: como o campo não tem regra, `validated()`
 * não o devolve e o serviço nunca o vê. Recusar seria inventar uma validação que
 * §8.2 não prevê.
 *
 * As regras de camada 1 são **as mesmas** de
 * {@see StoreQuoteItemConfigurationRequest} (herdadas, não copiadas): qualquer
 * ajuste no payload tem de valer igual nas duas rotas, e duas listas paralelas
 * divergiriam na primeira alteração.
 *
 * Nenhum campo monetário é aceito: o custo é sempre derivado (§5.5, DA-03) e não
 * existe coluna de custo em L2.
 */
class UpdateQuoteItemConfigurationRequest extends StoreQuoteItemConfigurationRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return self::payloadRules();
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return self::payloadMessages();
    }
}
