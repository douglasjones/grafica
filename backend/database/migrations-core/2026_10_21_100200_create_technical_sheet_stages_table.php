<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-04.B §3.5 — etapa do roteiro produtivo.
 *
 * Cada linha é uma etapa DAQUELA versão. Os parâmetros aqui declarados são
 * autoritativos (DA-03/DA-06): nada é herdado da operação produtiva em tempo
 * de execução.
 *
 * Semântica numérica (R-04):
 * - `setup_time_minutes` e `setup_cost` são POR LOTE;
 * - `run_time_minutes` é POR 1 UNIDADE-BASE;
 * - `null` significa "não declarado" e bloqueia a aptidão; `0` é declarado.
 *
 * A mesma operação pode aparecer em mais de uma etapa (duas passagens de
 * impressão); a unicidade é apenas de `sequence` por versão (INV-07).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('technical_sheet_stages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('technical_sheet_version_id')
                ->constrained('technical_sheet_versions')
                ->cascadeOnDelete();
            $table->unsignedSmallInteger('sequence');
            $table->foreignId('productive_operation_id')
                ->constrained('productive_operations')
                ->restrictOnDelete();
            $table->string('label', 120)->nullable();
            $table->decimal('setup_time_minutes', 10, 2)->nullable();
            $table->decimal('setup_cost', 15, 4)->nullable();
            $table->decimal('run_time_minutes', 10, 4)->nullable();
            $table->boolean('is_parallelizable')->default(false);
            $table->boolean('is_outsourced')->default(false);
            $table->decimal('outsourced_cost', 15, 4)->nullable();
            $table->string('outsourced_cost_basis', 20)->nullable();
            $table->string('outsourced_supplier_name', 160)->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(
                ['technical_sheet_version_id', 'sequence'],
                'technical_sheet_stages_version_sequence_unique'
            );
            $table->index('productive_operation_id', 'technical_sheet_stages_operation_index');
            $table->index(
                ['company_id', 'productive_operation_id'],
                'technical_sheet_stages_company_operation_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('technical_sheet_stages');
    }
};
