<?php

/**
 * SPEC GRAF-COM-B1-FUNC-01 — roteiro de validação funcional (C1…C7).
 *
 * Cada verificação compara o **observável de HTTP/DB** com uma expectativa
 * escrita antes da execução (§6 da SPEC de validação). Nada aqui altera o
 * produto: o único artefato gravado é `qa-report.json` em `/opt/out`.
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

final class QA
{
    /** @var list<array<string, mixed>> */
    public array $scenarios = [];

    private int $index = -1;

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
     * @param  mixed  $expected
     * @param  mixed  $actual
     */
    public function check(string $id, string $desc, $expected, $actual): bool
    {
        $pass = $this->normalize($expected) === $this->normalize($actual);

        $this->push($id, $desc, $expected, $actual, $pass);

        return $pass;
    }

    public function truthy(string $id, string $desc, $actual, bool $expected = true): bool
    {
        $pass = ((bool) $actual) === $expected;
        $this->push($id, $desc, $expected, (bool) $actual, $pass);

        return $pass;
    }

    public function info(string $id, string $desc, $value): void
    {
        $this->push($id, $desc, '(observado)', $value, true);
    }

    /**
     * @param  array<string, mixed>  $response
     */
    public function status(string $id, string $desc, int $expected, array $response): bool
    {
        $this->check($id, $desc . ' — status HTTP', $expected, $response['status']);

        return $response['status'] === $expected;
    }

    /**
     * @return mixed
     */
    private function normalize($value)
    {
        if (is_bool($value)) {
            return $value;
        }

        if (is_int($value) || is_float($value)) {
            return is_int($value) ? (string) $value : rtrim(rtrim(sprintf('%.10F', $value), '0'), '.');
        }

        if (is_string($value)) {
            return $value;
        }

        if (is_array($value)) {
            ksort($value);

            return array_map(fn ($item) => $this->normalize($item), $value);
        }

        return $value;
    }

    private function push(string $id, string $desc, $expected, $actual, bool $pass): void
    {
        $this->scenarios[$this->index]['checks'][] = [
            'id' => $id,
            'desc' => $desc,
            'expected' => $expected,
            'actual' => $actual,
            'pass' => $pass,
        ];
    }

    public function compareStatus(): string
    {
        $total = 0;
        $failed = 0;

        foreach ($this->scenarios as $scenario) {
            foreach ($scenario['checks'] as $check) {
                $total++;
                $failed += $check['pass'] ? 0 : 1;
            }
        }

        return sprintf('%d checks, %d failed', $total, $failed);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        $total = 0;
        $failed = 0;

        foreach ($this->scenarios as $key => $scenario) {
            $errors = 0;

            foreach ($scenario['checks'] as $check) {
                $total++;
                $errors += $check['pass'] ? 0 : 1;
            }

            $failed += $errors;
            $this->scenarios[$key]['verdict'] = $errors === 0 ? 'PASS' : 'FAIL';
            $this->scenarios[$key]['failed_checks'] = $errors;
        }

        return [
            'generated_at' => now()->toIso8601String(),
            'totals' => ['checks' => $total, 'failed' => $failed],
            'scenarios' => $this->scenarios,
        ];
    }
}


/** @var list<array<string, mixed>> $trace */
$trace = [];

/**
 * Chamada HTTP real contra o servidor embutido do container.
 *
 * @param  array<string, mixed>|null  $payload
 * @return array{status: int, body: array<string, mixed>|null, raw: string}
 */
function qa_http(string $method, string $path, ?array $payload, ?string $token): array
{
    global $base, $trace;

    $ch = curl_init($base . $path);
    $headers = ['Accept: application/json'];

    if ($token !== null && $token !== '') {
        $headers[] = 'Authorization: Bearer ' . $token;
    }

    if ($payload !== null) {
        $headers[] = 'Content-Type: application/json';
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
    }

    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_TIMEOUT => 180,
        CURLOPT_HTTPHEADER => $headers,
    ]);

    $raw = (string) curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    $body = json_decode($raw, true);
    $body = is_array($body) ? $body : null;

    $logged = $body;

    // O token nunca vai para a evidência.
    if ($path === '/api/v1/auth/login' && is_array($logged['data'] ?? null)) {
        $logged['data']['token'] = '<redacted>';
    }

    // Nem a senha do ator (o login é o único payload com credencial).
    $loggedRequest = $payload;

    if (is_array($loggedRequest) && array_key_exists('password', $loggedRequest)) {
        $loggedRequest['password'] = '<redacted>';
    }

    $trace[] = [
        'method' => $method,
        'path' => $path,
        'request' => $loggedRequest,
        'status' => $status,
        'response' => $logged ?? mb_substr($raw, 0, 2000),
    ];

    return ['status' => $status, 'body' => $body, 'raw' => $raw];
}

function qa_login(string $email, int $companyId): string
{
    $res = qa_http('POST', '/api/v1/auth/login', [
        'email' => $email,
        'password' => 'Password#123',
        'company_id' => $companyId,
    ], null);

    if ($res['status'] !== 200) {
        fwrite(STDERR, "[login] {$email}: status {$res['status']} " . mb_substr($res['raw'], 0, 300) . "\n");

        return '';
    }

    return (string) ($res['body']['data']['token'] ?? '');
}

