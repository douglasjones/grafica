<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-02 §3 — recursos produtivos (máquinas e equipamentos).
 *
 * Decisões de modelagem:
 * - `company_id` obrigatório e presente em TODAS as consultas (isolamento
 *   multiempresa também no banco);
 * - `code` é o identificador operacional do recurso, único por empresa e
 *   normalizado em maiúsculas pela aplicação;
 * - `type` classifica a etapa produtiva em que o recurso atua (pré-impressão,
 *   impressão digital/offset, formato amplo, corte, acabamento, encadernação);
 * - `manufacturer`/`model`/`serial_number` identificam fisicamente o equipamento
 *   e são opcionais;
 * - `capacity_per_hour`/`capacity_unit` registram a capacidade nominal de
 *   produção (opcionais: nem todo recurso tem medição confiável);
 * - `hourly_cost` guarda o custo hora-máquina vigente com 4 casas decimais
 *   (mesma precisão usada em composição de custos gráficos) e `cost_updated_at`
 *   a data de vigência — cada mudança gera uma linha em
 *   `productive_resource_cost_history`;
 * - `status` usa inativação (`active`/`inactive`): não existe exclusão física
 *   pela interface; `softDeletes` existe apenas para preservação histórica.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('productive_resources', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->string('code', 40);
            $table->string('name', 150);
            $table->string('description', 500)->nullable();
            $table->enum('type', [
                'prepress',
                'digital_printing',
                'offset_printing',
                'large_format',
                'cutting',
                'finishing',
                'binding',
                'other',
            ])->default('other');
            $table->string('manufacturer', 100)->nullable();
            $table->string('model', 100)->nullable();
            $table->string('serial_number', 60)->nullable();
            $table->decimal('capacity_per_hour', 12, 2)->nullable();
            $table->enum('capacity_unit', [
                'sheets',
                'impressions',
                'linear_meters',
                'square_meters',
                'units',
            ])->nullable();
            $table->decimal('hourly_cost', 15, 4)->default(0);
            $table->date('cost_updated_at')->nullable();
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['company_id', 'code'], 'productive_resources_company_code_unique');
            $table->index(['company_id', 'name'], 'productive_resources_company_name_index');
            $table->index(['company_id', 'status'], 'productive_resources_company_status_index');
            $table->index(['company_id', 'type'], 'productive_resources_company_type_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('productive_resources');
    }
};
