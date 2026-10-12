<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('posts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->unsignedBigInteger('client_id');
            $table->string('nome');
            $table->string('codigo', 100)->nullable();
            $table->string('segmento', 100)->nullable();
            $table->integer('qtde_posicoes')->nullable();
            $table->enum('status', ['ativo', 'inativo', 'implantacao'])->default('implantacao');
            $table->string('cep', 10)->nullable();
            $table->string('logradouro')->nullable();
            $table->string('numero', 30)->nullable();
            $table->string('complemento')->nullable();
            $table->string('bairro', 150)->nullable();
            $table->string('cidade', 150)->nullable();
            $table->char('uf', 2)->nullable();
            $table->string('supervisor_nome')->nullable();
            $table->string('supervisor_telefone', 30)->nullable();
            $table->string('supervisor_email')->nullable();
            $table->text('observacao')->nullable();
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();
            $table->unique(['company_id', 'id'], 'uq_posts_company_id');
            $table->index('company_id', 'idx_posts_company');
            $table->index('client_id', 'idx_posts_client');
            $table->index(['company_id', 'status'], 'idx_posts_status');
        });

        DB::statement('ALTER TABLE posts ADD CONSTRAINT fk_posts_client_company FOREIGN KEY (company_id, client_id) REFERENCES clients(company_id, id) ON DELETE RESTRICT');
    }

    public function down(): void
    {
        // Handled by migrate:fresh in reverse order.
    }
};
