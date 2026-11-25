<?php

namespace App\Modules\ProductionModels\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-FT-MODELO-F2 §2.5 — devolução de revisão em análise (`reject`).
 *
 * O motivo é **obrigatório** aqui e no arquivamento (`D-F2-05`): devolver uma
 * revisão sem dizer o que corrigir transfere o problema para quem enviou, e o
 * arquivamento é irreversível. Em `suspended` o motivo continua opcional.
 *
 * Nada de estado é digitável: `status`, `draft_guard`, `published_guard` e
 * `content_hash` são do serviço, e `company_id` vem do contexto — todos
 * `prohibited` para payload inventado não virar escrita silenciosa.
 */
class RejectProductionModelRevisionRequest extends FormRequest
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
            'reason' => ['required', 'string', 'min:3', 'max:500'],
            'company_id' => ['prohibited'],
            'status' => ['prohibited'],
            'production_model_id' => ['prohibited'],
            'revision_number' => ['prohibited'],
            'draft_guard' => ['prohibited'],
            'published_guard' => ['prohibited'],
            'content_hash' => ['prohibited'],
            'submitted_by' => ['prohibited'],
            'submitted_at' => ['prohibited'],
            'published_by' => ['prohibited'],
            'published_at' => ['prohibited'],
        ];
    }
}
