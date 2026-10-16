<?php

/**
 * SPEC GRAF-INF-P1 §4.1/§4.2/§5 — verificacao FAIL-CLOSED do ambiente exclusivo
 * de testes, executada DENTRO do runner efemero.
 *
 * Somente leitura: nenhuma escrita, nenhuma migration, nenhum dado copiado.
 * Sem bootstrap do Laravel (proposital): a verificacao de identidade do banco
 * nao depende da aplicacao — e por isso e mais confiavel que ela.
 *
 * Sai com codigo 0 apenas se TODAS as verificacoes passarem; qualquer violacao
 * (host, schema, usuario, alcance de rede ou tabela/modulo Contratos) resulta em
 * saida NAO-ZERO, de modo que o script de execucao interrompa a suite.
 */

const EXPECTED_HOST = 'gpros_grafica_tests_mysql';
const EXPECTED_DATABASE = 'gpros_grafica_tests';
const EXPECTED_USER = 'gpros_grafica_tests';

/** Hosts que NUNCA podem ser alcancados a partir do runner de testes. */
const FORBIDDEN_HOSTS = ['gpros_sanit_mysql', 'gpros_mysql', 'gpros_grafica_backend'];

/** Schemas que NUNCA podem existir/estar visiveis neste ambiente. */
const FORBIDDEN_DATABASES = ['gpros', 'gpros_sanit'];

$failures = [];
$passes = 0;

/**
 * Registra o resultado de uma checagem.
 */
function check(string $label, bool $ok, string $detail = ''): void
{
    global $failures, $passes;

    if ($ok) {
        $passes++;
        printf("PASS - %s%s\n", $label, $detail === '' ? '' : ' [' . $detail . ']');

        return;
    }

    $failures[] = $label;
    printf("FAIL - %s%s\n", $label, $detail === '' ? '' : ' [' . $detail . ']');
}

/**
 * Le uma variavel de ambiente obrigatoria.
 */
function envOrFail(string $name): string
{
    $value = getenv($name);

    if ($value === false || trim((string) $value) === '') {
        check(sprintf('variavel %s definida', $name), false, 'ausente ou vazia');

        return '';
    }

    check(sprintf('variavel %s definida', $name), true);

    return (string) $value;
}

echo "=== GRAF-INF-P1 :: identidade do ambiente de testes ===\n";
echo 'esperado: host=' . EXPECTED_HOST . ' schema=' . EXPECTED_DATABASE . ' usuario=' . EXPECTED_USER . "\n";

$host = envOrFail('DB_HOST');
$database = envOrFail('DB_DATABASE');
$user = envOrFail('DB_USERNAME');
$password = envOrFail('DB_PASSWORD');
$port = getenv('DB_PORT') ?: '3306';

check('DB_HOST e o identificador aprovado', $host === EXPECTED_HOST, $host);
check('DB_DATABASE e o identificador aprovado', $database === EXPECTED_DATABASE, $database);
check('DB_USERNAME e o identificador aprovado', $user === EXPECTED_USER, $user);

// -------------------------------------------------------------- contencao de rede
$selfIp = gethostbyname(EXPECTED_HOST);
check(
    'host de testes resolve para IP na rede interna',
    $selfIp !== EXPECTED_HOST && filter_var($selfIp, FILTER_VALIDATE_IP) !== false,
    $selfIp
);

foreach (FORBIDDEN_HOSTS as $forbidden) {
    $resolved = gethostbyname($forbidden);
    check(
        sprintf('host proibido "%s" NAO e alcancavel do runner', $forbidden),
        $resolved === $forbidden,
        $resolved
    );
}

// ----------------------------------------------------------------------- conexao
try {
    $pdo = new PDO(
        sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $database),
        $user,
        $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_TIMEOUT => 5,
        ]
    );
    check('conexao autenticada com o MySQL de testes', true, $host . ':' . $port);
} catch (Throwable $e) {
    check('conexao autenticada com o MySQL de testes', false, $e->getMessage());
    printf("\nRESULT=FAIL failures=%d\n", count($failures));
    exit(1);
}

$currentDatabase = (string) $pdo->query('select database()')->fetchColumn();
check('SELECT DATABASE() e o schema aprovado', $currentDatabase === EXPECTED_DATABASE, $currentDatabase);

$version = (string) $pdo->query('select version()')->fetchColumn();
check('servidor MySQL 8.x', str_starts_with($version, '8.'), $version);

$currentUser = (string) $pdo->query('select current_user()')->fetchColumn();
check('CURRENT_USER() e o usuario aprovado', str_starts_with($currentUser, EXPECTED_USER . '@'), $currentUser);

// ------------------------------------------------------- schemas visiveis na instancia
$schemas = $pdo->query('select schema_name from information_schema.schemata order by schema_name')->fetchAll(PDO::FETCH_COLUMN);
check('schema de testes presente na instancia', in_array(EXPECTED_DATABASE, $schemas, true), implode(',', $schemas));

// --------------------------------------------- ausencia do dominio Contratos (P1 §5.4)
$tables = $pdo->query('show tables')->fetchAll(PDO::FETCH_COLUMN);
sort($tables);
$contractTables = array_values(array_filter($tables, static fn (string $t): bool => str_starts_with($t, 'contract')));

printf("info - tabelas=%d | tabelas contract%%=%d\n", count($tables), count($contractTables));
check('nenhuma tabela do dominio Contratos', $contractTables === [], implode(',', $contractTables));
check('migration oficial aplicada (tabela migrations presente)', in_array('migrations', $tables, true));

if (in_array('modules', $tables, true)) {
    $contractModules = $pdo->query("select slug from modules where slug like 'contract%' order by slug")->fetchAll(PDO::FETCH_COLUMN);
    $moduleCount = (int) $pdo->query('select count(*) from modules')->fetchColumn();
    $activeModules = (int) $pdo->query('select count(*) from modules where is_active = 1')->fetchColumn();

    printf("info - modulos=%d | modulos ativos=%d | modulos contract%%=%d\n", $moduleCount, $activeModules, count($contractModules));
    check('nenhum modulo do dominio Contratos', $contractModules === [], implode(',', $contractModules));
    check('nucleo provisionado (modulos presentes)', $moduleCount > 0, 'modulos=' . $moduleCount);
} else {
    check('tabela modules presente', false, 'ausente — provisionamento nao executado');
}

foreach (['group_module_permissions', 'companies', 'users'] as $expectedTable) {
    check(sprintf('estrutura do nucleo presente (%s)', $expectedTable), in_array($expectedTable, $tables, true));
}

// ------------------------------------------------------------------------ resultado
echo "\n=== resumo ===\n";
printf("checks_ok=%d failures=%d\n", $passes, count($failures));

if ($failures !== []) {
    echo "violacoes:\n";
    foreach ($failures as $failure) {
        echo ' - ' . $failure . "\n";
    }
    echo "RESULT=FAIL\n";
    exit(1);
}

echo "RESULT=PASS\n";
exit(0);
