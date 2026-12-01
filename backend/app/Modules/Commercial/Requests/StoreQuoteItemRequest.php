<?php

namespace App\Modules\Commercial\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * GRAF-COM-B2-ORC-01 — inclusão de **item** no orçamento em rascunho.
 *
 * O corpo é **fechado** em seis chaves (as quatro originais mais a medida
 * opcional da linha, Task 5 / Pacote 1A):
 *
 * ```json
 * { "quote_item_configuration_id": 7, "catalog_item_id": 3,
 *   "quantity": "1000", "pricing_policy_version_id": 2,
 *   "width_m": "0.9000", "height_m": "1.2000" }
 * ```
 *
 * ## Medida da linha (`width_m`/`height_m`) — opcional, e **em par**
 *
 * A medida **declarada na linha** vence a da configuração
 * (`QuoteItemMeasureResolver::forConfiguration()`: `linha > configuração >
 * ausente`). Por isso ela é validada aqui, no mesmo vocabulário da configuração
 * (`regex` de 4 casas + `gt:0`), e por isso as duas chaves são **ambas ou
 * nenhuma**: aceitar só a largura produziria uma medida meio declarada, meio
 * herdada, e a área derivada — que é a quantidade consumida pela regra de custo
 * por área — deixaria de ter uma origem única legível no snapshot.
 *
 * O par **não** exige configuração sem medida: declarar as duas na linha sobre
 * uma configuração que já tem medida é legítimo (é a mesma configuração
 * reaproveitada em outro tamanho). Ausência das duas chaves mantém exatamente o
 * comportamento anterior (medida da configuração, ou ausência).
 *
 * `pricing_policy_version_id` é opcional no **corpo**, mas obrigatória na
 * **conta**: sem ela a precificação recusa `422 pricing.policy_missing`
 * (§4.12.1 — não existe política padrão implícita, e o orçamento não escolhe
 * uma pelo cliente). O erro não é de transporte, então esta classe não o
 * antecipa: quem responde é a precificação.
 *
 * | Recusado | Por quê |
 * | --- | --- |
 * | `company_id` | a empresa vem do contexto autenticado (§8.4/§8.6) |
 * | `quote_id` | o orçamento vem da **rota**; aceitar o id no corpo permitiria incluir item em orçamento de outro caminho |
 * | `quote_item_cost_snapshot_id`, `quote_item_price_snapshot_id` | os snapshots são criados pelos serviços de custo e preço, nesta ordem |
 * | `unit_price`, `total_price`, `commercial_unit_price` | são valores **congelados** calculados pelo servidor, nunca declarados |
 * | `markup_percent`, `markup_source`, `pricing_policy_id` | o markup vem da política aplicada, não do cliente |
 * | `cost_hash`, `price_hash` | são a prova do cálculo, gravada pelo servidor |
 * | `status`, `created_by`, `updated_by` | estado é `draft` e autoria é do ator autenticado |
 *
 * A `quantity` segue a **mesma** semântica de `StoreCostSnapshotRequest`: peça
 * na unidade-base da versão pinada, até 4 casas, sem notação científica — o
 * motor trabalha com string decimal (C7) e nunca com `float`. Ela não é
 * revalidada aqui contra a configuração: quem decide se a composição aceita essa
 * quantidade é o motor de custo.
 */
class StoreQuoteItemRequest extends FormRequest
{
    /** As seis chaves aceitas. */
    public const ACCEPTED_KEYS = [
        'quote_item_configuration_id',
        'catalog_item_id',
        'quantity',
        'pricing_policy_version_id',
        'width_m',
        'height_m',
    ];

    /**
     * Chaves que existem no agregado mas **não** são entrada de cliente.
     *
     * @var array<string, string>
     */
    public const REJECTED_KEYS = [
        'company_id' => 'A empresa vem do contexto da requisição e não pode ser informada no corpo.',
        'quote_id' => 'O orçamento vem da rota e não pode ser informado no corpo.',
        'quote_item_cost_snapshot_id' => 'O snapshot de custo é criado pelo servidor e não pode ser informado no corpo.',
        'quote_item_price_snapshot_id' => 'O snapshot de preço é criado pelo servidor e não pode ser informado no corpo.',
        'unit_price' => 'O preço unitário é calculado pelo servidor e não pode ser informado no corpo.',
        'commercial_unit_price' => 'O preço por unidade comercial é calculado pelo servidor e não pode ser informado no corpo.',
        'total_price' => 'O preço total é calculado pelo servidor e não pode ser informado no corpo.',
        'markup_percent' => 'O markup vem da política de precificação e não pode ser informado no corpo.',
        'markup_source' => 'A origem do markup é decidida pela precificação e não pode ser informada no corpo.',
        'pricing_policy_id' => 'A política é identificada pela versão informada, não pelo cabeçalho.',
        'cost_hash' => 'O hash de custo é calculado pelo servidor e não pode ser informado no corpo.',
        'price_hash' => 'O hash de preço é calculado pelo servidor e não pode ser informado no corpo.',
        'status' => 'O orçamento nasce em rascunho e o estado não pode ser informado no corpo.',
        'created_by' => 'A autoria vem do ator autenticado e não pode ser informada no corpo.',
        'updated_by' => 'A autoria vem do ator autenticado e não pode ser informada no corpo.',
    ];

