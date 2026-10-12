<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('client_proposal_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->foreignId('proposal_id')->constrained('client_proposals');
            $table->string('service_name', 255);
            $table->integer('quantity');
            $table->string('shift_info', 255)->nullable();
            $table->string('scale_info', 255)->nullable();
            $table->decimal('unit_value', 12, 2)->nullable();
            $table->decimal('total_value', 12, 2)->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['company_id', 'proposal_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('client_proposal_items');
    }
};
