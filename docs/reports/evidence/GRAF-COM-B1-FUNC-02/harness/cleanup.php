<?php

/**
 * SPEC GRAF-COM-B1-FUNC-02 — limpeza controlada das fixtures.
 *
 * Apaga pelo **id registrado no manifesto** (nunca por `LIKE` em nome), na ordem
 * inversa das FKs. Ao final confere que `quote_item_configurations` voltou à
 * contagem do `baseline.json` e que nenhum id criado sobreviveu — a prova é de
 * retorno ao ponto de partida, não apenas de "nenhum resíduo visível".
 */

declare(strict_types=1);

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Permissions\Models\Group;
use Illuminate\Support\Facades\DB;

require __DIR__ . '/bootstrap.php';

$manifestPath = '/opt/out/manifest.json';

if (! is_file($manifestPath)) {
    fwrite(STDERR, "ABORT: manifesto ausente; nada a limpar.\n");
    exit(9);
}

$manifest = json_decode((string) file_get_contents($manifestPath), true, 512, JSON_THROW_ON_ERROR);
$companyIds = array_values($manifest['companies']);

$report = [
    'started_at' => now()->toIso8601String(),
    'companies' => $companyIds,
    'deleted' => [],
    'deferred' => [],
    'survivors' => [],
];

// Toda tabela que aponta para `companies` é descoberta no catálogo, não listada
// à mão: a limpeza não pode depender de eu ter lembrado de cada tabela filha.
$tables = array_map(
    static fn (array $row): string => (string) $row['t'],
    func02_sql(
        "SELECT table_name AS t FROM information_schema.columns
         WHERE table_schema = DATABASE() AND column_name = 'company_id' AND table_name <> 'companies'
         ORDER BY table_name"
    )
);

$report['tables_with_company_id'] = $tables;

// Tokens primeiro: `personal_access_tokens` referencia o usuário, não a empresa.
$actorIds = array_column($manifest['actors'], 'id');

$report['deleted']['personal_access_tokens'] = DB::table('personal_access_tokens')
    ->whereIn('tokenable_id', $actorIds)
    ->delete();

// Ordem de FK resolvida por **ponto fixo**: cada tabela é tentada de novo até
// nenhuma exclusão progredir. Assim a ordem real das chaves estrangeiras é
// descoberta pelo banco, em vez de presumida daqui.
$pending = $tables;
$guard = 0;

while ($pending !== [] && $guard < 50) {
    $guard++;
    $next = [];

    foreach ($pending as $table) {
        try {
            $deleted = DB::table($table)->whereIn('company_id', $companyIds)->delete();
            $report['deleted'][$table] = ($report['deleted'][$table] ?? 0) + $deleted;
        } catch (\Throwable $exception) {
            $report['deferred'][$table] = mb_substr($exception->getMessage(), 0, 180);
            $next[] = $table;
        }
    }

    $pending = $next;
}

$report['deleted']['companies'] = DB::table('companies')->whereIn('id', $companyIds)->delete();

// ---------------------------------------------------------------- conferência

$baseline = is_file('/opt/out/baseline.json')
    ? json_decode((string) file_get_contents('/opt/out/baseline.json'), true, 512, JSON_THROW_ON_ERROR)
    : [];

foreach (['companies', 'users', 'groups', 'user_company_access', 'group_module_permissions', 'personal_access_tokens', 'audit_log', 'catalog_items', 'catalog_item_attributes', 'catalog_attribute_options', 'quote_item_configurations', 'quote_item_configuration_choices', 'technical_sheets', 'technical_sheet_versions', 'materials', 'productive_resources', 'productive_operations', 'productive_processes'] as $table) {
    $current = (int) DB::table($table)->count();
    $expected = (int) ($baseline[$table] ?? 0);

    $report['survivors'][$table] = ['baseline' => $expected, 'current' => $current, 'match' => $current === $expected];

    if ($current !== $expected) {
        fwrite(STDOUT, sprintf("[cleanup] DIVERGENCIA %s baseline=%d atual=%d\n", $table, $expected, $current));
    }
}

$report['orphan_configurations'] = (int) QuoteItemConfiguration::query()->whereIn('company_id', $companyIds)->count();
$report['orphan_items'] = (int) CatalogItem::query()->whereIn('company_id', $companyIds)->count();
$report['companies_remaining'] = (int) Company::query()->whereIn('id', $companyIds)->count();

$report['residual_tokens'] = DB::table('personal_access_tokens')
    ->whereIn('tokenable_id', array_column($manifest['actors'], 'id'))
    ->count();

$clean = $report['orphan_configurations'] === 0
    && $report['orphan_items'] === 0
    && $report['companies_remaining'] === 0
    && $report['residual_tokens'] === 0
    && ! in_array(false, array_column($report['survivors'], 'match'), true);

$report['clean'] = $clean;
$report['finished_at'] = now()->toIso8601String();

file_put_contents(
    '/opt/out/cleanup.json',
    json_encode($report, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n"
);

fwrite(STDOUT, '[cleanup] ' . json_encode($report, JSON_UNESCAPED_UNICODE) . "\n");
fwrite(STDOUT, '[cleanup] limpo=' . ($clean ? 'sim' : 'NAO') . "\n");

exit($clean ? 0 : 8);
