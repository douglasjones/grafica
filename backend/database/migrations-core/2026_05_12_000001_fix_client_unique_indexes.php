<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            // Remove unique indexes that prevent multiple null/empty CNPJs/CPFs
            $table->dropUnique('uq_clients_company_cpf');
            $table->dropUnique('uq_clients_company_cnpj');
            $table->dropUnique('uq_clients_company_cpf_cnpj');

            // Replace with normal indexes for performance, without uniqueness constraint
            $table->index(['company_id', 'cpf'], 'idx_clients_company_cpf');
            $table->index(['company_id', 'cnpj'], 'idx_clients_company_cnpj');
            $table->index(['company_id', 'cpf_cnpj'], 'idx_clients_company_cpf_cnpj');
        });
    }

    public function down(): void
    {
    }
};
