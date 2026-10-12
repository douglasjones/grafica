<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Migration nº 1 de T3.1 §X.1 — PRÉ-REQUISITO TÉCNICO (D1).
     *
     * Adiciona SOMENTE o índice único UNIQUE(company_id, id) em `contracts`,
     * necessário para a FK composta
     * `operational_implantations(company_id, contract_id) → contracts(company_id, id)`.
     *
     * - NÃO remove PRIMARY KEY(id).
     * - NÃO remove `idx_contracts_company` (D1: a redundância por prefixo não é
     *   tratada junto com esta alteração).
     * - NÃO altera dados, colunas, nullability, status, defaults ou outros índices.
     * - NÃO cria CHECK/ENUM/trigger/coluna gerada.
     *
     * A duplicidade de (company_id, id) é impossível porque `id` é PRIMARY KEY;
     * a contagem abaixo é mantida apenas como checagem documental prevista na T4.1 §5.
     */
    public function up(): void
    {
        if (Schema::hasIndex('contracts', 'uq_contracts_company_id')) {
            return;
        }

        $duplicates = DB::table('contracts')
            ->select('company_id', 'id')
            ->groupBy('company_id', 'id')
            ->havingRaw('COUNT(*) > 1')
            ->get()
            ->count();

        if ($duplicates > 0) {
            throw new RuntimeException(
                'T4.1 migration 1 abortada: existem ' . $duplicates . ' pares duplicados de (company_id, id) em contracts.'
            );
        }

        DB::statement(
            'ALTER TABLE `contracts` ADD UNIQUE KEY `uq_contracts_company_id` (`company_id`, `id`), ALGORITHM=INPLACE, LOCK=NONE'
        );
    }

    /**
     * Remove SOMENTE o unique criado por esta migration.
     */
    public function down(): void
    {
        if (! Schema::hasIndex('contracts', 'uq_contracts_company_id')) {
            return;
        }

        DB::statement('ALTER TABLE `contracts` DROP INDEX `uq_contracts_company_id`');
    }
};
