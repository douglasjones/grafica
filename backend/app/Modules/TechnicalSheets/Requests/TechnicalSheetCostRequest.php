<?php

namespace App\Modules\TechnicalSheets\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-04.C1 §9.5 — quantidade do cálculo de custo estimado.
 *
 * `quantity` é a quantidade a produzir na unidade-base da versão (R-05) e
 * aceita até 4 casas decimais, a mesma precisão das colunas de quantidade do
 * 04.B. Só é aceito formato decimal simples: notação científica é recusada
 * porque o motor de custo trabalha com string decimal (C7), nunca com `float`.
 */
class TechnicalSheetCostRequest extends FormRequest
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
