<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('work_sites', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->unsignedBigInteger('client_id')->nullable();
            $table->string('cnpj_site', 18)->nullable();
            $table->string('name');
            $table->string('zip_code', 10);
            $table->string('street');
            $table->string('number', 30);
            $table->string('complement')->nullable();
            $table->string('district', 150);
            $table->string('city', 150);
            $table->char('state', 2);
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->string('status', 20)->default('ACTIVE');
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->unique(['company_id', 'id'], 'uq_work_sites_company_id');
            $table->unique(['company_id', 'cnpj_site'], 'uq_work_sites_company_cnpj_site');
            $table->index(['company_id', 'client_id'], 'idx_work_sites_company_client');
            $table->index(['company_id', 'status'], 'idx_work_sites_company_status');
        });

        DB::statement('ALTER TABLE work_sites ADD CONSTRAINT fk_work_sites_client_company FOREIGN KEY (company_id, client_id) REFERENCES clients(company_id, id)');
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
