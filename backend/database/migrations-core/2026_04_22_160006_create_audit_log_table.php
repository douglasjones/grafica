<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('audit_log', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->string('tenant_cnpj', 45)->nullable();
            $table->unsignedBigInteger('user_id');
            $table->string('action', 80);
            $table->string('entity', 80);
            $table->unsignedBigInteger('entity_id')->nullable();
            $table->json('before_json')->nullable();
            $table->json('after_json')->nullable();
            $table->string('origin')->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->index('company_id', 'idx_audit_company_id');
            $table->index(['tenant_cnpj', 'created_at'], 'idx_audit_tenant_created_at');
            $table->index(['entity', 'entity_id'], 'idx_audit_entity_entity_id');
        });
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
