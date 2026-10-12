<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('work_scale_allocations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->unsignedBigInteger('work_scale_id');
            $table->unsignedBigInteger('employee_id');
            $table->unsignedBigInteger('shift_type_id')->nullable();
            $table->unsignedBigInteger('supervisor_id')->nullable();
            $table->string('role_name', 120)->nullable();
            $table->date('starts_on');
            $table->date('ends_on')->nullable();
            $table->enum('status', ['ativo', 'inativo'])->default('ativo');
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->index('company_id', 'idx_wsa_company');
            $table->index(['company_id', 'work_scale_id'], 'idx_wsa_scale');
            $table->index(['company_id', 'employee_id'], 'idx_wsa_employee');
            $table->index(['company_id', 'supervisor_id'], 'idx_wsa_supervisor');
            $table->index(['company_id', 'starts_on', 'ends_on'], 'idx_wsa_period');
        });

        DB::statement('ALTER TABLE work_scale_allocations ADD CONSTRAINT fk_wsa_scale_company FOREIGN KEY (company_id, work_scale_id) REFERENCES work_scales(company_id, id) ON DELETE CASCADE');
        DB::statement('ALTER TABLE work_scale_allocations ADD CONSTRAINT fk_wsa_employee_company FOREIGN KEY (company_id, employee_id) REFERENCES employees(company_id, id) ON DELETE RESTRICT');
        DB::statement('ALTER TABLE work_scale_allocations ADD CONSTRAINT fk_wsa_shift_type_company FOREIGN KEY (company_id, shift_type_id) REFERENCES shift_types(company_id, id) ON DELETE RESTRICT');
        DB::statement('ALTER TABLE work_scale_allocations ADD CONSTRAINT fk_wsa_supervisor_company FOREIGN KEY (company_id, supervisor_id) REFERENCES supervisors(company_id, id) ON DELETE RESTRICT');
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
