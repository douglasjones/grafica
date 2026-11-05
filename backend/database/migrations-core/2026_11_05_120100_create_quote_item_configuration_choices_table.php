<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COM-B1-F2-09 — M2 `quote_item_configuration_choices` (ARQ-02 §9.3).
 *
 * Uma linha por característica técnica escolhida. O valor vive em quatro
 * colunas opcionais (`value_text`, `value_number`, `value_boolean` e a opção
 * pré-definida `catalog_attribute_option_id`): a invariante "**exatamente uma**
 * coluna de valor por `value_type`" é do serviço (F4), não do schema — o
 * projeto não usa `CHECK` (NUL-06/NUL-11).
 *
 * Decisões aplicadas:
 * - `quote_item_configuration_id` NOT NULL com `cascade` (FK-07, o único
 *   `ON DELETE` escrito pela própria ARQ-02: a escolha morre com a
 *   configuração);
 * - `catalog_item_attribute_id` NOT NULL com `restrict` (FK-08) e
 *   `catalog_attribute_option_id` NULL com `restrict` (FK-09): remover
 *   atributo/opção usados falha no banco, como já ocorre hoje em
 *   `technical_sheet_variables` (F2-03 §6.2);
 * - três nomes explícitos de FK são **obrigatórios**: os automáticos estouram
 *   os 64 caracteres do MySQL 8.0 (F2-03 C-02);
 * - `unique (quote_item_configuration_id, catalog_item_attribute_id)` e
 *   `index (company_id, catalog_item_attribute_id)` com nomes explícitos
 *   (automáticos = 89 e 74 caracteres — F2-01 C-01);
 * - `created_at`/`updated_at` NOT NULL (NUL-00 item 4 / F2-04 §2.4).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quote_item_configuration_choices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')
                ->constrained('companies')
                ->cascadeOnDelete();
            $table->foreignId('quote_item_configuration_id')
                ->constrained(
                    'quote_item_configurations',
                    'id',
                    'quote_item_configuration_choices_configuration_foreign'
                )
                ->cascadeOnDelete();
            $table->foreignId('catalog_item_attribute_id')
                ->constrained(
                    'catalog_item_attributes',
                    'id',
                    'quote_item_configuration_choices_attribute_foreign'
                )
                ->restrictOnDelete();
            $table->foreignId('catalog_attribute_option_id')
                ->nullable()
                ->constrained(
                    'catalog_attribute_options',
                    'id',
                    'quote_item_configuration_choices_option_foreign'
                )
                ->restrictOnDelete();
            $table->string('value_text', 255)->nullable();
            $table->decimal('value_number', 15, 4)->nullable();
            $table->boolean('value_boolean')->nullable();
            $table->timestamp('created_at');
            $table->timestamp('updated_at');

            $table->unique(
                ['quote_item_configuration_id', 'catalog_item_attribute_id'],
                'quote_item_configuration_choices_config_attribute_unique'
            );
            $table->index(
                ['company_id', 'catalog_item_attribute_id'],
                'quote_item_configuration_choices_company_attribute_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quote_item_configuration_choices');
    }
};
