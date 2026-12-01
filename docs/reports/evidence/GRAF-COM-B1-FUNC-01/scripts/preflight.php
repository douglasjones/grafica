<?php

/**
 * SPEC GRAF-COM-B1-FUNC-01 — pré-voo somente leitura.
 *
 * Confirma, contra o código copiado e o schema do banco de testes, tudo o que os
 * scripts de fixture e de QA assumem: constantes usadas nas fixtures, assinatura
 * de `TechnicalSheetService::create`, colunas gravadas direto e existência da
 * funcionalidade/habilidades. Não escreve nada.
 */

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

$fail = 0;

function check(string $label, bool $ok, string $detail = ''): void
{
    global $fail;

    if (!$ok) {
        $fail++;
    }

    fwrite(STDOUT, sprintf("%-58s %s%s\n", $label, $ok ? 'OK' : 'FALHOU', $detail === '' ? '' : ' — ' . $detail));
}

// ---------------------------------------------------------------- constantes
$constants = [
    'App\\Modules\\Commercial\\Models\\CatalogItem' => ['MODALITY_STANDARDIZED', 'UNIT_THOUSAND', 'STATUS_ACTIVE'],
    'App\\Modules\\Commercial\\Models\\CatalogCategory' => ['STATUS_ACTIVE'],
    'App\\Modules\\Commercial\\Models\\CatalogItemAttribute' => ['VALUE_TYPE_SINGLE_SELECT', 'VALUE_TYPE_TEXT', 'VALUE_TYPE_NUMBER', 'VALUE_TYPE_BOOLEAN'],
    'App\\Modules\\Materials\\Models\\Material' => ['UNIT_SHEET', 'TYPE_PAPER', 'STATUS_ACTIVE'],
    'App\\Modules\\Materials\\Models\\MaterialCategory' => ['STATUS_ACTIVE'],
    'App\\Modules\\ProductiveResources\\Models\\ProductiveResource' => ['TYPE_LARGE_FORMAT', 'CAPACITY_UNIT_SQUARE_METERS', 'STATUS_ACTIVE'],
    'App\\Modules\\ProductiveProcesses\\Models\\ProductiveProcess' => ['STATUS_ACTIVE'],
    'App\\Modules\\ProductiveProcesses\\Models\\ProductiveOperation' => ['STATUS_ACTIVE'],
    'App\\Modules\\TechnicalSheets\\Models\\TechnicalSheetVersion' => ['STATUS_ACTIVE', 'STATUS_DRAFT'],
    'App\\Modules\\TechnicalSheets\\Models\\TechnicalSheetStageMaterial' => ['CONSUMPTION_MODE_PER_UNIT'],
    'App\\Modules\\Commercial\\Support\\CostRuleVocabulary' => [
        'CONDITION_ATTRIBUTE_OPTION_IS',
        'EFFECT_REPLACE_MATERIAL',
    ],
    'App\\Modules\\Commercial\\Models\\QuoteItemConfiguration' => ['STATUS_DRAFT', 'STATUS_READY', 'STATUS_ARCHIVED'],
];

foreach ($constants as $class => $names) {
    if (!class_exists($class)) {
        check($class, false, 'classe ausente');
        continue;
    }

    foreach ($names as $name) {
        check($class . '::' . $name, defined($class . '::' . $name));
    }
}

// --------------------------------------------------------------- assinaturas
$create = new ReflectionMethod(App\Modules\TechnicalSheets\Services\TechnicalSheetService::class, 'create');
$params = array_map(
    static fn (ReflectionParameter $p): string => ($p->getType() ?? 'mixed') . ' $' . $p->getName(),
    $create->getParameters()
);
check('TechnicalSheetService::create(' . count($params) . ' params)', count($params) >= 3, implode(', ', $params));

// ------------------------------------------------------------------ colunas
$columns = static function (string $table): array {
    return Schema::hasTable($table) ? Schema::getColumnListing($table) : [];
};

$required = [
    'quote_item_configurations' => ['company_id', 'catalog_item_id', 'technical_sheet_version_id', 'status', 'width_m', 'height_m', 'linked_to_quote_item', 'archived_at', 'created_by', 'updated_by'],
    'quote_item_configuration_choices' => ['company_id', 'quote_item_configuration_id', 'catalog_item_attribute_id', 'catalog_attribute_option_id', 'value_text', 'value_number', 'value_boolean'],
    'item_cost_effect_rules' => ['company_id', 'catalog_item_id', 'technical_sheet_version_id', 'code', 'name', 'is_active', 'precedence', 'condition_type', 'catalog_item_attribute_id', 'compare_option_id', 'effect_type', 'target_material_link_id', 'value_material_id'],
    'technical_sheet_versions' => ['company_id', 'technical_sheet_id', 'version', 'status', 'active_guard', 'draft_guard', 'base_quantity', 'commercial_unit_factor', 'effective_from', 'activated_at', 'activated_by'],
];

foreach ($required as $table => $cols) {
    $existing = $columns($table);
    check('tabela ' . $table . ' (' . count($existing) . ' colunas)', $existing !== []);

    foreach ($cols as $col) {
        check('  ' . $table . '.' . $col, in_array($col, $existing, true));
    }
}

// ------------------------------------------------------- dados de referência
$planCount = (int) DB::table('plans')->count();
check('plans cadastrados', $planCount > 0, 'total=' . $planCount);

$modules = DB::table('modules')
    ->where('slug', 'like', 'commercial.%')
    ->orderBy('slug')
    ->pluck('slug')
    ->all();
check('funcionalidades commercial.*', in_array('commercial.configurations', $modules, true), implode(', ', $modules));

$aliases = app('router')->getMiddleware();
check(
    'module_permission middleware registrado',
    ($aliases['module.permission'] ?? null) === App\Http\Middleware\EnsureModulePermission::class,
    (string) ($aliases['module.permission'] ?? 'ausente')
);

$routes = app('router')->getRoutes();
$surface = [];

foreach ($routes as $route) {
    $uri = $route->uri();

    if (str_contains($uri, 'api/v1/commercial/')) {
        $methods = array_values(array_intersect($route->methods(), ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']));
        $middleware = array_values(array_filter(
            $route->gatherMiddleware(),
            static fn ($name): bool => is_string($name) && str_starts_with($name, 'module.permission')
        ));

        $surface[] = implode('|', $methods) . ' ' . $uri . '  [' . implode(', ', $middleware) . ']';
    }
}

sort($surface);
fwrite(STDOUT, "\n[rotas commercial]\n" . implode("\n", $surface) . "\n");

fwrite(STDOUT, sprintf("\n[preflight] falhas=%d\n", $fail));

exit($fail === 0 ? 0 : 3);
