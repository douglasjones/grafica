<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-BASE-02.1 §3/§4/§5 — complementação de capacidade e custos dos
 * recursos produtivos.
 *
 * Migration estritamente ADITIVA (`ALTER TABLE ... ADD COLUMN`): nenhuma tabela
 * é recriada, nenhuma coluna existente é removida ou alterada e nenhum dado é
 * perdido.
 *
 * Colunas acrescentadas:
 * - `max_width_mm` / `max_height_mm` — envelope máximo de trabalho em mm;
 * - `nominal_speed` / `speed_unit` — representação CANÔNICA de velocidade para
 *   as novas operações (`speed_unit` é `string` validada na aplicação, e não
 *   `enum`, para permitir novas unidades sem `ALTER` de enum);
 * - `setup_time_minutes` — tempo de preparação em minutos;
 * - `fixed_setup_cost` — custo fixo de preparação por operação (default 0);
 * - `capacity_review_required` — sinaliza cadastro legado cuja unidade de
 *   capacidade não tem equivalência explícita com as unidades de velocidade.
 *
 * Compatibilidade com `capacity_per_hour`/`capacity_unit` (GRAF-BASE-02):
 * as colunas continuam existindo e são preservadas integralmente. A ponte para
 * a representação canônica é DETERMINÍSTICA e SEM CONVERSÃO DE UNIDADE:
 *  - unidade legada já pertencente à lista canônica (`sheets`, `units`,
 *    `linear_meters`, `square_meters`) → copia valor e unidade idênticos para
 *    `nominal_speed`/`speed_unit`;
 *  - unidade legada sem equivalência explícita (`impressions`) ou par
 *    incompleto (capacidade sem unidade) → NADA é convertido; os dados
 *    originais permanecem e `capacity_review_required` passa a `true`,
 *    registrando a necessidade de revisão do cadastro.
 */
return new class extends Migration
{
    /**
     * Unidades de capacidade legadas que são idênticas às unidades de
     * velocidade aceitas (mesma dimensão, sem fator de conversão).
     *
     * @var array<int, string>
     */
    private const CANONICAL_SPEED_UNITS = ['sheets', 'units', 'linear_meters', 'square_meters'];

    public function up(): void
    {
        Schema::table('productive_resources', function (Blueprint $table) {
            $table->decimal('max_width_mm', 12, 2)->nullable()->after('serial_number');
            $table->decimal('max_height_mm', 12, 2)->nullable()->after('max_width_mm');
            $table->decimal('nominal_speed', 12, 2)->nullable()->after('capacity_unit');
            $table->string('speed_unit', 30)->nullable()->after('nominal_speed');
            $table->decimal('setup_time_minutes', 10, 2)->nullable()->after('speed_unit');
            $table->boolean('capacity_review_required')->default(false)->after('setup_time_minutes');
            $table->decimal('fixed_setup_cost', 15, 4)->default(0)->after('hourly_cost');
        });

        $this->bridgeLegacyCapacity();
    }

    /**
     * Ponte determinística dos registros anteriores (executada uma única vez).
     */
    private function bridgeLegacyCapacity(): void
    {
        // 1) Mesma unidade, mesmo valor: nenhuma conversão, apenas exposição na
        //    representação canônica.
        DB::table('productive_resources')
            ->whereNotNull('capacity_per_hour')
            ->whereIn('capacity_unit', self::CANONICAL_SPEED_UNITS)
            ->update([
                'nominal_speed' => DB::raw('capacity_per_hour'),
                'speed_unit' => DB::raw('capacity_unit'),
                'capacity_review_required' => false,
            ]);

        // 2) Unidade sem equivalência explícita (ex.: impressões/hora) ou
        //    capacidade sem unidade: nada é convertido, apenas sinalizado.
        DB::table('productive_resources')
            ->where(function ($query) {
                $query->whereNotNull('capacity_unit')
                    ->whereNotIn('capacity_unit', self::CANONICAL_SPEED_UNITS);
            })
            ->orWhere(function ($query) {
                $query->whereNotNull('capacity_per_hour')->whereNull('capacity_unit');
            })
            ->update(['capacity_review_required' => true]);
    }

    public function down(): void
    {
        // Remoção apenas das colunas criadas por esta migration. Não deve ser
        // executada no ambiente de desenvolvimento (SPEC §5).
        Schema::table('productive_resources', function (Blueprint $table) {
            $table->dropColumn([
                'max_width_mm',
                'max_height_mm',
                'nominal_speed',
                'speed_unit',
                'setup_time_minutes',
                'capacity_review_required',
                'fixed_setup_cost',
            ]);
        });
    }
};
