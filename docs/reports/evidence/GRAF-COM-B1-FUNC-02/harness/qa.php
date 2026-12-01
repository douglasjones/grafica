<?php

/**
 * SPEC GRAF-COM-B1-FUNC-02 — roteiro de validação funcional da **listagem**
 * `GET /api/v1/commercial/configurations` (L1…L5).
 *
 * Cada verificação compara o observável de **HTTP** com uma expectativa escrita
 * antes da execução, e as contagens/ordens são conferidas por **SQL
 * independente** (PDO próprio, sem Eloquent, sem `forCompany`, sem presenter) —
 * a conferência não herda o erro do caminho que está sendo validado.
 *
 * Nada aqui altera o produto: as únicas escritas são as fixtures descartáveis
 * criadas por `fixtures.php` e removidas por `cleanup.php`.
 */

declare(strict_types=1);

$base = 'http://127.0.0.1:8099';

$manifest = json_decode(
    (string) file_get_contents('/opt/out/manifest.json'),
    true,
    512,
    JSON_THROW_ON_ERROR
);

require __DIR__ . '/bootstrap.php';

/**
 * @param  array<string, mixed>|null  $payload
 * @return array{status: int, json: mixed, raw: string}
 */
function qa_request(string $method, string $path, ?string $token = null, ?array $payload = null): array
{
    global $base;

    $headers = "Accept: application/json\r\n";

    if ($token !== null) {
        $headers .= 'Authorization: Bearer ' . $token . "\r\n";
    }

    $content = '';

    if ($payload !== null) {
        $content = json_encode($payload, JSON_THROW_ON_ERROR);
        $headers .= "Content-Type: application/json\r\n";
    }

    $context = stream_context_create([
        'http' => [
            'method' => $method,
            'header' => $headers,
            'content' => $content,
            'ignore_errors' => true,
            'timeout' => 60,
        ],
    ]);

    $raw = @file_get_contents($base . $path, false, $context);
    $status = 0;

    foreach ($http_response_header ?? [] as $line) {
        if (preg_match('#^HTTP/\S+\s+(\d{3})#', $line, $matches) === 1) {
            $status = (int) $matches[1];
        }
    }

    return [
        'status' => $status,
        'json' => json_decode((string) $raw, true),
        'raw' => (string) $raw,
    ];
}

/**
 * @param  array<string, mixed>  $actor
 * @return array{status: int, token: ?string, raw: string}
 */
function qa_login(array $actor, int $companyId, string $password): array
{
    $response = qa_request('POST', '/api/v1/auth/login', null, [
        'email' => $actor['email'],
        'password' => $password,
        'company_id' => $companyId,
    ]);

    $token = $response['json']['data']['token'] ?? null;

    return ['status' => $response['status'], 'token' => is_string($token) ? $token : null, 'raw' => $response['raw']];
}

final class QA
{
    /** @var list<array<string, mixed>> */
    public array $scenarios = [];

    private int $index = -1;

    public int $checks = 0;

    public int $failures = 0;

    public function scenario(string $id, string $name, string $requirement): void
    {
        $this->scenarios[] = [
            'id' => $id,
            'name' => $name,
            'requirement' => $requirement,
            'checks' => [],
        ];

        $this->index = count($this->scenarios) - 1;
    }

    /**
     * Comparação **estrita** por JSON canônico: `5` não é `"5"` e a ordem dos
     * elementos de uma lista importa (a ordenação da listagem é contrato).
     *
     * @param  mixed  $expected
     * @param  mixed  $actual
     */
    public function check(string $id, string $desc, $expected, $actual): bool
    {
        $pass = json_encode($expected) === json_encode($actual);

        $this->push($id, $desc, $expected, $actual, $pass);

        return $pass;
    }

    public function truthy(string $id, string $desc, $actual, bool $expected = true): bool
    {
        $pass = ((bool) $actual) === $expected;

        $this->push($id, $desc, $expected, (bool) $actual, $pass);

        return $pass;
    }

    /**
     * @param  array<string, mixed>  $response
     */
    public function status(string $id, string $desc, int $expected, array $response): bool
    {
        return $this->check($id, $desc . ' — status HTTP', $expected, $response['status']);
    }

    public function info(string $id, string $desc, $value): void
    {
        $this->push($id, $desc, '(observado)', $value, true);
    }

