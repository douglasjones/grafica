<?php
require '/var/www/html/vendor/autoload.php';
$app = require '/var/www/html/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$file = $argv[1];
$payload = json_decode(file_get_contents($file), true);
$request = new App\Modules\TechnicalSheets\Requests\UpdateTechnicalSheetVersionRequest();
$validator = Illuminate\Support\Facades\Validator::make($payload, $request->rules(), $request->messages());
echo 'ARQ=' . basename($file) . ' ETAPAS=' . count($payload['stages']) . PHP_EOL;
if ($validator->fails()) {
    echo "VALIDACAO_FALHOU" . PHP_EOL;
    foreach ($validator->errors()->toArray() as $field => $messages) { echo '  ' . $field . ' => ' . implode(' | ', $messages) . PHP_EOL; }
    exit(2);
}
echo "VALIDACAO_OK" . PHP_EOL;
