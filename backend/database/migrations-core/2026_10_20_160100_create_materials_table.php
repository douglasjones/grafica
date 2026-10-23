<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-01 §3.2 — materiais e insumos gráficos.
 *
 * Decisões de modelagem:
 * - `company_id` obrigatório e presente em TODAS as consultas (isolamento
 *   multiempresa também no banco);
 * - `material_category_id` é o agrupador do insumo (papel, tinta, chapa...);
 * - `code` é o identificador operacional do insumo, único por empresa e
 *   normalizado em maiúsculas pela aplicação;
 * - `type` classifica a natureza produtiva e `unit` a unidade de consumo;
 * - `reference_cost` guarda o custo unitário vigente com 4 casas decimais
 *   (mesma precisão usada em composição de custos gráficos);
 * - `cost_updated_at` registra a data de vigência do custo vigente e é
 *   atualizada sempre que o custo muda (cada mudança gera uma linha em
 *   `material_cost_history`);
 * - `status` usa inativação (`active`/`inactive`): não existe exclusão física
 *   pela interface; `softDeletes` existe apenas para preservação histórica.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('materials', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('material_category_id')
                ->constrained('material_categories')
                ->restrictOnDelete();
            $table->string('code', 40);
            $table->string('name', 150);
            $table->string('description', 500)->nullable();
            $table->enum('type', [
                'paper',
                'flexible_substrate',
                'ink_toner',
                'plate',
                'finishing_consumable',
                'packaging',
                'other',
            ])->default('other');
            $table->enum('unit', [
                'unit',
                'sheet',
                'ream',
                'kilogram',
                'gram',
                'liter',
                'milliliter',
                'linear_meter',
                'square_meter',
            ])->default('unit');
            $table->decimal('reference_cost', 15, 4)->default(0);
            $table->date('cost_updated_at')->nullable();
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['company_id', 'code'], 'materials_company_code_unique');
            $table->index(['company_id', 'name'], 'materials_company_name_index');
            $table->index(['company_id', 'status'], 'materials_company_status_index');
            $table->index(['company_id', 'type'], 'materials_company_type_index');
            $table->index(['company_id', 'material_category_id'], 'materials_company_category_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('materials');
    }
};
