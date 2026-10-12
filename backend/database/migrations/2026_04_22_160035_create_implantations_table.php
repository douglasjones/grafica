<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('implantations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->string('mode', 20);
            $table->unsignedBigInteger('client_id')->nullable();
            $table->unsignedBigInteger('work_site_id')->nullable();
            $table->string('current_step', 60)->default('inicio');
            $table->string('status_geral', 30)->default('PENDENTE');
            $table->string('status_comercial', 30)->default('PENDENTE');
            $table->string('status_posto', 30)->default('PENDENTE');
            $table->string('status_turnos', 30)->default('PENDENTE');
            $table->string('status_escala', 30)->default('PENDENTE');
            $table->string('status_colaboradores', 30)->default('PENDENTE');
            $table->unsignedBigInteger('created_by');
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamps();
            $table->softDeletes();
            $table->index('company_id', 'idx_implantations_company');
            $table->index(['company_id', 'current_step'], 'idx_implantations_company_step');
            $table->index(['company_id', 'status_geral'], 'idx_implantations_company_status');
        });

        DB::statement('ALTER TABLE implantations ADD CONSTRAINT fk_implantations_client_company FOREIGN KEY (company_id, client_id) REFERENCES clients(company_id, id)');
        DB::statement('ALTER TABLE implantations ADD CONSTRAINT fk_implantations_work_site_company FOREIGN KEY (company_id, work_site_id) REFERENCES work_sites(company_id, id)');
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
