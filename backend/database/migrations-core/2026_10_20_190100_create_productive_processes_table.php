<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-03 §3.2 — processos produtivos gráficos.
 *
 * O processo é a etapa macro do fluxo gráfico (pré-impressão, impressão,
 * acabamento, encadernação, expedição...) e agrupa as operações executadas
 * nessa etapa. Decisões de modelagem:
 * - `company_id` obrigatório e presente em todas as consultas;
 * - `code` é o identificador operacional do processo, único por empresa e
 *   normalizado em maiúsculas pela aplicação;
 * - `productive_process_category_id` é opcional (processo pode existir antes da
 *   classificação) e usa `nullOnDelete`: remover a categoria nunca remove o
 *   processo;
 * - `sequence` ordena o encadeamento produtivo quando a ordem importa;
 * - `status` usa inativação (`active`/`inactive`), sem exclusão física pela
 *   interface; `softDeletes` existe apenas para preservação histórica.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('productive_processes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('productive_process_category_id')
                ->nullable()
                ->constrained('productive_process_categories')
                ->nullOnDelete();
            $table->string('code', 40);
            $table->string('name', 150);
            $table->string('description', 500)->nullable();
            $table->unsignedSmallInteger('sequence')->default(1);
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['company_id', 'code'], 'productive_processes_company_code_unique');
            $table->index(['company_id', 'name'], 'productive_processes_company_name_index');
            $table->index(['company_id', 'status'], 'productive_processes_company_status_index');
            $table->index(
                ['company_id', 'productive_process_category_id'],
                'productive_processes_company_category_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('productive_processes');
    }
};
