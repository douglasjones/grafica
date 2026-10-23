<?php

namespace App\Modules\ProductiveResources\Requests;

use App\Modules\ProductiveResources\Models\ProductiveResource;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * SPEC GRAF-BASE-02 §4.1 — cadastro de recurso produtivo.
 *
 * `code` é normalizado em maiúsculas e precisa ser único dentro da empresa.
 * `hourly_cost` é obrigatório no cadastro (é a base de cálculo do custo
 * hora-máquina); `capacity_per_hour`/`capacity_unit` são opcionais e devem ser
 * informados em par.
 * GRAF-BASE-02.1 acrescenta, todos OPCIONAIS para preservar a compatibilidade
 * dos payloads já aceitos pela GRAF-BASE-02:
 * - `max_width_mm` / `max_height_mm` — envelope máximo de trabalho;
 * - `nominal_speed` / `speed_unit` — velocidade nominal e sua unidade, em par
 *   obrigatório (não se aceita unidade sem velocidade nem velocidade sem
 *   unidade);
 * - `setup_time_minutes` — tempo de preparação;
 * - `fixed_setup_cost` — custo fixo de preparação (default 0 na aplicação).
 *
 * `capacity_per_hour`/`capacity_unit` continuam aceitos como representação
 * legada (GRAF-BASE-02) e são preservados integralmente.
 */
class StoreProductiveResourceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $companyId = $this->companyId();

        return [
            'code' => [
                'required',
                'string',
                'max:40',
                'regex:/^[A-Z0-9][A-Z0-9._-]*$/',
                Rule::unique('productive_resources', 'code')
                    ->where('company_id', $companyId)
                    ->whereNull('deleted_at'),
            ],
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:500'],
            'type' => ['required', 'string', 'in:' . implode(',', ProductiveResource::TYPES)],
            'manufacturer' => ['nullable', 'string', 'max:100'],
            'model' => ['nullable', 'string', 'max:100'],
            'serial_number' => ['nullable', 'string', 'max:60'],
            'max_width_mm' => ['nullable', 'numeric', 'min:0', 'max:9999999999.99'],
            'max_height_mm' => ['nullable', 'numeric', 'min:0', 'max:9999999999.99'],
            'capacity_per_hour' => ['nullable', 'numeric', 'min:0', 'max:9999999999.99'],
            'capacity_unit' => [
                'nullable',
                'required_with:capacity_per_hour',
                'string',
                'in:' . implode(',', ProductiveResource::CAPACITY_UNITS),
            ],
            'nominal_speed' => [
                'nullable',
                'numeric',
                'min:0',
                'max:9999999999.99',
                'required_with:speed_unit',
            ],
            'speed_unit' => [
                'nullable',
                'string',
                'in:' . implode(',', ProductiveResource::SPEED_UNITS),
                'required_with:nominal_speed',
            ],
            'setup_time_minutes' => ['nullable', 'numeric', 'min:0', 'max:99999999.99'],
            'hourly_cost' => ['required', 'numeric', 'min:0', 'max:99999999999.9999'],
            'fixed_setup_cost' => ['nullable', 'numeric', 'min:0', 'max:99999999999.9999'],
            'cost_updated_at' => ['nullable', 'date'],
            'status' => ['required', 'string', 'in:' . implode(',', ProductiveResource::STATUSES)],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function messages(): array
    {
        return [
            'code.required' => 'Informe o código do recurso produtivo.',
            'code.regex' => 'O código deve conter apenas letras, números, ponto, hífen ou sublinhado.',
            'code.unique' => 'Já existe um recurso produtivo com este código nesta empresa.',
            'name.required' => 'Informe o nome do recurso produtivo.',
            'type.required' => 'Selecione o tipo do recurso produtivo.',
            'type.in' => 'O tipo de recurso produtivo informado não é permitido.',
            'capacity_per_hour.numeric' => 'A capacidade por hora deve ser numérica.',
            'capacity_per_hour.min' => 'A capacidade por hora não pode ser negativa.',
            'capacity_unit.required_with' => 'Informe a unidade da capacidade por hora.',
            'capacity_unit.in' => 'A unidade de capacidade informada não é permitida.',
            'max_width_mm.numeric' => 'A largura máxima deve ser numérica.',
            'max_width_mm.min' => 'A largura máxima não pode ser negativa.',
            'max_height_mm.numeric' => 'A altura máxima deve ser numérica.',
            'max_height_mm.min' => 'A altura máxima não pode ser negativa.',
            'nominal_speed.numeric' => 'A velocidade nominal deve ser numérica.',
            'nominal_speed.min' => 'A velocidade nominal não pode ser negativa.',
            'nominal_speed.required_with' => 'Informe a velocidade nominal para a unidade de velocidade informada.',
            'speed_unit.required_with' => 'Informe a unidade da velocidade nominal.',
            'speed_unit.in' => 'A unidade de velocidade informada não é permitida.',
            'setup_time_minutes.numeric' => 'O tempo de preparação deve ser numérico.',
            'setup_time_minutes.min' => 'O tempo de preparação não pode ser negativo.',
            'hourly_cost.required' => 'Informe o custo hora-máquina.',
            'hourly_cost.numeric' => 'O custo hora-máquina deve ser numérico.',
            'hourly_cost.min' => 'O custo hora-máquina não pode ser negativo.',
            'fixed_setup_cost.numeric' => 'O custo fixo de preparação deve ser numérico.',
            'fixed_setup_cost.min' => 'O custo fixo de preparação não pode ser negativo.',
            'cost_updated_at.date' => 'A data de vigência do custo é inválida.',
            'status.required' => 'Informe o status do recurso produtivo.',
            'status.in' => 'O status deve ser ativo ou inativo.',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'code' => 'código',
            'name' => 'nome',
            'type' => 'tipo',
            'capacity_per_hour' => 'capacidade por hora',
            'capacity_unit' => 'unidade de capacidade',
            'max_width_mm' => 'largura máxima',
            'max_height_mm' => 'altura máxima',
            'nominal_speed' => 'velocidade nominal',
            'speed_unit' => 'unidade de velocidade',
            'setup_time_minutes' => 'tempo de preparação',
            'hourly_cost' => 'custo hora-máquina',
            'fixed_setup_cost' => 'custo fixo de preparação',
            'cost_updated_at' => 'vigência do custo',
        ];
    }

    protected function prepareForValidation(): void
    {
        $payload = [];

        if (is_string($this->input('code'))) {
            $payload['code'] = mb_strtoupper(trim($this->input('code')));
        }

        foreach (['name', 'description', 'manufacturer', 'model', 'serial_number', 'notes'] as $field) {
            if (is_string($this->input($field))) {
                $payload[$field] = trim($this->input($field));
            }
        }

        foreach (['type', 'capacity_unit', 'speed_unit', 'status'] as $field) {
            if (is_string($this->input($field))) {
                $payload[$field] = mb_strtolower(trim($this->input($field)));
            }
        }

        // Campos vazios vindos de formulários HTML chegam como string vazia;
        // são normalizados para null para que "não informado" não seja gravado
        // como zero.
        foreach ([
            'capacity_unit',
            'capacity_per_hour',
            'speed_unit',
            'nominal_speed',
            'setup_time_minutes',
            'max_width_mm',
            'max_height_mm',
            'fixed_setup_cost',
        ] as $field) {
            if ($this->input($field) === '') {
                $payload[$field] = null;
            }
        }

        $this->merge($payload);
    }

    /**
     * Empresa ativa resolvida pelo middleware `company.context`; o payload
     * nunca informa a empresa.
     */
    private function companyId(): int
    {
        $companyId = (int) $this->attributes->get('company_id');

        return $companyId > 0 ? $companyId : (int) $this->user()?->company_id;
    }
}
