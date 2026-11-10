<?php

namespace App\Modules\Commercial\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §5.4 — quantidade da **prévia de custo** do item
 * (`CB1-E07`).
 *
 * Idêntico em semântica ao `TechnicalSheetCostRequest` (§5.4: "idêntico em
 * semântica ao `TechnicalSheetCostRequest`"): a quantidade é a da peça no item
 * de orçamento, na unidade-base da versão pinada, com até 4 casas — a precisão
 * das colunas de quantidade do 04.B. Só formato decimal simples: notação
 * científica é recusada porque o motor trabalha com string decimal (C7), nunca
 * com `float`.
 *
 * A camada 1 (§8.1) cuida de presença/tipo/faixa; que a quantidade seja
 * calculável e que a versão esteja ativa é decisão do serviço e do motor.
 */
class PreviewItemCostRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'quantity' => ['required', 'numeric', 'gt:0', 'regex:/^\d{1,10}(\.\d{1,4})?$/'],
        ];
    }

    public function messages(): array
    {
        return [
            'quantity.required' => 'Informe a quantidade a produzir.',
            'quantity.numeric' => 'A quantidade deve ser um número.',
            'quantity.gt' => 'A quantidade deve ser maior que zero.',
            'quantity.regex' => 'A quantidade deve ser um número decimal com até 4 casas (ex.: 1000 ou 250.5).',
        ];
    }

    protected function prepareForValidation(): void
    {
        $quantity = $this->input('quantity');

        if (is_string($quantity)) {
            $this->merge(['quantity' => trim($quantity)]);
        }
    }
}
