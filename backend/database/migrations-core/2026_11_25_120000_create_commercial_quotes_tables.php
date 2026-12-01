<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COM-B2-ORC-01-DEV — **M10** `quotes` e **M11** `quote_items`
 * (ARQ-02 §9.8/§9.9).
 *
 * Cabeçalho do orçamento e as linhas que apontam, **por FK**, o custo e o preço
 * já congelados. É a primeira tabela comercial que liga configuração
 * (`quote_item_configurations`) a dinheiro: até aqui os snapshots nasciam
 * soltos, endereçados apenas pela configuração (nota de `DEV-07`).
 *
 * Decisões aplicadas:
 * - `company_id` NOT NULL com `cascade` nas duas tabelas (isolamento, FK-01);
 * - `customer_id` **opcional** e `nullOnDelete`: o orçamento sobrevive ao
 *   cliente (histórico comercial não pode desaparecer por causa de cadastro),
 *   e o vínculo é declarado, nunca derivado;
 * - `status` nasce `draft` no banco e só existe `draft` nesta fase — outros
 *   estados comerciais são contrato novo, não coluna livre;
 * - `currency` `char(3)` com default `BRL`: moeda única, sem conversão;
 * - `subtotal`/`total` `decimal(14,2)`: a **soma exata** dos `total_price` já
 *   arredondados em `quote_item_price_snapshots` (`decimal(12,2)`), sem novo
 *   arredondamento — 14 dígitos porque a soma de N parcelas pode exceder o
 *   valor de uma linha;
 * - **nenhuma coluna de quantidade, custo ou preço em `quote_items`**: a
 *   quantidade é a do snapshot de custo (`decimal(12,4)`) e o dinheiro é do
 *   snapshot de preço (`D-F6-02`/§9.7). Duplicar aqui criaria a segunda
 *   verdade que a R7 eliminou;
 * - as quatro FKs de origem (`catalog_item_id`, `quote_item_configuration_id`,
 *   `quote_item_cost_snapshot_id`, `quote_item_price_snapshot_id`) são
 *   `restrict`, como os snapshots que elas ligam: a linha do orçamento não
 *   pode perder a prova do que foi congelado;
 * - `quote_id` `cascadeOnDelete`: a linha não existe sem cabeçalho;
 * - `created_by`/`updated_by` **NOT NULL** com `restrict` (§9.8): autoria é
 *   parte do registro comercial, e por isso as duas colunas **não** admitem
 *   nulo. O `TracksUserAudit` não é usado nos models justamente porque ele
 *   grava `auth()->id()`, que pode ser nulo fora de requisição HTTP;
 * - `created_at`/`updated_at` declarados NOT NULL, como em
 *   `quote_item_configurations` (o helper `timestamps()` criaria colunas
 *   nulas, contra a matriz ratificada);
 * - índices de consulta: `(company_id, status)`/`(company_id, customer_id)`
 *   para o cabeçalho e `(company_id, quote_id)`/`(company_id, catalog_item_id)`
 *   para as linhas.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quotes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')
                ->constrained('companies')
                ->cascadeOnDelete();
            $table->foreignId('customer_id')
                ->nullable()
                ->constrained('customers')
                ->nullOnDelete();
            $table->string('status', 20)->default('draft');
            $table->char('currency', 3)->default('BRL');
            $table->decimal('subtotal', 14, 2)->default(0);
            $table->decimal('total', 14, 2)->default(0);
            $table->foreignId('created_by')
                ->constrained('users')
                ->restrictOnDelete();
            $table->foreignId('updated_by')
                ->constrained('users')
                ->restrictOnDelete();
            $table->timestamp('created_at');
            $table->timestamp('updated_at');

            $table->index(['company_id', 'status'], 'quotes_company_status_index');
            $table->index(['company_id', 'customer_id'], 'quotes_company_customer_index');
        });

        Schema::create('quote_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')
                ->constrained('companies')
                ->cascadeOnDelete();
            $table->foreignId('quote_id')
                ->constrained('quotes')
                ->cascadeOnDelete();
            $table->foreignId('catalog_item_id')
                ->constrained('catalog_items')
                ->restrictOnDelete();
            $table->foreignId('quote_item_configuration_id')
                ->constrained('quote_item_configurations')
                ->restrictOnDelete();
            $table->foreignId('quote_item_cost_snapshot_id')
                ->constrained('quote_item_cost_snapshots')
                ->restrictOnDelete();
            $table->foreignId('quote_item_price_snapshot_id')
                ->constrained('quote_item_price_snapshots')
                ->restrictOnDelete();
            $table->foreignId('created_by')
                ->constrained('users')
                ->restrictOnDelete();
            $table->foreignId('updated_by')
                ->constrained('users')
                ->restrictOnDelete();
            $table->timestamp('created_at');
            $table->timestamp('updated_at');

            $table->index(['company_id', 'quote_id'], 'quote_items_company_quote_index');
            $table->index(['company_id', 'catalog_item_id'], 'quote_items_company_item_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quote_items');
        Schema::dropIfExists('quotes');
    }
};
