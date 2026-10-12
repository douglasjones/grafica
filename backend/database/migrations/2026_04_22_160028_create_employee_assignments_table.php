<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('employee_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->foreignId('employee_id')->constrained('employees');
            $table->unsignedBigInteger('work_site_id');
            $table->unsignedBigInteger('site_shift_id')->nullable();
            $table->unsignedBigInteger('shift_type_id')->nullable();
            $table->date('start_date');
            $table->date('end_date')->nullable();
            $table->string('status', 30)->default('ACTIVE');
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->index('company_id', 'idx_assign_company');
            $table->index(['company_id', 'employee_id', 'start_date', 'end_date'], 'idx_assign_employee_period');
            $table->index(['company_id', 'site_shift_id'], 'idx_assign_site_shift');
        });

        DB::statement('ALTER TABLE employee_assignments ADD CONSTRAINT fk_assign_work_site_company FOREIGN KEY (company_id, work_site_id) REFERENCES work_sites(company_id, id)');
        DB::statement('ALTER TABLE employee_assignments ADD CONSTRAINT fk_assign_site_shift_company FOREIGN KEY (company_id, site_shift_id) REFERENCES site_shifts(company_id, id)');
        DB::statement('ALTER TABLE employee_assignments ADD CONSTRAINT fk_assign_shift_type_company FOREIGN KEY (company_id, shift_type_id) REFERENCES shift_types(company_id, id)');
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
