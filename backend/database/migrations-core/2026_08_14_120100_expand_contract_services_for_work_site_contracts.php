<?php

/*
 * ============================================================================
 * M3.1 — CÓPIA ADAPTADA (caminho de inicialização limpo)
 *
 * Original preservado e INALTERADO em:
 *   database/migrations/2026_08_14_120100_expand_contract_services_for_work_site_contracts.php
 *
 * Adaptação (única): removidas as dependências do domínio Facilities em
 * `contract_services`:
 *   (1) `shift_type_id` → FK `shift_types` (coluna resíduo F2#3);
 *   (2) `scale_type_id` → FK `scale_types` (coluna resíduo F2#4).
 * Mantido integralmente o campo comercial `service_value`, que é usado pelo
 * código ativo (ContractService::$fillable).
 * Rastreabilidade: docs/m3_1_inicializacao_banco_limpo.md
 * ============================================================================
 */

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contract_services', function (Blueprint $table) {
            if (! Schema::hasColumn('contract_services', 'service_value')) {
                $table->decimal('service_value', 12, 2)->nullable()->after('total_value');
            }
        });
    }

    public function down(): void
    {
        Schema::table('contract_services', function (Blueprint $table) {
            if (Schema::hasColumn('contract_services', 'service_value')) {
                $table->dropColumn('service_value');
            }
        });
    }
};
