<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('client_addresses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->unsignedBigInteger('client_id');
            $table->string('cep', 10)->nullable();
            $table->string('logradouro')->nullable();
            $table->string('numero', 30)->nullable();
            $table->string('complemento')->nullable();
            $table->string('bairro', 150)->nullable();
            $table->string('cidade', 150)->nullable();
            $table->char('uf', 2)->nullable();
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->index('company_id', 'idx_client_addresses_company');
            $table->index('client_id', 'idx_client_addresses_client');
        });

        DB::statement('ALTER TABLE client_addresses ADD CONSTRAINT fk_client_addresses_client_company FOREIGN KEY (company_id, client_id) REFERENCES clients(company_id, id) ON DELETE CASCADE');
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
