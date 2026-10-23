<?php

namespace App\Modules\Materials\Requests;

use App\Modules\Materials\Models\Material;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-01 §3.2/§3.3 — cadastro de material/insumo gráfico.
 *
 * Regras centrais:
 * - `company_id` nunca vem do payload (tenant resolvido pelo `CompanyContext`);
 * - `code` é normalizado para maiúsculas e é único por empresa (serviço);
 * - `material_category_id` é validado contra a empresa no serviço (uma
 *   categoria de outra empresa nunca é aceita);
 * - `type` e `unit` usam os enums fechados do domínio;
 * - `reference_cost` aceita de 0 até 99.999.999.999,9999 (4 casas decimais);
 * - `cost_updated_at` é a data de vigência do custo inicial; quando omitida o
 *   serviço usa a data corrente no momento do cadastro.
 */
class StoreMaterialRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'material_category_id' => ['required', 'integer', 'min:1'],
            'code' => ['required', 'string', 'max:40', 'regex:#^[A-Z0-9][A-Z0-9._\-/]*$#'],
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:500'],
            'type' => ['required', 'string', 'in:' . implode(',', Material::TYPES)],
            'unit' => ['required', 'string', 'in:' . implode(',', Material::UNITS)],
            'reference_cost' => ['required', 'numeric', 'min:0', 'max:99999999999.9999'],
            'cost_updated_at' => ['nullable', 'date_format:Y-m-d'],
            'status' => ['nullable', 'string', 'in:active,inactive'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function messages(): array
    {
        return [
            'material_category_id.required' => 'Selecione a categoria do material.',
            'material_category_id.integer' => 'A categoria informada é inválida.',
            'code.required' => 'Informe o código do material.',
            'code.max' => 'O código do material deve ter no máximo 40 caracteres.',
            'code.regex' => 'O código aceita apenas letras, números, ponto, hífen, sublinhado e barra.',
            'name.required' => 'Informe o nome do material.',
            'name.max' => 'O nome do material deve ter no máximo 150 caracteres.',
            'description.max' => 'A descrição deve ter no máximo 500 caracteres.',
            'type.required' => 'Selecione o tipo do material.',
            'type.in' => 'O tipo de material informado não é permitido.',
            'unit.required' => 'Selecione a unidade de medida.',
            'unit.in' => 'A unidade de medida informada não é permitida.',
            'reference_cost.required' => 'Informe o custo de referência.',
            'reference_cost.numeric' => 'O custo de referência deve ser um valor numérico.',
            'reference_cost.min' => 'O custo de referência não pode ser negativo.',
            'reference_cost.max' => 'O custo de referência excede o limite permitido.',
            'cost_updated_at.date_format' => 'A data de vigência do custo deve estar no formato AAAA-MM-DD.',
            'status.in' => 'O status deve ser ativo (active) ou inativo (inactive).',
            'notes.max' => 'As observações devem ter no máximo 2000 caracteres.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'code' => mb_strtoupper(trim((string) $this->input('code', ''))),
            'name' => trim((string) $this->input('name', '')),
            'description' => $this->normalizeOptional($this->input('description')),
            'type' => mb_strtolower(trim((string) $this->input('type', ''))),
            'unit' => mb_strtolower(trim((string) $this->input('unit', ''))),
            'cost_updated_at' => $this->normalizeOptional($this->input('cost_updated_at')),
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
