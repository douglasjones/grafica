<?php

namespace Tests\Unit;

use App\Modules\Commercial\Services\CompositionAssembler;
use App\Modules\Commercial\Support\Cost\ItemCostEffectApplier;
use App\Modules\Commercial\Support\Cost\ItemCostRuleMatcher;
use App\Modules\TechnicalSheets\Services\TechnicalSheetCostService;
use App\Modules\TechnicalSheets\Support\BcMath;
use FilesystemIterator;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use ReflectionClass;
use ReflectionNamedType;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B1-ARQ-FIX-02 §3 — direção única da dependência L3 ↔ L2.
 *
 * O defeito que esta SPEC corrige era **arquitetural**, não funcional: o motor
 * técnico (`TechnicalSheetCostService`, L3) importava `ItemCostRuleMatcher` e
 * `ItemCostEffectApplier` (L2) para aplicar as regras de custo do item, de modo
 * que a camada compartilhada passava a depender da camada comercial — qualquer
 * mudança de vocabulário de regra podia alcançar as fichas técnicas, que não
 * conhecem orçamento. A correção moveu a aplicação de regras para o
 * `CompositionAssembler` (L2) e o DTO/hasher de execução para L3.
 *
 * Um teste de comportamento não protege isso: a conta continua idêntica depois
 * que alguém reintroduz o import (foi exatamente esse o caso na F4). Por isso
 * esta classe verifica a **estrutura** — imports, símbolos e ordem das chamadas
 * — e falha antes de o compilador aceitar o retorno da dependência.
 *
 * ## O que cada caso prova
 *
 * - `T-AL-01`: L3 não importa L2, exceto os modelos de catálogo permitidos
 *   (`CatalogItem`, `CatalogItemAttribute`), que são dado e não regra;
 * - `T-AL-02`: L3 não cita, em código, símbolo de regra/efeito/orçamento — as
 *   menções em docblock (histórico da correção) são permitidas de propósito, o
 *   teste olha só tokens de código;
 * - `T-AL-03`: a aplicação de regras mora em L3? não; mora no assembler. As
 *   portas públicas de L3 são `prepareComposition()`,
 *   `evaluateEffectiveComposition()` e `calculateFromComposition()`, e os DTOs
 *   de execução vivem em `TechnicalSheets\Support\Cost`;
 * - `T-AL-04`: a ordem do §4.11 é a do código — preparar (L3) → aplicar regras
 *   (L2) → julgar custo e calcular (L3). Regra **antes** do D-2, senão o portão
 *   julga a composição da ficha em vez da efetiva;
 * - `T-AL-05`: a aritmética do caminho do dinheiro continua em `BcMath` (strings
 *   decimais), sem `float`/`round()` nativo e com `ceilDiv()` para os lotes de
 *   preparação (D-3).
 */
class ArchitectureLayeringTest extends TestCase
{
    /** Raiz de L3 — motor técnico compartilhado (fichas técnicas). */
    private const L3_ROOT = 'app/Modules/TechnicalSheets';

    /** Raiz de L2 — Comercial (orçamento, configuração de item, regras). */
    private const L2_ROOT = 'app/Modules/Commercial';

    /**
     * Únicas classes de L2 que L3 pode importar (§3.3).
     *
     * Os modelos de catálogo são **dado** consumido pela ficha (produto do item,
     * atributos das variáveis), não regra comercial: a ficha aponta para eles e
     * os presenters os serializam. Qualquer outra classe do Comercial — serviço,
     * suporte, regra, snapshot, exceção — está proibida.
     *
     * @var array<int, string>
     */
    private const ALLOWED_L2_IMPORTS = [
        'App\Modules\Commercial\Models\CatalogItem',
        'App\Modules\Commercial\Models\CatalogItemAttribute',
    ];

    /**
     * Símbolos do Comercial que L3 não pode citar **em código** (§3.1/§3.2).
     *
     * @var array<int, string>
     */
    private const FORBIDDEN_L3_SYMBOLS = [
        'ItemCostRuleMatcher',
        'ItemCostEffectApplier',
        'CostRuleConditionEvaluator',
        'CostRuleVocabulary',
        'ItemCostCodes',
        'ItemConfigurationException',
        'QuoteItemConfiguration',
        'QuoteItemMeasureResolver',
        'QuoteItemCostSnapshot',
        'ItemCostEffectRule',
    ];

    /**
     * Funções de aritmética binária proibidas no caminho do dinheiro (D-3).
     *
     * @var array<int, string>
     */
    private const FORBIDDEN_FLOAT_FUNCTIONS = [
        'floatval',
        'doubleval',
        'round',
        'ceil',
        'floor',
        'intdiv',
        'number_format',
        'fmod',
        'fdiv',
    ];


