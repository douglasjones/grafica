<?php

namespace App\Modules\ProductionModels\Support;

use App\Modules\ProductionModels\Models\ProductionModel;
use App\Modules\ProductionModels\Models\ProductionModelRevision;
use App\Modules\ProductionModels\Models\ProductionModelStageMaterial;

/**
 * SPEC GRAF-FT-MODELO-F2 §5.3 — hash determinístico do conteúdo da revisão.
 *
 * O hash responde **uma** pergunta: "o conteúdo que foi enviado para análise é
 * exatamente o conteúdo que está sendo publicado?". Ele não é checksum de
 * linha de banco (ids, `created_at` e `updated_at` mudam sem mudar o conteúdo) e
 * não substitui a integridade (§4): é a prova de que ninguém editou a revisão
 * entre o envio e a publicação.
 *
 * Regras que tornam o resultado estável entre duas leituras da mesma revisão:
 * - **ordem canônica**: etapas por `sequence`, recursos por `productive_resource_id`,
 *   materiais por `material_id`, variáveis por `name` — a ordem física da tabela
 *   não participa do hash;
 * - **decimal normalizado** na escala da coluna (`number_format`), então
 *   `1000`, `1000.0` e `"1000.0000"` produzem o mesmo texto;
 * - **nulo continua nulo**: `null` e `0` são conteúdos diferentes (`C-02`);
 * - **texto aparado**: espaço acidental em `label`/`notes` não invalida a
 *   publicação, mas troca de texto invalida;
 * - **`json_encode` unicode/barra sem escape**: acento e barra não dependem da
 *   build do PHP.
 *
 * Não entram no hash: `status`, `submitted_*`, `published_*`, `content_hash`,
 * `draft_guard`/`published_guard`, `code`/`name` do modelo (identificação, não
 * conteúdo) e a procedência `source_*` (rastro da promoção, §5.4).
 *
 * **Ponto único de gravação é `store()`** (`F2-E-06`): só ele escreve
 * `content_hash`, e ambos os caminhos que precisam de prova (o envio para
 * análise e um eventual regrave após correção) passam por ele — a publicação
 * apenas compara, com `matches()`.
 */
class ProductionModelContentHasher
{
    /**
     * Calcula o hash do conteúdo da revisão **sem** gravar.
     *
     * A leitura é sempre do banco (consultas de conteúdo), nunca das relações
     * carregadas em memória: hash de coleção velha é pior que hash nenhum,
     * porque aprova conteúdo que não existe mais.
     */
    public function hash(ProductionModel $model, ProductionModelRevision $revision): string
    {
        return hash('sha256', json_encode(
            $this->canonical($model, $revision),
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
        ));
    }

    /**
     * Grava `content_hash` na revisão e devolve o valor — `F2-E-06`.
     */
    public function store(ProductionModel $model, ProductionModelRevision $revision): string
    {
        $hash = $this->hash($model, $revision);

        $revision->forceFill(['content_hash' => $hash])->save();

        return $hash;
    }

    /**
     * O conteúdo atual ainda é o que foi enviado para análise?
     *
     * Revisão sem hash (nunca enviada) **nunca** casa: publicar sem prova é o
     * que o contrato proíbe.
     */
    public function matches(ProductionModel $model, ProductionModelRevision $revision): bool
    {
        $stored = $revision->content_hash;

        if (!is_string($stored) || $stored === '') {
            return false;
        }

        return hash_equals($stored, $this->hash($model, $revision));
    }

    /**
     * Representação canônica — o payload que é serializado e resumido.
     *
     * @return array<string, mixed>
     */
    public function canonical(ProductionModel $model, ProductionModelRevision $revision): array
    {
        return [
            'model' => [
                'productive_process_id' => (int) $model->productive_process_id,
                'application_scope' => $this->text($model->application_scope),
            ],
            'revision' => [
                'base_quantity' => $this->decimal($revision->base_quantity, 4),
                'base_unit' => (string) $revision->base_unit,
                'notes' => $this->text($revision->notes),
            ],
            'stages' => $this->canonicalStages($revision),
            'variables' => $this->canonicalVariables($revision),
        ];
    }

    /**
     * Etapas na ordem canônica (`sequence`), com filhos ordenados por alvo.
     *
     * @return array<int, array<string, mixed>>
     */
    private function canonicalStages(ProductionModelRevision $revision): array
    {
        return $revision->stages()
            ->with(['resources', 'materials'])
            ->orderBy('sequence')
            ->get()
            ->map(fn ($stage): array => [
                'sequence' => (int) $stage->sequence,
                'productive_operation_id' => (int) $stage->productive_operation_id,
                'label' => $this->text($stage->label),
                'setup_time_minutes' => $this->decimal($stage->setup_time_minutes, 2),
                'setup_cost' => $this->decimal($stage->setup_cost, 4),
                'setup_cost_mode' => (string) $stage->setup_cost_mode,
                'run_time_minutes' => $this->decimal($stage->run_time_minutes, 4),
                'is_parallelizable' => (bool) $stage->is_parallelizable,
                'is_outsourced' => (bool) $stage->is_outsourced,
                'outsourced_cost_basis' => $this->text($stage->outsourced_cost_basis),
                'outsourced_supplier_name' => $this->text($stage->outsourced_supplier_name),
                'notes' => $this->text($stage->notes),
                'resources' => $this->canonicalResources($stage),
                'materials' => $this->canonicalMaterials($stage),
            ])
            ->all();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function canonicalResources($stage): array
    {
        return $stage->resources
            ->sortBy('productive_resource_id')
            ->values()
            ->map(fn ($resource): array => [
                'productive_resource_id' => (int) $resource->productive_resource_id,
                'quantity' => $this->decimal($resource->quantity, 4),
                'is_primary' => (bool) $resource->is_primary,
                'notes' => $this->text($resource->notes),
            ])
            ->all();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function canonicalMaterials($stage): array
    {
        return $stage->materials
            ->sortBy('material_id')
            ->values()
            ->map(fn (ProductionModelStageMaterial $material): array => [
                'material_id' => (int) $material->material_id,
                'consumption_mode' => (string) $material->consumption_mode,
                'quantity' => $this->decimal($material->quantity, 4),
                'unit' => (string) $material->unit,
                'material_unit_factor' => $this->decimal($material->material_unit_factor, 6),
                'base_unit_factor' => $this->decimal($material->base_unit_factor, 6),
                'waste_percent' => $this->decimal($material->waste_percent, 2),
                'notes' => $this->text($material->notes),
            ])
            ->all();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function canonicalVariables(ProductionModelRevision $revision): array
    {
        return $revision->variables()
            ->orderBy('name')
            ->get()
            ->map(fn ($variable): array => [
                'name' => (string) $variable->name,
                'source' => (string) $variable->source,
                'value_type' => (string) $variable->value_type,
                'suggested_value' => $this->text($variable->suggested_value),
                'unit' => $this->text($variable->unit),
                'position' => (int) $variable->position,
                'notes' => $this->text($variable->notes),
            ])
            ->all();
    }

    private function decimal(mixed $value, int $scale): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }

        return number_format((float) $value, $scale, '.', '');
    }

    private function text(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $value = trim((string) $value);

        return $value === '' ? null : $value;
    }
}
