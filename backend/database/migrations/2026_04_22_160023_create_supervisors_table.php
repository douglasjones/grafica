<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('supervisors', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->string('nome');
            $table->string('telefone', 30)->nullable();
            $table->string('email')->nullable();
            $table->enum('status', ['ativo', 'inativo'])->default('ativo');
            $table->text('observacao')->nullable();
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->unique(['company_id', 'id'], 'uq_supervisors_company_id');
            $table->index('company_id', 'idx_supervisors_company');
            $table->index(['company_id', 'status'], 'idx_supervisors_status');
        });
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
