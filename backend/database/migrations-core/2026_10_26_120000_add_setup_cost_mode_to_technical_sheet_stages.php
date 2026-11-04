<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-04.R13-F1 §2 — modalidade de custo de preparação da etapa.
 *
 * Migration estritamente ADITIVA (`ALTER TABLE ... ADD COLUMN`): nenhuma tabela
 * é recriada, nenhuma coluna existente é removida ou alterada e **nenhum dado é
 * reescrito** — não há `UPDATE` de backfill.
 *
 * `setup_cost_mode` é `string(24)` validada na aplicação (não `enum`) pelo
 * mesmo motivo de `productive_resources.speed_unit`: novas modalidades podem ser
 * aceitas sem `ALTER` de enum no banco.
 *
 * O default `'stage'` é exatamente o comportamento histórico do 04.C1 — a
 * preparação era cobrada **somente** pelo `setup_cost` declarado na etapa —, de
 * modo que toda linha existente passa a ler a modalidade legada sem qualquer
 * escrita. Modalidades:
 *  - `stage`              → cobra apenas o custo da etapa (legado, default);
 *  - `resource`           → cobra apenas o custo fixo dos recursos vinculados;
 *  - `stage_plus_resource` → soma o custo da etapa e o dos recursos.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('technical_sheet_stages', function (Blueprint $table) {
            $table->string('setup_cost_mode', 24)
                ->default('stage')
                ->after('setup_cost');
        });
    }

    public function down(): void
    {
        // Remoção apenas da coluna criada por esta migration. Não deve ser
        // executada no ambiente de desenvolvimento (SPEC §5).
        Schema::table('technical_sheet_stages', function (Blueprint $table) {
            $table->dropColumn('setup_cost_mode');
        });
    }
};
