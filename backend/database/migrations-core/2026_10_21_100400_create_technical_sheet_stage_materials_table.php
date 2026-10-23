<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-04.B §3.7 — consumo de material por etapa.
 *
 * Decisões de modelagem:
 * - `unit` é CONGELADA no vínculo (não herda `materials.unit`) para que o
 *   roteiro não mude quando o cadastro do material for ajustado;
 * - `material_unit_factor` (f_m) converte a unidade de consumo na unidade
 *   cadastrada do material; `base_unit_factor` (f_b) é o rendimento declarado
 *   entre a unidade de consumo e a unidade de saída. Nenhum fator é derivado,
 *   sugerido ou arredondado (DA-07/R-05);
 * - `waste_percent` é armazenado e NÃO aplicado nesta fase (04.C);
 * - o índice único por etapa/material proíbe duas linhas do mesmo material
 *   (I-05, evita dupla contagem).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('technical_sheet_stage_materials', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('technical_sheet_stage_id')
                ->constrained('technical_sheet_stages')
                ->cascadeOnDelete();
            $table->foreignId('material_id')
                ->constrained('materials')
                ->restrictOnDelete();
            $table->string('consumption_mode', 20)->default('per_unit');
            $table->decimal('quantity', 12, 4);
            $table->string('unit', 20);
            $table->decimal('material_unit_factor', 16, 6)->nullable();
            $table->decimal('base_unit_factor', 16, 6)->nullable();
            $table->decimal('waste_percent', 5, 2)->default(0);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(
                ['technical_sheet_stage_id', 'material_id'],
                'technical_sheet_stage_materials_stage_material_unique'
            );
            $table->index(
                ['company_id', 'material_id'],
                'technical_sheet_stage_materials_company_material_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('technical_sheet_stage_materials');
    }
};
