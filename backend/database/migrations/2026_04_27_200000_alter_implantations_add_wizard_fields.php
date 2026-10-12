<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('implantations', function (Blueprint $table) {
            if (!Schema::hasColumn('implantations', 'mode')) {
                $table->string('mode')->default('primeiro_acesso')->after('company_id');
            }

            if (!Schema::hasColumn('implantations', 'current_step')) {
                $table->string('current_step')->default('empresa')->after('work_site_id');
            }

            if (!Schema::hasColumn('implantations', 'steps_status')) {
                $table->json('steps_status')->nullable()->after('current_step');
            }

            if (!Schema::hasColumn('implantations', 'status_geral')) {
                $table->string('status_geral')->default('pendente')->after('steps_status');
            }
        });

        DB::table('implantations')
            ->whereNull('steps_status')
            ->update([
                'steps_status' => json_encode([
                    'empresa' => 'pendente',
                    'cnpjs' => 'pendente',
                    'usuarios' => 'pendente',
                    'parametros' => 'pendente',
                    'modulos' => 'pendente',
                    'resumo' => 'pendente',
                ]),
            ]);
    }

    public function down(): void
    {
        Schema::table('implantations', function (Blueprint $table) {
            if (Schema::hasColumn('implantations', 'steps_status')) {
                $table->dropColumn('steps_status');
            }
        });
    }
};