/**
 * Contadores e digests do estado de negócio — a prova de "prévia não grava".
 *
 * @return array<string, mixed>
 */
function qa_counters(): array
{
    return [
        'configurations' => \Illuminate\Support\Facades\DB::table('quote_item_configurations')->count(),
        'choices' => \Illuminate\Support\Facades\DB::table('quote_item_configuration_choices')->count(),
        'snapshots' => \Illuminate\Support\Facades\DB::table('quote_item_cost_snapshots')->count(),
        'audit' => \Illuminate\Support\Facades\DB::table('audit_log')->count(),
        'stage_materials' => \Illuminate\Support\Facades\DB::table('technical_sheet_stage_materials')->count(),
        'version_digest' => md5((string) json_encode(
            \Illuminate\Support\Facades\DB::table('technical_sheet_versions')
                ->orderBy('id')->get(['id', 'status', 'updated_at'])->all()
        )),
        'configuration_digest' => md5((string) json_encode(
            \Illuminate\Support\Facades\DB::table('quote_item_configurations')->orderBy('id')->get()->all()
        )),
    ];
}

/**
 * Configuração criada pelo caminho de produto (`POST` real).
 *
 * @param  array<string, mixed>  $payload
 * @return array{status: int, body: array<string, mixed>|null, raw: string}
 */
function qa_create_configuration(string $token, array $payload): array
{
    return qa_http('POST', '/api/v1/commercial/configurations', $payload, $token);
}

function qa_password(): string
{
    return 'Password#123';
}


// ------------------------------------------------------------ atores e sessão

$qa = new QA();

$tokenAdminA = qa_login($manifest['actors']['admin_a']['email'], $manifest['companies']['a']);
$tokenViewA = qa_login($manifest['actors']['view_a']['email'], $manifest['companies']['a']);
$tokenNoneA = qa_login($manifest['actors']['none_a']['email'], $manifest['companies']['a']);
$tokenAdminB = qa_login($manifest['actors']['admin_b']['email'], $manifest['companies']['b']);

foreach ([
    'admin_a' => $tokenAdminA,
    'view_a' => $tokenViewA,
    'none_a' => $tokenNoneA,
    'admin_b' => $tokenAdminB,
] as $actor => $token) {
    if (strlen($token) < 20) {
        fwrite(STDERR, "ABORT: sem token para {$actor} — a validação HTTP não pode continuar.\n");
        exit(8);
    }
}

$basePath = '/api/v1/commercial/configurations';

// ------------------------------------------------------------------ S1
// Autorização (F1/F2): a funcionalidade nasce com permissão própria
// (D-B1-07) e o middleware — não a tela — é quem barra.

$qa->scenario(
    'S1',
    'Sessão e autorização por funcionalidade (CB1-08, D-B1-07)',
    'Login real com contexto de empresa; /permissions espelha a concessão do perfil; '
    . 'view/create/update são barrados pelo middleware module.permission.'
);

$noToken = qa_http('GET', $basePath, null, null);
$qa->status('S1-01', 'GET /configurations sem token', 401, $noToken);

// `/permissions` também é protegida por `module.permission:...,view` (§5.2): quem
// não tem `view` recebe 403 aqui — a rota não vaza a matriz de um perfil negado.
foreach ([
    'admin_a' => ['token' => $tokenAdminA, 'http' => 200, 'view' => true, 'create' => true, 'update' => true],
    'view_a' => ['token' => $tokenViewA, 'http' => 200, 'view' => true, 'create' => false, 'update' => false],
    'none_a' => ['token' => $tokenNoneA, 'http' => 403, 'view' => null, 'create' => null, 'update' => null],
] as $actor => $expected) {
    $res = qa_http('GET', $basePath . '/permissions', null, $expected['token']);

    $qa->status('S1-' . $actor . '-http', "GET /permissions ({$actor})", $expected['http'], $res);

    if ($expected['http'] !== 200) {
        continue;
    }

    foreach (['view', 'create', 'update'] as $ability) {
        $qa->check(
            'S1-' . $actor . '-' . $ability,
            "capacidade {$ability} de {$actor}",
            $expected[$ability],
            $res['body']['data'][$ability] ?? null
        );
    }
}

$forbidden = [
    'S1-08' => ['desc' => 'POST /configurations sem create (view_a)', 'res' => qa_http('POST', $basePath, ['catalog_item_id' => (int) $manifest['items']['a']], $tokenViewA)],
    'S1-09' => ['desc' => 'GET /configurations sem view (none_a)', 'res' => qa_http('GET', $basePath, null, $tokenNoneA)],
    'S1-10' => ['desc' => 'POST /{id}/preview sem update (view_a)', 'res' => qa_http('POST', $basePath . '/999999999/preview', ['quantity' => '1000'], $tokenViewA)],
    'S1-11' => ['desc' => 'POST /{id}/copy sem create (none_a)', 'res' => qa_http('POST', $basePath . '/999999999/copy', null, $tokenNoneA)],
    'S1-12' => ['desc' => 'GET /options sem view (none_a)', 'res' => qa_http('GET', $basePath . '/options', null, $tokenNoneA)],
];

