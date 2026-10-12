<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('schedule_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->foreignId('schedule_id')->constrained('schedules');
            $table->foreignId('employee_id')->constrained('employees');
            $table->date('start_date');
            $table->date('end_date')->nullable();
            $table->string('status', 20)->default('ACTIVE');
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->index(['company_id', 'schedule_id'], 'idx_schedule_assignments_company_schedule');
            $table->index(['company_id', 'employee_id'], 'idx_schedule_assignments_company_employee');
        });
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
