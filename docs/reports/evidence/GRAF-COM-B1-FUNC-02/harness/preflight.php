<?php

/**
 * SPEC GRAF-COM-B1-FUNC-02 — pré-voo de ambiente e contrato.
 *
 * Roda antes de qualquer escrita: confirma que o alvo é o banco de testes, que
 * a superfície de rotas da listagem está publicada com o middleware esperado e
 * que os limites de paginação do contrato são os que o código declara. Grava
 * `baseline.json` — o estado do banco **antes** das fixtures — para que a
 * limpeza possa provar retorno ao ponto de partida, não apenas "zero resíduo".
 */

declare(strict_types=1);

use App\Modules\Commercial\Controllers\ItemConfigurationController;
use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Requests\ItemConfigurationIndexRequest;
use App\Modules\Commercial\Services\ItemConfigurationService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

require __DIR__ . '/bootstrap.php';

$failures = [];

function pre_check(string $label, $expected, $actual, bool $strict = true): void
{
    global $failures;

    $pass = $strict ? $expected === $actual : $expected == $actual;

    if (! $pass) {
        $failures[] = $label;

        fwrite(STDOUT, sprintf("[preflight] FAIL %-58s esperado=%s observado=%s\n", $label, json_encode($expected), json_encode($actual)));

        return;
    }

    fwrite(STDOUT, sprintf("[preflight] OK   %-58s %s\n", $label, json_encode($actual)));
}

// ---------------------------------------------------------------- contrato

pre_check('ItemConfigurationController::MODULE_SLUG', 'commercial.configurations', ItemConfigurationController::MODULE_SLUG);
pre_check('ItemConfigurationService::DEFAULT_PER_PAGE', 15, ItemConfigurationService::DEFAULT_PER_PAGE);
pre_check('ItemConfigurationService::MAX_PER_PAGE', 100, ItemConfigurationService::MAX_PER_PAGE);
pre_check('QuoteItemConfiguration::STATUSES', ['draft', 'ready', 'archived'], QuoteItemConfiguration::STATUSES);

$rules = (new ItemConfigurationIndexRequest())->rules();
pre_check('filtro aceito: catalog_item_id', true, isset($rules['catalog_item_id']));
pre_check('filtro aceito: status', true, isset($rules['status']));
pre_check('filtro aceito: page', true, isset($rules['page']));
pre_check('filtro aceito: per_page', true, isset($rules['per_page']));
pre_check('sem filtro por empresa (company_id fora do contrato)', false, array_key_exists('company_id', $rules));

// Superfície publicada: método + middleware, lidos do roteador (não presumidos).
// `GET /` e `POST /` compartilham a mesma URI, então a rota é escolhida pelo
// método — o middleware de quem valida a leitura é o de `view`, não o de `create`.
$listing = null;
$sameUri = 0;

foreach (Route::getRoutes() as $route) {
    if ($route->uri() !== 'api/v1/commercial/configurations') {
        continue;
    }

    $sameUri++;

    if (in_array('GET', $route->methods(), true)) {
        $listing = $route;
    }
}

pre_check('rotas na URI da listagem (GET e POST)', 2, $sameUri);

if ($listing === null) {
    $failures[] = 'rota GET api/v1/commercial/configurations ausente';
    fwrite(STDOUT, "[preflight] FAIL rota GET api/v1/commercial/configurations ausente\n");
} else {
    pre_check('métodos da listagem', ['GET', 'HEAD'], array_values($listing->methods()));

    $middleware = $listing->gatherMiddleware();
    pre_check(
        'middleware module.permission:commercial.configurations,view',
        true,
        in_array('module.permission:commercial.configurations,view', $middleware, true)
    );
    pre_check('middleware de autenticação (auth:sanctum)', true, in_array('auth:sanctum', $middleware, true));
    pre_check('middleware de contexto de empresa (company.context)', true, in_array('company.context', $middleware, true));
    pre_check('middleware de expiração de token (token.expiration)', true, in_array('token.expiration', $middleware, true));
}

// ---------------------------------------------------------------- schema

$columns = [];

foreach (DB::select('SHOW COLUMNS FROM quote_item_configurations') as $column) {
    $columns[] = $column->Field;
}

foreach (['id', 'company_id', 'catalog_item_id', 'technical_sheet_version_id', 'status', 'width_m', 'height_m', 'linked_to_quote_item', 'created_by', 'updated_by', 'archived_at', 'created_at', 'updated_at'] as $column) {
    pre_check('coluna quote_item_configurations.' . $column, true, in_array($column, $columns, true));
}

// ---------------------------------------------------------------- baseline

$watched = [
    'companies',
    'users',
    'groups',
    'user_company_access',
    'group_module_permissions',
    'personal_access_tokens',
    'audit_log',
    'catalog_items',
    'quote_item_configurations',
    'quote_item_configuration_choices',
    'technical_sheets',
    'technical_sheet_versions',
];

$baseline = ['captured_at' => now()->toIso8601String(), 'migrations' => (int) DB::table('migrations')->count()];

foreach ($watched as $table) {
    $baseline[$table] = (int) DB::table($table)->count();
}

$baselineMaxId = [];

foreach ($watched as $table) {
    $baselineMaxId[$table] = (int) (DB::table($table)->max('id') ?? 0);
}

$baseline['max_id'] = $baselineMaxId;

file_put_contents('/opt/out/baseline.json', json_encode($baseline, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n");

fwrite(STDOUT, '[preflight] baseline: ' . json_encode($baseline, JSON_UNESCAPED_UNICODE) . "\n");
fwrite(STDOUT, '[preflight] falhas=' . count($failures) . "\n");

exit($failures === [] ? 0 : 7);
