<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-04.B §3.3 — ficha técnica (identidade/variante produtiva).
 *
 * Uma ficha representa UMA variante produtiva de um item de catálogo (ex.:
 * offset x digital, 4x0 x 4x4). O item é a identidade (nível 1) e não recebe
 * nenhuma alteração nesta entrega.
 *
 * Decisões de modelagem:
 * - `code` é único por empresa (chave real da variante) e normalizado em
 *   maiúsculas pelo serviço;
 * - não existe coluna de status: a situação é derivada da versão corrente
 *   (`active` > `draft` > `inactive`) para não haver dois estados divergentes;
 * - `last_version_number` é monotônico e nunca reduzido, garantindo que a
 *   numeração não seja reaproveitada após descartar um rascunho;
 * - a FK do item usa `restrictOnDelete()`: apagar o produto não pode destruir
 *   silenciosamente o roteiro de uma ficha (R-01/R-09);
 * - exclusão lógica apenas aqui (R-10): versões e filhos permanecem.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('technical_sheets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('catalog_item_id')
                ->constrained('catalog_items')
                ->restrictOnDelete();
            $table->string('code', 40);
            $table->string('name', 160);
            $table->text('notes')->nullable();
            $table->unsignedSmallInteger('last_version_number')->default(1);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['company_id', 'code'], 'technical_sheets_company_code_unique');
            $table->index(['company_id', 'catalog_item_id'], 'technical_sheets_company_item_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('technical_sheets');
    }
};
