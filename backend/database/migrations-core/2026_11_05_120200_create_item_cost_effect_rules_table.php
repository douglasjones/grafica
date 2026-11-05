<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COM-B1-F2-09 — M3 `item_cost_effect_rules` (ARQ-02 §9.4).
 *
 * Regra "condição → efeito" que altera a composição do item **sem** declarar
 * dinheiro: não existe `value_cost`, `value_price` nem `margin` (§4.9 /
 * NUL-11). O efeito é sempre estrutural (troca de material, mudança de
 * quantidade, recurso extra, etapa adicional).
 *
 * Decisões aplicadas:
 * - `company_id`/`catalog_item_id` NOT NULL (FK-10/FK-11) e
 *   `technical_sheet_version_id` NOT NULL com **`cascade`** (FK-12): a regra é
 *   da versão e desaparece com ela (divergência §6.1 da F2-03, aprovada);
 * - as **23** colunas condicionais são `NULL` e sem `default` (NUL-04): os 9
 *   `effect_type` e os 7 `condition_type` compartilham a mesma forma de linha;
 *   promovê-las a NOT NULL tornaria a tabela incapaz de representar as
 *   variantes;
 * - `precedence` NOT NULL **sem default**, componente do `unique` (NUL-05,
 *   `D-B1-05`): a ordem total é decisão do serviço (F4);
 * - os 4 alvos opcionais usam `restrict` (FK-13…FK-18): a regra não pode ficar
 *   apontando para alvo removido (DD-03), e toda validação de pertencimento à
 *   versão é do serviço — este schema não a implementa;
 * - `code`/`name`/`condition_type`/`effect_type` são NOT NULL porque o valor
 *   sempre existe na inserção; `is_active` desliga sem apagar (auditoria, §9.4);
 * - `created_by`/`updated_by` NULL + `nullOnDelete` (NUL-02);
 * - `created_at`/`updated_at` NOT NULL (NUL-00 item 4 / F2-04 §2.3).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('item_cost_effect_rules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')
                ->constrained('companies')
                ->cascadeOnDelete();
            $table->foreignId('catalog_item_id')
                ->constrained('catalog_items')
                ->restrictOnDelete();
            $table->foreignId('technical_sheet_version_id')
                ->constrained('technical_sheet_versions')
                ->cascadeOnDelete();
            $table->string('code', 40);
            $table->string('name', 120);
            $table->boolean('is_active')->default(true);
            $table->unsignedSmallInteger('precedence');
            $table->string('condition_type', 40);
            $table->foreignId('catalog_item_attribute_id')
                ->nullable()
                ->constrained('catalog_item_attributes')
                ->restrictOnDelete();
            $table->foreignId('compare_option_id')
                ->nullable()
                ->constrained('catalog_attribute_options')
                ->restrictOnDelete();
            $table->decimal('compare_number_min', 15, 4)->nullable();
            $table->decimal('compare_number_max', 15, 4)->nullable();
            $table->boolean('compare_boolean')->nullable();
            $table->string('measure_field', 20)->nullable();
            $table->string('effect_type', 40);
            $table->foreignId('target_stage_id')
                ->nullable()
                ->constrained('technical_sheet_stages')
                ->restrictOnDelete();
            $table->foreignId('target_material_link_id')
                ->nullable()
                ->constrained('technical_sheet_stage_materials')
                ->restrictOnDelete();
            $table->string('stage_key', 40)->nullable();
            $table->foreignId('value_material_id')
                ->nullable()
                ->constrained('materials')
                ->restrictOnDelete();
            $table->foreignId('value_resource_id')
                ->nullable()
                ->constrained('productive_resources')
                ->restrictOnDelete();
            $table->string('consumption_source', 10)->nullable();
            $table->decimal('value_quantity', 12, 4)->nullable();
            $table->string('value_unit', 20)->nullable();
            $table->decimal('factor_material_unit', 16, 6)->nullable();
            $table->decimal('factor_base_unit', 16, 6)->nullable();
            $table->decimal('value_minutes', 10, 4)->nullable();
            $table->decimal('quantity', 10, 4)->nullable();
            $table->boolean('is_primary')->nullable();
            $table->json('effect_payload')->nullable();
            $table->string('notes', 255)->nullable();
            $table->foreignId('created_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->foreignId('updated_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->timestamp('created_at');
            $table->timestamp('updated_at');

            $table->unique(
                ['company_id', 'catalog_item_id', 'technical_sheet_version_id', 'code'],
                'item_cost_effect_rules_company_item_version_code_unique'
            );
            $table->unique(
                ['company_id', 'catalog_item_id', 'technical_sheet_version_id', 'precedence'],
                'item_cost_effect_rules_company_item_version_precedence_unique'
            );
            $table->index(
                ['company_id', 'catalog_item_id', 'technical_sheet_version_id', 'is_active'],
                'item_cost_effect_rules_company_item_version_active_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('item_cost_effect_rules');
    }
};
