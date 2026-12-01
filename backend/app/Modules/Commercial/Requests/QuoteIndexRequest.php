<?php

namespace App\Modules\Commercial\Requests;

use App\Modules\Commercial\Models\Quote;
use App\Modules\Commercial\Services\QuoteService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Filtros e paginação da listagem de **orçamentos** (`GET /commercial/quotes`,
 * `GRAF-COM-B2-ORC-FINAL-01`).
 *
 * Quatro parâmetros: `status`, `customer_id`, `page` e `per_page`. Nenhum filtro
 * por empresa — o escopo vem do `CompanyContext` (§8.4/§8.6) e `company_id` na
 * query não muda o resultado.
 *
 * `status` é a lista fechada de `Quote::STATUSES`: pedir um estado que o
 * agregado não conhece é `422` de validação (camada 1), não lista vazia — lista
 * vazia esconderia o erro de contrato de quem chamou.
 *
 * Omitir `status` **não** significa “todos”: a listagem padrão exclui
 * `discarded` no serviço (`QuoteService::paginate`). Para ver os descartados é
 * preciso pedir `?status=discarded` de propósito.
 */
class QuoteIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'status' => ['nullable', 'string', Rule::in(Quote::STATUSES)],
            'customer_id' => ['nullable', 'integer', 'min:1'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:' . QuoteService::MAX_PER_PAGE],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'status.in' => 'O filtro de situação aceita apenas os valores ' . implode(', ', Quote::STATUSES) . '.',
            'customer_id.integer' => 'O filtro de cliente deve ser identificado por um número inteiro.',
            'customer_id.min' => 'O filtro de cliente informado é inválido.',
            'page.min' => 'A página deve ser um número maior que zero.',
            'per_page.max' => 'O limite por página é de ' . QuoteService::MAX_PER_PAGE . ' registros.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $filters = [];

        if ($this->filled('status')) {
            $filters['status'] = mb_strtolower(trim((string) $this->input('status')));
        }

        if ($this->filled('customer_id')) {
            $filters['customer_id'] = (int) $this->input('customer_id');
        }

        if ($filters !== []) {
            $this->merge($filters);
        }
    }
}
