<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §9.7 (R7) — **M9** `quote_item_price_snapshots`.
 *
 * Fotografia **append-only** do preço de um item: qual custo congelado (F5),
 * qual versão de política, qual markup efetivo e de que origem, o total
 * autoritativo e os dois hashes de prova (`policy_hash`/`price_hash`, §6.3.2).
 *
 * Decisões aplicadas (§9.7, linha **M9**, e §6.5 por analogia):
 * - **append-only**: sem `updated_at`; correção é um **novo** snapshot com
 *   `supersedes_id` apontando o anterior, e o anterior permanece;
 * - `total_price` `decimal(12,2)`: é o valor **autoritativo**, já arredondado
 *   (`HALF_UP`, escala 2, uma única vez — `D-F6-02`/§4.12.2);
 * - `unit_price`/`commercial_unit_price` `decimal(16,6)` (o segundo nullable):
 *   **derivados informativos** do total já arredondado, nunca usados para
 *   recompor o total nem para autorizar valor;
 * - `markup_percent` `decimal(9,4)` NOT NULL e `markup_source` varchar(20)
 *   (`policy_default`/`item_override`): o mesmo `0.0000` pode vir de override
 *   legítimo, então a **origem** faz parte da prova (§6.3.2);
 * - `policy_hash`/`price_hash` `char(64)` NOT NULL — sem hash não há prova de
 *   que o preço gravado é o preço calculado;
 * - **quantidade e fator comercial não são copiados** (§9.7): ficam no snapshot
 *   de custo (F5), que é a fonte única. Copiá-los criaria uma segunda verdade —
 *   foi exatamente o defeito `FINAL-01` que a R7 eliminou;
 * - `restrictOnDelete` nas **duas FKs de origem** (`quote_item_cost_snapshot_id`
 *   e `pricing_policy_version_id`): um preço gravado não pode perder a prova do
 *   custo nem da regra que o produziu;
 * - `supersedes_id` self FK nullable + `nullOnDelete`, `created_by` nullable +
 *   `nullOnDelete`, `calculated_at` e `created_at`;
 * - índices `(company_id, quote_item_cost_snapshot_id)` e
 *   `(company_id, price_hash)` — o segundo é o que responde "este preço já
 *   existe para esta empresa?" sem varrer a tabela.
 *
 * **Nenhuma** coluna de moeda: `currency` entra no `price_hash` como constante
 * de código (`BRL`), não como dado que alguém possa editar (§6.3.2).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quote_item_price_snapshots', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')
                ->constrained('companies')
                ->cascadeOnDelete();
            $table->foreignId('quote_item_cost_snapshot_id')
                ->constrained('quote_item_cost_snapshots')
                ->restrictOnDelete();
            $table->foreignId('pricing_policy_version_id')
                ->constrained('pricing_policy_versions')
                ->restrictOnDelete();
            $table->decimal('markup_percent', 9, 4);
            $table->string('markup_source', 20);
            $table->decimal('total_price', 12, 2);
            $table->decimal('unit_price', 16, 6);
            $table->decimal('commercial_unit_price', 16, 6)->nullable();
            $table->char('policy_hash', 64);
            $table->char('price_hash', 64);
            $table->timestamp('calculated_at');
            $table->foreignId('created_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->foreignId('supersedes_id')
                ->nullable()
                ->constrained('quote_item_price_snapshots')
                ->nullOnDelete();
            $table->timestamp('created_at');

            $table->index(
                ['company_id', 'quote_item_cost_snapshot_id'],
                'quote_item_price_snapshots_company_cost_snapshot_index'
            );
            $table->index(
                ['company_id', 'price_hash'],
                'quote_item_price_snapshots_company_price_hash_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quote_item_price_snapshots');
    }
};
