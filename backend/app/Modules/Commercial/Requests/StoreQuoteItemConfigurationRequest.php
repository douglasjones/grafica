<?php

namespace App\Modules\Commercial\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-COM-B1-ARQ-02 R4 §5.3 — camada 1 (transporte) do
 * `POST /api/v1/commercial/configurations`.
 *
 * Valida **só** o que é de transporte: presença, tipo, formato decimal e faixa
 * (§8.1, camada 1). A coerência entre campos — atributo pertence ao item, opção
 * pertence ao atributo, coluna compatível com `value_type`, geometria exigida —
 * é da camada 2 (`ItemConfigurationService`) e chega ao cliente com o código
 * nomeado de §11.1. Nada é validado aqui que o serviço já decida: duplicar a
 * regra criaria duas mensagens para o mesmo defeito (§8.1).
 *
 * `technical_sheet_version_id`, `status`, `linked_to_quote_item` e `company_id`
 * **não** têm regra porque não são campos do cliente: a versão é derivada no
 * servidor a partir do item (§5.3, D-B1-09), o estado nasce `draft`, o vínculo
 * com orçamento é do B2 e a empresa vem do `CompanyContext` (§8.6, T-CF-08).
 * Sem regra, `validated()` não os devolve ao controller — o valor enviado é
 * ignorado, nunca aceito.
 *
 * O item é referenciado por `catalog_item_id` e **não** por `Rule::exists`
 * (que responderia 422): §8.2 linha 1 exige `404 configuration.item_not_found`
 * para item inexistente **ou de outra empresa**, e quem distingue os dois casos
 * — sem revelar existência alheia (§8.4) — é o serviço.
 */
class StoreQuoteItemConfigurationRequest extends FormRequest
{
    /** Teto de escolhas por payload: um por atributo do item, com folga. */
    public const MAX_CHOICES = 50;

    /** Espelho de `decimal(12,4)`: até 6 dígitos inteiros e 4 casas decimais. */
    public const MEASURE_PATTERN = '/^\d{1,6}(\.\d{1,4})?$/';

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return array_merge(
            [
                'catalog_item_id' => ['required', 'integer', 'min:1'],
            ],
            self::payloadRules()
        );
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return array_merge(
            [
                'catalog_item_id.required' => 'Informe o item de catálogo que será configurado.',
                'catalog_item_id.integer' => 'O item de catálogo informado é inválido.',
                'catalog_item_id.min' => 'O item de catálogo informado é inválido.',
            ],
            self::payloadMessages()
        );
    }

    /**
     * Regras de camada 1 do **payload** (sem o item, que é imutável no `PUT`).
     *
     * Compartilhadas com {@see UpdateQuoteItemConfigurationRequest} de propósito:
     * duas listas paralelas do mesmo payload divergiriam na primeira alteração.
     *
     * @return array<string, mixed>
     */
    protected static function payloadRules(): array
    {
        return [
            'width_m' => self::measureRules(),
            'height_m' => self::measureRules(),
            'choices' => ['sometimes', 'array', 'max:' . self::MAX_CHOICES],
            'choices.*' => ['array'],
            'choices.*.catalog_item_attribute_id' => ['required', 'integer', 'min:1'],
            // A opção é aceita nas duas grafias que o serviço entende (§5.3):
            // `option_id` é o nome do contrato do payload e
            // `catalog_attribute_option_id` é o da coluna persistida.
            'choices.*.option_id' => ['nullable', 'integer', 'min:1'],
            'choices.*.catalog_attribute_option_id' => ['nullable', 'integer', 'min:1'],
            // As quatro colunas de valor não têm regra de tipo aqui: qual delas
            // vale depende do `value_type` do atributo, decisão da camada 2.
            'choices.*.value_text' => ['nullable'],
            'choices.*.value_number' => ['nullable'],
            'choices.*.value_boolean' => ['nullable'],
        ];
    }

    /**
     * @return array<string, string>
     */
    protected static function payloadMessages(): array
    {
        return [
            'width_m.regex' => 'Informe a largura como decimal com até 4 casas e sem separador de milhar (ex.: 0.9000).',
            'width_m.gt' => 'A largura deve ser maior que zero.',
            'height_m.regex' => 'Informe a altura como decimal com até 4 casas e sem separador de milhar (ex.: 1.2000).',
            'height_m.gt' => 'A altura deve ser maior que zero.',
            'choices.array' => 'As escolhas devem ser enviadas como lista.',
            'choices.max' => 'A configuração aceita no máximo ' . self::MAX_CHOICES . ' escolhas; envie uma por atributo do item.',
            'choices.*.array' => 'Cada escolha deve ser um objeto com o atributo e o valor escolhido.',
            'choices.*.catalog_item_attribute_id.required' => 'Cada escolha precisa informar o atributo do item.',
            'choices.*.catalog_item_attribute_id.integer' => 'O atributo informado em uma escolha é inválido.',
            'choices.*.catalog_item_attribute_id.min' => 'O atributo informado em uma escolha é inválido.',
            'choices.*.option_id.integer' => 'A opção informada em uma escolha é inválida.',
            'choices.*.option_id.min' => 'A opção informada em uma escolha é inválida.',
            'choices.*.catalog_attribute_option_id.integer' => 'A opção informada em uma escolha é inválida.',
            'choices.*.catalog_attribute_option_id.min' => 'A opção informada em uma escolha é inválida.',
        ];
    }

    /**
     * Medida em decimal positivo — `nullable` deixa o campo de fora quando a
     * ficha não exige geometria (a obrigatoriedade é da camada 2, §8.2 linha 7).
     *
     * `numeric` **precede** `gt:0` por necessidade, não por estilo: sem uma regra
     * da família numérica na lista, o `gt` do Laravel mede o **comprimento** da
     * string (`mb_strlen`) em vez do valor, e `"0"` (1 caractere) passaria como
     * maior que zero. Com `numeric`, a comparação é feita sobre o número.
     *
     * @return array<int, string>
     */
    private static function measureRules(): array
    {
        return ['nullable', 'numeric', 'regex:' . self::MEASURE_PATTERN, 'gt:0'];
    }
}
