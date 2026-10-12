<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contract_services', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->foreignId('contract_id')->constrained('contracts');
            $table->unsignedBigInteger('role_id');
            $table->integer('quantity');
            $table->decimal('unit_value', 12, 2);
            $table->decimal('total_value', 12, 2);
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->index(['company_id', 'contract_id'], 'idx_contract_services_company_contract');
            $table->index(['company_id', 'role_id'], 'idx_contract_services_company_role');
        });

        DB::statement('ALTER TABLE contract_services ADD CONSTRAINT fk_contract_services_role_company FOREIGN KEY (company_id, role_id) REFERENCES roles(company_id, id)');
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