    /**
     * @param  mixed  $expected
     * @param  mixed  $actual
     */
    private function push(string $id, string $desc, $expected, $actual, bool $pass): void
    {
        $this->checks++;

        if (! $pass) {
            $this->failures++;
        }

        $this->scenarios[$this->index]['checks'][] = [
            'check' => $id,
            'desc' => $desc,
            'expected' => $expected,
            'actual' => $actual,
            'pass' => $pass,
        ];

        fwrite(STDOUT, sprintf(
            "[%s] %-6s %-46s esperado=%s observado=%s\n",
            $pass ? 'OK' : 'FALHA',
            $id,
            $desc,
            substr((string) json_encode($expected, JSON_UNESCAPED_UNICODE), 0, 220),
            substr((string) json_encode($actual, JSON_UNESCAPED_UNICODE), 0, 220)
        ));
    }

    /**
     * @return array<string, mixed>
     */
    public function summary(): array
    {
        return [
            'checks' => $this->checks,
            'failures' => $this->failures,
            'scenarios' => $this->scenarios,
        ];
    }
}

/**
 * @param  array<string, mixed>  $json
 * @return list<int>
 */
function qa_ids(array $json): array
{
    return array_values(array_map(
        static fn (array $row): int => (int) $row['id'],
        $json['data'] ?? []
    ));
}

/**
 * Ids segundo o **banco**, na mesma ordenação que `paginate` declara
 * (`created_at desc, id desc`) — a expectativa da ordem não vem da API.
 *
 * @param  array<string, mixed>  $filters
 * @return list<int>
 */
function qa_sql_ids(int $companyId, array $filters = [], ?int $limit = null, int $offset = 0): array
{
    $sql = 'SELECT id FROM quote_item_configurations WHERE company_id = ?';
    $bindings = [$companyId];

    if (isset($filters['catalog_item_id'])) {
        $sql .= ' AND catalog_item_id = ?';
        $bindings[] = $filters['catalog_item_id'];
    }

    if (isset($filters['status'])) {
        $sql .= ' AND status = ?';
        $bindings[] = $filters['status'];
    }

    $sql .= ' ORDER BY created_at DESC, id DESC';

    if ($limit !== null) {
        $sql .= ' LIMIT ' . $limit . ' OFFSET ' . $offset;
    }

    return array_values(array_map(
        static fn (array $row): int => (int) $row['id'],
        func02_sql($sql, $bindings)
    ));
}

/**
 * @param  array<string, mixed>  $filters
 */
function qa_sql_count(int $companyId, array $filters = []): int
{
    $sql = 'SELECT COUNT(*) AS total FROM quote_item_configurations WHERE company_id = ?';
    $bindings = [$companyId];

    if (isset($filters['catalog_item_id'])) {
        $sql .= ' AND catalog_item_id = ?';
        $bindings[] = $filters['catalog_item_id'];
    }

    if (isset($filters['status'])) {
        $sql .= ' AND status = ?';
        $bindings[] = $filters['status'];
    }

    return (int) (func02_sql($sql, $bindings)[0]['total'] ?? 0);
}

// ---------------------------------------------------------------- atores

$qa = new QA();
$password = (string) $manifest['password'];
$companyA = (int) $manifest['companies']['a'];
$companyB = (int) $manifest['companies']['b'];
$items = $manifest['items'];
$attributes = $manifest['attributes'];
$options = $manifest['options'];

$loginAdminA = qa_login($manifest['actors']['admin_a'], $companyA, $password);
$loginViewA = qa_login($manifest['actors']['view_a'], $companyA, $password);
$loginNoneA = qa_login($manifest['actors']['none_a'], $companyA, $password);
$loginAdminB = qa_login($manifest['actors']['admin_b'], $companyB, $password);

$qa->scenario('L0', 'Pré-condição de transporte: login real dos quatro atores', 'FUNC-02 §4 — só há validação se a autenticação funciona');

foreach (['admin_a' => $loginAdminA, 'view_a' => $loginViewA, 'none_a' => $loginNoneA, 'admin_b' => $loginAdminB] as $actor => $login) {
    $qa->status('L0-' . $actor, 'login ' . $actor, 200, $login);
    $qa->truthy('L0-' . $actor . '-t', 'login ' . $actor . ' devolve token', $login['token'] !== null);
}

$tokenA = (string) $loginAdminA['token'];
$tokenViewA = (string) $loginViewA['token'];
$tokenNoneA = (string) $loginNoneA['token'];
$tokenB = (string) $loginAdminB['token'];

// ---------------------------------------------------------------- massa HTTP

$qa->scenario('S', 'Massa de trabalho criada pelo endpoint oficial (POST)', 'FUNC-02 §4 — a listagem é provada sobre linhas reais, não injetadas');

