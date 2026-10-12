<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('post_supervisors', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->unsignedBigInteger('post_id');
            $table->unsignedBigInteger('supervisor_id');
            $table->date('start_date');
            $table->date('end_date')->nullable();
            $table->enum('status', ['ativo', 'inativo'])->default('ativo');
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->index('company_id', 'idx_post_supervisors_company');
            $table->index(['company_id', 'post_id'], 'idx_post_supervisors_post');
            $table->index(['company_id', 'supervisor_id'], 'idx_post_supervisors_supervisor');
            $table->index(['company_id', 'start_date', 'end_date'], 'idx_post_supervisors_period');
        });

        DB::statement('ALTER TABLE post_supervisors ADD CONSTRAINT fk_post_supervisors_post_company FOREIGN KEY (company_id, post_id) REFERENCES posts(company_id, id) ON DELETE CASCADE');
        DB::statement('ALTER TABLE post_supervisors ADD CONSTRAINT fk_post_supervisors_supervisor_company FOREIGN KEY (company_id, supervisor_id) REFERENCES supervisors(company_id, id) ON DELETE RESTRICT');
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