foreach ($forbidden as $id => $entry) {
    $qa->status($id, $entry['desc'], 403, $entry['res']);
}


// ------------------------------------------------------------------ S2
// Leitura do que pode ser configurado (CB1-08): só item com versão ativa.

$qa->scenario(
    'S2',
    'Listagem e opções de configuração (CB1-08)',
    'GET / devolve apenas configurações da empresa do token; GET /options lista itens '
    . 'com versão ativa, com atributos e opções, e exclui item sem ficha ativa.'
);

$indexEmpty = qa_http('GET', $basePath, null, $tokenAdminA);
$qa->status('S2-01', 'GET /configurations antes de criar', 200, $indexEmpty);
$qa->check('S2-02', 'meta.total antes de criar', 0, $indexEmpty['body']['meta']['total'] ?? null);
$qa->check('S2-03', 'data antes de criar', [], $indexEmpty['body']['data'] ?? null);

$options = qa_http('GET', $basePath . '/options', null, $tokenAdminA);
$qa->status('S2-04', 'GET /options', 200, $options);

$optionItems = $options['body']['data']['items'] ?? [];
$optionCodes = array_values(array_map(static fn (array $item): string => (string) $item['code'], $optionItems));

$qa->check('S2-05', 'itens configuráveis (sem o item sem ficha)', ['FUNC01-A', 'FUNC01-D', 'FUNC01-Z'], $optionCodes);

$optionA = $optionItems[0] ?? [];
$qa->check('S2-06', 'versões ativas do item A', 1, $optionA['active_versions_count'] ?? null);
$qa->check('S2-07', 'versão que o POST vai pinar', (int) $manifest['sheets']['a']['version_id'], $optionA['technical_sheet']['version_id'] ?? null);
$qa->check('S2-08', 'atributos do item A', 5, count($optionA['attributes'] ?? []));

$finishAttribute = collect($optionA['attributes'] ?? [])->firstWhere('name', 'Acabamento');
$qa->check(
    'S2-09',
    'opções do atributo Acabamento',
    ['Fosco', 'Brilhante'],
    array_values(array_map(static fn (array $option): string => (string) $option['value'], $finishAttribute['options'] ?? []))
);
$qa->check('S2-10', 'Acabamento é obrigatório', true, $finishAttribute['is_required'] ?? null);

// ------------------------------------------------------------------ S3
// Criação (CB1-09): o servidor pina a versão **ativa**, nunca a última, e as
// recusas de §8.2 saem com código nomeado.

$qa->scenario(
    'S3',
    'Criação da configuração e pin da versão ativa (CB1-09)',
    'POST /configurations cria em draft pinando a versão ativa da ficha (a v2 em '
    . 'rascunho não é eleita) e recusa item sem versão ativa (422), item de outra '
    . 'empresa (404) e escolha incoerente (422) com o código de §11.1.'
);

$payloadBase = [
    'catalog_item_id' => (int) $manifest['items']['a'],
    'width_m' => '0.9000',
    'height_m' => '0.5000',
    'choices' => [
        ['catalog_item_attribute_id' => (int) $manifest['attributes']['finish'], 'option_id' => (int) $manifest['options']['fosco']],
        ['catalog_item_attribute_id' => (int) $manifest['attributes']['note'], 'value_text' => 'FUNC-01 chapa fosca'],
        ['catalog_item_attribute_id' => (int) $manifest['attributes']['colors'], 'value_number' => '4'],
        ['catalog_item_attribute_id' => (int) $manifest['attributes']['varnish'], 'value_boolean' => true],
    ],
];

$created = qa_create_configuration($tokenAdminA, $payloadBase);
$qa->status('S3-01', 'POST /configurations', 201, $created);

$configFosco = $created['body']['data'] ?? [];
$configFoscoId = (int) ($configFosco['id'] ?? 0);

$qa->check('S3-02', 'situação inicial', 'draft', $configFosco['status'] ?? null);
$qa->check('S3-03', 'vínculo com orçamento', false, $configFosco['linked_to_quote_item'] ?? null);
$qa->check('S3-04', 'versão pinada (id)', (int) $manifest['sheets']['a']['version_id'], $configFosco['technical_sheet']['version_id'] ?? null);
$qa->truthy(
    'S3-05',
    'versão pinada difere do rascunho v2 (id ' . $manifest['sheets']['a']['draft_version_id'] . ')',
    ((int) ($configFosco['technical_sheet']['version_id'] ?? 0)) !== (int) $manifest['sheets']['a']['draft_version_id']
);
$qa->check('S3-06', 'número da versão pinada', 1, $configFosco['technical_sheet']['version'] ?? null);
$qa->check('S3-07', 'situação da versão pinada', 'active', $configFosco['technical_sheet']['version_status'] ?? null);
$qa->check('S3-08', 'item configurado', 'FUNC01-A', $configFosco['catalog_item']['code'] ?? null);
$qa->check('S3-09', 'área derivada (0,9 × 0,5)', '0.4500', $configFosco['area_m2'] ?? null);
$qa->check('S3-10', 'escolhas gravadas', 4, count($configFosco['choices'] ?? []));

