<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COM-01 §3.1/§4 — cadastro de clientes (pessoa física e jurídica).
 *
 * Estrutura mínima e independente de propostas/orçamentos/pedidos (§5):
 * o cliente é a raiz do Núcleo Comercial e é referenciável por módulos futuros
 * apenas pelo `id`.
 *
 * Decisões:
 * - `company_id` obrigatório: o isolamento multiempresa é garantido na própria
 *   tabela, nunca apenas na aplicação.
 * - `document` guarda SOMENTE dígitos normalizados (CPF 11 / CNPJ 14) e é único
 *   por empresa (`company_id` + `document`), nunca global.
 * - `person_type` limita o documento aceito (PF → CPF, PJ → CNPJ).
 * - `status` usa inativação (`active`/`inactive`); a interface não exclui
 *   fisicamente clientes (§3.3). `softDeletes` preserva histórico caso alguma
 *   rotina administrativa futura precise remover um registro.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->enum('person_type', ['pf', 'pj']);
            $table->string('name', 150);
            $table->string('trade_name', 150)->nullable();
            $table->string('document', 14);
            $table->string('email', 150);
            $table->string('phone', 20);
            $table->enum('status', ['active', 'inactive'])->default('active');
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['company_id', 'document'], 'customers_company_document_unique');
            $table->index(['company_id', 'status'], 'customers_company_status_index');
            $table->index(['company_id', 'person_type'], 'customers_company_person_type_index');
            $table->index(['company_id', 'name'], 'customers_company_name_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customers');
    }
};