$creations = [
    'a1_fosco' => [$tokenA, [
        'catalog_item_id' => $items['a1'],
        'width_m' => '0.4',
        'height_m' => '0.6',
        'choices' => [['catalog_item_attribute_id' => $attributes['a1'], 'option_id' => $options['a1_fosco']]],
    ]],
    'a1_brilhante' => [$tokenA, [
        'catalog_item_id' => $items['a1'],
        'width_m' => '1.5',
        'height_m' => '2',
        'choices' => [['catalog_item_attribute_id' => $attributes['a1'], 'option_id' => $options['a1_brilhante']]],
    ]],
    'a2_mate' => [$tokenA, [
        'catalog_item_id' => $items['a2'],
        'width_m' => '0.25',
        'height_m' => '0.25',
        'choices' => [['catalog_item_attribute_id' => $attributes['a2'], 'option_id' => $options['a2_mate']]],
    ]],
    'b1_lisa' => [$tokenB, [
        'catalog_item_id' => $items['b1'],
        'width_m' => '0.8',
        'height_m' => '0.8',
        'choices' => [['catalog_item_attribute_id' => $attributes['b1'], 'option_id' => $options['b1_lisa']]],
    ]],
];

$createdIds = [];
$createdArea = [];
$pinnedVersion = [];

foreach ($creations as $key => [$token, $payload]) {
    $response = qa_request('POST', '/api/v1/commercial/configurations', $token, $payload);

    $qa->status('S-' . $key, 'POST /commercial/configurations ' . $key, 201, $response);

    $id = (int) ($response['json']['data']['id'] ?? 0);
    $createdIds[$key] = $id;
    $createdArea[$key] = $response['json']['data']['area_m2'] ?? null;
    $pinnedVersion[$key] = $response['json']['data']['technical_sheet']['version_id'] ?? null;

    $qa->info('S-' . $key . '-id', 'id criado para ' . $key, $id);
}

$qa->info('S-ids', 'ids criados por HTTP', $createdIds);
$qa->info('S-preseeded', 'linhas criadas direto no banco (ready/archived)', $manifest['preseeded']);

// Bases de expectativa, todas lidas do banco.
$expectedA = qa_sql_ids($companyA);
$expectedB = qa_sql_ids($companyB);

$qa->check('S-total-a', 'linhas da empresa A no banco', 5, count($expectedA));
$qa->check('S-total-b', 'linhas da empresa B no banco', 1, count($expectedB));
$qa->truthy('S-disjunto', 'ids de A e B são disjuntos', array_intersect($expectedA, $expectedB) === []);

/**
 * Fotografia do estado das tabelas que a listagem **não** pode alterar.
 *
 * @return array<string, mixed>
 */
function qa_snapshot(): array
{
    return [
        'configurations' => (int) func02_sql('SELECT COUNT(*) AS c FROM quote_item_configurations')[0]['c'],
        'max_updated_at' => (string) (func02_sql('SELECT MAX(updated_at) AS m FROM quote_item_configurations')[0]['m'] ?? ''),
        'sum_width' => (string) (func02_sql('SELECT COALESCE(SUM(width_m), 0) AS s FROM quote_item_configurations')[0]['s'] ?? ''),
        'audit_log' => (int) func02_sql('SELECT COUNT(*) AS c FROM audit_log')[0]['c'],
        'choices' => (int) func02_sql('SELECT COUNT(*) AS c FROM quote_item_configuration_choices')[0]['c'],
    ];
}

$snapshotBefore = qa_snapshot();
$qa->info('S-snapshot', 'estado antes das leituras', $snapshotBefore);


// ---------------------------------------------------------------- L1

$qa->scenario('L1', 'Listagem: contrato, conteúdo e ordenação', 'FUNC-02 §3 L1 — GET /commercial/configurations devolve a página da empresa do token, com o contrato de §5.3');

$l1 = qa_request('GET', '/api/v1/commercial/configurations', $tokenA);
$l1Json = is_array($l1['json']) ? $l1['json'] : [];

$qa->status('L1-01', 'GET listagem como admin da empresa A', 200, $l1);
$qa->check('L1-02', 'envelope com exatamente data e meta', ['data', 'meta'], array_keys($l1Json));
$qa->check('L1-03', 'data é lista', 'list', array_is_list($l1Json['data'] ?? null) ? 'list' : 'other');
$qa->check('L1-04', 'quantidade de itens da página', 5, count($l1Json['data'] ?? []));
$qa->check('L1-05', 'ids e ordem iguais ao banco (created_at desc, id desc)', $expectedA, qa_ids($l1Json));
$qa->check('L1-06', 'meta completo', [
    'current_page' => 1,
    'per_page' => 15,
    'total' => 5,
    'last_page' => 1,
    'from' => 1,
    'to' => 5,
], $l1Json['meta'] ?? null);

