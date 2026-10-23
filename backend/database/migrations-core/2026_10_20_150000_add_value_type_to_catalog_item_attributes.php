<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COM-02.1 §3 — tipagem de valor das características técnicas.
 *
 * Até a SPEC GRAF-COM-02 toda característica era implicitamente uma lista de
 * opções. A tipagem passa a ser explícita:
 *
 * - `text`          → valor livre;
 * - `number`        → valor numérico;
 * - `single_select` → única opção entre as cadastradas em
 *   `catalog_attribute_options` (único tipo que aceita opções);
 * - `boolean`       → sim/não.
 *
 * A migration é aditiva (`default 'text'`) e faz backfill preservando o
 * comportamento atual: características que já possuíam opções passam a
 * `single_select`; as demais permanecem texto livre. Nenhum dado é removido.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('catalog_item_attributes', function (Blueprint $table) {
            $table->string('value_type', 20)
                ->default('text')
                ->after('is_required');
        });

        $attributesWithOptions = DB::table('catalog_attribute_options')
            ->select('catalog_item_attribute_id')
            ->distinct()
            ->pluck('catalog_item_attribute_id')
            ->filter(static fn ($id) => $id !== null)
            ->values()
            ->all();

        if ($attributesWithOptions !== []) {
            DB::table('catalog_item_attributes')
                ->whereIn('id', $attributesWithOptions)
                ->update(['value_type' => 'single_select', 'updated_at' => now()]);
        }
    }

    public function down(): void
    {
        Schema::table('catalog_item_attributes', function (Blueprint $table) {
            $table->dropColumn('value_type');
        });
    }
};