$foscoChoice = collect($configFosco['choices'] ?? [])->firstWhere('catalog_item_attribute_id', (int) $manifest['attributes']['finish']);
$qa->check('S3-11', 'valor da escolha por opção', 'Fosco', $foscoChoice['value'] ?? null);

$row = \Illuminate\Support\Facades\DB::table('quote_item_configurations')->where('id', $configFoscoId)->first();
$qa->check('S3-12', 'DB: empresa da configuração', $manifest['companies']['a'], (int) ($row->company_id ?? 0));
$qa->check('S3-13', 'DB: versão pinada', (int) $manifest['sheets']['a']['version_id'], (int) ($row->technical_sheet_version_id ?? 0));
$qa->check('S3-14', 'DB: situação', 'draft', (string) ($row->status ?? ''));


// S3 — recusas de §8.2 (nenhuma delas pode gravar nada).

$withoutSheet = qa_create_configuration($tokenAdminA, [
    'catalog_item_id' => (int) $manifest['items']['nosheet'],
    'choices' => [],
]);
$qa->status('S3-15', 'POST item sem versão ativa', 422, $withoutSheet);
$qa->check('S3-16', 'código do item sem versão ativa', 'configuration.item_without_active_version', $withoutSheet['body']['code'] ?? null);

$foreignItem = qa_create_configuration($tokenAdminA, [
    'catalog_item_id' => (int) $manifest['items']['b'],
    'choices' => [],
]);
$qa->status('S3-17', 'POST item de outra empresa', 404, $foreignItem);
$qa->check('S3-18', 'código do item de outra empresa', 'configuration.item_not_found', $foreignItem['body']['code'] ?? null);

$missingRequired = qa_create_configuration($tokenAdminA, [
    'catalog_item_id' => (int) $manifest['items']['a'],
    'choices' => [
        ['catalog_item_attribute_id' => (int) $manifest['attributes']['note'], 'value_text' => 'sem acabamento'],
    ],
]);
$qa->status('S3-19', 'POST sem escolha obrigatória', 422, $missingRequired);
$qa->check('S3-20', 'código da escolha obrigatória ausente', 'configuration.required_choice_missing', $missingRequired['body']['code'] ?? null);

$foreignOption = qa_create_configuration($tokenAdminA, [
    'catalog_item_id' => (int) $manifest['items']['a'],
    'choices' => [
        // `Soft Touch` existe e é do **mesmo item**, mas pertence a `Laminação`
        // e não a `Acabamento`: é a opção estrangeira de verdade (§8.2 linha 4).
        ['catalog_item_attribute_id' => (int) $manifest['attributes']['finish'], 'option_id' => (int) $manifest['options']['soft_touch']],
    ],
]);
$qa->status('S3-21', 'POST com opção de outro atributo', 422, $foreignOption);
$qa->check('S3-22', 'código da opção estrangeira', 'configuration.choice_foreign_option', $foreignOption['body']['code'] ?? null);

$badMeasure = qa_create_configuration($tokenAdminA, [
    'catalog_item_id' => (int) $manifest['items']['a'],
    'width_m' => 'abc',
    'choices' => $payloadBase['choices'],
]);
$qa->status('S3-23', 'POST com medida inválida (camada 1)', 422, $badMeasure);
$qa->truthy('S3-24', 'erro aponta o campo width_m', isset($badMeasure['body']['errors']['width_m']));

$qa->check(
    'S3-25',
    'DB: nenhuma configuração extra depois das recusas',
    1,
    \Illuminate\Support\Facades\DB::table('quote_item_configurations')->count()
);


// ------------------------------------------------------------------ S4
// Leitura (CB1-10): detalhe com escolhas, medidas e versão pinada.

$qa->scenario(
    'S4',
    'Detalhe da configuração (CB1-10)',
    'GET /{id} devolve a configuração da empresa do token com escolhas, área '
    . 'derivada e a versão pinada; inexistente responde 404 configuration.not_found.'
);

$detail = qa_http('GET', $basePath . '/' . $configFoscoId, null, $tokenAdminA);
$qa->status('S4-01', 'GET /{id}', 200, $detail);
$qa->check('S4-02', 'id devolvido', $configFoscoId, (int) ($detail['body']['data']['id'] ?? 0));
$qa->check('S4-03', 'escolhas devolvidas', 4, count($detail['body']['data']['choices'] ?? []));
$qa->check('S4-04', 'área derivada', '0.4500', $detail['body']['data']['area_m2'] ?? null);
$qa->check('S4-05', 'versão pinada no detalhe', (int) $manifest['sheets']['a']['version_id'], $detail['body']['data']['technical_sheet']['version_id'] ?? null);
$qa->check('S4-06', 'largura devolvida', '0.9000', $detail['body']['data']['width_m'] ?? null);
$qa->check('S4-07', 'altura devolvida', '0.5000', $detail['body']['data']['height_m'] ?? null);

$missing = qa_http('GET', $basePath . '/999999999', null, $tokenAdminA);
$qa->status('S4-08', 'GET /{id} inexistente', 404, $missing);
$qa->check('S4-09', 'código da configuração inexistente', 'configuration.not_found', $missing['body']['code'] ?? null);

// ------------------------------------------------------------------ S5
// Alteração (CB1-11): `choices` é substituição integral; item e versão pinada
// não são do cliente.

