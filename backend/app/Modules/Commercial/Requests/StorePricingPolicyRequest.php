<?php

namespace App\Modules\Commercial\Requests;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §5.7 (`CB1-E13`) — camada 1 do
 * `POST /api/v1/commercial/pricing-policies`.
 *
 * Herda **todo** o comportamento da versão (`StorePricingPolicyVersionRequest`),
 * porque criar a política e criar a primeira versão são o **mesmo ato** (§6.3.1:
 * política sem versão não tem preço e não pode existir meia-criada). A única
 * chave adicional é `name` — a identidade da política, que **não** é versionada
 * (renomear não gera versão e não muda o `policy_hash`, §6.3.2).
 *
 * Whitelist fechada: exatamente `name`, `default_markup_percent` e
 * `item_markups`. `company_id`, `pricing_policy_id`, `version` e `policy_hash`
 * mantêm a recusa explícita da classe-mãe; criar a política **já** cria a
 * versão 1 no servidor, então mandar `version` aqui seria tentar escolher o
 * número do primeiro registro — e é recusado com a mesma mensagem.
 *
 * `name` é `required`, `string` e `max:120` (a coluna é `varchar(120)` em
 * `2026_11_11_120000_create_pricing_policies_table.php`): recusar aqui evita
 * truncamento silencioso no MySQL — que, em modo estrito, viraria erro 500.
 */
class StorePricingPolicyRequest extends StorePricingPolicyVersionRequest
{
    /**
     * As três chaves aceitas no corpo da criação.
     *
     * @var array<int, string>
     */
    public const ACCEPTED_KEYS = [
        'name',
        'default_markup_percent',
        'item_markups',
    ];

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return array_merge(parent::rules(), [
            'name' => ['required', 'string', 'max:120'],
        ]);
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return array_merge(parent::messages(), [
            'name.required' => 'Informe o nome da política de precificação.',
            'name.string' => 'O nome da política de precificação deve ser um texto.',
            'name.max' => 'O nome da política de precificação deve ter no máximo 120 caracteres.',
        ]);
    }

    /**
     * Nome da política já normalizado pelo middleware global `TrimStrings`
     * (aparado nas pontas); vazio só chega aqui se a camada 1 falhar, e por
     * isso o `required` é a autoridade — não há `trim()` silencioso no serviço.
     */
    public function policyName(): string
    {
        return (string) $this->input('name');
    }
}
