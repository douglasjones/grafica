<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COM-02 §3.3 — características técnicas do item de catálogo.
 *
 * A característica é uma definição relacional (ex.: "Formato", "Gramatura",
 * "Acabamento") e não uma coluna fixa na tabela de itens. Cada característica
 * pertence a um item e pode (ou não) ter opções pré-definidas em
 * `catalog_attribute_options`.
 *
 * - `is_required` indica que a opção deve ser informada na personalização;
 * - `position` preserva a ordem de exibição definida pelo usuário;
 * - `name` é único dentro do item (nunca global);
 * - `cascadeOnDelete` remove a árvore técnica apenas quando o item for
 *   removido fisicamente (fora do fluxo da interface).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('catalog_item_attributes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('catalog_item_id')
                ->constrained('catalog_items')
                ->cascadeOnDelete();
            $table->string('name', 120);
            $table->boolean('is_required')->default(false);
            $table->unsignedInteger('position')->default(1);
            $table->timestamps();

            $table->unique(['catalog_item_id', 'name'], 'catalog_item_attributes_item_name_unique');
            $table->index(['company_id', 'catalog_item_id'], 'catalog_item_attributes_company_item_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('catalog_item_attributes');
    }
};