$contractKeys = ['archived_at', 'area_m2', 'catalog_item', 'choices', 'created_at', 'height_m', 'id', 'linked_to_quote_item', 'status', 'technical_sheet', 'updated_at', 'width_m'];
$firstKeys = array_keys($l1Json['data'][0] ?? []);
sort($firstKeys);

$qa->check('L1-07', 'campos de cada item (contrato §5.3)', $contractKeys, $firstKeys);
$qa->check('L1-08', 'nenhum campo interno vaza (company_id/created_by/updated_by/versão crua)', [], array_values(array_intersect(
    ['company_id', 'created_by', 'updated_by', 'technical_sheet_version_id', 'deleted_at'],
    $firstKeys
)));

$byId = [];

foreach ($l1Json['data'] ?? [] as $row) {
    $byId[(int) $row['id']] = $row;
}

// `area_m2` é aritmética declarada: conferida contra bcmath, não contra a API.
$areaExpectations = [
    $createdIds['a1_fosco'] => ['width' => '0.4', 'height' => '0.6'],
    $createdIds['a1_brilhante'] => ['width' => '1.5', 'height' => '2'],
    $createdIds['a2_mate'] => ['width' => '0.25', 'height' => '0.25'],
    (int) $manifest['preseeded']['ready'] => ['width' => '0.5', 'height' => '0.7'],
    (int) $manifest['preseeded']['archived'] => ['width' => '0.3', 'height' => '0.4'],
];

foreach ($areaExpectations as $id => $measures) {
    $expectedArea = bcdiv(bcadd(bcmul($measures['width'], $measures['height'], 8), '0.00005', 8), '1', 4);

    $qa->check('L1-09-' . $id, 'area_m2 da configuração ' . $id, $expectedArea, $byId[$id]['area_m2'] ?? null);
    $qa->check('L1-10-' . $id, 'width_m/height_m como string decimal de 4 casas — ' . $id, [
        number_format((float) $measures['width'], 4, '.', ''),
        number_format((float) $measures['height'], 4, '.', ''),
    ], [$byId[$id]['width_m'] ?? null, $byId[$id]['height_m'] ?? null]);
}

$rowFosco = $byId[$createdIds['a1_fosco']] ?? [];
$valueType = (string) (func02_sql('SELECT value_type FROM catalog_item_attributes WHERE id = ?', [$attributes['a1']])[0]['value_type'] ?? '');

$qa->check('L1-11', 'catalog_item do item configurado', [
    'id' => $items['a1'],
    'code' => 'FUNC02-A1',
    'name' => 'Placa FUNC02-A1',
    'unit' => (string) func02_sql('SELECT unit FROM catalog_items WHERE id = ?', [$items['a1']])[0]['unit'],
    'unit_label' => $rowFosco['catalog_item']['unit_label'] ?? null,
    'status' => 'active',
], $rowFosco['catalog_item'] ?? null);

$qa->check('L1-12', 'escolha serializada com atributo, opção e valor', [
    'id' => $rowFosco['choices'][0]['id'] ?? null,
    'catalog_item_attribute_id' => $attributes['a1'],
    'attribute' => 'Acabamento',
    'value_type' => $valueType,
    'value_type_label' => $rowFosco['choices'][0]['value_type_label'] ?? null,
    'option_id' => $options['a1_fosco'],
    'option' => 'Fosco',
    'value' => 'Fosco',
], $rowFosco['choices'][0] ?? null);

$qa->check('L1-13', 'versão pinada exposta com estado ativo (não a última versão)', [
    'id' => $manifest['sheets']['a1']['sheet_id'],
    'code' => 'FT-FUNC02-A1',
    'name' => 'Ficha FT-FUNC02-A1',
    'version_id' => $manifest['sheets']['a1']['version_id'],
    'version' => 1,
    'version_label' => 'v1',
    'version_status' => 'active',
    'base_quantity' => '1000.0000',
    'base_unit' => 'thousand',
], $rowFosco['technical_sheet'] ?? null);

$qa->check('L1-14', 'rascunho v2 nunca é pinado', false, in_array(
    $manifest['sheets']['a1']['draft_version_id'],
    array_column(array_column($l1Json['data'] ?? [], 'technical_sheet'), 'version_id'),
    true
));


