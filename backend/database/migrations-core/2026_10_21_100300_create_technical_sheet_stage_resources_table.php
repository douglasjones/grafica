<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-04.B §3.6 — recursos exigidos por uma etapa.
 *
 * `quantity` é MULTIPLICIDADE SIMULTÂNEA (quantas máquinas/pessoas operam em
 * paralelo), nunca consumo por unidade — mesma semântica de
 * `productive_operation_resources` (R-04).
 *
 * O índice único por etapa/recurso impede duplicar o mesmo recurso e o
 * `is_primary` (no máximo um por etapa) é validado na aplicação (INV-08).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('technical_sheet_stage_resources', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('technical_sheet_stage_id')
                ->constrained('technical_sheet_stages')
                ->cascadeOnDelete();
            $table->foreignId('productive_resource_id')
                ->constrained('productive_resources')
                ->restrictOnDelete();
            $table->decimal('quantity', 10, 4)->default(1);
            $table->boolean('is_primary')->default(false);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(
                ['technical_sheet_stage_id', 'productive_resource_id'],
                'technical_sheet_stage_resources_stage_resource_unique'
            );
            $table->index(
                ['company_id', 'productive_resource_id'],
                'technical_sheet_stage_resources_company_resource_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('technical_sheet_stage_resources');
    }
};