    private const QUANTITY_MESSAGE = 'A quantidade deve ser um número decimal com até 4 casas (ex.: 1000 ou 250.5).';

    /**
     * Medida em metros, no **mesmo** vocabulário da configuração
     * (`StoreQuoteItemConfigurationRequest::MEASURE_PATTERN`): até 6 dígitos
     * inteiros e até 4 casas, sem separador de milhar e sem notação científica.
     *
     * A escala é a da coluna (`decimal(10,4)`) e a da área derivada, o que mantém
     * medida de linha e de configuração indistinguíveis depois de resolvidas.
     */
    public const MEASURE_PATTERN = '/^\d{1,6}(\.\d{1,4})?$/';

    /** Recusa do par incompleto — a medida vale para o item inteiro. */
    private const MEASURE_PAIR_MESSAGE = 'Informe largura e altura juntas, ou nenhuma das duas: a medida declarada vale para o item inteiro.';

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'quote_item_configuration_id' => ['required', 'integer', 'min:1'],
            'catalog_item_id' => ['required', 'integer', 'min:1'],
            'quantity' => ['required', 'numeric', 'gt:0', 'regex:/^\d{1,10}(\.\d{1,4})?$/'],
            'pricing_policy_version_id' => ['nullable', 'integer', 'min:1'],
            // `nullable` porque a medida da linha é opcional; `required_with`
            // porque o par é indivisível (largura sem altura — ou o contrário —
            // não é medida); `gt:0` porque zero não é medida (a ausência é
            // `null`, nunca `0`).
            'width_m' => ['nullable', 'required_with:height_m', 'numeric', 'regex:' . self::MEASURE_PATTERN, 'gt:0'],
            'height_m' => ['nullable', 'required_with:width_m', 'numeric', 'regex:' . self::MEASURE_PATTERN, 'gt:0'],
        ];
    }

    public function messages(): array
    {
        return [
            'quote_item_configuration_id.required' => 'Informe a configuração do item.',
            'quote_item_configuration_id.integer' => 'A configuração do item deve ser identificada por um número inteiro.',
            'quote_item_configuration_id.min' => 'A configuração do item informada é inválida.',
            'catalog_item_id.required' => 'Informe o item de catálogo.',
            'catalog_item_id.integer' => 'O item de catálogo deve ser identificado por um número inteiro.',
            'catalog_item_id.min' => 'O item de catálogo informado é inválido.',
            'quantity.required' => 'Informe a quantidade a produzir do item.',
            'quantity.numeric' => 'A quantidade deve ser um número.',
            'quantity.gt' => 'A quantidade deve ser maior que zero.',
            'quantity.regex' => self::QUANTITY_MESSAGE,
            'pricing_policy_version_id.integer' => 'A versão da política deve ser identificada por um número inteiro.',
            'pricing_policy_version_id.min' => 'A versão da política informada é inválida.',
            'width_m.numeric' => 'A largura deve ser um número.',
            'width_m.required_with' => self::MEASURE_PAIR_MESSAGE,
            'width_m.gt' => 'A largura deve ser maior que zero.',
            'width_m.regex' => 'Informe a largura como decimal com até 4 casas e sem separador de milhar (ex.: 0.9000).',
            'height_m.numeric' => 'A altura deve ser um número.',
            'height_m.required_with' => self::MEASURE_PAIR_MESSAGE,
            'height_m.gt' => 'A altura deve ser maior que zero.',
            'height_m.regex' => 'Informe a altura como decimal com até 4 casas e sem separador de milhar (ex.: 1.2000).',
        ];
    }

    /**
     * Chaves enviadas que não pertencem ao contrato, com a mensagem de cada uma.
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
                ?? "O campo {$key} não é aceito na inclusão de item do orçamento.";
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
     * Whitelist fechada: chave desconhecida é `422` **sem** `code`.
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
