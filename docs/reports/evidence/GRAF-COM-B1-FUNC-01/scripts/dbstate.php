<?php

/**
 * SPEC GRAF-COM-B1-FUNC-01 — evidência de banco (SELECT puro, fora da API).
 *
 * Lê o que a validação HTTP deixou gravado nas duas empresas efêmeras, para que
 * o relatório mostre o estado persistido **sem** depender da resposta da API.
 */

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

use Illuminate\Support\Facades\DB;

$manifest = json_decode((string) file_get_contents('/opt/out/manifest.json'), true, 512, JSON_THROW_ON_ERROR);

$companies = [(int) $manifest['companies']['a'], (int) $manifest['companies']['b']];

$configurations = DB::table('quote_item_configurations')
    ->whereIn('company_id', $companies)
    ->orderBy('id')
    ->get(['id', 'company_id', 'catalog_item_id', 'technical_sheet_version_id', 'status', 'width_m', 'height_m', 'linked_to_quote_item'])
    ->map(static fn ($row): array => (array) $row)
    ->all();

$choices = DB::table('quote_item_configuration_choices')
    ->whereIn('company_id', $companies)
    ->orderBy('quote_item_configuration_id')
    ->get(['id', 'quote_item_configuration_id', 'catalog_item_attribute_id', 'catalog_attribute_option_id', 'value_text', 'value_number', 'value_boolean'])
    ->map(static fn ($row): array => (array) $row)
    ->all();

$versions = DB::table('technical_sheet_versions')
    ->whereIn('company_id', $companies)
    ->orderBy('id')
    ->get(['id', 'company_id', 'technical_sheet_id', 'version', 'status', 'base_quantity'])
    ->map(static fn ($row): array => (array) $row)
    ->all();

$snapshots = DB::table('quote_item_cost_snapshots')->whereIn('company_id', $companies)->count();

$audit = DB::table('audit_log')
    ->whereIn('company_id', $companies)
    ->orderBy('id')
    ->get(['id', 'company_id', 'user_id', 'action', 'entity', 'entity_id', 'origin'])
    ->map(static fn ($row): array => (array) $row)
    ->all();

$state = [
    'companies' => $companies,
    'configurations' => $configurations,
    'choices' => $choices,
    'versions' => $versions,
    'snapshots' => $snapshots,
    'audit' => $audit,
];

file_put_contents('/opt/out/dbstate.json', json_encode($state, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n");

fwrite(STDOUT, sprintf(
    "[dbstate] configuracoes=%d escolhas=%d versoes=%d snapshots=%d auditoria=%d\n",
    count($configurations),
    count($choices),
    count($versions),
    $snapshots,
    count($audit)
));

foreach ($configurations as $row) {
    fwrite(STDOUT, sprintf(
        "[dbstate] cfg=%d empresa=%d item=%d versao=%d status=%s medidas=%sx%s vinculo=%d\n",
        $row['id'],
        $row['company_id'],
        $row['catalog_item_id'],
        $row['technical_sheet_version_id'],
        $row['status'],
        $row['width_m'],
        $row['height_m'],
        (int) $row['linked_to_quote_item']
    ));
}
