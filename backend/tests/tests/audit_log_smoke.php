<?php

declare(strict_types=1);

function fail(string $message): void {
    fwrite(STDERR, "[FAIL] {$message}\n");
    exit(1);
}

function ok(string $message): void {
    fwrite(STDOUT, "[OK] {$message}\n");
}

function envVal(string $k, string $default): string {
    $v = getenv($k);
    return ($v === false || $v === '') ? $default : $v;
}

function req(string $method, string $url, ?array $data = null, ?string $token = null): array {
    $ch = curl_init($url);
    $headers = ['Content-Type: application/json'];
    if ($token) {
        $headers[] = 'Authorization: Bearer ' . $token;
    }

    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_TIMEOUT => 20,
    ]);

    if ($data !== null) {
        $payload = json_encode($data);
        curl_setopt($ch, CURLOPT_POSTFIELDS, $payload);
    }

    $body = curl_exec($ch);
    if ($body === false) {
        $err = curl_error($ch);
        curl_close($ch);
        fail('HTTP error: ' . $err);
    }
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    return [$code, $body, json_decode($body, true)];
}

$apiBase = envVal('TEST_API_URL', 'http://nginx/api/v1');
$dbHost = envVal('DB_HOST', 'db');
$dbName = envVal('DB_NAME', 'crm_db');
$dbUser = envVal('DB_USER', 'crm_user');
$dbPass = envVal('DB_PASS', 'crm_pass');

$pdo = new PDO("mysql:host={$dbHost};dbname={$dbName};charset=utf8mb4", $dbUser, $dbPass, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);

$cnpj = (string) $pdo->query("SELECT ds_cnpj_cpf FROM contas_clientes LIMIT 1")->fetchColumn();
if ($cnpj === '') fail('Tenant CNPJ não encontrado.');

$groupId = (int) $pdo->query("SELECT pk FROM grupos WHERE cnpj_cpf_contas_clientes = " . $pdo->quote($cnpj) . " ORDER BY pk LIMIT 1")->fetchColumn();
if ($groupId <= 0) fail('Grupo não encontrado para tenant.');

$suffix = (string) time();
$adminLogin = "audit-admin-{$suffix}@example.com";
$adminPass = 'AuditAdmin#123';
$createdLogin = "audit-user-{$suffix}@example.com";
$createdPass = 'AuditUser#123';
$changedPass = 'AuditUser#456';
$adminId = 0;
$createdUserId = 0;

try {
    $stmt = $pdo->prepare("INSERT INTO usuarios (dt_cadastro, usuario_cadastro_pk, dt_utl_atualizacao, usuario_ult_atualizacao_pk, ds_usuario, ds_login, ds_senha, ds_cel, ic_status, cnpj_cpf_contas_clientes, grupos_pk) VALUES (NOW(),1,NOW(),1,:u,:l,:p,NULL,1,:c,:g)");
    $stmt->execute([
        ':u' => 'Audit Admin',
        ':l' => $adminLogin,
        ':p' => $adminPass,
        ':c' => $cnpj,
        ':g' => $groupId,
    ]);
    $adminId = (int) $pdo->lastInsertId();

    [$loginCode, $loginBody, $loginJson] = req('POST', rtrim($apiBase, '/') . '/login', [
        'ds_login' => $adminLogin,
        'ds_senha' => $adminPass,
    ]);
    if ($loginCode !== 200 || !isset($loginJson['token'])) {
        fail('Login falhou: HTTP=' . $loginCode . ' body=' . $loginBody);
    }
    $token = (string) $loginJson['token'];

    [$createCode, $createBody, $createJson] = req('POST', rtrim($apiBase, '/') . '/usuarios', [
        'ds_usuario' => 'Audit Created User',
        'ds_login' => $createdLogin,
        'ds_senha' => $createdPass,
        'ic_status' => 1,
        'grupos_pk' => $groupId,
    ], $token);
    if ($createCode !== 201 || !isset($createJson['id'])) {
        fail('Create user falhou: HTTP=' . $createCode . ' body=' . $createBody);
    }
    $createdUserId = (int) $createJson['id'];

    [$chgCode, $chgBody] = req('POST', rtrim($apiBase, '/') . '/change-password/' . $createdUserId, [
        'newPassword' => $changedPass,
    ], $token);
    if ($chgCode !== 200) {
        fail('Change password falhou: HTTP=' . $chgCode . ' body=' . $chgBody);
    }

    $auditStmt = $pdo->prepare("SELECT action, entity, entity_id, before_json, after_json FROM audit_log WHERE tenant_cnpj = :c AND user_id = :u AND entity = 'usuarios' AND action IN ('CREATE','CHANGE_PASSWORD') ORDER BY id DESC LIMIT 2");
    $auditStmt->execute([':c' => $cnpj, ':u' => $adminId]);
    $rows = $auditStmt->fetchAll();

    if (count($rows) < 2) {
        fail('Não encontrou 2 eventos de auditoria esperados.');
    }

    $concat = json_encode($rows, JSON_UNESCAPED_UNICODE);
    if (str_contains($concat, $createdPass) || str_contains($concat, $changedPass)) {
        fail('Senha em claro encontrada no audit_log.');
    }

    ok('Audit log gravou CREATE e CHANGE_PASSWORD.');
    ok('Audit log não contém senha em claro.');
} finally {
    if ($createdUserId > 0) {
        $pdo->exec('DELETE FROM usuarios WHERE pk = ' . $createdUserId);
    }
    if ($adminId > 0) {
        $pdo->exec('DELETE FROM audit_log WHERE user_id = ' . $adminId);
        $pdo->exec('DELETE FROM usuarios WHERE pk = ' . $adminId);
    }
}
