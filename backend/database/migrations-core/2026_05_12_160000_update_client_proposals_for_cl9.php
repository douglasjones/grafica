<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('client_proposals', function (Blueprint $table) {
            $table->date('validity_date')->nullable()->after('end_date');
        });

        DB::statement("UPDATE client_proposals SET status = 'em_analise' WHERE status IN ('rascunho', 'enviada')");
        DB::statement("UPDATE client_proposals SET status = 'fechada' WHERE status = 'aprovada'");

        DB::statement("
            ALTER TABLE client_proposals
            MODIFY start_date DATE NULL
        ");

        DB::statement("
            ALTER TABLE client_proposals
            MODIFY end_date DATE NULL
        ");

        DB::statement("
            ALTER TABLE client_proposals
            MODIFY status ENUM('em_analise','fechada','cancelada','sem_interesse','ativa')
            NOT NULL DEFAULT 'em_analise'
        ");
    }

    public function down(): void
    {
        DB::statement("UPDATE client_proposals SET status = 'aprovada' WHERE status = 'fechada'");
        DB::statement("UPDATE client_proposals SET status = 'rascunho' WHERE status = 'em_analise'");

        DB::statement("
            ALTER TABLE client_proposals
            MODIFY start_date DATE NOT NULL
        ");

        DB::statement("
            ALTER TABLE client_proposals
            MODIFY end_date DATE NULL
        ");

        DB::statement("
            ALTER TABLE client_proposals
            MODIFY status ENUM('rascunho','enviada','em_analise','aprovada','ativa','cancelada')
            NOT NULL DEFAULT 'rascunho'
        ");

        Schema::table('client_proposals', function (Blueprint $table) {
            $table->dropColumn('validity_date');
        });
    }
};