// ---------------------------------------------------------------- L2

$qa->scenario('L2', 'Paginação: tamanho, limites e páginas vazias', 'FUNC-02 §3 L2 — per_page entre 1 e 100, page >= 1, meta coerente e paginação sem sobreposição nem lacuna');

$p1 = qa_request('GET', '/api/v1/commercial/configurations?per_page=2', $tokenA);
$qa->status('L2-01', 'per_page=2 página 1', 200, $p1);
$qa->check('L2-02', 'página 1 com 2 itens', 2, count($p1['json']['data'] ?? []));
$qa->check('L2-03', 'meta da página 1', [
    'current_page' => 1,
    'per_page' => 2,
    'total' => 5,
    'last_page' => 3,
    'from' => 1,
    'to' => 2,
], $p1['json']['meta'] ?? null);
$qa->check('L2-04', 'ids da página 1 conferem com o banco', qa_sql_ids($companyA, [], 2, 0), qa_ids($p1['json'] ?? []));

$p2 = qa_request('GET', '/api/v1/commercial/configurations?per_page=2&page=2', $tokenA);
$qa->check('L2-05', 'ids da página 2 conferem com o banco', qa_sql_ids($companyA, [], 2, 2), qa_ids($p2['json'] ?? []));
$qa->check('L2-06', 'meta da página 2', [
    'current_page' => 2,
    'per_page' => 2,
    'total' => 5,
    'last_page' => 3,
    'from' => 3,
    'to' => 4,
], $p2['json']['meta'] ?? null);

$p3 = qa_request('GET', '/api/v1/commercial/configurations?per_page=2&page=3', $tokenA);
$qa->check('L2-07', 'ids da página 3 conferem com o banco', qa_sql_ids($companyA, [], 2, 4), qa_ids($p3['json'] ?? []));
$qa->check('L2-08', 'meta da página 3 (última parcial)', [
    'current_page' => 3,
    'per_page' => 2,
    'total' => 5,
    'last_page' => 3,
    'from' => 5,
    'to' => 5,
], $p3['json']['meta'] ?? null);

$p4 = qa_request('GET', '/api/v1/commercial/configurations?per_page=2&page=4', $tokenA);
$qa->status('L2-09', 'page=4 além da última (per_page=2)', 200, $p4);
$qa->check('L2-10', 'página além do fim devolve lista vazia', [], $p4['json']['data'] ?? null);
$qa->check('L2-11', 'meta da página vazia mantém total e anula from/to', [
    'current_page' => 4,
    'per_page' => 2,
    'total' => 5,
    'last_page' => 3,
    'from' => null,
    'to' => null,
], $p4['json']['meta'] ?? null);

$pages = array_merge(qa_ids($p1['json'] ?? []), qa_ids($p2['json'] ?? []), qa_ids($p3['json'] ?? []));
$qa->check('L2-12', 'as três páginas cobrem exatamente as 5 linhas, sem repetição', $expectedA, $pages);

$pMax = qa_request('GET', '/api/v1/commercial/configurations?per_page=100', $tokenA);
$qa->status('L2-13', 'per_page=100 (teto aceito)', 200, $pMax);
$qa->check('L2-14', 'per_page do teto respeitado', 100, $pMax['json']['meta']['per_page'] ?? null);

$p101 = qa_request('GET', '/api/v1/commercial/configurations?per_page=101', $tokenA);
$qa->status('L2-15', 'per_page=101 (acima do teto)', 422, $p101);
$qa->check('L2-16', 'erro nomeia o campo per_page', true, isset($p101['json']['errors']['per_page']));

$pZero = qa_request('GET', '/api/v1/commercial/configurations?per_page=0', $tokenA);
$qa->status('L2-17', 'per_page=0', 422, $pZero);
$qa->check('L2-18', 'erro nomeia o campo per_page', true, isset($pZero['json']['errors']['per_page']));

$pPageZero = qa_request('GET', '/api/v1/commercial/configurations?page=0', $tokenA);
$qa->status('L2-19', 'page=0', 422, $pPageZero);
$qa->check('L2-20', 'erro nomeia o campo page', true, isset($pPageZero['json']['errors']['page']));

$pText = qa_request('GET', '/api/v1/commercial/configurations?per_page=abc', $tokenA);
$qa->status('L2-21', 'per_page não numérico', 422, $pText);
$qa->check('L2-22', 'erro nomeia o campo per_page', true, isset($pText['json']['errors']['per_page']));

