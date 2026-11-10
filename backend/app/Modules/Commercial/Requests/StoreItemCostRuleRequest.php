<?php

namespace App\Modules\Commercial\Requests;

use App\Modules\Commercial\Services\CostRuleValidator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * SPEC GRAF-COM-B1-ARQ-02 R6.1 §5.6.2 — camada 1 (transporte) do
 * `POST /api/v1/commercial/cost-rules`.
 *
 * Valida **só** o que é de transporte: presença, tipo, formato decimal e faixa
 * de §8.1 camada 1. A coerência entre campos — vocabulário de
 * `condition_type`/`effect_type`, alvo do tipo do efeito, `precedence` única,
 * pertença de atributo/opção, chave monetária — é da camada 2
 * (`CostRuleValidator`) e chega ao cliente com o `code` de §11.1. Nada é
 * validado aqui que o validador já decida: duplicar a regra criaria duas
 * mensagens para o mesmo defeito (§8.1).
 *
 * ## Whitelist fechada (`D-9`)
 *
 * São aceitas **exatamente** as 29 chaves de §5.6.2 — as 27 colunas de
 * `item_cost_effect_rules` que o cliente controla, mais `precedence` e
 * `option_ids` (`D-4`, que não é coluna). Chave fora da lista **nunca** é
 * descartada em silêncio: `company_id` e `is_active` respondem `422` com
 * mensagem própria e qualquer outra (`id`, `created_at`, `deleted_at`,
 * `compare_option_ids`, …) responde `422` pelo nome. Sem esta recusa o
 * `CostRuleValidator` **apagaria** a chave em `normalized()`
 * (`CostRuleValidator::COLUMNS`) e a regra nasceria com o default do banco —
 * silêncio que §4.4 proíbe. O envelope da recusa é o padrão de validação do
 * Laravel (`message` + `errors.<chave>`), **sem** `code`: é falha de camada 1,
 * não de domínio (§8.1).
 *
 * ## O que **não** tem regra aqui
 *
 * `company_id` (empresa é contexto, §8.4/§8.6), `is_active` (estado é de
 * `CB1-E11`, `D-8`), `created_by`/`updated_by` (auditoria) e `status` da versão
 * (**não** é portão de escrita: a regra pode ser preparada para versão ainda
 * não ativa, §5.6.2). O item, a versão e os insumos **não** usam
 * `Rule::exists`: §5.6.6 exige `404 configuration.item_not_found` /
 * `404 configuration.reference_not_found` — e quem distingue “inexistente” de
 * “de outra empresa” sem revelar existência alheia (§8.6) é o serviço.
 */
class StoreItemCostRuleRequest extends FormRequest
{
    /**
     * As 27 colunas de `item_cost_effect_rules` que o cliente controla.
     *
     * Fora da lista, de propósito: `id`, `company_id` (contexto), `is_active`
     * (`CB1-E11`), `created_by`/`updated_by` (auditoria) e os carimbos.
     *
     * @var array<int, string>
     */
    public const COLUMN_KEYS = [
        'catalog_item_id',
        'technical_sheet_version_id',
        'code',
        'name',
        'notes',
        'condition_type',
        'catalog_item_attribute_id',
        'compare_option_id',
        'compare_number_min',
        'compare_number_max',
        'compare_boolean',
        'measure_field',
        'effect_type',
        'target_stage_id',
        'target_material_link_id',
        'stage_key',
        'value_material_id',
        'value_resource_id',
        'consumption_source',
        'value_quantity',
        'value_unit',
        'factor_material_unit',
        'factor_base_unit',
        'value_minutes',
        'quantity',
        'is_primary',
        'effect_payload',
    ];

    /**
     * As 29 chaves aceitas (§5.6.2): as colunas acima + `precedence` (validada
     * à parte pelo validador) + `option_ids` (pivot de `D-4`).
     *
     * @var array<int, string>
     */
    public const ACCEPTED_KEYS = [
        ...self::COLUMN_KEYS,
        'precedence',
        'option_ids',
    ];

    /**
     * Chaves que existem na tabela mas **não** são entrada de cliente, com a
     * mensagem própria de §5.6.2. As demais desconhecidas caem na mensagem
     * genérica de {@see StoreItemCostRuleRequest::unknownKeys()}.
     *
     * @var array<string, string>
     */
    public const REJECTED_KEYS = [
        'company_id' => 'A empresa vem do contexto da requisição e não pode ser informada no corpo.',
        'is_active' => 'O estado da regra é alterado pela rota de status e não pode ser informado neste cadastro.',
    ];

    /** `decimal(15,4)` — até 11 dígitos inteiros e 4 casas (comparações numéricas). */
    public const DECIMAL_15_4 = '/^-?\d{1,11}(\.\d{1,4})?$/';

    /** `decimal(12,4)` — até 8 dígitos inteiros e 4 casas (`value_quantity`). */
    public const DECIMAL_12_4 = '/^-?\d{1,8}(\.\d{1,4})?$/';

    /** `decimal(16,6)` — até 10 dígitos inteiros e 6 casas (fatores de unidade). */
    public const DECIMAL_16_6 = '/^-?\d{1,10}(\.\d{1,6})?$/';

