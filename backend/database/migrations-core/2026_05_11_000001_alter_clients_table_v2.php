<?php

/*
 * ============================================================================
 * M3.1 — CÓPIA ADAPTADA (caminho de inicialização limpo)
 *
 * Original preservado e INALTERADO em:
 *   database/migrations/2026_05_11_000001_alter_clients_table_v2.php
 *
 * Adaptação: mantido todo o DDL comercial e removido o DML de dados legados.
 *   - MANTIDO: colunas comerciais (`name`, `segment_id`, campos de endereço) e
 *     o DDL final do ENUM de `clients.status`;
 *   - REMOVIDO: `UPDATE clients SET name = COALESCE(...)` e o backfill
 *     `UPDATE clients JOIN client_addresses` — operações que só têm efeito
 *     sobre registros pré-existentes (banco limpo nasce vazio, e a M2.10-B
 *     não autoriza migração automática de dados entre tabelas).
 * Rastreabilidade: docs/m3_1_inicializacao_banco_limpo.md
 * ============================================================================
 */

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            if (!Schema::hasColumn('clients', 'name')) {
                $table->string('name', 255)->after('company_id')->nullable();
            }
            if (!Schema::hasColumn('clients', 'segment_id')) {
                $table->foreignId('segment_id')->nullable()->after('client_group_id');
            }
            
            // Address fields (moving from client_addresses to clients inline)
            if (!Schema::hasColumn('clients', 'zip_code')) {
                $table->string('zip_code', 10)->nullable();
            }
            if (!Schema::hasColumn('clients', 'street')) {
                $table->string('street', 255)->nullable();
            }
            if (!Schema::hasColumn('clients', 'number')) {
                $table->string('number', 30)->nullable();
            }
            if (!Schema::hasColumn('clients', 'complement')) {
                $table->string('complement', 255)->nullable();
            }
            if (!Schema::hasColumn('clients', 'district')) {
                $table->string('district', 150)->nullable();
            }
            if (!Schema::hasColumn('clients', 'city')) {
                $table->string('city', 150)->nullable();
            }
            if (!Schema::hasColumn('clients', 'state')) {
                $table->char('state', 2)->nullable();
            }
        });

        // [M3.1 — DML de normalizacao/backfill de dados legados omitido nesta copia adaptada]

        // Modify status enum
        DB::statement("
            ALTER TABLE clients
            MODIFY COLUMN status ENUM(
                'prospeccao',
                'contatado',
                'em_negociacao',
                'contrato_fechado',
                'sem_interesse'
            ) NOT NULL DEFAULT 'prospeccao'
        ");
    }

    public function down(): void
    {
    }
};
