<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('client_proposals', function (Blueprint $table) {
            // parent_id para versionamento
            $table->unsignedBigInteger('parent_id')->nullable()->after('client_id');
            $table->foreign('parent_id')
                  ->references('id')
                  ->on('client_proposals')
                  ->onDelete('set null');

            // is_additive para aditivos de contrato
            $table->boolean('is_additive')->default(false)->after('parent_id');

            // Alterar ENUM de status para incluir novos valores
            // O MySQL não permite alterar ENUM diretamente, então usamos raw
        });

        // MySQL requires raw statement to modify ENUM
        DB::statement("ALTER TABLE client_proposals MODIFY COLUMN status ENUM(
            'rascunho', 'enviada', 'em_analise', 'aprovada', 'fechada', 'recusada',
            'ativa', 'em_renovacao', 'encerrado', 'cancelado', 'sem_interesse'
        ) NOT NULL DEFAULT 'rascunho'");
    }

    public function down(): void
    {
        Schema::table('client_proposals', function (Blueprint $table) {
            $table->dropForeign(['parent_id']);
            $table->dropColumn('parent_id');
            $table->dropColumn('is_additive');
        });

        // Reverter ENUM para valores originais
        DB::statement("ALTER TABLE client_proposals MODIFY COLUMN status ENUM(
            'rascunho', 'enviada', 'em_analise', 'aprovada', 'ativa', 'cancelada'
        ) NOT NULL DEFAULT 'rascunho'");
    }
};
