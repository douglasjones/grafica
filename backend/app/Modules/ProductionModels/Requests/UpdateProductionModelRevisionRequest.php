<?php

namespace App\Modules\ProductionModels\Requests;

use App\Modules\ProductionModels\Models\ProductionModelStage;
use App\Modules\ProductionModels\Models\ProductionModelStageMaterial;
use App\Modules\ProductionModels\Models\ProductionModelVariable;
use App\Modules\TechnicalSheets\Support\UnitVocabulary;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Arr;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * SPEC GRAF-FT-MODELO-F1 §5.5.1/§5.6 — conteúdo da revisão (`PUT`).
 *
 * **Substituição total estrita** (`E-08`): `stages`/`variables` na revisão e
 * `resources`/`materials` em cada etapa são `present|array` — a coleção
 * **ausente** é `422` e a coleção **vazia** é remoção intencional. `required`
 * não serve aqui: no Laravel ele também recusa array vazio. A ficha usa
 * `nullable|array` (`ValidatesVersionPayload`); a divergência é consciente e o
 * arquivo da ficha não é tocado (§5.1).
 *
 * `id`/`sequence` são `prohibited`: os ids dos filhos são recriados a cada
 * gravação e a `sequence` é derivada da ordem do array (1..n). Pertença de
 * alvo (processo, operação, recurso, material) **não** é validada aqui: ela
 * depende de `company_id` e vive no serviço, com `where company_id` (§5.6 —
 * lição do `D-5` do `F4-HTTP-01`).
 *
 * A regra de conteúdo é **uma só** para os dois caminhos:
 * `StoreProductionModelRequest` reaproveita `contentRules()`/`validateContent()`
 * com o prefixo `revision.`, porque o `POST` recebe o bloco aninhado. Sem trait
 * nova: o contrato fecha 17 arquivos (§5.7) e duplicar ~45 regras seria pior.
 */
