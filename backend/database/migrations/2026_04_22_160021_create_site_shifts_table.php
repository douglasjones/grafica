<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('site_shifts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->unsignedBigInteger('work_site_id');
            $table->foreignId('contract_id')->nullable()->constrained('contracts');
            $table->unsignedBigInteger('contract_service_id')->nullable();
            $table->unsignedBigInteger('shift_type_id');
            $table->time('start_time');
            $table->time('end_time');
            $table->time('break_start')->nullable();
            $table->time('break_end')->nullable();
            $table->integer('break_minutes')->nullable();
            $table->integer('required_employees')->default(1);
            $table->string('status', 20)->default('ACTIVE');
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->unique(['company_id', 'id'], 'uq_site_shifts_company_id');
            $table->index(['company_id', 'work_site_id', 'status'], 'idx_site_shifts_company_work_site_status');
            $table->index(['company_id', 'shift_type_id'], 'idx_site_shifts_company_shift_type');
            $table->index('contract_id', 'idx_site_shifts_contract_id');
            $table->index('contract_service_id', 'idx_site_shifts_contract_service_id');
        });

        DB::statement('ALTER TABLE site_shifts ADD CONSTRAINT fk_site_shifts_work_site_company FOREIGN KEY (company_id, work_site_id) REFERENCES work_sites(company_id, id)');
        DB::statement('ALTER TABLE site_shifts ADD CONSTRAINT fk_site_shifts_shift_type_company FOREIGN KEY (company_id, shift_type_id) REFERENCES shift_types(company_id, id)');
        DB::statement('ALTER TABLE site_shifts ADD CONSTRAINT fk_site_shifts_contract_service FOREIGN KEY (contract_service_id) REFERENCES contract_services(id)');
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
