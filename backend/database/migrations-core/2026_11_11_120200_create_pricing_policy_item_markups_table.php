<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §9.7 (R7) — **M8** `pricing_policy_item_markups`.
 *
 * Override de markup **por item** dentro de uma versão de política. É o que
 * substitui o `default_markup_percent` no cálculo (§4.12.2) e o que faz
 * `markup_source = item_override` no `price_hash` (§6.3.2).
 *
 * Decisões aplicadas (§9.7, linha **M8**):
 * - `markup_percent` `decimal(9,4)` **NOT NULL**: a linha só existe quando o
 *   Gerente decidiu um valor para o item. `0.0000` é decisão legítima (vender
 *   pelo custo) e **não** pode ser confundido com ausência (§4.12.2) — ausência
 *   é **não ter linha**;
 * - `unique(pricing_policy_version_id, catalog_item_id)`: um item tem no máximo
 *   um override por versão; dois valores para o mesmo item seriam duas regras;
 * - `index(company_id, catalog_item_id)`: é o índice da leitura de cálculo, que
 *   filtra **empresa e versão** (§9.7) — o `company_id` redundante é o que
 *   impede que um id de versão correto dê acesso a linha de outra empresa;
 * - `cascadeOnDelete` na versão: a linha de markup **é** parte da versão (não
 *   tem vida própria nem histórico), então um `rollback` de provisionamento que
 *   remova a versão remove o que ela carrega. A versão, por sua vez, é
 *   `restrict` contra a política (M7): o histórico de precificação não
 *   desaparece por `DELETE` acidental;
 * - `catalog_item_id` `restrictOnDelete`: o override não admite que o item
 *   referenciado desapareça enquanto a versão existir.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pricing_policy_item_markups', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')
                ->constrained('companies')
                ->restrictOnDelete();
            $table->foreignId('pricing_policy_version_id')
                ->constrained('pricing_policy_versions')
                ->cascadeOnDelete();
            $table->foreignId('catalog_item_id')
                ->constrained('catalog_items')
                ->restrictOnDelete();
            $table->decimal('markup_percent', 9, 4);
            $table->timestamp('created_at');

            $table->unique(
                ['pricing_policy_version_id', 'catalog_item_id'],
                'pricing_policy_item_markups_version_item_unique'
            );
            $table->index(
                ['company_id', 'catalog_item_id'],
                'pricing_policy_item_markups_company_item_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pricing_policy_item_markups');
    }
};
