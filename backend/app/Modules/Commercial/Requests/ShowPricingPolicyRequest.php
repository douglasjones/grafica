<?php

namespace App\Modules\Commercial\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §5.7 (`CB1-E14`) — camada 1 do
 * `GET /api/v1/commercial/pricing-policies/{id}`.
 *
 * O único parâmetro de leitura do contrato é `version` (§5.7, "`?version=`"):
 * ausente, a resposta traz a **última** versão em `data.version`; informado, a
 * versão pedida. `version` é o número **sequencial da política** (1, 2, 3…),
 * nunca o `id` da linha — pedir `?version=7` numa política com 3 versões é
 * `404 pricing.policy_not_found` com âncora em `errors.version` (§11.4), e não
 * "versão mais próxima": o histórico de preço não admite aproximação.
 *
 * Parâmetros de leitura **fora** do contrato são ignorados (não alteram a
 * resposta e não há o que descartar em silêncio, ao contrário do corpo de
 * escrita): só `version` muda o resultado, e ele é validado aqui.
 */
class ShowPricingPolicyRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'version' => ['nullable', 'integer', 'min:1'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'version.integer' => 'A versão informada deve ser um número.',
            'version.min' => 'A versão informada deve ser um número a partir de 1.',
        ];
    }

    public function authorize(): bool
    {
        return true;
    }

    /**
     * Número da versão pedida, ou `null` quando o parâmetro não foi enviado
     * (o serviço então devolve a última versão da política).
     */
    public function versionNumber(): ?int
    {
        $value = $this->query('version');

        if ($value === null || $value === '') {
            return null;
        }

        return (int) $value;
    }
}
