<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-02.1 §4.1 — custo fixo de preparação no histórico de custos.
 *
 * O histórico de `productive_resources` passa a registrar os DOIS componentes
 * de custo na mesma linha (custo operacional por hora e custo fixo de
 * preparação), preservando a estrutura append-only já existente em
 * `productive_resource_cost_history`:
 *
 * - `previous_cost` / `new_cost` → custo operacional por hora (GRAF-BASE-02);
 * - `previous_fixed_setup_cost` / `new_fixed_setup_cost` → custo fixo de
 *   preparação (GRAF-BASE-02.1).
 *
 * As duas colunas novas são NULLABLE de propósito: as linhas gravadas antes
 * desta migration não possuem informação de custo fixo e NÃO recebem backfill.
 * Criar valores para elas seria histórico artificial (SPEC §4.1). O presenter
 * trata `NULL` como "não aplicável / anterior à complementação".
 *
 * Nenhuma coluna existente é alterada e nenhum registro é removido.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('productive_resource_cost_history', function (Blueprint $table) {
            $table->decimal('previous_fixed_setup_cost', 15, 4)->nullable()->after('new_cost');
            $table->decimal('new_fixed_setup_cost', 15, 4)->nullable()->after('previous_fixed_setup_cost');
        });
    }

    public function down(): void
    {
        Schema::table('productive_resource_cost_history', function (Blueprint $table) {
            $table->dropColumn(['previous_fixed_setup_cost', 'new_fixed_setup_cost']);
        });
    }
};