$pDefault = qa_request('GET', '/api/v1/commercial/configurations?page=1', $tokenA);
$qa->check('L2-23', 'per_page omitido usa o padrão 15', 15, $pDefault['json']['meta']['per_page'] ?? null);


// ---------------------------------------------------------------- L3

$qa->scenario('L3', 'Filtros: catalog_item_id, status, combinação e inválidos', 'FUNC-02 §3 L3 — os dois filtros do contrato recortam a página, combinam entre si e recusam valor fora do domínio');

$fItem1 = qa_request('GET', '/api/v1/commercial/configurations?catalog_item_id=' . $items['a1'], $tokenA);
$qa->status('L3-01', 'filtro catalog_item_id=A1', 200, $fItem1);
$qa->check('L3-02', 'total do filtro catalog_item_id=A1', qa_sql_count($companyA, ['catalog_item_id' => $items['a1']]), $fItem1['json']['meta']['total'] ?? null);
$qa->check('L3-03', 'ids do filtro catalog_item_id=A1', qa_sql_ids($companyA, ['catalog_item_id' => $items['a1']]), qa_ids($fItem1['json'] ?? []));
$qa->check('L3-04', 'todos os itens da página são do item filtrado', [$items['a1']], array_values(array_unique(array_map(
    static fn (array $row): int => (int) $row['catalog_item']['id'],
    $fItem1['json']['data'] ?? []
))));

$fItem2 = qa_request('GET', '/api/v1/commercial/configurations?catalog_item_id=' . $items['a2'], $tokenA);
$qa->check('L3-05', 'total do filtro catalog_item_id=A2', 1, $fItem2['json']['meta']['total'] ?? null);
$qa->check('L3-06', 'ids do filtro catalog_item_id=A2', [qa_sql_ids($companyA, ['catalog_item_id' => $items['a2']])[0]], qa_ids($fItem2['json'] ?? []));

foreach (['draft', 'ready', 'archived'] as $status) {
    $response = qa_request('GET', '/api/v1/commercial/configurations?status=' . $status, $tokenA);

    $qa->status('L3-07-' . $status, 'filtro status=' . $status, 200, $response);
    $qa->check('L3-08-' . $status, 'total do filtro status=' . $status, qa_sql_count($companyA, ['status' => $status]), $response['json']['meta']['total'] ?? null);
    $qa->check('L3-09-' . $status, 'ids do filtro status=' . $status, qa_sql_ids($companyA, ['status' => $status]), qa_ids($response['json'] ?? []));
    $qa->check('L3-10-' . $status, 'nenhuma linha com outra situação', [$status], array_values(array_unique(array_map(
        static fn (array $row): string => (string) $row['status'],
        $response['json']['data'] ?? []
    ))));
}

$fArchived = qa_request('GET', '/api/v1/commercial/configurations?status=archived', $tokenA);
$archivedRow = $fArchived['json']['data'][0] ?? [];
$qa->check('L3-11', 'linha arquivada expõe archived_at preenchido', true, ($archivedRow['archived_at'] ?? null) !== null);
$qa->check('L3-12', 'arquivada não está vinculada a orçamento', false, $archivedRow['linked_to_quote_item'] ?? null);

$fCombo = qa_request('GET', '/api/v1/commercial/configurations?catalog_item_id=' . $items['a1'] . '&status=draft', $tokenA);
$qa->check('L3-13', 'combinação item × situação (A1 + draft)', qa_sql_count($companyA, ['catalog_item_id' => $items['a1'], 'status' => 'draft']), $fCombo['json']['meta']['total'] ?? null);
$qa->check('L3-14', 'ids da combinação A1 + draft', qa_sql_ids($companyA, ['catalog_item_id' => $items['a1'], 'status' => 'draft']), qa_ids($fCombo['json'] ?? []));

$fEmptyCombo = qa_request('GET', '/api/v1/commercial/configurations?catalog_item_id=' . $items['a2'] . '&status=ready', $tokenA);
$qa->status('L3-15', 'combinação sem resultado (A2 + ready)', 200, $fEmptyCombo);
$qa->check('L3-16', 'combinação sem resultado devolve lista vazia e total 0', [[], 0], [$fEmptyCombo['json']['data'] ?? null, $fEmptyCombo['json']['meta']['total'] ?? null]);

$fUpper = qa_request('GET', '/api/v1/commercial/configurations?status=DRAFT', $tokenA);
$qa->status('L3-17', 'status em maiúsculas (DRAFT)', 200, $fUpper);
$qa->check('L3-18', 'status normalizado para minúsculas antes do filtro', 3, $fUpper['json']['meta']['total'] ?? null);

