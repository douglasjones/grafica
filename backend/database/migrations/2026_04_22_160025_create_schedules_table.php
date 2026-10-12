<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('schedules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->unsignedBigInteger('work_site_id');
            $table->unsignedBigInteger('site_shift_id')->nullable();
            $table->unsignedBigInteger('role_id')->nullable();
            $table->date('period_start');
            $table->date('period_end');
            $table->string('scale_type', 40)->nullable();
            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();
            $table->string('status', 20)->default('draft');
            $table->dateTime('published_at')->nullable();
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->index('company_id', 'idx_schedules_company');
            $table->index(['company_id', 'work_site_id', 'period_start', 'period_end'], 'idx_schedules_work_site_period');
        });

        DB::statement('ALTER TABLE schedules ADD CONSTRAINT fk_schedules_work_site_company FOREIGN KEY (company_id, work_site_id) REFERENCES work_sites(company_id, id)');
        DB::statement('ALTER TABLE schedules ADD CONSTRAINT fk_schedules_site_shift_company FOREIGN KEY (company_id, site_shift_id) REFERENCES site_shifts(company_id, id)');
        DB::statement('ALTER TABLE schedules ADD CONSTRAINT fk_schedules_role_company FOREIGN KEY (company_id, role_id) REFERENCES roles(company_id, id)');
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
