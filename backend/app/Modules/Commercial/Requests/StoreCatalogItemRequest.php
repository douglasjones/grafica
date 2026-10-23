<?php

namespace App\Modules\Commercial\Requests;

use App\Modules\Commercial\Models\CatalogItemAttribute;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-COM-02 §3.2/§3.3 — cadastro de item do catálogo.
 * SPEC GRAF-COM-02.1 §3 — tipagem de valor por característica.
 *
 * Regras centrais:
 * - `company_id` nunca vem do payload (tenant resolvido pelo `CompanyContext`);
 * - `code` é normalizado para maiúsculas e é único por empresa (serviço);
 * - `modality` e `unit` usam os enums fechados do domínio;
 * - características técnicas são relacionais: cada item traz `attributes` com
 *   `name`, `is_required`, `value_type` e `options` (lista de valores).
 *
 * `value_type` é opcional no payload por compatibilidade com clientes
 * anteriores: sem ele o serviço infere `single_select` quando há opções e
 * `text` quando não há.
 */
class StoreCatalogItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'catalog_category_id' => ['required', 'integer', 'min:1'],
            'code' => ['required', 'string', 'max:40', 'regex:#^[A-Z0-9][A-Z0-9._\-/]*$#'],
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:500'],
            'modality' => ['required', 'string', 'in:standardized,customizable'],
            'unit' => ['required', 'string', 'in:unit,thousand,square_meter,linear_meter,service'],
            'status' => ['nullable', 'string', 'in:active,inactive'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'attributes' => ['sometimes', 'array', 'max:20'],
            'attributes.*.id' => ['nullable', 'integer', 'min:1'],
            'attributes.*.name' => ['required', 'string', 'max:120'],
            'attributes.*.is_required' => ['sometimes', 'boolean'],
            'attributes.*.value_type' => [
                // `nullable` (e não `sometimes`) mantém a inferência do serviço
                // quando o cliente envia a chave com valor nulo.
                'nullable',
                'string',
                'in:' . implode(',', CatalogItemAttribute::VALUE_TYPES),
            ],
            'attributes.*.options' => ['sometimes', 'array', 'max:30'],
            'attributes.*.options.*' => ['nullable', 'string', 'max:120'],
        ];
    }

    public function messages(): array
    {
        return [
            'catalog_category_id.required' => 'Selecione a categoria do item.',
            'catalog_category_id.integer' => 'A categoria informada é inválida.',
            'code.required' => 'Informe o código do item.',
            'code.max' => 'O código do item deve ter no máximo 40 caracteres.',
            'code.regex' => 'O código aceita apenas letras, números, ponto, hífen, sublinhado e barra.',
            'name.required' => 'Informe o nome do item.',
            'name.max' => 'O nome do item deve ter no máximo 150 caracteres.',
            'description.max' => 'A descrição deve ter no máximo 500 caracteres.',
            'modality.required' => 'Selecione a modalidade do item.',
            'modality.in' => 'A modalidade deve ser padronizado ou personalizável.',
            'unit.required' => 'Selecione a unidade de medida.',
            'unit.in' => 'A unidade de medida informada não é permitida.',
            'status.in' => 'O status deve ser ativo (active) ou inativo (inactive).',
            'notes.max' => 'As observações devem ter no máximo 2000 caracteres.',
            'attributes.array' => 'As características técnicas devem ser enviadas em lista.',
            'attributes.max' => 'O item aceita no máximo 20 características técnicas.',
            'attributes.*.name.required' => 'Informe o nome de cada característica técnica.',
            'attributes.*.name.max' => 'O nome da característica deve ter no máximo 120 caracteres.',
            'attributes.*.value_type.in' => 'O tipo de valor da característica deve ser texto, numérico, seleção única ou sim/não.',
            'attributes.*.options.array' => 'As opções da característica devem ser enviadas em lista.',
            'attributes.*.options.max' => 'Cada característica aceita no máximo 30 opções.',
            'attributes.*.options.*.max' => 'Cada opção deve ter no máximo 120 caracteres.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'code' => mb_strtoupper(trim((string) $this->input('code', ''))),
            'name' => trim((string) $this->input('name', '')),
            'description' => $this->normalizeOptional($this->input('description')),
            'modality' => mb_strtolower(trim((string) $this->input('modality', ''))),
            'unit' => mb_strtolower(trim((string) $this->input('unit', ''))),
            'status' => $this->filled('status')
                ? mb_strtolower(trim((string) $this->input('status')))
                : null,
            'notes' => $this->normalizeOptional($this->input('notes')),
        ]);
    }

    private function normalizeOptional(mixed $value): ?string
    {
        $normalized = trim((string) ($value ?? ''));

        return $normalized === '' ? null : $normalized;
    }
}
