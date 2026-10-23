<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COM-02 §3.3 — opções pré-definidas de uma característica técnica.
 *
 * - cada opção pertence a uma característica (`catalog_item_attribute_id`);
 * - `value` é único dentro da característica (nunca global);
 * - `position` preserva a ordem de exibição;
 * - `cascadeOnDelete` acompanha a remoção física da característica.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('catalog_attribute_options', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('catalog_item_attribute_id')
                ->constrained('catalog_item_attributes')
                ->cascadeOnDelete();
            $table->string('value', 120);
            $table->unsignedInteger('position')->default(1);
            $table->timestamps();

            $table->unique(
                ['catalog_item_attribute_id', 'value'],
                'catalog_attribute_options_attribute_value_unique'
            );
            $table->index(
                ['company_id', 'catalog_item_attribute_id'],
                'catalog_attribute_options_company_attribute_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('catalog_attribute_options');
    }
};