class UpdateProductionModelRevisionRequest extends FormRequest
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
        return self::contentRules() + [
            // Nada disto é digitável: a empresa vem do contexto, a situação é
            // derivada, a procedência é da promoção e a revisão é a rota.
            'company_id' => ['prohibited'],
            'status' => ['prohibited'],
            'revision_number' => ['prohibited'],
            'draft_guard' => ['prohibited'],
            'published_guard' => ['prohibited'],
            'production_model_id' => ['prohibited'],
            'source_technical_sheet_id' => ['prohibited'],
            'source_technical_sheet_version_id' => ['prohibited'],
            'content_hash' => ['prohibited'],
            'submitted_at' => ['prohibited'],
            'published_at' => ['prohibited'],
            'created_by' => ['prohibited'],
            'updated_by' => ['prohibited'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            self::validateContent($validator, (array) $validator->getData(), '');
        });
    }

    /**
     * Regras do conteúdo, com prefixo opcional (`revision.` no `POST`).
     *
     * @return array<string, mixed>
     */
    public static function contentRules(string $prefix = ''): array
    {
        $p = $prefix === '' ? '' : rtrim($prefix, '.') . '.';

        return [
            "{$p}base_quantity" => ['required', 'numeric', 'gt:0', 'max:99999999.9999'],
            "{$p}base_unit" => ['required', 'string', Rule::in(UnitVocabulary::codes())],
            "{$p}notes" => ['nullable', 'string', 'max:2000'],
            "{$p}stages" => ['present', 'array', 'max:50'],
            "{$p}stages.*.id" => ['prohibited'],
            "{$p}stages.*.sequence" => ['prohibited'],
            "{$p}stages.*.company_id" => ['prohibited'],
            "{$p}stages.*.productive_operation_id" => ['required', 'integer', 'min:1'],
            "{$p}stages.*.label" => ['nullable', 'string', 'max:120'],
            "{$p}stages.*.setup_time_minutes" => ['nullable', 'numeric', 'min:0', 'max:999999.99'],
            "{$p}stages.*.setup_cost" => ['nullable', 'numeric', 'min:0', 'max:99999999999.9999'],
            "{$p}stages.*.setup_cost_mode" => [
                'required',
                'string',
                'in:' . implode(',', ProductionModelStage::SETUP_COST_MODES),
            ],
            "{$p}stages.*.run_time_minutes" => ['nullable', 'numeric', 'min:0', 'max:999999.9999'],
            "{$p}stages.*.is_parallelizable" => ['nullable', 'boolean'],
            "{$p}stages.*.is_outsourced" => ['nullable', 'boolean'],
            "{$p}stages.*.outsourced_cost_basis" => [
                'nullable',
                'string',
                'in:' . implode(',', ProductionModelStage::OUTSOURCED_BASES),
            ],
            "{$p}stages.*.outsourced_supplier_name" => ['nullable', 'string', 'max:160'],
            "{$p}stages.*.notes" => ['nullable', 'string', 'max:2000'],
            "{$p}stages.*.resources" => ['present', 'array', 'max:50'],
            "{$p}stages.*.resources.*.id" => ['prohibited'],
            "{$p}stages.*.resources.*.company_id" => ['prohibited'],
            "{$p}stages.*.resources.*.productive_resource_id" => ['required', 'integer', 'min:1'],
            "{$p}stages.*.resources.*.quantity" => ['required', 'numeric', 'gt:0', 'max:9999.9999'],
            "{$p}stages.*.resources.*.is_primary" => ['nullable', 'boolean'],
            "{$p}stages.*.resources.*.notes" => ['nullable', 'string', 'max:2000'],
            "{$p}stages.*.materials" => ['present', 'array', 'max:100'],
            "{$p}stages.*.materials.*.id" => ['prohibited'],
            "{$p}stages.*.materials.*.company_id" => ['prohibited'],
            "{$p}stages.*.materials.*.material_id" => ['required', 'integer', 'min:1'],
            "{$p}stages.*.materials.*.consumption_mode" => [
                'required',
                'string',
                'in:' . implode(',', ProductionModelStageMaterial::CONSUMPTION_MODES),
            ],
            "{$p}stages.*.materials.*.quantity" => ['required', 'numeric', 'gt:0', 'max:99999999.9999'],
            "{$p}stages.*.materials.*.unit" => ['required', 'string', Rule::in(UnitVocabulary::codes())],
            "{$p}stages.*.materials.*.material_unit_factor" => [
                'nullable',
                'numeric',
                'gt:0',
                'max:9999999999.999999',
            ],
            "{$p}stages.*.materials.*.base_unit_factor" => [
                'nullable',
                'numeric',
                'gt:0',
                'max:9999999999.999999',
            ],
            "{$p}stages.*.materials.*.waste_percent" => ['required', 'numeric', 'min:0', 'max:100'],
            "{$p}stages.*.materials.*.notes" => ['nullable', 'string', 'max:2000'],
            "{$p}variables" => ['present', 'array', 'max:50'],
            "{$p}variables.*.id" => ['prohibited'],
            "{$p}variables.*.company_id" => ['prohibited'],
            "{$p}variables.*.name" => ['required', 'string', 'min:2', 'max:80', 'distinct'],
            "{$p}variables.*.value_type" => [
                'required',
                'string',
                'in:' . implode(',', ProductionModelVariable::VALUE_TYPES),
            ],
            "{$p}variables.*.suggested_value" => ['nullable', 'string', 'max:255'],
            "{$p}variables.*.unit" => ['nullable', 'string', Rule::in(UnitVocabulary::codes())],
            "{$p}variables.*.position" => ['nullable', 'integer', 'min:0', 'max:65535'],
            "{$p}variables.*.notes" => ['nullable', 'string', 'max:255'],
        ];
    }

    /**
     * Regras condicionais e de coerência que o validador declarativo não
     * alcança (por índice da etapa, com a chave exata do campo culpado).
     *
     * @param  array<string, mixed>  $data
     */
    public static function validateContent(Validator $validator, array $data, string $prefix = ''): void
    {
        $p = $prefix === '' ? '' : rtrim($prefix, '.') . '.';
        $stages = Arr::get($data, $p . 'stages');

        if (!is_array($stages)) {
            return;
        }

        foreach (array_values($stages) as $index => $stage) {
            if (!is_array($stage)) {
                continue;
            }

            $key = $p . 'stages.' . $index;

            // §5.5.1 — custo declarado só é dispensável nas modalidades que não
            // o cobram (`setup_cost_mode` = `resource`).
            $mode = (string) ($stage['setup_cost_mode'] ?? '');
            $declared = $stage['setup_cost'] ?? null;

            if (
                in_array($mode, ProductionModelStage::SETUP_COST_MODES_REQUIRING_DECLARED_COST, true)
                && ($declared === null || $declared === '')
            ) {
                $validator->errors()->add(
                    $key . '.setup_cost',
                    'Informe o custo de preparação desta etapa.'
                );
            }

            // §5.5.1 — terceirização exige a base de custo do fornecedor.
            if (
                self::truthy($stage['is_outsourced'] ?? false)
                && (($stage['outsourced_cost_basis'] ?? null) === null || ($stage['outsourced_cost_basis'] ?? '') === '')
            ) {
                $validator->errors()->add(
                    $key . '.outsourced_cost_basis',
                    'Informe a base de custo da etapa terceirizada.'
                );
            }

            $resources = is_array($stage['resources'] ?? null) ? array_values((array) $stage['resources']) : [];
            $materials = is_array($stage['materials'] ?? null) ? array_values((array) $stage['materials']) : [];

            self::rejectDuplicates($validator, $resources, $key . '.resources', 'productive_resource_id', 'O recurso está repetido nesta etapa.');
            self::rejectDuplicates($validator, $materials, $key . '.materials', 'material_id', 'O material já está vinculado a esta etapa.');

            $primaries = 0;

            foreach ($resources as $resource) {
                if (is_array($resource) && self::truthy($resource['is_primary'] ?? false)) {
                    $primaries++;
                }
            }

            if ($primaries > 1) {
                $validator->errors()->add($key . '.resources', 'Marque apenas um recurso principal por etapa.');
            }
        }
    }

    /**
     * @param  array<int, mixed>  $items
     */
    private static function rejectDuplicates(
        Validator $validator,
        array $items,
        string $key,
        string $field,
        string $message
    ): void {
        $seen = [];

        foreach ($items as $index => $item) {
            if (!is_array($item)) {
                continue;
            }

            $value = $item[$field] ?? null;

            if (!is_numeric($value)) {
                continue;
            }

            $id = (int) $value;

            if (isset($seen[$id])) {
                $validator->errors()->add($key . '.' . $index . '.' . $field, $message);

                continue;
            }

            $seen[$id] = true;
        }
    }

    private static function truthy(mixed $value): bool
    {
        return filter_var($value, FILTER_VALIDATE_BOOLEAN) === true;
    }
}
