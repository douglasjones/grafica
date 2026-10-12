<?php

/*
 * ============================================================================
 * M3.1 — CÓPIA ADAPTADA (caminho de inicialização limpo)
 *
 * Original preservado e INALTERADO em:
 *   database/migrations/2026_09_04_120000_normalize_contract_status_case.php
 *
 * Adaptação: mantido o DDL e removido o DML de conversão de dados legados.
 *   - MANTIDO: `ALTER TABLE contracts MODIFY status VARCHAR(30) NOT NULL
 *     DEFAULT 'active'` — define o tipo/default canônicos da taxonomia em
 *     minúsculas usada pelo cadastro de contratos (estrutura, não dado);
 *   - REMOVIDO: os laços `DB::table('contracts')->where('status', ...)->update()`
 *     que convertiam maiúsculas → minúsculas em registros pré-existentes
 *     (banco limpo nasce vazio, logo não há o que converter).
 * Rastreabilidade: docs/m3_1_inicializacao_banco_limpo.md
 * ============================================================================
 */

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * [M3.1 — omitido o DML nesta cópia adaptada]
     * Finalidade original: padronizar o status dos contratos na taxonomia do
     * cadastro (draft, em_implantacao, active, ended, cancelled), em minúsculas.
     * A conversão de registros legados (ACTIVE/ENDED/CANCELLED → minúsculas) não
     * se aplica ao banco limpo e foi removida; permanece apenas o DDL que fixa
     * tipo e default canônicos da coluna.
     */
    public function up(): void
    {
        if (! Schema::hasTable('contracts') || ! Schema::hasColumn('contracts', 'status')) {
            return;
        }

        DB::statement("ALTER TABLE contracts MODIFY status VARCHAR(30) NOT NULL DEFAULT 'active'");
    }

    public function down(): void
    {
        if (! Schema::hasTable('contracts') || ! Schema::hasColumn('contracts', 'status')) {
            return;
        }

        DB::statement("ALTER TABLE contracts MODIFY status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE'");
    }
};
