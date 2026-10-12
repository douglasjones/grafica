<?php

/*
 * ============================================================================
 * M3.1 — CÓPIA ADAPTADA (caminho de inicialização limpo)
 *
 * Original preservado e INALTERADO em:
 *   database/migrations/2026_07_15_000001_align_clients_commercial_flow.php
 *
 * Adaptação: mantido o DDL do fluxo comercial e removida a dependência
 * Facilities + a normalização de dados legados:
 *   (1) removida a coluna `clients.estimated_work_sites` (coluna resíduo F2#5,
 *       aprovada para remoção em docs/m2_8_a_plano_saneamento.md §5.1);
 *   (2) removidos os dois UPDATE de normalização de status legado
 *       ('contatado' → 'prospeccao' e 'contrato_fechado' → 'fechado'), que só
 *       operam sobre linhas pré-existentes — banco limpo nasce vazio;
 *   (3) MANTIDOS `clients.registration_type` e o DDL final do ENUM de status
 *       (estrutura de negócio já aprovada — não alterada).
 * Rastreabilidade: docs/m3_1_inicializacao_banco_limpo.md
 * ============================================================================
 */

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
        });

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
