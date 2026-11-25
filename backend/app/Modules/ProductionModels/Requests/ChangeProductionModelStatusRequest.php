<?php

namespace App\Modules\ProductionModels\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * SPEC GRAF-FT-MODELO-F2 §2.6 — suspender, retomar e arquivar
 * (`PATCH /production-models/{id}/status`).
 *
 * O vocabulário aceito é **só** o das transições manuais: `suspended`,
 * `published` (retomada) e `archived`. `draft` não entra porque não existe
 * caminho de volta de arquivado, e a escrita de conteúdo tem rota própria.
 *
 * O motivo é obrigatório no arquivamento (`D-F2-05`) e opcional na suspensão —
 * arquivar é irreversível e precisa de justificativa registrada na auditoria.
 * `published` (retomada) não pede motivo: retomar é o retorno ao estado
 * declarado, não uma decisão que precise ser explicada.
 */
class ChangeProductionModelStatusRequest extends FormRequest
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
            'status' => ['required', 'string', Rule::in(['suspended', 'published', 'archived'])],
            'reason' => ['nullable', 'string', 'min:3', 'max:500', 'required_if:status,archived'],
            'company_id' => ['prohibited'],
            'published_revision_id' => ['prohibited'],
            'suspended_at' => ['prohibited'],
            'suspended_by' => ['prohibited'],
            'archived_at' => ['prohibited'],
            'archived_by' => ['prohibited'],
            'code' => ['prohibited'],
            'name' => ['prohibited'],
            'productive_process_id' => ['prohibited'],
            'application_scope' => ['prohibited'],
        ];
    }
}
