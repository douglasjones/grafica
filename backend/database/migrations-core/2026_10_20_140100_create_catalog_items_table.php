<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COM-02 §3.2 — itens do catálogo comercial (produto ou serviço).
 *
 * Decisões:
 * - `company_id` obrigatório (isolamento multiempresa na própria tabela);
 * - `catalog_category_id` obrigatório e restrito (`restrictOnDelete`): a
 *   categoria só pode ser removida fisicamente quando não houver item;
 * - `code` é o identificador comercial do item, único por empresa
 *   (`company_id` + `code`), nunca global;
 * - `modality` distingue item padronizado de personalizável;
 * - `unit` é um enum fechado (unidade, milheiro, m², m linear, serviço);
 * - nenhuma característica técnica é coluna fixa: elas vivem nas tabelas
 *   relacionais `catalog_item_attributes`/`catalog_attribute_options`;
 * - `status` usa inativação; não existe exclusão física pela interface.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('catalog_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('catalog_category_id')
                ->constrained('catalog_categories')
                ->restrictOnDelete();
            $table->string('code', 40);
            $table->string('name', 150);
            $table->string('description', 500)->nullable();
            $table->enum('modality', ['standardized', 'customizable']);
            $table->enum('unit', ['unit', 'thousand', 'square_meter', 'linear_meter', 'service']);
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['company_id', 'code'], 'catalog_items_company_code_unique');
            $table->index(['company_id', 'catalog_category_id'], 'catalog_items_company_category_index');
            $table->index(['company_id', 'status'], 'catalog_items_company_status_index');
            $table->index(['company_id', 'modality'], 'catalog_items_company_modality_index');
            $table->index(['company_id', 'name'], 'catalog_items_company_name_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('catalog_items');
    }
};
