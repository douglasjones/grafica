<?php

declare(strict_types=1);

function fail(string $message, int $code = 1): void
{
    fwrite(STDERR, "[FAIL] {$message}\n");
    exit($code);
}

function ok(string $message): void
{
    fwrite(STDOUT, "[OK] {$message}\n");
}

function envOrDefault(string $key, string $default): string
{
    $value = getenv($key);
    if ($value === false || $value === '') {
        return $default;
    }

    return $value;
}

function loginRequest(string $apiBaseUrl, string $login, string $password): array
{
    $url = rtrim($apiBaseUrl, '/') . '/login';
    $payload = json_encode([
        'ds_login' => $login,
        'ds_senha' => $password,
    ]);

    if ($payload === false) {
        fail('Falha ao serializar payload de login.');
    }

    $ch = curl_init($url);
    if ($ch === false) {
        fail('Falha ao inicializar cURL.');
    }

    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => $payload,
        CURLOPT_TIMEOUT => 15,
    ]);

    $responseBody = curl_exec($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlError = curl_error($ch);
    curl_close($ch);

    if ($responseBody === false) {
        fail('Erro na chamada HTTP de login: ' . $curlError);
    }

    $responseData = json_decode($responseBody, true);

    return [
        'status' => $httpCode,
        'body' => $responseData,
        'raw' => $responseBody,
    ];
}

function isLegacyPlainPassword(string $storedPassword): bool
{
    $algo = password_get_info($storedPassword)['algo'];
    return $algo === null || $algo === 0;
}

$apiBaseUrl = envOrDefault('TEST_API_URL', 'http://localhost:8080/api/v1');
$dbHost = envOrDefault('DB_HOST', '127.0.0.1');
$dbName = envOrDefault('DB_NAME', 'crm_db');
$dbUser = envOrDefault('DB_USER', 'root');
$dbPass = envOrDefault('DB_PASS', '');

$dsn = "mysql:host={$dbHost};dbname={$dbName};charset=utf8mb4";

try {
    $pdo = new PDO($dsn, $dbUser, $dbPass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
} catch (PDOException $e) {
    fail('Falha ao conectar no banco: ' . $e->getMessage());
}

$cnpj = null;
$hashedLogin = null;
$legacyLogin = null;

try {
    $cnpjStmt = $pdo->query('SELECT ds_cnpj_cpf FROM contas_clientes LIMIT 1');
    $cnpj = $cnpjStmt->fetchColumn();

    if (!is_string($cnpj) || $cnpj === '') {
        fail('Nenhum CNPJ encontrado em contas_clientes para criar usuários de teste.');
    }

    $suffix = (string) time();
    $hashedLogin = "smoke-hashed-{$suffix}@example.com";
    $legacyLogin = "smoke-legacy-{$suffix}@example.com";

    $newPassword = 'Strong#New123';
    $legacyPassword = 'Legacy#123';

    $insert = $pdo->prepare(
        'INSERT INTO usuarios (
            dt_cadastro,
            usuario_cadastro_pk,
            dt_utl_atualizacao,
            usuario_ult_atualizacao_pk,
            ds_usuario,
            ds_login,
            ds_senha,
            ds_cel,
            ic_status,
            cnpj_cpf_contas_clientes,
            grupos_pk
        ) VALUES (
            NOW(),
            1,
            NOW(),
            1,
            :name,
            :login,
            :password,
            NULL,
            1,
            :cnpj,
            NULL
        )'
    );

    $insert->execute([
        ':name' => 'Smoke Test Hashed',
        ':login' => $hashedLogin,
        ':password' => password_hash($newPassword, PASSWORD_DEFAULT),
        ':cnpj' => $cnpj,
    ]);

    $insert->execute([
        ':name' => 'Smoke Test Legacy',
        ':login' => $legacyLogin,
        ':password' => $legacyPassword,
        ':cnpj' => $cnpj,
    ]);

    $newUserLogin = loginRequest($apiBaseUrl, $hashedLogin, $newPassword);
    if ($newUserLogin['status'] !== 200 || !isset($newUserLogin['body']['token'])) {
        fail('Usuário novo (hash) não autenticou. HTTP=' . $newUserLogin['status'] . ' body=' . $newUserLogin['raw']);
    }
    ok('Usuário novo loga com password_hash/password_verify.');

    $legacyBeforeStmt = $pdo->prepare('SELECT ds_senha FROM usuarios WHERE ds_login = :login');
    $legacyBeforeStmt->execute([':login' => $legacyLogin]);
    $legacyBefore = $legacyBeforeStmt->fetchColumn();

    if (!is_string($legacyBefore) || !isLegacyPlainPassword($legacyBefore)) {
        fail('Pré-condição inválida: usuário legado não está com senha em texto puro.');
    }

    $legacyUserLogin = loginRequest($apiBaseUrl, $legacyLogin, $legacyPassword);
    if ($legacyUserLogin['status'] !== 200 || !isset($legacyUserLogin['body']['token'])) {
        fail('Usuário legado não autenticou. HTTP=' . $legacyUserLogin['status'] . ' body=' . $legacyUserLogin['raw']);
    }

    $legacyAfterStmt = $pdo->prepare('SELECT ds_senha FROM usuarios WHERE ds_login = :login');
    $legacyAfterStmt->execute([':login' => $legacyLogin]);
    $legacyAfter = $legacyAfterStmt->fetchColumn();

    if (!is_string($legacyAfter) || isLegacyPlainPassword($legacyAfter)) {
        fail('Usuário legado autenticou, mas a senha não foi migrada para hash.');
    }

    if (!password_verify($legacyPassword, $legacyAfter)) {
        fail('Senha migrada não valida com password_verify.');
    }

    ok('Usuário legado loga e tem senha migrada para hash automaticamente.');
    ok('Teste finalizado com sucesso.');
} finally {
    if ($hashedLogin !== null || $legacyLogin !== null) {
        $delete = $pdo->prepare('DELETE FROM usuarios WHERE ds_login IN (:login_hashed, :login_legacy)');
        $delete->bindValue(':login_hashed', $hashedLogin);
        $delete->bindValue(':login_legacy', $legacyLogin);
        $delete->execute();
    }
}