$qa->scenario(
    'S5',
    'Alteração do rascunho (CB1-11)',
    'PUT /{id} substitui as escolhas por inteiro e mantém item e versão pinada, '
    . 'mesmo que o payload tente enviá-los; escolha incoerente responde 422 com código.'
);

$updated = qa_http('PUT', $basePath . '/' . $configFoscoId, [
    'catalog_item_id' => (int) $manifest['items']['b'],
    'technical_sheet_version_id' => (int) $manifest['sheets']['a']['draft_version_id'],
    'width_m' => '0.9000',
    'height_m' => '0.5000',
    'choices' => [
        ['catalog_item_attribute_id' => (int) $manifest['attributes']['finish'], 'option_id' => (int) $manifest['options']['fosco']],
        ['catalog_item_attribute_id' => (int) $manifest['attributes']['note'], 'value_text' => 'alterado pela validação'],
    ],
], $tokenAdminA);

$qa->status('S5-01', 'PUT /{id}', 200, $updated);
$qa->check('S5-02', 'mensagem de alteração', 'Configuração de item atualizada com sucesso.', $updated['body']['message'] ?? null);
$qa->check('S5-03', 'escolhas após substituição integral', 2, count($updated['body']['data']['choices'] ?? []));
$qa->check('S5-04', 'item não muda pelo payload', 'FUNC01-A', $updated['body']['data']['catalog_item']['code'] ?? null);
$qa->check('S5-05', 'versão pinada não muda pelo payload', (int) $manifest['sheets']['a']['version_id'], $updated['body']['data']['technical_sheet']['version_id'] ?? null);
$qa->check('S5-06', 'situação continua draft', 'draft', $updated['body']['data']['status'] ?? null);

$badUpdate = qa_http('PUT', $basePath . '/' . $configFoscoId, [
    'choices' => [
        // Mesma prova do S3-21, agora no `PUT`: opção de outro atributo (§8.2).
        ['catalog_item_attribute_id' => (int) $manifest['attributes']['finish'], 'option_id' => (int) $manifest['options']['soft_touch']],
    ],
], $tokenAdminA);
$qa->status('S5-07', 'PUT com escolha incoerente', 422, $badUpdate);
$qa->check('S5-08', 'código da escolha incoerente', 'configuration.choice_foreign_option', $badUpdate['body']['code'] ?? null);

$afterBad = \Illuminate\Support\Facades\DB::table('quote_item_configurations')->where('id', $configFoscoId)->first();
$qa->check('S5-09', 'DB: versão pinada preservada', (int) $manifest['sheets']['a']['version_id'], (int) ($afterBad->technical_sheet_version_id ?? 0));
$qa->check(
    'S5-10',
    'DB: escolhas persistidas depois da recusa',
    2,
    \Illuminate\Support\Facades\DB::table('quote_item_configuration_choices')->where('quote_item_configuration_id', $configFoscoId)->count()
);


// ------------------------------------------------------------------ S6
// Prévia (CB1-E07): envelope do motor + regra condicional aplicada/não aplicada,
// e prova de que a prévia **não grava** (contadores e digests antes/depois).

$qa->scenario(
    'S6',
    'Prévia de custo pelo motor (CB1-E07)',
    'POST /{id}/preview devolve o envelope de L3 com os números homologados do 04.C1 '
    . '(R$ 188,1000 de material e R$ 1.238,1000 no lote de 1.000), escala com a '
    . 'quantidade, aplica a regra condicional só no lado verdadeiro e não grava nada.'
);

$createdBrilhante = qa_create_configuration($tokenAdminA, [
    'catalog_item_id' => (int) $manifest['items']['a'],
    'width_m' => '0.9000',
    'height_m' => '0.5000',
    'choices' => [
        ['catalog_item_attribute_id' => (int) $manifest['attributes']['finish'], 'option_id' => (int) $manifest['options']['brilhante']],
        ['catalog_item_attribute_id' => (int) $manifest['attributes']['note'], 'value_text' => 'FUNC-01 brilhante'],
    ],
]);

$qa->status('S6-01', 'POST /configurations (acabamento Brilhante)', 201, $createdBrilhante);
$configBrilhanteId = (int) ($createdBrilhante['body']['data']['id'] ?? 0);

$beforePreview = qa_counters();

$fosco = qa_http('POST', $basePath . '/' . $configFoscoId . '/preview', ['quantity' => '1000'], $tokenAdminA);
$qa->status('S6-02', 'POST /{id}/preview (Fosco, Q=1.000)', 200, $fosco);

$foscoPreview = $fosco['body']['data'] ?? [];
$foscoResult = $foscoPreview['result'] ?? [];

