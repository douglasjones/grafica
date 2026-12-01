<?php

namespace App\Modules\Commercial\Requests;

use App\Modules\Commercial\Services\ItemCostRuleService;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Filtros e paginação da listagem de regras de custo (`CB1-E09`, §5.2/§5.6.8).
 *
 * O contrato descreve o endpoint como “lista regras do item/versão”: os dois
 * filtros são exatamente esses e nada mais. Não há filtro por `is_active`
 * (o estado é publicado em cada linha, `D-8`) nem por `company_id` — este
 * último, se vier na query, é **ignorado** pelo escopo do `company.context`
 * (§8.6, `T-IS-02`).
 *
 * `per_page` segue `§5.2.1`/`D04`: ausente usa o padrão do serviço e acima do
 * teto é **recusado** por `max:` — não truncado em silêncio. A diferença em
 * relação ao serviço (`min($perPage, MAX_PER_PAGE)`) é proposital e não se
 * contradiz: o `Request` é a camada 1, que informa o erro; a normalização do
 * serviço protege chamadas internas que não passam por aqui.
 */
class ItemCostRuleIndexRequest extends FormRequest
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
            'technical_sheet_version_id' => ['nullable', 'integer', 'min:1'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:' . ItemCostRuleService::MAX_PER_PAGE],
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
            'technical_sheet_version_id.integer' => 'O filtro de versão da ficha técnica é inválido.',
            'technical_sheet_version_id.min' => 'O filtro de versão da ficha técnica é inválido.',
            'page.min' => 'A página deve ser um número maior que zero.',
            'per_page.max' => 'O limite por página é de ' . ItemCostRuleService::MAX_PER_PAGE . ' registros.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $filters = [];

        if ($this->filled('catalog_item_id')) {
            $filters['catalog_item_id'] = (int) $this->input('catalog_item_id');
        }

        if ($this->filled('technical_sheet_version_id')) {
            $filters['technical_sheet_version_id'] = (int) $this->input('technical_sheet_version_id');
        }

        if ($filters !== []) {
            $this->merge($filters);
        }
    }
}
