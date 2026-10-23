<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-03 §3.5 — materiais consumidos por uma operação.
 *
 * Vínculo N:N entre `productive_operations` e `materials` (GRAF-BASE-01).
 * Cada linha guarda:
 * - `quantity`: consumo previsto por unidade executada (4 casas decimais);
 * - `unit`: unidade de consumo (default = unidade do material, copiada no
 *   serviço). Fica congelada no vínculo porque um material pode ter sua unidade
 *   padrão revisada sem alterar operações já parametrizadas;
 * - `company_id`: redundante por desenho, mas obrigatório para auditoria,
 *   índices e para barrar vínculos cruzados entre empresas no banco.
 *
 * Materiais inativados permanecem visíveis no histórico da operação; novos
 * vínculos com material inativo são recusados na camada de serviço.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('productive_operation_materials', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('productive_operation_id')
                ->constrained('productive_operations')
                ->cascadeOnDelete();
            $table->foreignId('material_id')
                ->constrained('materials')
                ->cascadeOnDelete();
            $table->decimal('quantity', 12, 4)->default(1);
            $table->string('unit', 20)->nullable();
            $table->timestamps();

            $table->unique(
                ['productive_operation_id', 'material_id'],
                'productive_operation_materials_operation_material_unique'
            );
            $table->index(
                ['company_id', 'material_id'],
                'productive_operation_materials_company_material_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('productive_operation_materials');
    }
};
