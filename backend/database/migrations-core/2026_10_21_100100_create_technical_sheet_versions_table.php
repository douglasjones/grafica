<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-04.B §3.4 — versão da ficha técnica.
 *
 * Fotografia imutável dos parâmetros produtivos da variante. O único estado
 * editável é `draft`; `active` e `inactive` são congelados (INV-12).
 *
 * Decisões de modelagem:
 * - `active_guard`/`draft_guard` são TINYINT nulos preenchidos pelo serviço
 *   (`1` quando o status correspondente, `NULL` caso contrário). Como o MySQL
 *   não possui índice parcial, o único `(technical_sheet_id, guard)` é o
 *   substituto determinístico: `NULL` não colide, `1` colide — no máximo uma
 *   versão ativa e um rascunho por ficha (INV-02/INV-03);
 * - não existe `run_time_basis`: o tempo de execução é sempre por 1
 *   unidade-base (R-04) e nenhuma coluna de base é reintroduzida;
 * - não existe `calculation_ready`: a aptidão é derivada na leitura (R-16);
 * - `origin_version_id` preserva a rastreabilidade do clone (`nullOnDelete`).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('technical_sheet_versions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('technical_sheet_id')
                ->constrained('technical_sheets')
                ->cascadeOnDelete();
            $table->unsignedSmallInteger('version');
            $table->string('status', 20)->default('draft');
            $table->tinyInteger('active_guard')->nullable();
            $table->tinyInteger('draft_guard')->nullable();
            $table->decimal('base_quantity', 12, 4);
            $table->string('base_unit', 20);
            $table->decimal('commercial_unit_factor', 16, 6)->nullable();
            $table->date('effective_from')->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('origin_version_id')
                ->nullable()
                ->constrained('technical_sheet_versions')
                ->nullOnDelete();
            $table->timestamp('activated_at')->nullable();
            $table->foreignId('activated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('inactivated_at')->nullable();
            $table->foreignId('inactivated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(
                ['technical_sheet_id', 'version'],
                'technical_sheet_versions_sheet_version_unique'
            );
            $table->unique(
                ['technical_sheet_id', 'active_guard'],
                'technical_sheet_versions_sheet_active_unique'
            );
            $table->unique(
                ['technical_sheet_id', 'draft_guard'],
                'technical_sheet_versions_sheet_draft_unique'
            );
            $table->index(['company_id', 'status'], 'technical_sheet_versions_company_status_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('technical_sheet_versions');
    }
};
