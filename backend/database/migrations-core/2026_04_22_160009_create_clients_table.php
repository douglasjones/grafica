<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clients', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->unsignedBigInteger('parent_client_id')->nullable();
            $table->enum('person_type', ['PF', 'PJ'])->default('PJ');
            $table->string('cpf_cnpj', 18)->nullable();
            $table->string('legal_name')->nullable();
            $table->string('trade_name')->nullable();
            $table->enum('status', ['ativo', 'inativo', 'implantacao', 'bloqueado'])->default('implantacao');
            $table->string('cpf', 14)->nullable();
            $table->string('cnpj', 18)->nullable();
            $table->string('nome')->nullable();
            $table->string('razao_social')->nullable();
            $table->string('nome_fantasia')->nullable();
            $table->string('ie', 30)->nullable();
            $table->string('porte', 100)->nullable();
            $table->date('dt_abertura')->nullable();
            $table->string('atividade_principal')->nullable();
            $table->string('atividade_secundaria')->nullable();
            $table->string('telefone', 30)->nullable();
            $table->string('email')->nullable();
            $table->text('observacao')->nullable();
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->unique(['company_id', 'id'], 'uq_clients_company_id');
            $table->unique(['company_id', 'cpf'], 'uq_clients_company_cpf');
            $table->unique(['company_id', 'cnpj'], 'uq_clients_company_cnpj');
            $table->unique(['company_id', 'cpf_cnpj'], 'uq_clients_company_cpf_cnpj');
            $table->index('company_id', 'idx_clients_company');
            $table->index('parent_client_id', 'idx_clients_parent');
            $table->index(['company_id', 'status'], 'idx_clients_status');
            $table->foreign('parent_client_id', 'fk_clients_parent')->references('id')->on('clients');
        });
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
