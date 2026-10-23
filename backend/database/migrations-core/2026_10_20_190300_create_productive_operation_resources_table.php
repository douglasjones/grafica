<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-03 §3.4 — recursos produtivos exigidos por uma operação.
 *
 * Vínculo N:N entre `productive_operations` e `productive_resources`
 * (GRAF-BASE-02). Cada linha guarda:
 * - `quantity`: quantas unidades do recurso a operação exige (default 1);
 * - `is_primary`: marca o recurso principal da operação (usado pela interface
 *   para destacar a máquina central do acabamento/serviço);
 * - `company_id`: redundante por desenho, mas obrigatório para auditoria,
 *   índices e para barrar vínculos cruzados entre empresas no banco.
 *
 * O recurso é referenciado por FK com `cascadeOnDelete` apenas para o caso de
 * remoção administrativa; a interface inativa em vez de excluir. A exclusão
 * lógica de recursos (soft delete) NÃO remove o vínculo histórico.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('productive_operation_resources', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('productive_operation_id')
                ->constrained('productive_operations')
                ->cascadeOnDelete();
            $table->foreignId('productive_resource_id')
                ->constrained('productive_resources')
                ->cascadeOnDelete();
            $table->decimal('quantity', 10, 4)->default(1);
            $table->boolean('is_primary')->default(false);
            $table->timestamps();

            $table->unique(
                ['productive_operation_id', 'productive_resource_id'],
                'productive_operation_resources_operation_resource_unique'
            );
            $table->index(
                ['company_id', 'productive_resource_id'],
                'productive_operation_resources_company_resource_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('productive_operation_resources');
    }
};
