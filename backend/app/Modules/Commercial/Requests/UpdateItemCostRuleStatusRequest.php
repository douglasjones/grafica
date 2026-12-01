<?php

namespace App\Modules\Commercial\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * `PATCH /cost-rules/{id}/status` (`CB1-E11`, §5.2/§5.6.5).
 *
 * O campo é `is_active` — booleano, **obrigatório** — e não `status`
 * `active|inactive` como no cliente: a coluna é `is_active` (`boolean`), é ela
 * que `ItemCostRuleMatcher::load` filtra (`is_active = true`) e é ela que o
 * `CB1-E10` publica somente leitura (§5.6.2, `D-8`). Criar um `status` textual
 * aqui obrigaria um mapeamento sem coluna de origem — e o contrato não abre
 * vocabulário novo para o recurso.
 *
 * `is_active` **não** é aceito no `POST`/`PUT` (`Store`/`UpdateItemCostRuleRequest`
 * recusam a chave): o estado só muda por esta rota, e é essa separação que
 * `T-RL-10` (recusa no E10) e `T-RL-23` (aceite e idempotência no E11) travam.
 */
class UpdateItemCostRuleStatusRequest extends FormRequest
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
            'is_active' => ['required', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'is_active.required' => 'Informe o novo estado da regra (is_active).',
            'is_active.boolean' => 'O estado da regra deve ser verdadeiro (ativa) ou falso (inativa).',
        ];
    }
}
