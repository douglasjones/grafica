<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COM-B1-F2-09 — M4 `item_cost_effect_rule_options` (ARQ-02 §9.1,
 * estrutura decidida na F2-02).
 *
 * Tabela de apoio do efeito `attribute_option_in`: "o conjunto de opções em que
 * a condição da regra se aplica". Existe para que a comparação com múltiplas
 * opções não dependa de JSON nem de `IN` montado em string.
 *
 * Decisões aplicadas (F2-02, aprovada):
 * - 6 colunas, **todas** NOT NULL, sem nenhuma `nullable()` (NUL-07);
 * - `item_cost_effect_rule_id` com `cascade` (FK-22): o conjunto morre com a
 *   regra; `catalog_attribute_option_id` com `restrict` (FK-23): a opção em uso
 *   não pode ser removida do catálogo (DD-01); `company_id` com `cascade`
 *   (FK-21);
 * - **sem** `unique (company_id, id)` e **sem** índice equivalente (F2-05
 *   alternativa C);
 * - 3 nomes explícitos são obrigatórios por limite de 64 caracteres: a FK da
 *   opção (65), o `unique` do conjunto (89) e o índice de consulta (74);
 * - `created_at`/`updated_at` NOT NULL (NUL-00 item 4 / F2-04 §2.4).
 *
 * O model Eloquent desta tabela **não** é criado nesta fase (decisão F2-D01):
 * o acesso pertence à fase funcional que consome o conjunto.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('item_cost_effect_rule_options', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')
                ->constrained('companies')
                ->cascadeOnDelete();
            $table->foreignId('item_cost_effect_rule_id')
                ->constrained('item_cost_effect_rules')
                ->cascadeOnDelete();
            $table->foreignId('catalog_attribute_option_id')
                ->constrained(
                    'catalog_attribute_options',
                    'id',
                    'item_cost_effect_rule_options_option_foreign'
                )
                ->restrictOnDelete();
            $table->timestamp('created_at');
            $table->timestamp('updated_at');

            $table->unique(
                ['item_cost_effect_rule_id', 'catalog_attribute_option_id'],
                'item_cost_effect_rule_options_rule_option_unique'
            );
            $table->index(
                ['company_id', 'catalog_attribute_option_id'],
                'item_cost_effect_rule_options_company_option_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('item_cost_effect_rule_options');
    }
};