$qa->check('S6-03', 'ready', true, $foscoPreview['ready'] ?? null);
$qa->check('S6-04', 'situação da versão no envelope', 'active', $foscoPreview['status'] ?? null);
$qa->check('S6-05', 'bloqueios', [], $foscoPreview['blockers'] ?? null);
$qa->check('S6-06', 'versão usada', 1, $foscoResult['version'] ?? null);
$qa->check('S6-07', 'quantidade calculada', '1000.0000', $foscoResult['quantity'] ?? null);
$qa->check('S6-08', 'lotes de preparação', 1, $foscoResult['setup_batches'] ?? null);
$qa->check('S6-09', 'material', '188.1000', $foscoResult['totals']['materials'] ?? null);
$qa->check('S6-10', 'tempo', '1030.0000', $foscoResult['totals']['time'] ?? null);
$qa->check('S6-11', 'preparação declarada', '20.0000', $foscoResult['totals']['setup'] ?? null);
$qa->check('S6-12', 'total', '1238.1000', $foscoResult['totals']['total'] ?? null);
$qa->check('S6-13', 'custo unitário', '1.238100', $foscoResult['totals']['unit_cost'] ?? null);
$qa->check('S6-14', 'nenhuma regra aplicada (Fosco)', [], $foscoPreview['composition']['applied_rules'] ?? null);
$qa->check('S6-15', 'nenhuma substituição (Fosco)', [], $foscoPreview['composition']['substitutions'] ?? null);

$half = qa_http('POST', $basePath . '/' . $configFoscoId . '/preview', ['quantity' => '500'], $tokenAdminA);
$qa->status('S6-16', 'POST /{id}/preview (Fosco, Q=500)', 200, $half);

$halfResult = $half['body']['data']['result'] ?? [];
$qa->check('S6-17', 'material em Q=500', '94.0500', $halfResult['totals']['materials'] ?? null);
$qa->check('S6-18', 'tempo em Q=500', '530.0000', $halfResult['totals']['time'] ?? null);
$qa->check('S6-19', 'total em Q=500', '644.0500', $halfResult['totals']['total'] ?? null);
$qa->check('S6-20', 'custo unitário em Q=500 (lote parcial)', '1.288100', $halfResult['totals']['unit_cost'] ?? null);
$qa->check('S6-21', 'lotes em Q=500', 1, $halfResult['setup_batches'] ?? null);

$double = qa_http('POST', $basePath . '/' . $configFoscoId . '/preview', ['quantity' => '2000'], $tokenAdminA);
$qa->status('S6-22', 'POST /{id}/preview (Fosco, Q=2.000)', 200, $double);

$doubleResult = $double['body']['data']['result'] ?? [];
$qa->check('S6-23', 'material em Q=2.000', '376.2000', $doubleResult['totals']['materials'] ?? null);
$qa->check('S6-24', 'tempo em Q=2.000 (2 lotes)', '2060.0000', $doubleResult['totals']['time'] ?? null);
$qa->check('S6-25', 'preparação em Q=2.000 (2 lotes)', '40.0000', $doubleResult['totals']['setup'] ?? null);
$qa->check('S6-26', 'total em Q=2.000', '2476.2000', $doubleResult['totals']['total'] ?? null);
$qa->check('S6-27', 'custo unitário em Q=2.000', '1.238100', $doubleResult['totals']['unit_cost'] ?? null);
$qa->check('S6-28', 'lotes em Q=2.000', 2, $doubleResult['setup_batches'] ?? null);


$brilhante = qa_http('POST', $basePath . '/' . $configBrilhanteId . '/preview', ['quantity' => '1000'], $tokenAdminA);
$qa->status('S6-29', 'POST /{id}/preview (Brilhante, Q=1.000)', 200, $brilhante);

$brilhantePreview = $brilhante['body']['data'] ?? [];
$brilhanteResult = $brilhantePreview['result'] ?? [];
$appliedRules = array_values(array_map(
    static fn (array $rule): string => (string) $rule['code'],
    $brilhantePreview['composition']['applied_rules'] ?? []
));
$substitutions = $brilhantePreview['composition']['substitutions'] ?? [];

$qa->check('S6-30', 'regra condicional aplicada', ['FUNC01-R1'], $appliedRules);
$qa->check('S6-31', 'material substituído na composição', 1, count($substitutions));
$qa->check('S6-32', 'material de origem da substituição', (int) $manifest['materials']['a'], (int) ($substitutions[0]['from_material_id'] ?? 0));
$qa->check('S6-33', 'material de destino da substituição', (int) $manifest['materials']['alt'], (int) ($substitutions[0]['to_material_id'] ?? 0));
$qa->check('S6-34', 'material com o custo alternativo (R$ 100,00)', '220.0000', $brilhanteResult['totals']['materials'] ?? null);
$qa->check('S6-35', 'total com o material alternativo', '1270.0000', $brilhanteResult['totals']['total'] ?? null);
$qa->check('S6-36', 'custo unitário com o material alternativo', '1.270000', $brilhanteResult['totals']['unit_cost'] ?? null);
$qa->check(
    'S6-37',
    'envelope do motor devolve a substituição aplicada também em result',
    (int) $manifest['materials']['alt'],
    (int) ($brilhanteResult['rule_substitutions'][0]['to_material_id'] ?? $brilhanteResult['rule_substitutions'][0]['material_id'] ?? 0)
);

$afterPreview = qa_counters();

foreach ($beforePreview as $key => $value) {
    $qa->check('S6-38-' . $key, "prévia não altera {$key}", $value, $afterPreview[$key] ?? null);
}

