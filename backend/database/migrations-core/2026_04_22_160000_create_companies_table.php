<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('companies', function (Blueprint $table) {
            $table->id();
            $table->string('cnpj', 45)->unique('uq_companies_cnpj');
            $table->string('name', 120);
            $table->string('plan')->nullable();
            $table->string('status')->default('active')->index('idx_companies_status');
            $table->json('settings')->nullable();
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
