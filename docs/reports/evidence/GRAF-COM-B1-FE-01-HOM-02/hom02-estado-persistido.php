<?php
// Sonda somente-leitura: estado persistido da homologação HOM-02 (dev).
// Executa dentro do container backend (php artisan tinker --execute), sem
// depender do cliente mysql do container nem de senha em linha de comando.
use Illuminate\Support\Facades\DB;

$companies = DB::table('companies')->select('id', 'name')->orderBy('id')->get();

$config = DB::table('quote_item_configurations')
    ->where('id', 1)
    ->select(
        'id', 'company_id', 'catalog_item_id', 'technical_sheet_version_id',
        'status', 'archived_at', 'created_at', 'updated_at'
    )
    ->first();

$choices = DB::table('quote_item_configuration_choices')
    ->where('quote_item_configuration_id', 1)
    ->select(
        'id', 'company_id', 'catalog_item_attribute_id', 'catalog_attribute_option_id',
        'value_text', 'value_number', 'value_boolean',
        'created_at', 'updated_at'
    )
    ->orderBy('id')
    ->get();

$attributes = DB::table('catalog_item_attributes')
    ->whereIn('id', $choices->pluck('catalog_item_attribute_id')->all())
    ->pluck('name', 'id');

$options = DB::table('catalog_attribute_options')
    ->whereIn('id', $choices->pluck('catalog_attribute_option_id')->all())
    ->pluck('value', 'id');

$configsTotal = DB::table('quote_item_configurations')->count();
$configsForItem3 = DB::table('quote_item_configurations')->where('catalog_item_id', 3)->count();
$catalogItems = DB::table('catalog_items')
    ->where('company_id', $config?->company_id)
    ->select('id', 'code', 'name', 'status')
    ->orderBy('id')
    ->get();

echo json_encode([
    'companies' => $companies,
    'companies_total' => $companies->count(),
    'configuration' => $config,
    'choices' => $choices,
    'choices_labeled' => $choices->map(fn ($row) => [
        'attribute' => $attributes[$row->catalog_item_attribute_id] ?? null,
        'option' => $options[$row->catalog_attribute_option_id] ?? null,
    ])->all(),
    'choices_total' => $choices->count(),
    'configurations_total' => $configsTotal,
    'configurations_item3' => $configsForItem3,
    'catalog_items' => $catalogItems,
    'catalog_items_total' => $catalogItems->count(),
    'catalog_items_active' => $catalogItems->where('status', 'active')->count(),
], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . PHP_EOL;
