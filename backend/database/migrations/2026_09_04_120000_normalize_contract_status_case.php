<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Padroniza o status dos contratos na taxonomia usada pelo cadastro de
     * contrato (draft, em_implantacao, active, ended, cancelled), sempre em
     * letras minúsculas.
     *
     * Registros criados pelo fluxo legado usavam maiúsculas (ACTIVE, ENDED,
     * CANCELLED) na mesma coluna `contracts.status`, o que gerava divergência
     * de exibição entre cadastro e listagens.
     */
    public function up(): void
    {
        if (! Schema::hasTable('contracts') || ! Schema::hasColumn('contracts', 'status')) {
            return;
        }

        foreach (['DRAFT', 'EM_IMPLANTACAO', 'ACTIVE', 'ENDED', 'CANCELLED'] as $status) {
            DB::table('contracts')
                ->where('status', $status)
                ->update(['status' => strtolower($status)]);
        }

        DB::statement("ALTER TABLE contracts MODIFY status VARCHAR(30) NOT NULL DEFAULT 'active'");
    }

    public function down(): void
    {
        if (! Schema::hasTable('contracts') || ! Schema::hasColumn('contracts', 'status')) {
            return;
        }

        foreach (['draft', 'em_implantacao', 'active', 'ended', 'cancelled'] as $status) {
            DB::table('contracts')
                ->where('status', $status)
                ->update(['status' => strtoupper($status)]);
        }

        DB::statement("ALTER TABLE contracts MODIFY status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE'");
    }
};
