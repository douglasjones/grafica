<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('site_base_journeys', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->unsignedBigInteger('work_site_id');
            $table->string('scale_mode', 60)->nullable();
            $table->json('worked_days_json')->nullable();
            $table->json('off_days_json')->nullable();
            $table->json('saturday_json')->nullable();
            $table->json('special_days_json')->nullable();
            $table->text('notes')->nullable();
            $table->string('status', 20)->default('ATIVO');
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->unique(['company_id', 'work_site_id'], 'uq_site_base_journey_company_work_site');
            $table->index(['company_id', 'status'], 'idx_site_base_journeys_company_status');
        });

        DB::statement('ALTER TABLE site_base_journeys ADD CONSTRAINT fk_site_base_journeys_work_site_company FOREIGN KEY (company_id, work_site_id) REFERENCES work_sites(company_id, id)');
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