    /**
     * T-AL-01 — L3 importa L2 apenas nos modelos de catálogo permitidos.
     */
    public function test_t_al_01_technical_sheets_layer_does_not_import_the_commercial_layer(): void
    {
        $files = $this->l3PhpFiles();
        $this->assertNotEmpty($files, 'A varredura de L3 não encontrou nenhum arquivo — verificação inválida.');

        $offenders = [];

        foreach ($files as $file) {
            $code = $this->codeWithoutComments($file);

            $this->assertDoesNotMatchRegularExpression(
                '/^\s*use\s+[^;{]*\{/m',
                $code,
                sprintf(
                    'O arquivo %s usa `use` de grupo, que esta verificação não sabe expandir. '
                    . 'Troque por imports individuais para não abrir um buraco no T-AL-01.',
                    $this->relative($file)
                )
            );

            preg_match_all('/^\s*use\s+([A-Za-z_\\\\][A-Za-z0-9_\\\\]*)\s*(?:as\s+\w+\s*)?;/m', $code, $matches);

            foreach ($matches[1] as $import) {
                if ($this->isAllowedL2Import($import)) {
                    continue;
                }

                if (! str_starts_with($import, 'App\\Modules\\Commercial\\')) {
                    continue;
                }

                $offenders[] = $this->relative($file) . ' → ' . $import;
            }
        }

        $this->assertSame(
            [],
            $offenders,
            'L3 (fichas técnicas) não pode importar L2 (Comercial) fora dos modelos de catálogo. '
            . 'Aplicação de regra de custo é responsabilidade do CompositionAssembler '
            . '(SPEC GRAF-COM-B1-ARQ-FIX-02 §3.1).' . PHP_EOL . implode(PHP_EOL, $offenders)
        );
    }

    /**
     * T-AL-02 — L3 não cita símbolo de regra/efeito/orçamento em código.
     */
    public function test_t_al_02_technical_sheets_layer_does_not_name_commercial_rule_symbols(): void
    {
        $files = $this->l3PhpFiles();
        $this->assertNotEmpty($files, 'A varredura de L3 não encontrou nenhum arquivo — verificação inválida.');

        $offenders = [];

        foreach ($files as $file) {
            foreach ($this->significantTokens($file) as $token) {
                if (! in_array($token['id'], [T_STRING, T_NAME_QUALIFIED, T_NAME_FULLY_QUALIFIED], true)) {
                    continue;
                }

                $symbol = $this->lastSegment((string) $token['text']);

                if (! in_array($symbol, self::FORBIDDEN_L3_SYMBOLS, true)) {
                    continue;
                }

                $offenders[] = sprintf('%s:%d → %s', $this->relative($file), $token['line'], $symbol);
            }
        }

        $this->assertSame(
            [],
            $offenders,
            'Nenhum símbolo comercial de regra, efeito, configuração ou orçamento pode aparecer em L3. '
            . 'As menções históricas em docblock são permitidas; estas são de código.'
            . PHP_EOL . implode(PHP_EOL, $offenders)
        );
    }

    /**
     * T-AL-03 — regra em L2, portas neutras em L3, DTO/hasher em L3.
     */
    public function test_t_al_03_rule_application_lives_in_the_commercial_layer(): void
    {
        $engine = new ReflectionClass(TechnicalSheetCostService::class);
        $assembler = new ReflectionClass(CompositionAssembler::class);

        $this->assertFalse(
            $engine->hasMethod('applyCostRules'),
            'A aplicação de regras não pode voltar para L3: sem configuração comercial, '
            . 'o motor não tem como decidir qual regra vale (SPEC GRAF-COM-B1-ARQ-FIX-02 §3.1).'
        );
        $this->assertTrue(
            $assembler->hasMethod('applyCostRules'),
            'A aplicação de regras pertence ao CompositionAssembler (L2), que lê a configuração do item.'
        );

        foreach (['prepareComposition', 'evaluateEffectiveComposition', 'calculateFromComposition'] as $port) {
            $this->assertTrue($engine->hasMethod($port), sprintf('A porta pública %s() não existe em L3.', $port));
            $this->assertTrue(
                $engine->getMethod($port)->isPublic(),
                sprintf('A porta %s() precisa ser pública para o assembler (L2) chamá-la.', $port)
            );
        }

        $engineTypes = $this->constructorParameterTypes($engine);
        $assemblerTypes = $this->constructorParameterTypes($assembler);

        $this->assertNotContains(
            ItemCostRuleMatcher::class,
            $engineTypes,
            'O motor (L3) não pode depender do ItemCostRuleMatcher (L2).'
        );
        $this->assertNotContains(
            ItemCostEffectApplier::class,
            $engineTypes,
            'O motor (L3) não pode depender do ItemCostEffectApplier (L2).'
        );
        $this->assertContains(
            ItemCostRuleMatcher::class,
            $assemblerTypes,
            'O assembler (L2) deve receber o ItemCostRuleMatcher pelo construtor.'
        );
        $this->assertContains(
            ItemCostEffectApplier::class,
            $assemblerTypes,
            'O assembler (L2) deve receber o ItemCostEffectApplier pelo construtor.'
        );

        // Os DTOs de execução são neutros (não têm regra) e passaram a morar em L3.
        $this->assertFileExists(
            base_path(self::L3_ROOT . '/Support/Cost/AppliedCostComposition.php'),
            'AppliedCostComposition é DTO neutro de execução e deve viver em TechnicalSheets\Support\Cost.'
        );
        $this->assertFileExists(
            base_path(self::L3_ROOT . '/Support/Cost/CompositionHasher.php'),
            'CompositionHasher é função pura de DTOs e deve viver em TechnicalSheets\Support\Cost.'
        );
        $this->assertFileDoesNotExist(
            base_path(self::L2_ROOT . '/Support/Cost/AppliedCostComposition.php'),
            'AppliedCostComposition não pode voltar para o namespace do Comercial.'
        );
        $this->assertFileDoesNotExist(
            base_path(self::L2_ROOT . '/Support/Cost/CompositionHasher.php'),
            'CompositionHasher não pode voltar para o namespace do Comercial.'
        );
    }