    /** `decimal(10,4)` — até 6 dígitos inteiros e 4 casas (minutos e quantidade). */
    public const DECIMAL_10_4 = '/^-?\d{1,6}(\.\d{1,4})?$/';

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return array_merge($this->scopeRules(), [
            'code' => ['required', 'string', 'max:40'],
            'name' => ['required', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:255'],
            'condition_type' => ['required', 'string', 'max:40'],
            'catalog_item_attribute_id' => ['nullable', 'integer', 'min:1'],
            'compare_option_id' => ['nullable', 'integer', 'min:1'],
            'option_ids' => ['nullable', 'array'],
            'option_ids.*' => ['integer', 'min:1'],
            'compare_number_min' => ['nullable', 'numeric', 'regex:' . self::DECIMAL_15_4],
            'compare_number_max' => ['nullable', 'numeric', 'regex:' . self::DECIMAL_15_4],
            'compare_boolean' => ['nullable', 'boolean'],
            'measure_field' => ['nullable', 'string', 'max:20'],
            'effect_type' => ['required', 'string', 'max:40'],
            'target_stage_id' => ['nullable', 'integer', 'min:1'],
            'target_material_link_id' => ['nullable', 'integer', 'min:1'],
            'stage_key' => ['nullable', 'string', 'max:40'],
            'value_material_id' => ['nullable', 'integer', 'min:1'],
            'value_resource_id' => ['nullable', 'integer', 'min:1'],
            'consumption_source' => ['nullable', 'string', 'max:10'],
            'value_quantity' => ['nullable', 'numeric', 'regex:' . self::DECIMAL_12_4],
            'value_unit' => ['nullable', 'string', 'max:20'],
            'factor_material_unit' => ['nullable', 'numeric', 'regex:' . self::DECIMAL_16_6],
            'factor_base_unit' => ['nullable', 'numeric', 'regex:' . self::DECIMAL_16_6],
            'value_minutes' => ['nullable', 'numeric', 'regex:' . self::DECIMAL_10_4],
            'quantity' => ['nullable', 'numeric', 'regex:' . self::DECIMAL_10_4],
            'is_primary' => ['nullable', 'boolean'],
            'effect_payload' => ['nullable', 'array'],
            'precedence' => [
                'required',
                'integer',
                'min:' . CostRuleValidator::MIN_PRECEDENCE,
                'max:' . CostRuleValidator::MAX_PRECEDENCE,
            ],
        ]);
    }

    /**
     * Regras do escopo — o `PUT` herda estas e relaxa a obrigatoriedade (§5.6.3).
     *
     * @return array<string, mixed>
     */
    protected function scopeRules(): array
    {
        return [
            'catalog_item_id' => ['required', 'integer', 'min:1'],
            'technical_sheet_version_id' => ['required', 'integer', 'min:1'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'catalog_item_id.required' => 'Informe o item de catálogo da regra.',
            'technical_sheet_version_id.required' => 'Informe a versão da ficha técnica da regra.',
            'code.required' => 'Informe o código da regra.',
            'code.max' => 'O código da regra aceita no máximo 40 caracteres.',
            'name.required' => 'Informe o nome da regra.',
            'name.max' => 'O nome da regra aceita no máximo 120 caracteres.',
            'condition_type.required' => 'Informe o tipo de condição da regra.',
            'effect_type.required' => 'Informe o tipo de efeito da regra.',
            'precedence.required' => 'Informe a precedência da regra.',
            'precedence.integer' => 'A precedência da regra é um número inteiro.',
            'precedence.min' => 'A precedência da regra começa em 1.',
            'precedence.max' => 'A precedência da regra vai até 65535.',
            'compare_number_min.regex' => 'A comparação aceita até 11 dígitos inteiros e 4 casas decimais.',
            'compare_number_max.regex' => 'A comparação aceita até 11 dígitos inteiros e 4 casas decimais.',
            'value_quantity.regex' => 'O valor aceita até 8 dígitos inteiros e 4 casas decimais.',
            'factor_material_unit.regex' => 'O fator de unidade aceita até 10 dígitos inteiros e 6 casas decimais.',
            'factor_base_unit.regex' => 'O fator de unidade aceita até 10 dígitos inteiros e 6 casas decimais.',
            'value_minutes.regex' => 'Os minutos aceitam até 6 dígitos inteiros e 4 casas decimais.',
            'quantity.regex' => 'A quantidade aceita até 6 dígitos inteiros e 4 casas decimais.',
        ];
    }

    public function authorize(): bool
    {
        return true;
    }

    /**
     * Recusa de chave fora da whitelist (`D-9`), no envelope de camada 1.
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
     * Chaves enviadas que não pertencem a §5.6.2, com a mensagem de cada uma.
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
                ?? "O campo {$key} não é aceito no cadastro de regra de custo.";
        }

        return $unknown;
    }

    /**
     * Payload das **29** chaves que o serviço consome: as 28 controláveis
     * (`COLUMN_KEYS` + `precedence`) e o conjunto `option_ids`.
     *
     * Sempre completo, com `null` no que não veio: no `PUT` “omitido” **é**
     * “limpo” (§5.6.3, `D-3`) e no `POST` o `null` deixa a coluna condicional
     * vazia, como o schema exige (NUL-04). `option_ids` entra para que a camada
     * 2 confira forma e pertença do conjunto (`CostRuleValidator`, `D-4`); ele
     * não é coluna e o `normalized()` do validador o descarta, então o serviço o
     * lê de volta por {@see StoreItemCostRuleRequest::optionIds()}.
     *
     * @return array<string, mixed>
     */
    public function rulePayload(): array
    {
        $payload = [];

        foreach ([...self::COLUMN_KEYS, 'precedence'] as $key) {
            $payload[$key] = $this->input($key);
        }

        $payload['option_ids'] = $this->optionIds();

        return $payload;
    }

    /**
     * Conjunto de apoio da condição `attribute_option_in` (`D-4`), lido do
     * **payload original** — o `CostRuleValidator` não o devolve em
     * `normalized()` de propósito (`:601-602`).
     *
     * @return array<int, mixed>
     */
    public function optionIds(): array
    {
        $options = $this->input('option_ids');

        return is_array($options) ? array_values($options) : [];
    }
}
