<?php

/**
 * SPEC GRAF-COM-B1-FUNC-01 — fumaça de transporte.
 *
 * Confirma que o servidor HTTP responde e que o login real devolve token antes
 * do roteiro completo (S1…S9), para que uma falha de ambiente não seja
 * confundida com defeito de produto.
 */

declare(strict_types=1);

$manifest = json_decode((string) file_get_contents('/opt/out/manifest.json'), true, 512, JSON_THROW_ON_ERROR);

$payload = json_encode([
    'email' => $manifest['actors']['admin_a']['email'],
    'password' => 'Password#123',
    'company_id' => $manifest['companies']['a'],
], JSON_THROW_ON_ERROR);

$context = stream_context_create([
    'http' => [
        'method' => 'POST',
        'header' => "Content-Type: application/json\r\nAccept: application/json\r\n",
        'content' => $payload,
        'ignore_errors' => true,
        'timeout' => 30,
    ],
]);

$body = (string) file_get_contents('http://127.0.0.1:8099/api/v1/auth/login', false, $context);
$status = $http_response_header[0] ?? '(sem status)';

fwrite(STDOUT, '[smoke] status=' . $status . "\n");
fwrite(STDOUT, '[smoke] body=' . substr($body, 0, 300) . "\n");

$decoded = json_decode($body, true);

if (! is_array($decoded) || ! isset($decoded['data']['token'])) {
    fwrite(STDERR, "[smoke] ABORT: sem token — transporte/credenciais não funcionam.\n");
    exit(8);
}

$token = (string) $decoded['data']['token'];

$context = stream_context_create([
    'http' => [
        'method' => 'GET',
        'header' => "Accept: application/json\r\nAuthorization: Bearer {$token}\r\n",
        'ignore_errors' => true,
        'timeout' => 30,
    ],
]);

$options = (string) file_get_contents('http://127.0.0.1:8099/api/v1/commercial/configurations/options', false, $context);
$optionsStatus = $http_response_header[0] ?? '(sem status)';

fwrite(STDOUT, '[smoke] options=' . $optionsStatus . ' ' . substr($options, 0, 400) . "\n");

exit(str_contains($optionsStatus, '200') ? 0 : 7);