    /**
     * T-AL-04 — ordem do §4.11 preservada: preparar → aplicar regras → calcular.
     *
     * A regra precisa ser aplicada **antes** do portão D-2; se rodar depois, o
     * veredito de custo zero julga a composição da ficha em vez da efetiva e o
     * orçamento passa a recusar item que a configuração tornou custeável.
     */
    public function test_t_al_04_rules_are_applied_before_the_cost_gates(): void
    {
        $source = $this->codeWithoutComments(base_path(self::L2_ROOT . '/Services/CompositionAssembler.php'));

        $this->assertStringContainsString(
            'public function applyCostRules(',
            $source,
            'O assembler (L2) precisa implementar a aplicação de regras.'
        );

        $prepared = strpos($source, 'prepareComposition(');
        $applied = strpos($source, '$this->applyCostRules(');
        $evaluated = strpos($source, 'evaluateEffectiveComposition(');

        $this->assertNotFalse($prepared, 'O assembler deve chamar prepareComposition() (L3).');
        $this->assertNotFalse($applied, 'O assembler deve chamar $this->applyCostRules() entre as duas portas de L3.');
        $this->assertNotFalse($evaluated, 'O assembler deve chamar evaluateEffectiveComposition() (L3).');

        $this->assertTrue(
            $prepared < $applied,
            'A preparação (L3) vem antes da aplicação de regras (L2): as regras incidem sobre a '
            . 'composição preparada, não sobre uma cópia parcial.'
        );
        $this->assertTrue(
            $applied < $evaluated,
            'A aplicação de regras (L2) vem antes do julgamento de custo (L3): o portão D-2 '
            . 'precisa julgar a composição efetiva (SPEC GRAF-COM-B1-ARQ-FIX-02 §4.11).'
        );
    }

    /**
     * T-AL-05 — aritmética decimal (D-3) e lotes por divisão exata.
     */
    public function test_t_al_05_money_arithmetic_is_decimal_and_batches_are_exact(): void
    {
        $files = $this->l3MoneyFiles();
        $this->assertNotEmpty(
            $files,
            'A varredura do caminho do dinheiro não encontrou arquivos — verificação inválida.'
        );

        $offenders = [];

        foreach ($files as $file) {
            $tokens = $this->significantTokens($file);

            foreach ($tokens as $index => $token) {
                if ($token['id'] === T_DOUBLE_CAST) {
                    $offenders[] = sprintf(
                        '%s:%d → cast %s',
                        $this->relative($file),
                        $token['line'],
                        trim($token['text'])
                    );

                    continue;
                }

                if ($token['id'] !== T_STRING) {
                    continue;
                }

                $name = strtolower((string) $token['text']);

                if (! in_array($name, self::FORBIDDEN_FLOAT_FUNCTIONS, true)) {
                    continue;
                }

                $next = $tokens[$index + 1] ?? null;
                $previous = $tokens[$index - 1] ?? null;

                // Só interessa chamada global: `round(`, não `BcMath::round(` nem `function round(`.
                if ($next === null || $next['text'] !== '(') {
                    continue;
                }

                if ($previous !== null && in_array($previous['text'], ['::', '->', '?->', 'function', 'const'], true)) {
                    continue;
                }

                $offenders[] = sprintf('%s:%d → %s()', $this->relative($file), $token['line'], $name);
            }
        }

        $this->assertSame(
            [],
            $offenders,
            'O caminho do dinheiro usa strings decimais via BcMath; `float` e arredondamento '
            . 'nativo reintroduzem erro binário (D-3).' . PHP_EOL . implode(PHP_EOL, $offenders)
        );

        $engine = $this->codeWithoutComments(base_path(self::L3_ROOT . '/Services/TechnicalSheetCostService.php'));

        $this->assertStringContainsString(
            'BcMath::ceilDiv(',
            $engine,
            'Preparação e custo fixo valem uma vez por lote com ceil(Q / BQ) exato (D-3).'
        );
        $this->assertTrue(
            (new ReflectionClass(BcMath::class))->hasMethod('ceilDiv'),
            'BcMath::ceilDiv() é a única divisão com teto autorizada para lotes (D-3).'
        );
    }

