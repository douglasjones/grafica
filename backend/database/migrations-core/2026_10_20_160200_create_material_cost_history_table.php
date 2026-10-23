<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-01 §3.3 — histórico de custo dos materiais e insumos.
 *
 * Tabela APPEND-ONLY: cada alteração de `reference_cost` grava uma linha com o
 * custo anterior, o novo custo, o usuário responsável e o instante da mudança.
 * Não há update/delete pela aplicação — o histórico é a trilha de auditoria
 * funcional do custo (complementar ao `audit_log`).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('material_cost_history', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('material_id')->constrained('materials')->cascadeOnDelete();
            $table->decimal('previous_cost', 15, 4)->nullable();
            $table->decimal('new_cost', 15, 4);
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('changed_at');
            $table->timestamps();

            $table->index(
                ['company_id', 'material_id', 'changed_at'],
                'material_cost_history_company_material_changed_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('material_cost_history');
    }
};
