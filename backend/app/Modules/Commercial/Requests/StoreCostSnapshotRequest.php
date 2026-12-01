<?php

namespace App\Modules\Commercial\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-COM-B2-DEV-07 (ARQ-02 **R9** §5.8) — quantidade do
 * **congelamento de custo** do item (`PC-1`).
 *
 * O corpo é **fechado** em uma chave: `{ "quantity": "1000.5000" }`. Nada mais
 * é entrada do cliente, e isso não é rigor decorativo — cada campo recusado aqui
 * seria um valor **inventado** no registro:
 *
 * | Recusado | Por quê |
 * | --- | --- |
 * | `company_id` | a empresa vem do contexto autenticado (§8.4/§8.6) |
 * | `quote_item_configuration_id`, `catalog_item_id`, `technical_sheet_id`, `technical_sheet_version_id` | a origem do snapshot é a configuração da **rota**, resolvida pelo serviço; aceitar o id seria permitir congelar a composição de outro item |
 * | `result`, `totals`, `unit_cost`, `cost_hash`, `composition_hash`, `blockers`, `insumos`, `applied_rules`, `calculated_at` | são **saída** do motor, gravadas pelo serviço (§6.2/§6.3.1); aceitá-las seria aceitar um custo declarado pelo cliente |
 * | `supersedes_id` | a correção encadeada (§6.5) não tem rota nesta entrega (ver `DEV-07-P03`) |
 *
 * A quantidade é a da peça no item de orçamento, na unidade-base da versão
 * pinada, com até 4 casas — mesma semântica de `PreviewItemCostRequest` (§5.4:
 * “idêntico em semântica ao `TechnicalSheetCostRequest`”), inclusive recusando
 * notação científica, porque o motor trabalha com string decimal (C7), nunca
 * com `float`.
 *
 * Camada 1 (§8.1) cuida de presença/formato; que a versão esteja ativa e que a
 * composição seja calculável é decisão do motor e do serviço — esta classe não
 * antecipa nenhum dos dois.
 */
class StoreCostSnapshotRequest extends FormRequest
{
    /** A única chave aceita (`PC-1`). */
    public const ACCEPTED_KEYS = ['quantity'];

    /**
     * Chaves que existem no registro mas **não** são entrada de cliente, com a
     * mensagem própria de cada uma. As demais desconhecidas caem na mensagem
     * genérica de {@see StoreCostSnapshotRequest::unknownKeys()}.
     *
     * @var array<string, string>
     */
    public const REJECTED_KEYS = [
        'company_id' => 'A empresa vem do contexto da requisição e não pode ser informada no corpo.',
        'quote_item_configuration_id' => 'A configuração vem da rota e não pode ser informada no corpo.',
        'catalog_item_id' => 'O item é resolvido da configuração e não pode ser informado no corpo.',
        'technical_sheet_id' => 'A ficha técnica é resolvida da configuração e não pode ser informada no corpo.',
        'technical_sheet_version_id' => 'A versão é resolvida da configuração e não pode ser informada no corpo.',
        'result' => 'O resultado do motor é calculado pelo servidor e não pode ser informado no corpo.',
        'totals' => 'Os totais são calculados pelo motor e não podem ser informados no corpo.',
        'unit_cost' => 'O custo unitário é calculado pelo motor e não pode ser informado no corpo.',
        'cost_hash' => 'O hash de custo é calculado pelo servidor e não pode ser informado no corpo.',
        'composition_hash' => 'O hash da composição é calculado pelo servidor e não pode ser informado no corpo.',
        'blockers' => 'As pendências são as do motor e não podem ser informadas no corpo.',
        'insumos' => 'Os insumos são resolvidos pelo servidor e não podem ser informados no corpo.',
        'applied_rules' => 'O conjunto de regras aplicado é o do motor e não pode ser informado no corpo.',
        'calculated_at' => 'A data do cálculo é do servidor e não pode ser informada no corpo.',
        'supersedes_id' => 'A correção encadeada de snapshot não tem rota nesta entrega.',
    ];

    private const QUANTITY_MESSAGE = 'A quantidade deve ser um número decimal com até 4 casas (ex.: 1000 ou 250.5).';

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
            'quantity.required' => 'Informe a quantidade a produzir para congelar o custo.',
            'quantity.numeric' => 'A quantidade deve ser um número.',
            'quantity.gt' => 'A quantidade deve ser maior que zero.',
            'quantity.regex' => self::QUANTITY_MESSAGE,
        ];
    }

    /**
     * Chaves enviadas que não pertencem a `PC-1`, com a mensagem de cada uma.
     *
     * Público porque o teste de contrato percorre a tabela sem depender de
     * reflexão e porque `updated_at`/`created_at` do envelope de erro não
     * interessam ao cliente.
     *
     * @return array<string, string>
     */
    public function unknownKeys(): array
    {
        $unknown = [];

        foreach (array_keys($this->all()) as $key) {
            $key = (string) $key;

            if (in_array($key, self::ACCEPTED_KEYS, true)) {
                continue;
            }

            $unknown[$key] = self::REJECTED_KEYS[$key]
                ?? "O campo {$key} não é aceito no congelamento do custo do item.";
        }

        return $unknown;
    }

    protected function prepareForValidation(): void
    {
        $quantity = $this->input('quantity');

        if (is_string($quantity)) {
            $this->merge(['quantity' => trim($quantity)]);
        }
    }

    /**
     * Whitelist fechada: chave desconhecida é `422` **sem** `code`
     * (`PC-1`/§5.6.2), porque erro de transporte não é erro de domínio.
     */
    public function withValidator($validator): void
    {
        $validator->after(function ($validator): void {
            foreach ($this->unknownKeys() as $key => $message) {
                $validator->errors()->add($key, $message);
            }
        });
    }
}
