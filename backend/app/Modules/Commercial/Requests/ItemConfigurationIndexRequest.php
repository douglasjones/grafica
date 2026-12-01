<?php

namespace App\Modules\Commercial\Requests;

use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Services\ItemConfigurationService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Filtros e paginação da listagem de configurações do item comercial.
 *
 * A listagem não está na tabela §5.2 (que descreve um endpoint por operação),
 * mas é exigida pela prova de isolamento **T-IS-02** — `GET
 * /commercial/configurations` só traz as configurações da empresa do token — e
 * tem o serviço pronto (`ItemConfigurationService::paginate`). Sem ela, o
 * vendedor não teria como retomar um rascunho pelo id.
 *
 * Filtros: `catalog_item_id`, `status` e paginação. Não há filtro por empresa: o
 * escopo vem do `CompanyContext` (§8.6) e `company_id` na query é ignorado, como
 * manda T-IS-02.
 */
class ItemConfigurationIndexRequest extends FormRequest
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
            'catalog_item_id' => ['nullable', 'integer', 'min:1'],
            'status' => ['nullable', 'string', Rule::in(QuoteItemConfiguration::STATUSES)],
            'exclude_archived' => ['nullable', 'boolean'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:' . ItemConfigurationService::MAX_PER_PAGE],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'catalog_item_id.integer' => 'O filtro de item de catálogo é inválido.',
            'catalog_item_id.min' => 'O filtro de item de catálogo é inválido.',
            'status.in' => 'O filtro de situação aceita apenas os valores draft, ready ou archived.',
            'page.min' => 'A página deve ser um número maior que zero.',
            'per_page.max' => 'O limite por página é de ' . ItemConfigurationService::MAX_PER_PAGE . ' registros.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $filters = [];

        if ($this->filled('status')) {
            $filters['status'] = mb_strtolower(trim((string) $this->input('status')));
        }

        if ($this->filled('catalog_item_id')) {
            $filters['catalog_item_id'] = (int) $this->input('catalog_item_id');
        }

        if ($filters !== []) {
            $this->merge($filters);
        }
    }
}