$snapshotOfConfig = qa_http('GET', $basePath . '/' . $configFoscoId, null, $tokenAdminA);
$qa->check('S6-39', 'configuração segue draft depois das prévias', 'draft', $snapshotOfConfig['body']['data']['status'] ?? null);
$qa->check('S6-40', 'escolhas intactas depois das prévias', 2, count($snapshotOfConfig['body']['data']['choices'] ?? []));


// ------------------------------------------------------------------ S7
// Isolamento (§8.4): trocar de empresa no payload ou no token nunca alcança o
// registro do outro tenant — a resposta é 404, não 403 (não vaza existência).

$qa->scenario(
    'S7',
    'Isolamento multiempresa (§8.4)',
    'Token da empresa B não lê, não altera, não pré-visualiza nem copia a '
    . 'configuração da empresa A (404 configuration.not_found); a listagem de B fica '
    . 'vazia e `company_id` do corpo do POST não escolhe o tenant.'
);

$crossRead = qa_http('GET', $basePath . '/' . $configFoscoId, null, $tokenAdminB);
$qa->status('S7-01', 'GET /{id} de A com token de B', 404, $crossRead);
$qa->check('S7-02', 'código do isolamento de leitura', 'configuration.not_found', $crossRead['body']['code'] ?? null);

$crossUpdate = qa_http('PUT', $basePath . '/' . $configFoscoId, [
    'width_m' => '0.9000',
    'height_m' => '0.5000',
    'choices' => [
        ['catalog_item_attribute_id' => (int) $manifest['attributes']['finish'], 'option_id' => (int) $manifest['options']['fosco']],
    ],
], $tokenAdminB);
$qa->status('S7-03', 'PUT /{id} de A com token de B', 404, $crossUpdate);

$crossPreview = qa_http('POST', $basePath . '/' . $configFoscoId . '/preview', ['quantity' => '1000'], $tokenAdminB);
$qa->status('S7-04', 'POST /{id}/preview de A com token de B', 404, $crossPreview);

$crossCopy = qa_http('POST', $basePath . '/' . $configFoscoId . '/copy', null, $tokenAdminB);
$qa->status('S7-05', 'POST /{id}/copy de A com token de B', 404, $crossCopy);

$indexB = qa_http('GET', $basePath, null, $tokenAdminB);
$qa->status('S7-06', 'GET /configurations com token de B', 200, $indexB);
$qa->check('S7-07', 'listagem de B não vê configuração de A', 0, $indexB['body']['meta']['total'] ?? null);

$indexBCompanyA = qa_http('GET', $basePath . '?company_id=' . $manifest['companies']['a'], null, $tokenAdminB);
$qa->check('S7-08', 'company_id na query não fura o isolamento', 0, $indexBCompanyA['body']['meta']['total'] ?? null);

$forged = qa_create_configuration($tokenAdminA, [
    'company_id' => (int) $manifest['companies']['b'],
    'catalog_item_id' => (int) $manifest['items']['a'],
    'width_m' => '0.9000',
    'height_m' => '0.5000',
    'choices' => [
        ['catalog_item_attribute_id' => (int) $manifest['attributes']['finish'], 'option_id' => (int) $manifest['options']['fosco']],
    ],
]);
$qa->status('S7-09', 'POST com company_id forjado no corpo', 201, $forged);

$forgedId = (int) ($forged['body']['data']['id'] ?? 0);
$forgedRow = \Illuminate\Support\Facades\DB::table('quote_item_configurations')->where('id', $forgedId)->first();
$qa->check('S7-10', 'DB: empresa do token, não a do corpo', $manifest['companies']['a'], (int) ($forgedRow->company_id ?? 0));

$qa->check(
    'S7-11',
    'DB: nenhuma configuração gravada na empresa B',
    0,
    \Illuminate\Support\Facades\DB::table('quote_item_configurations')->where('company_id', $manifest['companies']['b'])->count()
);

$qa->check(
    'S7-12',
    'DB: escolhas da configuração de A intactas depois das tentativas',
    2,
    \Illuminate\Support\Facades\DB::table('quote_item_configuration_choices')
        ->where('quote_item_configuration_id', $configFoscoId)
        ->count()
);


// ------------------------------------------------------------------ S8
// Cópia (CB1-E06): nova configuração em draft, mesma versão pinada, origem na
// auditoria — nunca reaproveita o registro.

$qa->scenario(
    'S8',
    'Cópia da configuração (CB1-E06)',
    'POST /{id}/copy cria um registro novo em draft com as mesmas escolhas e a mesma '
    . 'versão pinada, registra `quote_item_configuration.copied` com a origem e não '
    . 'devolve vínculo com orçamento.'
);

$beforeCopyCount = \Illuminate\Support\Facades\DB::table('quote_item_configurations')->count();

$copied = qa_http('POST', $basePath . '/' . $configFoscoId . '/copy', null, $tokenAdminA);
$qa->status('S8-01', 'POST /{id}/copy', 201, $copied);
$qa->check('S8-02', 'mensagem da cópia', 'Configuração de item copiada com sucesso.', $copied['body']['message'] ?? null);

$copy = $copied['body']['data'] ?? [];
$copyId = (int) ($copy['id'] ?? 0);

