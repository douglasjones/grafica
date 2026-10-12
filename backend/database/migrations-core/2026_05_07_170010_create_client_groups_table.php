<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('client_groups', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->string('name', 255);
            $table->string('cnpj', 14)->nullable();
            $table->foreignId('segment_id')->nullable()->constrained('client_segments');
            $table->enum('status', ['ativo', 'prospeccao', 'negociacao', 'em_implantacao', 'suspenso', 'cancelado'])->default('prospeccao');
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();

            $table->unique(['company_id', 'id'], 'uq_client_groups_company_id');
            $table->index(['company_id', 'status'], 'idx_client_groups_company_status');
            $table->index(['company_id', 'name'], 'idx_client_groups_company_name');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('client_groups');
    }
};