    /**
     * Arquivos PHP de L3 (motor técnico compartilhado).
     *
     * @return array<int, string>
     */
    private function l3PhpFiles(): array
    {
        return $this->phpFilesUnder(base_path(self::L3_ROOT));
    }

    /**
     * Arquivos de L3 que efetuam a aritmética do custo (D-3).
     *
     * @return array<int, string>
     */
    private function l3MoneyFiles(): array
    {
        $files = array_merge(
            [base_path(self::L3_ROOT . '/Services/TechnicalSheetCostService.php')],
            $this->phpFilesUnder(base_path(self::L3_ROOT . '/Support/Cost')),
            [base_path(self::L3_ROOT . '/Support/BcMath.php')]
        );

        return array_values(array_filter($files, static fn (string $file): bool => is_file($file)));
    }

    /**
     * @return array<int, string> caminhos absolutos, em ordem estável
     */
    private function phpFilesUnder(string $root): array
    {
        if (! is_dir($root)) {
            return [];
        }

        $files = [];
        $iterator = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS)
        );

        /** @var \SplFileInfo $file */
        foreach ($iterator as $file) {
            if ($file->isFile() && $file->getExtension() === 'php') {
                $files[] = $file->getPathname();
            }
        }

        sort($files);

        return $files;
    }

    /**
     * Conteúdo do arquivo sem comentários nem docblocks.
     *
     * Um import continua visível (é código), mas a menção histórica em docblock
     * — inclusive a que explica a correção — não conta como dependência.
     */
    private function codeWithoutComments(string $file): string
    {
        $code = '';

        foreach (token_get_all((string) file_get_contents($file)) as $raw) {
            if (is_array($raw) && in_array($raw[0], [T_COMMENT, T_DOC_COMMENT], true)) {
                continue;
            }

            $code .= is_array($raw) ? $raw[1] : $raw;
        }

        return $code;
    }

    /**
     * Tokens significativos (sem espaços, comentários e docblocks) com a linha
     * em que cada um começa.
     *
     * @return array<int, array{id: int|null, text: string, line: int}>
     */
    private function significantTokens(string $file): array
    {
        $tokens = [];
        $currentLine = 1;

        foreach (token_get_all((string) file_get_contents($file)) as $raw) {
            if (is_array($raw)) {
                [$id, $text] = [$raw[0], $raw[1]];
            } else {
                [$id, $text] = [null, $raw];
            }

            $line = $currentLine;
            $currentLine += substr_count($text, "\n");

            if (in_array($id, [T_WHITESPACE, T_COMMENT, T_DOC_COMMENT], true)) {
                continue;
            }

            $tokens[] = ['id' => $id, 'text' => $text, 'line' => $line];
        }

        return $tokens;
    }

    /**
     * O import é um dos modelos de catálogo permitidos em L3?
     */
    private function isAllowedL2Import(string $import): bool
    {
        return in_array($import, self::ALLOWED_L2_IMPORTS, true);
    }

    private function lastSegment(string $symbol): string
    {
        $position = strrpos($symbol, '\\');

        return $position === false ? $symbol : substr($symbol, $position + 1);
    }

    /**
     * Tipos das dependências injetadas no construtor (só tipos nomeados).
     *
     * @return array<int, string>
     */
    private function constructorParameterTypes(ReflectionClass $class): array
    {
        $types = [];
        $constructor = $class->getConstructor();

        if ($constructor === null) {
            return $types;
        }

        foreach ($constructor->getParameters() as $parameter) {
            $type = $parameter->getType();

            if ($type instanceof ReflectionNamedType) {
                $types[] = $type->getName();
            }
        }

        return $types;
    }

    private function relative(string $file): string
    {
        return str_replace(base_path() . DIRECTORY_SEPARATOR, '', $file);
    }
}

