<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COM-01 §3.1/§4 — endereço comercial do cliente.
 *
 * A interface desta entrega mantém um único endereço principal por cliente
 * (`is_primary`), mas a tabela já suporta múltiplos endereços sem exigir
 * alteração estrutural futura. O vínculo é sempre escopado por `company_id`
 * e removido em cascata junto ao cliente (dado dependente).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customer_addresses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained('customers')->cascadeOnDelete();
            $table->string('zip_code', 8);
            $table->string('street', 150);
            $table->string('number', 20);
            $table->string('complement', 100)->nullable();
            $table->string('district', 100);
            $table->string('city', 100);
            $table->char('state', 2);
            $table->boolean('is_primary')->default(true);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['company_id', 'customer_id'], 'customer_addresses_company_customer_index');
            $table->index(['company_id', 'customer_id', 'is_primary'], 'customer_addresses_company_customer_primary_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customer_addresses');
    }
};
