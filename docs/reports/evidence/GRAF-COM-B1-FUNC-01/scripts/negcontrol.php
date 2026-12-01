<?php

/**
 * SPEC GRAF-COM-B1-FUNC-01 — controle negativo da medição (não é teste de produto).
 *
 * Prova que as asserções do roteiro S1…S9 **não são tautológicas**: a mesma
 * expectativa (`FUNC01-R1` aplicada, total R$ 1.270,0000) é reavaliada contra um
 * banco deliberadamente alterado (regra desligada) e passa a **falhar**, o que
 * mostra que banco → motor → HTTP → expectativa está sendo medido de verdade.
 * A alteração é revertida em seguida e o valor original é reobtido.
 *
 * Escreve apenas no banco descartável `gpros_grafica_tests` (o `bootstrap.php`
 * aborta em qualquer outro) e reverte o que mudou.
 */

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

use Illuminate\Support\Facades\DB;

$manifest = json_decode((string) file_get_contents('/opt/out/manifest.json'), true, 512, JSON_THROW_ON_ERROR);

$base = 'http://127.0.0.1:8099';
$api = $base . '/api/v1/commercial/configurations';

$failures = 0;

function nc_dump(string $label, mixed $value): void
{
    fwrite(STDOUT, sprintf("[nc] %-46s %s\n", $label, json_encode($value, JSON_UNESCAPED_UNICODE)));
}

/**
 * @param  array<string, mixed>|null  $payload
 * @return array{status: int, body: array<string, mixed>|null}
 */
function nc_call(string $method, string $url, ?array $payload, ?string $token): array
{
    $headers = "Accept: application/json\r\n";

    if ($token !== null) {
        $headers .= "Authorization: Bearer {$token}\r\n";
    }

    $options = [
        'method' => $method,
        'ignore_errors' => true,
        'timeout' => 60,
    ];

    if ($payload !== null) {
        $headers .= "Content-Type: application/json\r\n";
        $options['content'] = json_encode($payload, JSON_THROW_ON_ERROR);
    }

    $options['header'] = $headers;

    $raw = (string) file_get_contents($url, false, stream_context_create(['http' => $options]));
    $statusLine = $http_response_header[0] ?? '';
    preg_match('/\s(\d{3})\s/', $statusLine, $matches);

    return [
        'status' => (int) ($matches[1] ?? 0),
        'body' => json_decode($raw, true),
    ];
}

function nc_expect(string $label, mixed $expected, mixed $actual, int &$failures): void
{
    $ok = $expected === $actual;
    $failures += $ok ? 0 : 1;

    fwrite(STDOUT, sprintf(
        "[nc] %-46s %s  esperado=%s observado=%s\n",
        $label,
        $ok ? 'OK  ' : 'FALHA',
        json_encode($expected, JSON_UNESCAPED_UNICODE),
        json_encode($actual, JSON_UNESCAPED_UNICODE)
    ));
}


$login = nc_call('POST', $base . '/api/v1/auth/login', [
    'email' => $manifest['actors']['admin_a']['email'],
    'password' => 'Password#123',
    'company_id' => $manifest['companies']['a'],
], null);

$token = (string) ($login['body']['data']['token'] ?? '');

if ($token === '') {
    fwrite(STDERR, "[nc] ABORT: login falhou ({$login['status']}).\n");
    exit(8);
}

$created = nc_call('POST', $api, [
    'catalog_item_id' => (int) $manifest['items']['a'],
    'width_m' => '0.9000',
    'height_m' => '0.5000',
    'choices' => [
        ['catalog_item_attribute_id' => (int) $manifest['attributes']['finish'], 'option_id' => (int) $manifest['options']['brilhante']],
        ['catalog_item_attribute_id' => (int) $manifest['attributes']['note'], 'value_text' => 'FUNC-01 controle negativo'],
    ],
], $token);

nc_expect('POST configuração Brilhante (NC)', 201, $created['status'], $failures);

$configId = (int) ($created['body']['data']['id'] ?? 0);

/**
 * @return array{status: int, codes: list<string>, total: ?string, substitutions: int}
 */
function nc_preview(string $api, int $configId, string $token): array
{
    $res = nc_call('POST', $api . '/' . $configId . '/preview', ['quantity' => '1000'], $token);
    $data = $res['body']['data'] ?? [];

    return [
        'status' => $res['status'],
        'codes' => array_values(array_map(
            static fn (array $rule): string => (string) $rule['code'],
            $data['composition']['applied_rules'] ?? []
        )),
        'total' => $data['result']['totals']['total'] ?? null,
        'substitutions' => count($data['composition']['substitutions'] ?? []),
    ];
}

$before = nc_preview($api, $configId, $token);
nc_expect('antes: status da prévia', 200, $before['status'], $failures);
nc_expect('antes: regra aplicada', ['FUNC01-R1'], $before['codes'], $failures);
nc_expect('antes: total homologado', '1270.0000', $before['total'], $failures);

$ruleId = (int) $manifest['rules']['r1'];

DB::table('item_cost_effect_rules')->where('id', $ruleId)->update(['is_active' => false]);
fwrite(STDOUT, "[nc] mutação aplicada: item_cost_effect_rules.is_active = 0 (id {$ruleId})\n");

$mutated = nc_preview($api, $configId, $token);
nc_expect('mutado: nenhuma regra aplicada', [], $mutated['codes'], $failures);
nc_expect('mutado: total volta ao valor sem regra', '1238.1000', $mutated['total'], $failures);
nc_expect('mutado: nenhuma substituição', 0, $mutated['substitutions'], $failures);

// Prova de não-tautologia: a **mesma** expectativa do roteiro, reavaliada contra
// o estado mutado, tem de falhar — se passasse, o check seria vazio.
$wouldPass = $mutated['codes'] === ['FUNC01-R1'] && $mutated['total'] === '1270.0000';
nc_expect('não-tautologia: expectativa reprova o mutante', false, $wouldPass, $failures);

DB::table('item_cost_effect_rules')->where('id', $ruleId)->update(['is_active' => true]);
$isActive = (int) DB::table('item_cost_effect_rules')->where('id', $ruleId)->value('is_active');
fwrite(STDOUT, "[nc] mutação revertida: item_cost_effect_rules.is_active = {$isActive}\n");

$after = nc_preview($api, $configId, $token);
nc_expect('depois: status da prévia', 200, $after['status'], $failures);
nc_expect('depois: regra aplicada novamente', ['FUNC01-R1'], $after['codes'], $failures);
nc_expect('depois: total idêntico ao original', $before['total'], $after['total'], $failures);
nc_expect('depois: substituição idêntica à original', $before['substitutions'], $after['substitutions'], $failures);

$counters = [
    'configurations' => DB::table('quote_item_configurations')->count(),
    'choices' => DB::table('quote_item_configuration_choices')->count(),
    'snapshots' => DB::table('quote_item_cost_snapshots')->count(),
];

nc_dump('contadores ao final', $counters);

file_put_contents('/opt/out/negcontrol.json', json_encode([
    'rule_id' => $ruleId,
    'config_id' => $configId,
    'before' => $before,
    'mutated' => $mutated,
    'after' => $after,
    'failures' => $failures,
], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n");

fwrite(STDOUT, sprintf("\n[nc] falhas=%d\n", $failures));

exit($failures === 0 ? 0 : 4);
