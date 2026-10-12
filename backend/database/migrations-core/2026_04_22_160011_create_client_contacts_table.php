<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('client_contacts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->unsignedBigInteger('client_id');
            $table->string('nome');
            $table->string('funcao', 150)->nullable();
            $table->string('telefone', 30)->nullable();
            $table->string('celular', 30)->nullable();
            $table->string('whatsapp', 30)->nullable();
            $table->string('email')->nullable();
            $table->boolean('principal')->default(false);
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->index('company_id', 'idx_client_contacts_company');
            $table->index('client_id', 'idx_client_contacts_client');
        });

        DB::statement('ALTER TABLE client_contacts ADD CONSTRAINT fk_client_contacts_client_company FOREIGN KEY (company_id, client_id) REFERENCES clients(company_id, id) ON DELETE CASCADE');
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
