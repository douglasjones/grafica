<?php

namespace App\Modules\ProductiveProcesses\Requests;

use App\Modules\Materials\Models\Material;
use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * SPEC GRAF-BASE-03 §5.3 — cadastro de operação produtiva.
 *
 * Uma operação sempre pertence a um processo (`productive_process_id`) e seu
 * `code` é único dentro desse processo (validado também no serviço).
 *
 * Vínculos:
 * - `resources[]`: `{ id, quantity, is_primary }` — no máximo um principal;
 * - `materials[]`: `{ id, quantity, unit }` — `unit` opcional, assume a unidade
 *   do material quando omitida.
 *
 * A existência, a empresa e o status dos vínculos são validados no serviço,
 * que devolve 422 com mensagem de domínio.
 */
class StoreProductiveOperationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $companyId = $this->companyId();

        return [
            'productive_process_id' => ['required', 'integer', 'min:1'],
            'code' => [
                'required',
                'string',
                'max:40',
                'regex:/^[A-Z0-9][A-Z0-9._-]*$/',
                Rule::unique('productive_operations', 'code')
                    ->where('company_id', $companyId)
                    ->where('productive_process_id', (int) $this->input('productive_process_id'))
                    ->whereNull('deleted_at'),
            ],
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:500'],
            'sequence' => ['nullable', 'integer', 'min:1', 'max:65535'],
            'setup_time_minutes' => ['nullable', 'numeric', 'min:0', 'max:999999.99'],
            'run_time_minutes' => ['nullable', 'numeric', 'min:0', 'max:999999.9999'],
            'status' => [
                'nullable',
                'string',
                'in:' . implode(',', ProductiveOperation::STATUSES),
            ],
            'notes' => ['nullable', 'string', 'max:2000'],
            'resources' => ['nullable', 'array', 'max:50'],
            'resources.*.id' => ['required', 'integer', 'distinct', 'min:1'],
            'resources.*.quantity' => ['nullable', 'numeric', 'gt:0', 'max:999999.9999'],
            'resources.*.is_primary' => ['nullable', 'boolean'],
            'materials' => ['nullable', 'array', 'max:100'],
            'materials.*.id' => ['required', 'integer', 'distinct', 'min:1'],
            'materials.*.quantity' => ['nullable', 'numeric', 'gt:0', 'max:999999999.9999'],
            'materials.*.unit' => [
                'nullable',
                'string',
                'in:' . implode(',', Material::UNITS),
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'productive_process_id.required' => 'Informe o processo ao qual a operação pertence.',
            'productive_process_id.integer' => 'O processo informado é inválido.',
            'code.required' => 'Informe o código da operação.',
            'code.regex' => 'O código deve começar por letra ou número e conter apenas letras, números, ponto, hífen e sublinhado.',
            'code.unique' => 'Já existe uma operação com este código neste processo.',
            'name.required' => 'Informe o nome da operação.',
            'name.max' => 'O nome da operação deve ter no máximo 150 caracteres.',
            'description.max' => 'A descrição deve ter no máximo 500 caracteres.',
            'sequence.integer' => 'A ordem da operação deve ser um número inteiro.',
            'sequence.min' => 'A ordem da operação deve ser maior ou igual a 1.',
            'setup_time_minutes.numeric' => 'O tempo de preparação deve ser numérico.',
            'setup_time_minutes.min' => 'O tempo de preparação não pode ser negativo.',
            'run_time_minutes.numeric' => 'O tempo de execução deve ser numérico.',
            'run_time_minutes.min' => 'O tempo de execução não pode ser negativo.',
            'status.in' => 'O status deve ser ativo ou inativo.',
            'resources.array' => 'A lista de recursos produtivos é inválida.',
            'resources.max' => 'Vincule no máximo 50 recursos produtivos por operação.',
            'resources.*.id.required' => 'Selecione o recurso produtivo.',
            'resources.*.id.distinct' => 'O mesmo recurso produtivo foi informado mais de uma vez.',
            'resources.*.quantity.gt' => 'A quantidade do recurso produtivo deve ser maior que zero.',
            'materials.array' => 'A lista de materiais é inválida.',
            'materials.max' => 'Vincule no máximo 100 materiais por operação.',
            'materials.*.id.required' => 'Selecione o material.',
            'materials.*.id.distinct' => 'O mesmo material foi informado mais de uma vez.',
            'materials.*.quantity.gt' => 'A quantidade do material deve ser maior que zero.',
            'materials.*.unit.in' => 'A unidade de consumo informada não é permitida.',
        ];
    }

    public function attributes(): array
    {
        return [
            'productive_process_id' => 'processo',
            'code' => 'código',
            'name' => 'nome',
            'description' => 'descrição',
            'sequence' => 'ordem',
            'setup_time_minutes' => 'tempo de preparação',
            'run_time_minutes' => 'tempo de execução',
            'status' => 'status',
            'notes' => 'observações',
            'resources' => 'recursos produtivos',
            'materials' => 'materiais',
        ];
    }

    protected function prepareForValidation(): void
    {
        $payload = [];

        if (is_string($this->input('code'))) {
            $payload['code'] = mb_strtoupper(trim($this->input('code')));
        }

        foreach (['name', 'description', 'notes'] as $field) {
            if (is_string($this->input($field))) {
                $payload[$field] = trim($this->input($field));
            }
        }

        if (is_string($this->input('status'))) {
            $payload['status'] = mb_strtolower(trim($this->input('status')));
        }

        // Campos opcionais enviados como string vazia pela interface são
        // convertidos em `null` para não reprovar em `numeric`/`integer`.
        foreach (['sequence', 'setup_time_minutes', 'run_time_minutes', 'description', 'notes'] as $field) {
            if ($this->input($field) === '') {
                $payload[$field] = null;
            }
        }

        $payload['resources'] = $this->normalizeLinks($this->input('resources'));
        $payload['materials'] = $this->normalizeLinks($this->input('materials'));

        $this->merge($payload);
    }

    /**
     * Descarta linhas sem seleção (`id` vazio) e converte `is_primary` textual
     * em booleano, mantendo a estrutura aceita pelas regras de array.
     *
     * @return array<int, array<string, mixed>>
     */
    protected function normalizeLinks(mixed $links): array
    {
        if (!is_array($links)) {
            return [];
        }

        $normalized = [];

        foreach ($links as $link) {
            if (!is_array($link)) {
                continue;
            }

            $id = $link['id'] ?? null;

            if ($id === null || $id === '' || (int) $id <= 0) {
                continue;
            }

            $row = [
                'id' => (int) $id,
                'quantity' => $link['quantity'] ?? null,
            ];

            if ($row['quantity'] === '') {
                $row['quantity'] = null;
            }

            if (array_key_exists('is_primary', $link)) {
                $row['is_primary'] = filter_var(
                    $link['is_primary'],
                    FILTER_VALIDATE_BOOLEAN,
                    FILTER_NULL_ON_FAILURE
                ) ?? false;
            }

            if (array_key_exists('unit', $link)) {
                $row['unit'] = is_string($link['unit']) && trim($link['unit']) !== ''
                    ? mb_strtolower(trim($link['unit']))
                    : null;
            }

            $normalized[] = $row;
        }

        return $normalized;
    }

    /**
     * Empresa ativa resolvida pelo middleware `company.context`; o payload
     * nunca informa a empresa.
     */
    protected function companyId(): int
    {
        $companyId = (int) $this->attributes->get('company_id');

        return $companyId > 0 ? $companyId : (int) $this->user()?->company_id;
    }
}
