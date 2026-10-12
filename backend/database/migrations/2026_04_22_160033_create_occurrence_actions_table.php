<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('occurrence_actions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->foreignId('occurrence_id')->constrained('occurrences');
            $table->string('action_type', 20);
            $table->json('payload_json')->nullable();
            $table->unsignedBigInteger('created_by_user_id');
            $table->string('origin', 20)->default('UI');
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->index(['company_id', 'occurrence_id'], 'idx_occ_actions_occurrence');
            $table->index(['company_id', 'created_by_user_id'], 'idx_occ_actions_creator');
        });
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
