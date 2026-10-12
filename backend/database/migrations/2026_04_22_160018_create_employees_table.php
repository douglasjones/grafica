<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('employees', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->string('name');
            $table->string('role_name', 120)->nullable();
            $table->string('scale_type', 60)->nullable();
            $table->string('cpf', 14)->nullable();
            $table->string('external_code', 100)->nullable();
            $table->unsignedBigInteger('role_id')->nullable();
            $table->string('cpf_hash')->nullable();
            $table->string('external_id', 100)->nullable();
            $table->string('status', 30)->default('ACTIVE');
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->unique(['company_id', 'id'], 'uq_employees_company_id');
            $table->unique(['company_id', 'cpf'], 'uq_employees_company_cpf');
            $table->index('company_id', 'idx_employees_company');
            $table->index(['company_id', 'external_id'], 'idx_employees_external');
        });

        DB::statement('ALTER TABLE employees ADD CONSTRAINT fk_employees_role_company FOREIGN KEY (company_id, role_id) REFERENCES roles(company_id, id)');
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
