<?php

/*
 * ============================================================================
 * M3.1 — CÓPIA ADAPTADA (caminho de inicialização limpo)
 *
 * Original preservado e INALTERADO em:
 *   database/migrations/2026_04_22_160015_create_contracts_table.php
 *
 * Adaptação (única): removida a dependência do domínio Facilities:
 *   (1) coluna `contracts.work_site_id` (coluna resíduo F2#2 — aprovada para
 *       remoção em docs/m2_8_a_plano_saneamento.md §5.1);
 *   (2) constraint `fk_contracts_work_site_company` → `work_sites(company_id, id)`.
 *
 * Nenhuma outra alteração: colunas, índices, ordem dos campos e a self-FK
 * `fk_contracts_parent_contract` permanecem idênticos ao original.
 * Rastreabilidade: docs/m3_1_inicializacao_banco_limpo.md
 * ============================================================================
 */

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contracts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->string('contract_type', 20)->default('NEW');
            $table->unsignedBigInteger('parent_contract_id')->nullable();
            $table->string('code_or_identifier', 120)->nullable();
            $table->string('client_name');
            $table->string('status', 30)->default('ACTIVE');
            $table->date('start_date');
            $table->date('end_date')->nullable();
            $table->decimal('monthly_value', 12, 2)->nullable();
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->index('company_id', 'idx_contracts_company');
            $table->index(['company_id', 'status'], 'idx_contracts_status');
            $table->foreign('parent_contract_id', 'fk_contracts_parent_contract')->references('id')->on('contracts');
        });
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
