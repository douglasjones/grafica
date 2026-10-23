<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-01 §3.1 — categorias de materiais e insumos gráficos.
 *
 * A categoria apenas agrupa materiais/insumos do processo produtivo. Decisões:
 * - `company_id` obrigatório: o isolamento multiempresa é garantido na própria
 *   tabela, nunca apenas na aplicação;
 * - `name` é único por empresa (`company_id` + `name`), nunca global;
 * - `status` usa inativação (`active`/`inactive`): a interface não exclui
 *   categorias e a inativação NÃO cascateia para os materiais vinculados;
 * - `softDeletes` existe apenas para preservação histórica, nunca como fluxo
 *   de exclusão da interface.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('material_categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->string('name', 120);
            $table->string('description', 255)->nullable();
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['company_id', 'name'], 'material_categories_company_name_unique');
            $table->index(['company_id', 'status'], 'material_categories_company_status_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('material_categories');
    }
};
