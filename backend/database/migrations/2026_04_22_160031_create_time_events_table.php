<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('time_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->foreignId('employee_id')->constrained('employees');
            $table->dateTime('event_time');
            $table->string('event_type', 20);
            $table->string('source', 20);
            $table->string('device_id', 100)->nullable();
            $table->json('geo_json')->nullable();
            $table->json('proof_json')->nullable();
            $table->json('raw_payload_json')->nullable();
            $table->string('status', 20)->default('VALID');
            $table->timestamp('created_at')->useCurrent();
            $table->index('company_id', 'idx_time_events_company_id');
            $table->index(['company_id', 'employee_id', 'event_time'], 'idx_time_events_company_employee_date');
            $table->index(['company_id', 'status'], 'idx_time_events_company_status');
        });
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
