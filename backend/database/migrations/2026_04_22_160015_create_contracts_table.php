<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contracts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->unsignedBigInteger('work_site_id')->nullable();
            $table->string('contract_type', 20)->default('NEW');
            $table->unsignedBigInteger('parent_contract_id')->nullable();
            $table->string('code_or_identifier', 120)->nullable();
            $table->string('client_name');
            $table->string('status', 30)->default('ACTIVE');
            $table->date('start_date');
            $table->date('end_date')->nullable();
            $table->decimal('monthly_value', 12, 2)->nullable();
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->index('company_id', 'idx_contracts_company');
            $table->index(['company_id', 'status'], 'idx_contracts_status');
            $table->foreign('parent_contract_id', 'fk_contracts_parent_contract')->references('id')->on('contracts');
        });

        DB::statement('ALTER TABLE contracts ADD CONSTRAINT fk_contracts_work_site_company FOREIGN KEY (company_id, work_site_id) REFERENCES work_sites(company_id, id)');
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
