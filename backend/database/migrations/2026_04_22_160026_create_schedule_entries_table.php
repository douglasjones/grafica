<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('schedule_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->foreignId('schedule_id')->constrained('schedules');
            $table->foreignId('employee_id')->constrained('employees');
            $table->unsignedBigInteger('shift_type_id')->nullable();
            $table->unsignedBigInteger('site_shift_id')->nullable();
            $table->date('work_date');
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->unique(['company_id', 'schedule_id', 'employee_id', 'work_date'], 'uq_schedule_entry');
            $table->index(['company_id', 'employee_id', 'work_date'], 'idx_schedule_entries_employee_date');
            $table->index(['company_id', 'site_shift_id'], 'idx_schedule_entries_site_shift');
        });

        DB::statement('ALTER TABLE schedule_entries ADD CONSTRAINT fk_schedule_entries_shift_type_company FOREIGN KEY (company_id, shift_type_id) REFERENCES shift_types(company_id, id)');
        DB::statement('ALTER TABLE schedule_entries ADD CONSTRAINT fk_schedule_entries_site_shift_company FOREIGN KEY (company_id, site_shift_id) REFERENCES site_shifts(company_id, id)');
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