$fSpaced = qa_request('GET', '/api/v1/commercial/configurations?status=%20draft%20', $tokenA);
$qa->check('L3-19', 'status com espaços é aparado', 3, $fSpaced['json']['meta']['total'] ?? null);

$fInvalid = qa_request('GET', '/api/v1/commercial/configurations?status=cancelado', $tokenA);
$qa->status('L3-20', 'status fora do domínio', 422, $fInvalid);
$qa->check('L3-21', 'erro nomeia o campo status', true, isset($fInvalid['json']['errors']['status']));

$fNotInt = qa_request('GET', '/api/v1/commercial/configurations?catalog_item_id=abc', $tokenA);
$qa->status('L3-22', 'catalog_item_id não numérico', 422, $fNotInt);
$qa->check('L3-23', 'erro nomeia o campo catalog_item_id', true, isset($fNotInt['json']['errors']['catalog_item_id']));

$fZeroItem = qa_request('GET', '/api/v1/commercial/configurations?catalog_item_id=0', $tokenA);
$qa->status('L3-24', 'catalog_item_id=0', 422, $fZeroItem);
$qa->check('L3-25', 'erro nomeia o campo catalog_item_id', true, isset($fZeroItem['json']['errors']['catalog_item_id']));

$fForeignItem = qa_request('GET', '/api/v1/commercial/configurations?catalog_item_id=' . $items['b1'], $tokenA);
$qa->status('L3-26', 'filtro com item de outra empresa', 200, $fForeignItem);
$qa->check('L3-27', 'item alheio não revela linha alguma (lista vazia, total 0)', [[], 0], [$fForeignItem['json']['data'] ?? null, $fForeignItem['json']['meta']['total'] ?? null]);

$fMissingItem = qa_request('GET', '/api/v1/commercial/configurations?catalog_item_id=999999', $tokenA);
$qa->status('L3-28', 'filtro com item inexistente', 200, $fMissingItem);
$qa->check('L3-29', 'item inexistente também devolve lista vazia', [[], 0], [$fMissingItem['json']['data'] ?? null, $fMissingItem['json']['meta']['total'] ?? null]);


// ---------------------------------------------------------------- L4

$qa->scenario('L4', 'Isolamento multiempresa e company_id forjado', 'FUNC-02 §3 L4 — T-IS-02: a listagem só traz a empresa do token e `company_id` na query é ignorado');

$l4B = qa_request('GET', '/api/v1/commercial/configurations', $tokenB);
$qa->status('L4-01', 'listagem como admin da empresa B', 200, $l4B);
$qa->check('L4-02', 'empresa B vê apenas a própria linha', 1, count($l4B['json']['data'] ?? []));
$qa->check('L4-03', 'ids da empresa B iguais ao banco', $expectedB, qa_ids($l4B['json'] ?? []));
$qa->check('L4-04', 'nenhum id da empresa A aparece para B', [], array_values(array_intersect($expectedA, qa_ids($l4B['json'] ?? []))));
$qa->check('L4-05', 'total do meta é o de B', qa_sql_count($companyB), $l4B['json']['meta']['total'] ?? null);

$forgeA = qa_request('GET', '/api/v1/commercial/configurations?company_id=' . $companyA, $tokenB);
$qa->status('L4-06', 'B tenta forçar company_id de A', 200, $forgeA);
$qa->check('L4-07', 'company_id forjado não troca o escopo do token', $expectedB, qa_ids($forgeA['json'] ?? []));
$qa->check('L4-08', 'total continua o de B', 1, $forgeA['json']['meta']['total'] ?? null);
$qa->check('L4-09', 'nenhuma linha de A vaza pelo parâmetro', [], array_values(array_intersect($expectedA, qa_ids($forgeA['json'] ?? []))));

$forgeB = qa_request('GET', '/api/v1/commercial/configurations?company_id=' . $companyB, $tokenA);
$qa->status('L4-10', 'A tenta forçar company_id de B', 200, $forgeB);
$qa->check('L4-11', 'A continua vendo somente A', $expectedA, qa_ids($forgeB['json'] ?? []));
$qa->check('L4-12', 'nenhuma linha de B vaza para A', [], array_values(array_intersect($expectedB, qa_ids($forgeB['json'] ?? []))));

// Varredura de todas as páginas de B: nenhum id de A pode aparecer em qualquer
// página — o isolamento não depende de o registro estar na primeira página.
$allB = [];
$page = 1;

