<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-04.B §3.8 — variáveis produtivas descritivas.
 *
 * A variável é apenas um dado descritivo retido pela versão (DA-05): não
 * altera etapa, material, recurso, tempo ou custo e não possui coluna de
 * efeito/alvo/operador/prioridade.
 *
 * Quando `source = catalog_attribute`, o atributo precisa pertencer ao MESMO
 * item da ficha e o `value_type` é igual ao do atributo; o valor de
 * `single_select` é validado contra `catalog_attribute_options` (nenhuma tabela
 * de opções nova). Variável manual não oferece `single_select` (P-B0-04).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('technical_sheet_variables', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('technical_sheet_version_id')
                ->constrained('technical_sheet_versions')
                ->cascadeOnDelete();
            $table->string('name', 80);
            $table->string('source', 20)->default('manual');
            $table->foreignId('catalog_item_attribute_id')
                ->nullable()
                ->constrained('catalog_item_attributes')
                ->restrictOnDelete();
            $table->string('value_type', 20)->default('text');
            $table->string('value', 255);
            $table->string('unit', 20)->nullable();
            $table->unsignedSmallInteger('position')->default(0);
            $table->string('notes', 255)->nullable();
            $table->timestamps();

            $table->unique(
                ['technical_sheet_version_id', 'name'],
                'technical_sheet_variables_version_name_unique'
            );
            $table->index(
                ['company_id', 'catalog_item_attribute_id'],
                'technical_sheet_variables_company_attribute_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('technical_sheet_variables');
    }
};
