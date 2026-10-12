<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('client_occurrences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->foreignId('client_id')->constrained('clients');
            $table->string('type', 60);
            $table->string('title', 255);
            $table->text('description')->nullable();
            $table->string('source', 20)->default('manual');
            $table->string('status', 20)->default('open');
            $table->dateTime('remind_at')->nullable();
            $table->dateTime('resolved_at')->nullable();
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();

            $table->index(['company_id', 'client_id', 'status'], 'idx_client_occurrences_client_status');
            $table->index(['company_id', 'type'], 'idx_client_occurrences_type');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('client_occurrences');
    }
};
