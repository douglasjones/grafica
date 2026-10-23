<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC M4.1 — entidade persistente de demanda comercial (entrada comercial).
 *
 * Distinta de Cliente, Orçamento e Pedido/OS: registra o levantamento da
 * necessidade (`padronizado` ou `projeto_especial`) de forma progressiva, com
 * os campos comuns + os campos de cada tipo de levantamento e o controle de
 * situação (`em_levantamento` / `levantamento_concluido`).
 *
 * Migration nova na estrutura ativa (`database/migrations-core`); as 87
 * migrations históricas permanecem preservadas em `database/migrations`.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('commercial_demands', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->foreignId('client_id')->constrained('clients');
            $table->string('title', 255);
            $table->enum('type', ['padronizado', 'projeto_especial']);
            $table->text('need_description')->nullable();
            $table->string('responsible_name', 255)->nullable();
            $table->unsignedBigInteger('responsible_user_id')->nullable();
            $table->date('desired_deadline')->nullable();
            $table->string('status', 30)->default('em_levantamento');

            // Levantamento para serviço padronizado — todos opcionais.
            $table->string('requested_service', 255)->nullable();
            $table->string('measurements', 255)->nullable();
            $table->string('quantity', 60)->nullable();
            $table->string('material', 255)->nullable();
            $table->string('finish', 255)->nullable();
            $table->text('notes')->nullable();

            // Levantamento para projeto especial — todos opcionais.
            $table->text('technical_description')->nullable();
            $table->boolean('requires_visit')->default(false);
            $table->text('installation_info')->nullable();
            $table->text('lighting_structure')->nullable();
            $table->text('transport_info')->nullable();
            $table->boolean('requires_technical_evaluation')->default(false);
            $table->text('additional_notes')->nullable();

            $table->dateTime('concluded_at')->nullable();
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();

            $table->index(['company_id', 'status'], 'idx_commercial_demands_status');
            $table->index(['company_id', 'client_id'], 'idx_commercial_demands_client');
            $table->index('title', 'idx_commercial_demands_title');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('commercial_demands');
    }
};
