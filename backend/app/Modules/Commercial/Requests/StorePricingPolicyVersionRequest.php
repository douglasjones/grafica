<?php

namespace App\Modules\Commercial\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §5.7 (`CB1-E16`) — camada 1 (transporte) do
 * `POST /api/v1/commercial/pricing-policies/{id}/versions`.
 *
 * Valida **só** o que é de transporte: que o corpo é um objeto, que
 * `item_markups` é lista e que cada linha é objeto com as duas chaves do
 * contrato. A **forma do número** — negativo, escala maior que 4, item
 * inexistente/de outra empresa, item repetido — é da camada 2
 * (`PricingPolicyService`) e chega ao cliente como
 * `422 pricing.policy_version_invalid` com âncora em `errors.<campo>`
 * (§11.5). Por isso `default_markup_percent` e `markup_percent` usam apenas
 * `numeric` aqui: se a camada 1 recusasse o negativo, o cliente receberia uma
 * falha de validação **sem** `code` e o contrato não teria como distinguir
 * "número malformado" de "markup negativo".
 *
 * ## Whitelist fechada
 *
 * São aceitas **exatamente** duas chaves (`default_markup_percent`,
 * `item_markups`) — as duas colunas de regra da versão (§9.7) — e, dentro de
 * cada linha, `catalog_item_id` e `markup_percent`. Nada é descartado em
 * silêncio: `company_id`, `pricing_policy_id`, `version` e `policy_hash`
 * respondem `422` com mensagem própria (eles são contexto, rota ou cálculo do
 * servidor) e qualquer outra chave responde `422` pelo nome. Sem esta recusa, o
 * serviço ignoraria a chave e a versão nasceria sem o que o cliente pensou
 * ter enviado — o silêncio que §4.4 proíbe. O envelope é o padrão de validação
 * do Laravel (`message` + `errors.<chave>`), **sem** `code`: falha de camada 1
 * não é falha de domínio.
 *
 * ## O que **não** existe aqui, e por quê
 *
 * - `name` — é da **política**, não da versão: renomear não cria versão e a
 *   versão não carrega nome (§6.3.2, o `policy_hash` não cobre `name`);
 * - `version` — o número é **atribuído pelo servidor** (`max + 1`, com a
 *   unicidade `(pricing_policy_id, version)` como autoridade): aceitá-lo
 *   permitiria reescrever o passado de um preço já gravado;
 * - `policy_hash` — é derivado dos markups por `PricingHasher` (§6.3.2);
 * - `company_id`/`pricing_policy_id` — empresa vem do `company.context` e a
 *   política vem da **rota** (§8.4/§8.6);
 * - `created_by` — autoria é auditoria, não payload.
 */
class StorePricingPolicyVersionRequest extends FormRequest
{
    /**
     * As duas chaves aceitas no corpo da versão (§5.7).
     *
     * @var array<int, string>
     */
    public const ACCEPTED_KEYS = [
        'default_markup_percent',
        'item_markups',
    ];

    /**
     * As duas chaves aceitas dentro de cada linha de `item_markups`.
     *
     * @var array<int, string>
     */
    public const ITEM_MARKUP_KEYS = [
        'catalog_item_id',
        'markup_percent',
    ];

    /**
     * Chaves que não são entrada de cliente, com a mensagem própria de cada
     * uma. As demais desconhecidas caem na mensagem genérica de
     * {@see StorePricingPolicyVersionRequest::unknownKeys()}.
     *
     * @var array<string, string>
     */
    public const REJECTED_KEYS = [
        'company_id' => 'A empresa vem do contexto da requisição e não pode ser informada no corpo.',
        'pricing_policy_id' => 'A política vem da rota e não pode ser informada no corpo.',
        'version' => 'O número da versão é atribuído pelo servidor e não pode ser informado no corpo.',
        'policy_hash' => 'O hash da política é calculado pelo servidor e não pode ser informado no corpo.',
    ];
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            // `numeric` e não `decimal:0,4`: negativo e escala acima de 4 são
            // `pricing.policy_version_invalid` (§11.5), decididos na camada 2.
            'default_markup_percent' => ['nullable', 'numeric'],
            'item_markups' => ['nullable', 'array'],
            'item_markups.*' => ['array:' . implode(',', self::ITEM_MARKUP_KEYS)],
            'item_markups.*.catalog_item_id' => ['required', 'integer', 'min:1'],
            'item_markups.*.markup_percent' => ['required', 'numeric'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'default_markup_percent.numeric' => 'O markup padrão da versão deve ser um número.',
            'item_markups.array' => 'Os markups por item devem ser uma lista.',
            'item_markups.*.array' => 'Cada markup por item aceita apenas "catalog_item_id" e "markup_percent".',
            'item_markups.*.catalog_item_id.required' => 'Informe o item de catálogo do markup.',
            'item_markups.*.catalog_item_id.integer' => 'O item de catálogo do markup deve ser um identificador.',
            'item_markups.*.catalog_item_id.min' => 'O item de catálogo do markup deve ser um identificador válido.',
            'item_markups.*.markup_percent.required' => 'Informe o percentual de markup do item.',
            'item_markups.*.markup_percent.numeric' => 'O percentual de markup do item deve ser um número.',
        ];
    }

    public function authorize(): bool
    {
        return true;
    }

    /**
     * Recusa de chave fora da whitelist, no envelope de camada 1.
     */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            foreach ($this->unknownKeys() as $key => $message) {
                $validator->errors()->add($key, $message);
            }
        });
    }

    /**
     * Chaves enviadas que não pertencem a §5.7, com a mensagem de cada uma.
     *
     * @return array<string, string>
     */
    public function unknownKeys(): array
    {
        $unknown = [];

        foreach (array_keys($this->all()) as $key) {
            $key = (string) $key;

            // `static::` (e não `self::`) para que a subclasse
            // `StorePricingPolicyRequest` acrescente `name` à whitelist: com
            // `self::` a chave da subclasse seria recusada aqui.
            if (in_array($key, static::ACCEPTED_KEYS, true)) {
                continue;
            }

            $unknown[$key] = static::REJECTED_KEYS[$key]
                ?? "O campo {$key} não é aceito na versão da política de precificação.";
        }

        return $unknown;
    }

    /**
     * Payload que a camada 2 consome: o markup padrão (**ausente** quando não
     * enviado, o que é diferente de `0.0000`) e as linhas por item na ordem do
     * corpo, para que a âncora do erro aponte o índice que o cliente enviou.
     *
     * @return array{default_markup_percent: mixed, item_markups: array<int, array<string, mixed>>}
     */
    public function versionPayload(): array
    {
        return [
            'default_markup_percent' => $this->input('default_markup_percent'),
            'item_markups' => $this->itemMarkups(),
        ];
    }

    /**
     * Linhas de `item_markups` como lista de arrays com as duas chaves, sem
     * interpretar o decimal (o valor cru vai para a camada 2, que é quem
     * normaliza a escala — nada é arredondado no transporte).
     *
     * @return array<int, array<string, mixed>>
     */
    private function itemMarkups(): array
    {
        $rows = $this->input('item_markups');

        if (! is_array($rows)) {
            return [];
        }

        $normalized = [];

        foreach (array_values($rows) as $row) {
            if (! is_array($row)) {
                continue;
            }

            $normalized[] = [
                'catalog_item_id' => $row['catalog_item_id'] ?? null,
                'markup_percent' => $row['markup_percent'] ?? null,
            ];
        }

        return $normalized;
    }
}
