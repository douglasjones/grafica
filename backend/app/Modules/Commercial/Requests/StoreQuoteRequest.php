<?php

namespace App\Modules\Commercial\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * GRAF-COM-B2-ORC-01 — abertura do **orçamento em rascunho**.
 *
 * O corpo é **fechado** em uma chave opcional:
 * `{ "customer_id": 12 }` ou `{}`. Nada mais é entrada do cliente, e a recusa
 * não é rigor decorativo — cada campo aceito a mais seria um valor inventado no
 * registro:
 *
 * | Recusado | Por quê |
 * | --- | --- |
 * | `company_id` | a empresa vem do contexto autenticado (§8.4/§8.6) |
 * | `status` | o orçamento nasce `draft`; mudança de estado é contrato de fase seguinte |
 * | `currency` | a moeda é `BRL` e não tem conversão nesta fase |
 * | `subtotal`, `total` | são a soma dos preços congelados, gravada pelo serviço |
 * | `items` | as linhas entram por `POST /quotes/{id}/items`, uma por vez, cada uma com o seu congelamento |
 * | `number`, `discount_*`, `valid_until` | numeração, desconto e vigência não existem nesta entrega |
 * | `created_by`, `updated_by` | autoria é do ator autenticado, não do corpo |
 *
 * O `customer_id` é **opcional** (a composição pode começar antes do cadastro)
 * e, quando informado, precisa existir na empresa: cliente de outro tenant é
 * `422 quote.customer_not_found`, decidido pelo serviço — esta classe cuida só
 * de presença e formato (camada 1, §8.1).
 */
class StoreQuoteRequest extends FormRequest
{
    /** As chaves aceitas — uma, opcional. */
    public const ACCEPTED_KEYS = ['customer_id'];

    /**
     * Chaves que existem no agregado mas **não** são entrada de cliente, com a
     * mensagem própria de cada uma. As demais desconhecidas caem na mensagem
     * genérica de {@see StoreQuoteRequest::unknownKeys()}.
     *
     * @var array<string, string>
     */
    public const REJECTED_KEYS = [
        'company_id' => 'A empresa vem do contexto da requisição e não pode ser informada no corpo.',
        'status' => 'O orçamento nasce em rascunho e o estado não pode ser informado no corpo.',
        'currency' => 'A moeda é BRL e não pode ser informada no corpo.',
        'subtotal' => 'O subtotal é calculado pelo servidor e não pode ser informado no corpo.',
        'total' => 'O total é calculado pelo servidor e não pode ser informado no corpo.',
        'items' => 'Os itens entram pelo endpoint de itens do orçamento, um por vez.',
        'number' => 'A numeração de orçamento não existe nesta entrega.',
        'discount_percent' => 'Desconto não existe nesta entrega.',
        'discount_value' => 'Desconto não existe nesta entrega.',
        'valid_until' => 'A vigência do orçamento não existe nesta entrega.',
        'created_by' => 'A autoria vem do ator autenticado e não pode ser informada no corpo.',
        'updated_by' => 'A autoria vem do ator autenticado e não pode ser informada no corpo.',
    ];

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'customer_id' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function messages(): array
    {
        return [
            'customer_id.integer' => 'O cliente deve ser identificado por um número inteiro.',
            'customer_id.min' => 'O cliente informado é inválido.',
        ];
    }

    /**
     * Chaves enviadas que não pertencem ao contrato, com a mensagem de cada uma.
     *
     * Público porque o teste de contrato percorre a tabela sem depender de
     * reflexão.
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
                ?? "O campo {$key} não é aceito na abertura do orçamento.";
        }

        return $unknown;
    }

    /**
     * Whitelist fechada: chave desconhecida é `422` **sem** `code`, porque erro
     * de transporte não é erro de domínio.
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
