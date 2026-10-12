<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('occurrences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->foreignId('employee_id')->constrained('employees');
            $table->date('work_date');
            $table->string('type', 30);
            $table->string('severity', 20);
            $table->string('status', 20)->default('OPEN');
            $table->json('details_json')->nullable();
            $table->dateTime('resolved_at')->nullable();
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->unique(['company_id', 'employee_id', 'work_date', 'type'], 'uq_occurrences_daily_type');
            $table->index(['company_id', 'status', 'work_date'], 'idx_occurrences_company_status_date');
            $table->index(['company_id', 'employee_id'], 'idx_occurrences_employee');
        });
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
