<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COM-01 §3.2/§4 — contatos vinculados ao cliente.
 *
 * Regras aplicadas na camada de serviço (transação única do cliente):
 * - no máximo UM contato principal por cliente;
 * - contatos removidos são apenas inativados via `deleted_at` (histórico
 *   preservado), nunca apagados fisicamente em massa.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customer_contacts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained('customers')->cascadeOnDelete();
            $table->string('name', 150);
            $table->string('role', 100)->nullable();
            $table->string('email', 150);
            $table->string('phone', 20);
            $table->boolean('is_primary')->default(false);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['company_id', 'customer_id'], 'customer_contacts_company_customer_index');
            $table->index(['company_id', 'email'], 'customer_contacts_company_email_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customer_contacts');
    }
};
