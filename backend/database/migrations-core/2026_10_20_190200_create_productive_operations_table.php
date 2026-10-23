<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-03 §3.3 — operações produtivas.
 *
 * A operação é a unidade executável de um processo: o que efetivamente consome
 * tempo de máquina, preparação de equipamento e materiais. Os acabamentos
 * (corte, dobra, laminação, verniz, encadernação...) são modelados como
 * operações de um processo de acabamento — não existe entidade separada.
 *
 * Decisões de modelagem:
 * - `productive_process_id` obrigatório: toda operação pertence a um processo
 *   da MESMA empresa (validado no serviço);
 * - `code` é único DENTRO do processo (dois processos podem ter uma operação
 *   com o mesmo código, ex.: `PADRAO`), normalizado em maiúsculas;
 * - `setup_time_minutes` registra o tempo de preparação da operação e
 *   `run_time_minutes` o tempo padrão de execução por unidade (4 casas, mesma
 *   precisão usada em composição de custos gráficos);
 * - os recursos produtivos e materiais consumidos ficam nas tabelas de vínculo
 *   (`productive_operation_resources`/`productive_operation_materials`);
 * - `status` usa inativação (`active`/`inactive`), sem exclusão física pela
 *   interface.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('productive_operations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('productive_process_id')
                ->constrained('productive_processes')
                ->cascadeOnDelete();
            $table->string('code', 40);
            $table->string('name', 150);
            $table->string('description', 500)->nullable();
            $table->unsignedSmallInteger('sequence')->default(1);
            $table->decimal('setup_time_minutes', 8, 2)->default(0);
            $table->decimal('run_time_minutes', 10, 4)->nullable();
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(
                ['company_id', 'productive_process_id', 'code'],
                'productive_operations_company_process_code_unique'
            );
            $table->index(
                ['company_id', 'productive_process_id', 'sequence'],
                'productive_operations_company_process_sequence_index'
            );
            $table->index(['company_id', 'status'], 'productive_operations_company_status_index');
            $table->index(['company_id', 'name'], 'productive_operations_company_name_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('productive_operations');
    }
};
