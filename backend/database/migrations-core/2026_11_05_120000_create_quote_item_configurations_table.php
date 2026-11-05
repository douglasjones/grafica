<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COM-B1-F2-09 — M1 `quote_item_configurations` (ARQ-02 §9.2).
 *
 * Cabeçalho da configuração de um item de catálogo personalizável: guarda o
 * item, a versão da ficha **pinada na criação** e as medidas declaradas.
 * Nenhuma coluna de custo ou de preço (DA-03 / §4.9 proibição 1).
 *
 * Decisões aplicadas (matrizes ratificadas):
 * - FKs **simples**, todas individuais; nenhuma FK composta e nenhuma tabela
 *   existente é alterada (F2-02 alternativa B / ARQ-02 §9.1);
 * - `company_id` NOT NULL com `cascade` (FK-01, F2-03 §5.1) — isolamento;
 * - `catalog_item_id` e `technical_sheet_version_id` NOT NULL com `restrict`
 *   (FK-02/FK-03): a versão pinada não pode desaparecer por baixo da
 *   configuração;
 * - `unique (company_id, id)` escrito na ARQ-02 §9.2 **não** é criado, e
 *   nenhum índice equivalente: alternativa **C** da F2-05 (F2-D04), por não
 *   haver consumidor declarado;
 * - `status` nasce `draft` no banco e nunca é aceito do cliente (§9.2);
 * - `width_m`/`height_m` são opcionais no schema: a obrigatoriedade depende
 *   das regras do item e é decisão de domínio (§8.2 item 7);
 * - `archived_at` é o marcador de descarte lógico — sem `SoftDeletes`, o
 *   histórico não desaparece da tabela;
 * - `created_by`/`updated_by` NULL + `nullOnDelete` (NUL-02, F2-04);
 * - `created_at`/`updated_at` **NOT NULL** (NUL-00 item 4 / F2-04 §2.1): o
 *   helper `timestamps()` do Laravel criaria as duas colunas `NULL`, contra a
 *   matriz ratificada, logo são declaradas explicitamente.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quote_item_configurations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')
                ->constrained('companies')
                ->cascadeOnDelete();
            $table->foreignId('catalog_item_id')
                ->constrained('catalog_items')
                ->restrictOnDelete();
            $table->foreignId('technical_sheet_version_id')
                ->constrained('technical_sheet_versions')
                ->restrictOnDelete();
            $table->string('status', 20)->default('draft');
            $table->decimal('width_m', 10, 4)->nullable();
            $table->decimal('height_m', 10, 4)->nullable();
            $table->boolean('linked_to_quote_item')->default(false);
            $table->foreignId('created_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->foreignId('updated_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->timestamp('archived_at')->nullable();
            $table->timestamp('created_at');
            $table->timestamp('updated_at');

            $table->index(
                ['company_id', 'catalog_item_id'],
                'quote_item_configurations_company_item_index'
            );
            $table->index(
                ['company_id', 'status'],
                'quote_item_configurations_company_status_index'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quote_item_configurations');
    }
};
