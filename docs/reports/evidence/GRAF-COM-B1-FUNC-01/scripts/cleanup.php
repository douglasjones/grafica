<?php

/**
 * SPEC GRAF-COM-B1-FUNC-01 — limpeza das fixtures descartáveis.
 *
 * A validação funcional precisa de dados **commitados** (o servidor HTTP roda em
 * outro processo), então não cabe `DatabaseTransactions`. Este script remove
 * exatamente o que `fixtures.php` criou — todas as linhas das duas empresas
 * efêmeras (42725/42726 e descendentes) — e devolve o banco de testes ao estado
 * anterior, verificando o resíduo por tabela.
 *
 * Só toca `gpros_grafica_tests` (o `bootstrap.php` aborta em qualquer outro).
 */

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

use Illuminate\Support\Facades\DB;

$manifest = json_decode((string) file_get_contents('/opt/out/manifest.json'), true, 512, JSON_THROW_ON_ERROR);

$companies = [(int) $manifest['companies']['a'], (int) $manifest['companies']['b']];

/** Tabelas com `company_id` no schema de testes (descobertas por information_schema). */
$scoped = [
    'audit_log',
    'catalog_attribute_options',
    'catalog_categories',
    'catalog_item_attributes',
    'catalog_items',
    'company_documents',
    'company_module_settings',
    'customer_addresses',
    'customer_contacts',
    'customers',
    'group_module_permissions',
    'groups',
    'item_cost_effect_rule_options',
    'item_cost_effect_rules',
    'material_categories',
    'material_cost_history',
    'materials',
    'personal_access_tokens',
    'productive_operation_materials',
    'productive_operation_resources',
    'productive_operations',
    'productive_process_categories',
    'productive_processes',
    'productive_resource_cost_history',
    'productive_resources',
    'quote_item_configuration_choices',
    'quote_item_configurations',
    'quote_item_cost_snapshots',
    'technical_sheet_stage_materials',
    'technical_sheet_stage_resources',
    'technical_sheet_stages',
    'technical_sheet_variables',
    'technical_sheet_versions',
    'technical_sheets',
    'user_company_access',
    'users',
];

$watch = [
    'quote_item_configurations',
    'quote_item_configuration_choices',
    'quote_item_cost_snapshots',
    'technical_sheets',
    'technical_sheet_versions',
    'technical_sheet_stage_materials',
    'item_cost_effect_rules',
    'catalog_items',
    'users',
    'groups',
    'companies',
];

$before = [];

foreach ($watch as $table) {
    $before[$table] = DB::table($table)->count();
}

DB::statement('SET FOREIGN_KEY_CHECKS=0');

$deleted = [];

foreach ($scoped as $table) {
    $deleted[$table] = DB::table($table)->whereIn('company_id', $companies)->delete();
}

$deleted['companies'] = DB::table('companies')->whereIn('id', $companies)->delete();

DB::statement('SET FOREIGN_KEY_CHECKS=1');

$after = [];
$residual = [];

foreach ($watch as $table) {
    $after[$table] = DB::table($table)->count();
}

foreach ($scoped as $table) {
    $residual[$table] = DB::table($table)->whereIn('company_id', $companies)->count();
}

$residual = array_filter($residual, static fn (int $count): bool => $count > 0);

fwrite(STDOUT, '[cleanup] empresas removidas: ' . implode(', ', $companies) . "\n");
fwrite(STDOUT, '[cleanup] linhas removidas: ' . json_encode(array_filter($deleted), JSON_UNESCAPED_UNICODE) . "\n");
fwrite(STDOUT, '[cleanup] contagem antes:    ' . json_encode($before, JSON_UNESCAPED_UNICODE) . "\n");
fwrite(STDOUT, '[cleanup] contagem depois:   ' . json_encode($after, JSON_UNESCAPED_UNICODE) . "\n");
fwrite(STDOUT, '[cleanup] residuo por tabela: ' . json_encode($residual, JSON_UNESCAPED_UNICODE) . "\n");
fwrite(STDOUT, '[cleanup] empresas restantes com os ids: ' . DB::table('companies')->whereIn('id', $companies)->count() . "\n");

file_put_contents('/opt/out/cleanup.json', json_encode([
    'companies' => $companies,
    'deleted' => array_filter($deleted),
    'before' => $before,
    'after' => $after,
    'residual' => $residual,
], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n");

exit($residual === [] ? 0 : 5);
