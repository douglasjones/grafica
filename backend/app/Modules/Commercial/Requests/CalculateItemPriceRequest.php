<?php

namespace App\Modules\Commercial\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-COM-B2-DEV-08-**R2** (ARQ-02 **R9** §4.12.1 e §5.8.1) — entrada da
 * **operação de preço** sobre o custo congelado (`POST
 * /api/v1/commercial/cost-snapshots/{id}/price`).
 *
 * O corpo é **fechado** em uma chave: `{ "pricing_policy_version_id": 3 }`.
 * Nada mais é entrada do cliente, e a razão não é rigor decorativo:
 *
 * | Recusado | Por quê |
 * | --- | --- |
 * | `company_id` | a empresa vem do contexto autenticado (§8.4/§8.6) |
 * | `quantity` | a quantidade vem **só** do snapshot de custo (`FINAL-01`; `pricing.quantity_mismatch` não existe) |
 * | `markup_percent`, `price`, `total_price`, `unit_price`, `commercial_unit_price` | o preço é **calculado** pela versão da política; aceitá-lo seria aceitar preço declarado pelo cliente |
 * | `cost_snapshot_id`, `cost_hash`, `composition_hash`, `policy_hash`, `price_hash`, `markup_source` | a prova do número é do servidor; o snapshot vem da **rota** |
 * | `supersedes_id`, `id`, `calculated_at` | não há registro nem correção encadeada nesta operação (`PC-3 = A`, sem persistência) |
 *
 * **A versão é explícita e não se elege política.** §4.12.1 proíbe "a ativa", "a
 * mais recente", vigência e padrão implícito: o campo é `required`, e
 * `PricingService` recebe exatamente o id informado.
 *
 * **Não há regra `exists` de propósito.** Versão inexistente **e** versão de
 * outra empresa precisam ser **indistinguíveis** (`404 pricing.policy_not_found`,
 * §4.12.1/§8.6) — uma regra `exists` responderia `422` de transporte e passaria
 * a distinguir os dois casos, que é justamente o vazamento por oráculo que §8.6
 * proíbe. Quem resolve a versão é `PricingService::quoteForCompany()`, já com
 * `company_id` na consulta.
 *
 * Camada 1 (§8.1) cuida de presença/formato; que a versão exista, que a política
 * tenha markup e que o custo esteja íntegro é decisão do motor e do serviço —
 * esta classe não antecipa nenhuma das três.
 */
class CalculateItemPriceRequest extends FormRequest
{
    /** A única chave aceita (§4.12.1). */
    public const ACCEPTED_KEYS = ['pricing_policy_version_id'];

    /**
     * Chaves que existem no domínio mas **não** são entrada de cliente, com a
     * mensagem própria de cada uma. As demais desconhecidas caem na mensagem
     * genérica de {@see CalculateItemPriceRequest::unknownKeys()}.
     *
     * @var array<string, string>
     */
    public const REJECTED_KEYS = [
        'company_id' => 'A empresa vem do contexto da requisição e não pode ser informada no corpo.',
        'quantity' => 'A quantidade vem do snapshot de custo congelado e não pode ser informada no corpo.',
        'cost_snapshot_id' => 'O snapshot de custo vem da rota e não pode ser informado no corpo.',
        'markup_percent' => 'O markup é o da versão de política e não pode ser informado no corpo.',
        'markup_source' => 'A origem do markup é resolvida pelo servidor e não pode ser informada no corpo.',
        'price' => 'O preço é calculado pelo motor e não pode ser informado no corpo.',
        'total_price' => 'O preço total é calculado pelo motor e não pode ser informado no corpo.',
        'unit_price' => 'O preço unitário é derivado pelo motor e não pode ser informado no corpo.',
        'commercial_unit_price' => 'O preço unitário comercial é derivado pelo motor e não pode ser informado no corpo.',
        'currency' => 'A moeda é fixa no mecanismo de precificação e não pode ser informada no corpo.',
        'cost_hash' => 'O hash de custo é o do snapshot congelado e não pode ser informado no corpo.',
        'composition_hash' => 'O hash da composição é o do snapshot congelado e não pode ser informado no corpo.',
        'policy_hash' => 'O hash da política é calculado pelo servidor e não pode ser informado no corpo.',
        'price_hash' => 'O hash do preço é calculado pelo servidor e não pode ser informado no corpo.',
        'id' => 'Esta operação não cria registro: não há identificador a informar nem a receber.',
        'calculated_at' => 'Esta operação não cria registro: não há data de cálculo a informar.',
        'supersedes_id' => 'Esta operação não grava preço, logo não há correção encadeada no corpo.',
    ];

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'pricing_policy_version_id' => ['required', 'integer', 'min:1'],
        ];
    }

    public function messages(): array
    {
        return [
            'pricing_policy_version_id.required' => 'Informe a versão da política de precificação a aplicar.',
            'pricing_policy_version_id.integer' => 'A versão da política de precificação deve ser um número inteiro.',
            'pricing_policy_version_id.min' => 'A versão da política de precificação deve ser um identificador positivo.',
        ];
    }

    /**
     * Chaves enviadas que não pertencem à operação, com a mensagem de cada uma.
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
                ?? "O campo {$key} não é aceito no cálculo do preço do item.";
        }

        return $unknown;
    }

    /**
     * Whitelist fechada: chave desconhecida é `422` **sem** `code`, porque erro
     * de transporte não é erro de domínio (§5.8/§11.3).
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
