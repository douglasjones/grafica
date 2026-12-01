<?php

/**
 * GRAF-BASE-04.R13-F4.2-B3-FIX — validação dos payloads da B3 contra o
 * `UpdateTechnicalSheetVersionRequest`, **com o gancho `withValidator()`**.
 *
 * O harness da B3 (`r13f42b-b3-validate.php`) chamava apenas `Validator::make`,
 * então não exercitava a regra de unicidade por etapa (que vive no *after hook*).
 * Aqui o gancho é aplicado como o `FormRequest` faz, e o `passes()`/`fails()`
 * dispara regras + hooks.
 *
 * Nenhuma escrita: validação em memória, sem persistência.
 */
require '/var/www/html/vendor/autoload.php';

$app = require '/var/www/html/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

const BASE = '/evidence';

/**
 * @return array<string, mixed>
 */
function carregar(string $arquivo): array
{
    return json_decode(file_get_contents(BASE . '/' . $arquivo), true);
}

/**
 * @param  array<int, string>  $chavesEsperadas
 */
function validar(string $rotulo, array $payload, array $chavesEsperadas): bool
{
    $request = new App\Modules\TechnicalSheets\Requests\UpdateTechnicalSheetVersionRequest();
    $validator = Illuminate\Support\Facades\Validator::make(
        $payload,
        $request->rules(),
        $request->messages()
    );
    $request->withValidator($validator);

    $falhou = $validator->fails();
    $erros = $validator->errors()->toArray();
    $chaves = array_keys($erros);

    echo $rotulo . ' | etapas=' . count($payload['stages']) . ' | '
        . ($falhou ? 'VALIDACAO_FALHOU' : 'VALIDACAO_OK') . PHP_EOL;

    foreach ($erros as $campo => $mensagens) {
        echo '  ' . $campo . ' => ' . implode(' | ', $mensagens) . PHP_EOL;
    }

    $conforme = $chaves === $chavesEsperadas;

    echo '  esperado: ' . ($chavesEsperadas === [] ? 'VALIDACAO_OK' : implode(', ', $chavesEsperadas)) . PHP_EOL;
    echo '  veredito: ' . ($conforme ? 'CONFORME' : 'DIVERGE') . PHP_EOL . PHP_EOL;

    return $conforme;
}

$mo = carregar('r13f42b-b3-payload-mo.json');
$controleA = carregar('r13f42b-b3-payload-controle-a.json');
$controleB = carregar('r13f42b-b3-payload-controle-b.json');

// Recurso repetido DENTRO da etapa 0 (etapas 0 e 1 continuam com o mesmo recurso).
$recursoInterno = $controleB;
$recursoInterno['stages'][0]['resources'][] = $recursoInterno['stages'][0]['resources'][0];

// Material repetido DENTRO da etapa 2 (etapas 0/1/2 já têm materiais distintos).
$materialInterno = $controleA;
$materialInterno['stages'][2]['materials'][] = $materialInterno['stages'][2]['materials'][0];

echo '# GRAF-BASE-04.R13-F4.2-B3-FIX - validacao por payload (com withValidator)'
    . PHP_EOL;
echo '# gerado em: ' . date('Y-m-d H:i:s O') . PHP_EOL;
echo '# Laravel ' . Illuminate\Foundation\Application::VERSION
    . ' - Validator::make + UpdateTechnicalSheetVersionRequest::rules()/messages()/withValidator()' . PHP_EOL;
echo '# nenhuma escrita: a validacao roda em memoria, sem persistencia' . PHP_EOL . PHP_EOL;

$resultados = [
    validar('1) MO sec 4.3 - recurso 1 e material 3 nas 3 etapas (antes: 6 erros)', $mo, []),
    validar('2) controle A - itens distintos por etapa (antes: OK)', $controleA, []),
    validar('3) controle B - recurso 1 nas etapas 0 e 1 (antes: 2 erros; agora aceito)', $controleB, []),
    validar(
        '4) controle B + recurso repetido DENTRO da etapa 0 (continua invalido)',
        $recursoInterno,
        ['stages.0.resources.1.productive_resource_id']
    ),
    validar(
        '5) controle A + material repetido DENTRO da etapa 2 (continua invalido)',
        $materialInterno,
        ['stages.2.materials.1.material_id']
    ),
];

$conformes = count(array_filter($resultados));

echo '### resumo: ' . $conformes . '/' . count($resultados) . ' casos conformes' . PHP_EOL;

exit($conformes === count($resultados) ? 0 : 1);