do {
    $response = qa_request('GET', '/api/v1/commercial/configurations?per_page=1&page=' . $page, $tokenB);
    $allB = array_merge($allB, qa_ids($response['json'] ?? []));
    $lastPage = (int) ($response['json']['meta']['last_page'] ?? 1);
    $page++;
} while ($page <= $lastPage && $page <= 10);

$qa->check('L4-13', 'varredura completa de B não traz id de A', [], array_values(array_intersect($expectedA, $allB)));

// Controle cruzado: o detalhe da configuração de A, pedido por B, é
// indistinguível de inexistente (404) — o mesmo limite que a listagem respeita.
$showForeign = qa_request('GET', '/api/v1/commercial/configurations/' . $createdIds['a1_fosco'], $tokenB);
$qa->status('L4-14', 'B pede o detalhe de uma configuração de A', 404, $showForeign);

$showOwn = qa_request('GET', '/api/v1/commercial/configurations/' . $createdIds['a1_fosco'], $tokenA);
$qa->status('L4-15', 'A pede o próprio detalhe (controle)', 200, $showOwn);
$qa->check('L4-16', 'detalhe do dono devolve a mesma linha da listagem', $createdIds['a1_fosco'], (int) ($showOwn['json']['data']['id'] ?? 0));

// ---------------------------------------------------------------- L5

$qa->scenario('L5', 'Autorização: 401 sem token, 403 sem permissão, 200 com view', 'FUNC-02 §3 L5 — middleware module.permission:commercial.configurations,view');

$noToken = qa_request('GET', '/api/v1/commercial/configurations');
$qa->status('L5-01', 'sem cabeçalho de autenticação', 401, $noToken);

$garbage = qa_request('GET', '/api/v1/commercial/configurations', 'token-invalido-func02');
$qa->status('L5-02', 'token inválido', 401, $garbage);

$viewOnly = qa_request('GET', '/api/v1/commercial/configurations', $tokenViewA);
$qa->status('L5-03', 'perfil somente leitura (view)', 200, $viewOnly);
$qa->check('L5-04', 'leitura vê o mesmo conjunto do admin', $expectedA, qa_ids($viewOnly['json'] ?? []));

$noPermission = qa_request('GET', '/api/v1/commercial/configurations', $tokenNoneA);
$qa->status('L5-05', 'perfil sem a funcionalidade', 403, $noPermission);

$noPermissionForge = qa_request('GET', '/api/v1/commercial/configurations?company_id=' . $companyA, $tokenNoneA);
$qa->status('L5-06', 'sem permissão mesmo forçando company_id', 403, $noPermissionForge);

$qa->check('L5-07', 'erro 403 do middleware não devolve dados', false, isset($noPermission['json']['data']));

// ---------------------------------------------------------------- não-escrita

$qa->scenario('R', 'Regressão: a leitura não escreve', 'FUNC-02 §3 R1 — GET não altera estado nem gera auditoria');

$snapshotAfter = qa_snapshot();

$qa->check('R-01', 'nenhuma linha de configuração foi criada ou removida', $snapshotBefore['configurations'], $snapshotAfter['configurations']);
$qa->check('R-02', 'nenhum updated_at foi tocado', $snapshotBefore['max_updated_at'], $snapshotAfter['max_updated_at']);
$qa->check('R-03', 'nenhuma medida foi alterada (soma das larguras)', $snapshotBefore['sum_width'], $snapshotAfter['sum_width']);
$qa->check('R-04', 'nenhuma escolha foi criada ou removida', $snapshotBefore['choices'], $snapshotAfter['choices']);
$qa->check('R-05', 'GET não gerou linha de auditoria', $snapshotBefore['audit_log'], $snapshotAfter['audit_log']);
$qa->info('R-snapshot', 'estado após as leituras', $snapshotAfter);

// ---------------------------------------------------------------- saída

$summary = $qa->summary();
$summary['generated_at'] = now()->toIso8601String();
$summary['manifest'] = $manifest;
$summary['created_ids'] = $createdIds;

file_put_contents(
    '/opt/out/qa-report.json',
    json_encode($summary, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n"
);

fwrite(STDOUT, sprintf(
    "\n[qa] verificacoes=%d falhas=%d cenario_falho=%s\n",
    $summary['checks'],
    $summary['failures'],
    $summary['failures'] === 0 ? 'nao' : 'sim'
));

exit($summary['failures'] === 0 ? 0 : 7);

