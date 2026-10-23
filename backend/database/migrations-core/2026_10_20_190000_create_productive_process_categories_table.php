<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-03 §3.1 — categorias de processos produtivos gráficos.
 *
 * A categoria apenas agrupa processos por natureza produtiva (pré-impressão,
 * impressão, acabamento, expedição...). Segue o mesmo desenho de
 * `material_categories` (GRAF-BASE-01):
 * - `company_id` obrigatório em TODAS as linhas e consultas (isolamento
 *   multiempresa também no banco);
 * - `name` único por empresa (comparação sem diferenciar caixa no serviço);
 * - `description` opcional;
 * - `status` usa inativação (`active`/`inactive`): não existe exclusão física
 *   pela interface; inativar a categoria NÃO altera os processos vinculados.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('productive_process_categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->string('name', 120);
            $table->string('description', 255)->nullable();
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(
                ['company_id', 'name'],
                'productive_process_categories_company_name_unique'
            );
            $table->index(
                ['company_id', 'status'],
                'productive_process_categories_company_status_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('productive_process_categories');
    }
};
