<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('client_proposals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies');
            $table->unsignedBigInteger('client_id');
            $table->tinyInteger('type')->default(1);
            // type: 1 = Proposta, 2 = Contrato
            $table->string('title', 255);
            $table->date('start_date');
            $table->date('end_date')->nullable();
            $table->integer('total_sites');
            $table->decimal('total_value', 12, 2);
            $table->text('observations')->nullable();
            $table->enum('status', [
                'rascunho','enviada','em_analise','aprovada','ativa','cancelada'
            ])->default('rascunho');
            $table->timestamps();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->softDeletes();

            $table->index(['company_id', 'client_id']);
            $table->index(['company_id', 'type']);
            $table->index(['company_id', 'status']);
        });

        DB::statement('
            ALTER TABLE client_proposals
            ADD CONSTRAINT fk_client_proposals_client_company
            FOREIGN KEY (company_id, client_id)
            REFERENCES clients(company_id, id)
        ');
    }

    public function down(): void
    {
        Schema::dropIfExists('client_proposals');
    }
};
