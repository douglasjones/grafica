<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            if (!Schema::hasColumn('clients', 'registration_type')) {
                $table->string('registration_type', 20)->default('simple')->after('segment_id');
            }

            if (!Schema::hasColumn('clients', 'estimated_work_sites')) {
                $table->unsignedInteger('estimated_work_sites')->default(1)->after('registration_type');
            }
        });

        DB::table('clients')
            ->where('status', 'contatado')
            ->update(['status' => 'prospeccao']);

        DB::table('clients')
            ->where('status', 'contrato_fechado')
            ->update(['status' => 'fechado']);

        DB::statement("
            ALTER TABLE clients
            MODIFY COLUMN status ENUM(
                'prospeccao',
                'em_negociacao',
                'fechado',
                'em_implantacao',
                'implantado',
                'sem_interesse',
                'cancelado'
            ) NOT NULL DEFAULT 'prospeccao'
        ");
    }

    public function down(): void
    {
    }
};
