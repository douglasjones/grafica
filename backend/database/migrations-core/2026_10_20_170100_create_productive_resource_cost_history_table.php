<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-02 §3.3 — histórico de custo dos recursos produtivos.
 *
 * Tabela APPEND-ONLY: cada alteração de `hourly_cost` grava uma linha com o
 * custo anterior, o novo custo, o usuário responsável e o instante da mudança.
 * Não há update/delete pela aplicação — o histórico é a trilha de auditoria
 * funcional do custo hora-máquina (complementar ao `audit_log`).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('productive_resource_cost_history', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('productive_resource_id')
                ->constrained('productive_resources')
                ->cascadeOnDelete();
            $table->decimal('previous_cost', 15, 4)->nullable();
            $table->decimal('new_cost', 15, 4);
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('changed_at');
            $table->timestamps();

            $table->index(
                ['company_id', 'productive_resource_id', 'changed_at'],
                'productive_resource_cost_history_company_resource_changed_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('productive_resource_cost_history');
    }
};