$qa->truthy('S8-03', 'a cópia é um registro novo', $copyId > 0 && $copyId !== $configFoscoId);
$qa->check('S8-04', 'situação da cópia', 'draft', $copy['status'] ?? null);
$qa->check('S8-05', 'escolhas copiadas', 2, count($copy['choices'] ?? []));
$qa->check('S8-06', 'versão pinada herdada', (int) $manifest['sheets']['a']['version_id'], $copy['technical_sheet']['version_id'] ?? null);
$qa->check('S8-07', 'cópia sem vínculo com orçamento', false, $copy['linked_to_quote_item'] ?? null);
$qa->check(
    'S8-08',
    'DB: uma configuração a mais',
    $beforeCopyCount + 1,
    \Illuminate\Support\Facades\DB::table('quote_item_configurations')->count()
);

$copyMovement = \Illuminate\Support\Facades\DB::table('audit_log')
    ->where('action', 'quote_item_configuration.copied')
    ->where('entity_id', $copyId)
    ->first();
$qa->truthy('S8-09', 'auditoria da cópia registrada', $copyMovement !== null);
$qa->check('S8-10', 'auditoria guarda a origem da cópia', $configFoscoId, (int) (json_decode((string) ($copyMovement->after_json ?? '{}'), true)['copied_from_id'] ?? 0));

// ------------------------------------------------------------------ S9
// Superfície publicada: só as 8 rotas de §5.2. `snapshot`/`drift` são de §6.2 e
// não existem como endpoint nesta fase — a validação registra a ausência, não a
// presume.

$qa->scenario(
    'S9',
    'Superfície de rotas de configuração (§5.2)',
    'A API publica exatamente as 8 rotas de configuração desta fase; snapshot e drift '
    . 'não são endpoints (responde 404) e ficam registrados como fora de alcance.'
);

$registered = collect(app('router')->getRoutes()->getRoutes())
    ->filter(static fn ($route): bool => str_contains($route->uri(), 'commercial/configurations'))
    ->flatMap(static function ($route): array {
        $methods = array_values(array_filter((array) $route->methods(), static fn (string $method): bool => $method !== 'HEAD'));

        return array_map(static fn (string $method): string => $method . ' ' . $route->uri(), $methods);
    })
    ->sort()
    ->values()
    ->all();

$expectedRoutes = [
    'GET api/v1/commercial/configurations',
    'GET api/v1/commercial/configurations/options',
    'GET api/v1/commercial/configurations/permissions',
    'GET api/v1/commercial/configurations/{id}',
    'POST api/v1/commercial/configurations',
    'POST api/v1/commercial/configurations/{id}/copy',
    'POST api/v1/commercial/configurations/{id}/preview',
    'PUT api/v1/commercial/configurations/{id}',
];

sort($expectedRoutes);

$qa->check('S9-01', 'rotas publicadas', $expectedRoutes, $registered);

file_put_contents('/opt/out/routes.json', json_encode($registered, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));

$snapshotPost = qa_http('POST', $basePath . '/' . $configFoscoId . '/snapshot', null, $tokenAdminA);
$qa->status('S9-02', 'POST /{id}/snapshot (fora de alcance)', 404, $snapshotPost);

$snapshotGet = qa_http('GET', $basePath . '/' . $configFoscoId . '/snapshot', null, $tokenAdminA);
$qa->status('S9-03', 'GET /{id}/snapshot (fora de alcance)', 404, $snapshotGet);

$drift = qa_http('GET', $basePath . '/' . $configFoscoId . '/drift', null, $tokenAdminA);
$qa->status('S9-04', 'GET /{id}/drift (fora de alcance)', 404, $drift);

$qa->info('S9-05', 'rotas comerciais observadas', $registered);


$qa->truthy(
    'S9-06',
    'nenhuma rota de snapshot, drift ou DELETE publicada',
    collect($registered)->every(static fn (string $route): bool => ! str_contains($route, 'snapshot')
        && ! str_contains($route, 'drift')
        && ! str_starts_with($route, 'DELETE'))
);

// ------------------------------------------------------------- saída (evidência)

$report = $qa->toArray();
$report['target'] = [
    'base_url' => $base,
    'php' => PHP_VERSION,
    'database' => (string) config('database.connections.' . config('database.default') . '.database'),
    'host' => (string) config('database.connections.' . config('database.default') . '.host'),
    'companies' => $manifest['companies'],
];
$report['http_trace'] = $trace;

file_put_contents(
    '/opt/out/qa-report.json',
    json_encode($report, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
);

foreach ($report['scenarios'] as $scenario) {
    printf(
        "[%s] %s — %s: %d checks, %d falhas\n",
        $scenario['verdict'],
        $scenario['id'],
        $scenario['name'],
        count($scenario['checks']),
        $scenario['failed_checks']
    );

    foreach ($scenario['checks'] as $check) {
        if ($check['pass']) {
            continue;
        }

        printf(
            "    FALHA %s — %s\n      esperado: %s\n      observado: %s\n",
            $check['id'],
            $check['desc'],
            json_encode($check['expected'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            json_encode($check['actual'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
        );
    }
}

fwrite(STDERR, sprintf("[qa] %s\n", $qa->compareStatus()));

exit($report['totals']['failed'] === 0 ? 0 : 1);

