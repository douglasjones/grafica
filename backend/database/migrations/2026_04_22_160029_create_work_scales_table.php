<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('work_scales', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->unsignedBigInteger('post_id');
            $table->string('nome');
            $table->enum('scale_model', ['12x36', '5x2', '6x1', 'outro'])->default('outro');
            $table->string('timezone', 64)->default('America/Sao_Paulo');
            $table->enum('status', ['ativo', 'inativo', 'implantacao'])->default('implantacao');
            $table->date('starts_on')->nullable();
            $table->date('ends_on')->nullable();
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->unique(['company_id', 'id'], 'uq_work_scales_company_id');
            $table->index('company_id', 'idx_work_scales_company');
            $table->index(['company_id', 'post_id'], 'idx_work_scales_post');
            $table->index(['company_id', 'status'], 'idx_work_scales_status');
        });

        DB::statement('ALTER TABLE work_scales ADD CONSTRAINT fk_work_scales_post_company FOREIGN KEY (company_id, post_id) REFERENCES posts(company_id, id) ON DELETE RESTRICT');
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
