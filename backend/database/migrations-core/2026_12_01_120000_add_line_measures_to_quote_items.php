<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Task 5 / Pacote 1A — **medida declarada na linha** do orçamento.
 *
 * Migration estritamente ADITIVA (`ALTER TABLE ... ADD COLUMN`): nenhuma tabela
 * é recriada, nenhuma coluna existente é removida ou alterada e **nenhum dado é
 * reescrito** — não há `UPDATE` de backfill.
 *
 * ## Por que a medida pode viver na linha
 *
 * Até aqui a geometria do item (`width_m`/`height_m`) existia **só** em
 * `quote_item_configurations`, e a configuração é compartilhável: a mesma
 * configuração podia ser usada por duas linhas do mesmo orçamento. Quando o
 * preço depende da área (`quote_item_cost_snapshots.measures` alimenta a regra
 * de custo por área — CB1-13), duas linhas com a mesma configuração ficavam
 * **obrigadas** ao mesmo número, e o operador tinha de criar uma configuração
 * nova para cada tamanho.
 *
 * A linha passa a poder **declarar** a medida. A regra de resolução é
 * `linha > configuração > ausente`, decidida em
 * `QuoteItemMeasureResolver::forConfiguration()` e congelada em
 * `quote_item_cost_snapshots.measures` (com `source`), de modo que o valor
 * usado no cálculo continua auditável linha a linha.
 *
 * ## `NULL` significa "não declarada na linha" (e só isso)
 *
 * As duas colunas são anuláveis e **sem default**: `NULL` não é medida padrão,
 * não é zero e não é cópia da configuração — é ausência de declaração, e a
 * resolução cai para a configuração. Nenhuma linha existente muda de
 * comportamento: todas nascem com as duas colunas nulas, que é exatamente a
 * leitura anterior (medida da configuração).
 *
 * ## Escala
 *
 * `decimal(10,4)` é a **mesma** escala de `quote_item_configurations.width_m` /
 * `height_m` e do padrão aceito na escrita (`^\d{1,6}(\.\d{1,4})?$`), o que
 * mantém as duas origens de medida indistinguíveis depois de resolvidas —
 * condição para a área derivada (4 casas, meio para cima) não divergir entre
 * linha e configuração.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('quote_items', function (Blueprint $table) {
            $table->decimal('width_m', 10, 4)
                ->nullable()
                ->after('quote_item_configuration_id');

            $table->decimal('height_m', 10, 4)
                ->nullable()
                ->after('width_m');
        });
    }

    public function down(): void
    {
        // Remoção apenas das colunas criadas por esta migration. Não deve ser
        // executada no ambiente de desenvolvimento: as medidas já congeladas
        // continuam legíveis em `quote_item_cost_snapshots.measures`.
        Schema::table('quote_items', function (Blueprint $table) {
            $table->dropColumn(['width_m', 'height_m']);
        });
    }
};
