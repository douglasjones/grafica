<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COM-B1-F2-09 — M5 `quote_item_cost_snapshots` (ARQ-02 §6.2/§9.5).
 *
 * Fotografia **append-only** do custo de uma configuração: composição efetiva,
 * insumos usados com custo congelado e o envelope do motor. Depois de gravado,
 * o snapshot é a verdade do orçamento — o motor nunca é reconsultado para
 * "atualizar" o valor. A correção é um novo snapshot com `supersedes_id`;
 * nunca um `UPDATE` (§6.5).
 *
 * Decisões aplicadas:
 * - `company_id`, `quote_item_configuration_id`, `catalog_item_id`,
 *   `technical_sheet_id`, `technical_sheet_version_id`, `quantity` e
 *   `composition_hash` NOT NULL (NUL-08); as quatro primeiras FKs de origem com
 *   `restrict` (FK-25…FK-28): o snapshot não admite que sua origem desapareça;
 * - os 5 JSON de conteúdo (`applied_rules`, `substitutions`, `measures`,
 *   `insumos`, `blockers`) são NOT NULL **sem default** (NUL-09): o escritor
 *   envia `[]` quando vazio, e `blockers` vazio + `result` preenchido é o
 *   estado pronto;
 * - `result`, `cost_hash` e `calculated_at` são **NULL** e coerentes entre si
 *   (NUL-10, decisão P-01 da F2-04 ratificada): o motor devolve `result: null`
 *   quando bloqueado, e proibir o nulo impediria registrar um orçamento
 *   bloqueado. A invariante "os três nulos ou os três preenchidos" é de F5;
 * - sem `updated_at` (F2-D07): não existe `PUT` nesta tabela, e `created_at`
 *   NOT NULL preserva a ordem de gravação;
 * - `created_by` NULL + `nullOnDelete` (FK-29) e `supersedes_id` NULL +
 *   `nullOnDelete` (FK-30);
 * - nenhum índice adicional além dos três de consulta de §6.2.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quote_item_cost_snapshots', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')
                ->constrained('companies')
                ->cascadeOnDelete();
            $table->foreignId('quote_item_configuration_id')
                ->constrained('quote_item_configurations')
                ->restrictOnDelete();
            $table->foreignId('catalog_item_id')
                ->constrained('catalog_items')
                ->restrictOnDelete();
            $table->foreignId('technical_sheet_id')
                ->constrained('technical_sheets')
                ->restrictOnDelete();
            $table->foreignId('technical_sheet_version_id')
                ->constrained('technical_sheet_versions')
                ->restrictOnDelete();
            $table->decimal('quantity', 12, 4);
            $table->char('composition_hash', 64);
            $table->char('cost_hash', 64)->nullable();
            $table->json('applied_rules');
            $table->json('substitutions');
            $table->json('measures');
            $table->json('insumos');
            $table->json('blockers');
            $table->json('result')->nullable();
            $table->timestamp('calculated_at')->nullable();
            $table->foreignId('created_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->foreignId('supersedes_id')
                ->nullable()
                ->constrained('quote_item_cost_snapshots')
                ->nullOnDelete();
            $table->timestamp('created_at');

            $table->index(
                ['company_id', 'quote_item_configuration_id'],
                'quote_item_cost_snapshots_company_configuration_index'
            );
            $table->index(
                ['company_id', 'catalog_item_id'],
                'quote_item_cost_snapshots_company_item_index'
            );
            $table->index(
                ['company_id', 'composition_hash'],
                'quote_item_cost_snapshots_company_hash_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quote_item_cost_snapshots');
    }
};
