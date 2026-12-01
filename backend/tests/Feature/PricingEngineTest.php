<?php

namespace Tests\Feature;

use App\Modules\Commercial\Models\ItemCostEffectRule;
use App\Modules\Commercial\Services\PricingService;
use App\Modules\Commercial\Services\QuoteItemPriceSnapshotService;
use App\Modules\Commercial\Support\Cost\ItemCostEffectApplier;
use App\Modules\Commercial\Support\Pricing\PriceResult;
use App\Modules\Commercial\Support\Pricing\PricingCodes;
use App\Modules\Commercial\Support\Pricing\PricingException;
use App\Modules\Commercial\Support\Pricing\PricingHasher;
use App\Modules\Commercial\Support\Pricing\PricingMechanism;
use App\Modules\Permissions\Models\Module;
use App\Modules\TechnicalSheets\Services\TechnicalSheetCostService;
use App\Services\Audit\AuditLogService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Tests\Support\BuildsPricingFixtures;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §13.9 — `T-PZ-01…08` do **motor** de precificação
 * (entregável **F6-A**, gate **H1**).
 *
 * O serviço é exercitado **por unidade**, como §6.1 manda: a superfície HTTP é
 * do **F6-B** (`CB1-E12`…`CB1-E16`, em `PricingPolicyHttpTest`) e quem chama o
 * motor é o L2 do orçamento (B2) ou este teste. A política é de **fixture** por
 * decisão de contrato (`H1`, §19.1) — não há markup aprovado (`P-B1-11`), então
 * nenhum valor aqui é "o valor do produto": eles são entradas do cenário.
 *
 * As expectativas de dinheiro são **externas** e escritas à mão: o custo base é
 * o homologado do 04.C1 (`Q` = 1.000 → materiais 188,10 + tempo 1.030,00 +
 * preparação 20,00 = **1.238,10**). O `price_hash` é conferido contra o
 * `sha256` do JSON canônico montado **no teste**, não contra o hasher de
 * produção — senão a prova seria circular.
 *
 * ## Cobertura declarada (`F6A-C01`)
 *
 * `T-PZ-05` e `T-PZ-09` são, no contrato, casos de **superfície**
 * (`CB1-E15`/`CB1-E16`: `201`, `405/404`, `403`, `deny` de agente). A superfície
 * chegou no **F6-B** e a metade operativa é provada em `PricingPolicyHttpTest`;
 * aqui eles cobrem o que é observável **sem** superfície — imutabilidade dos
 * registros, ausência de caminho de agente e o estado de partida do escopo — e
 * a superfície passou a ser **também** observável (rotas e serviços existem),
 * o que estes casos agora fixam como contrato.
 */
class PricingEngineTest extends TestCase
{
    use BuildsPricingFixtures;
    use DatabaseTransactions;

    /** Custo total homologado do 04.C1 para Q = 1.000 (`T-RL-01`), escala do motor. */
    private const COST_TOTAL = '1238.1000';

    /**
     * `T-PZ-01` — ausência de configuração ⇒ `422 pricing.policy_missing`.
     *
     * Nenhum valor numérico na resposta, `code` de **ausência** (não
     * `not_found`) e mensagem que orienta configurar — nada de heurística.
     */
    public function test_t_pz_01_ausencia_de_politica_nao_arbitra_preco(): void
    {
        $scenario = $this->pricingScenario('PZ-01');
        $companyId = (int) $scenario['context']['company']->id;

        $this->assertSame(self::COST_TOTAL, $scenario['cost']->result['totals']['total']);

        try {
            $this->pricingService()->quoteForCompany($companyId, (int) $scenario['cost']->id, null);
            $this->fail('Sem versão de política a precificação não pode arbitrar valor.');
        } catch (PricingException $exception) {
            $this->assertSame(PricingCodes::POLICY_MISSING, $exception->pricingCode());
            $this->assertSame('pricing_policy_version_id', $exception->field());
            $this->assertSame(422, $exception->status);

            $response = $exception->render(request());
            $payload = $response->getData(true);

            $this->assertSame(422, $response->getStatusCode());
            $this->assertSame('pricing.policy_missing', $payload['code']);
            $this->assertSame(['pricing_policy_version_id'], array_keys($payload['errors']));
            $this->assertSame(
                'Política de precificação não configurada.',
                $payload['errors']['pricing_policy_version_id'][0]
            );

            // DA-03: a recusa não traz número nenhum — nem custo, nem markup.
            $this->assertSame(0, preg_match('/\d/', $payload['message']));
            $this->assertStringNotContainsString('1238', json_encode($payload, JSON_UNESCAPED_UNICODE));
        }
    }

    /**
     * `T-PZ-02` — política incompleta ⇒ `422 pricing.policy_incomplete`; e
     * **override `0.0000`** precifica pelo custo (prova de que `0` ≠ ausente).
     */
    public function test_t_pz_02_politica_incompleta_e_override_zero(): void
    {
        $scenario = $this->pricingScenario('PZ-02');
        $itemId = (int) $scenario['context']['item']->id;

        // (a) versão **sem** padrão e **sem** linha do item: não há preço.
        $incomplete = $this->pricingVersion($this->pricingPolicy($scenario['context'], 'Sem padrão'), null);

        try {
            $this->pricingService()->quote($scenario['cost'], $incomplete);
            $this->fail('Versão sem markup não pode produzir preço.');
        } catch (PricingException $exception) {
            $this->assertSame(PricingCodes::POLICY_INCOMPLETE, $exception->pricingCode());
            $this->assertSame('markup_percent', $exception->field());
            $this->assertSame(422, $exception->status);
            $this->assertArrayHasKey('markup_percent', $exception->errors());
        }

        // (b) `default` ausente + override `0.0000` ⇒ preço **igual ao custo**.
        $zeroed = $this->pricingVersion(
            $this->pricingPolicy($scenario['context'], 'Vender pelo custo'),
            null,
            [['catalog_item_id' => $itemId, 'markup_percent' => '0.0000']]
        );

        $price = $this->pricingService()->quote($scenario['cost'], $zeroed);

        $this->assertSame('1238.10', $price->totalPrice);
        $this->assertSame('0.0000', $price->markupPercent);
        $this->assertSame(PricingMechanism::SOURCE_ITEM_OVERRIDE, $price->markupSource);

        // (c) `0.0000` no **padrão** também vale — ausência é só `null`.
        $zeroDefault = $this->pricingVersion($this->pricingPolicy($scenario['context'], 'Padrão zero'), '0.0000');
        $fromDefault = $this->pricingService()->quote($scenario['cost'], $zeroDefault);

        $this->assertSame('1238.10', $fromDefault->totalPrice);
        $this->assertSame(PricingMechanism::SOURCE_POLICY_DEFAULT, $fromDefault->markupSource);

        // (d) o override do item vence o padrão da versão.
        $overridden = $this->pricingVersion(
            $this->pricingPolicy($scenario['context'], 'Override vence'),
            '20.0000',
            [['catalog_item_id' => $itemId, 'markup_percent' => '10.0000']]
        );

        $winner = $this->pricingService()->quote($scenario['cost'], $overridden);

        $this->assertSame('10.0000', $winner->markupPercent);
        // 1.238,10 × 1,10 = 1.361,91 (expectativa externa, escrita à mão).
        $this->assertSame('1361.91', $winner->totalPrice);
    }


    /**
     * `T-PZ-03` — determinismo e payload de prova.
     *
     * O mesmo custo com a mesma versão produz **byte a byte** o mesmo
     * `price_hash`, e esse hash é o `sha256` do JSON canônico montado **no
     * teste** (expectativa externa) com os 15 campos de §6.3.2 — não o do
     * hasher de produção. Também prova `FINAL-01`: `quote()` recebe **dois**
     * argumentos, nenhum deles quantidade.
     */
    public function test_t_pz_03_determinismo_e_payload_do_price_hash(): void
    {
        $scenario = $this->pricingScenario('PZ-03');
        $version = $this->pricingVersion($this->pricingPolicy($scenario['context'], 'Determinismo'), '20.0000');
        $cost = $scenario['cost'];

        $first = $this->pricingService()->quote($cost, $version);
        $second = $this->pricingService()->quote($cost, $version->fresh());

        $this->assertSame($first->priceHash, $second->priceHash);
        $this->assertSame($first->toArray(), $second->toArray());

        // `FINAL-01` — duas entradas, nenhuma quantidade.
        $method = new \ReflectionMethod(PricingService::class, 'quote');
        $this->assertSame(2, $method->getNumberOfParameters());
        $this->assertSame(
            ['snapshot', 'policyVersion'],
            array_map(static fn (\ReflectionParameter $p): string => $p->getName(), $method->getParameters())
        );

        // Payload canônico esperado — escrito à mão (§6.3.2), 15 chaves.
        $expected = [
            'hash_version' => 1,
            'cost_snapshot_id' => (int) $cost->id,
            'cost_hash' => $cost->cost_hash,
            'composition_hash' => $cost->composition_hash,
            'pricing_policy_version_id' => (int) $version->id,
            'policy_hash' => $version->policy_hash,
            'markup_percent' => '20.0000',
            'markup_source' => 'policy_default',
            'base_quantity' => '1000.0000',
            'base_unit' => 'thousand',
            'commercial_factor' => null,
            'rounding_mode' => 'half_up',
            'rounding_scale' => 2,
            'total_price' => '1485.72',
            'currency' => 'BRL',
        ];

        $this->assertSame(array_keys($expected), PriceResult::HASH_PAYLOAD_KEYS);
        $this->assertSame($expected, $first->hashPayload());
        $this->assertCount(15, $first->hashPayload());

        // Prova do hash: canonização reimplementada no teste (chaves ordenadas).
        ksort($expected);
        $canonical = json_encode($expected, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

        $this->assertSame(hash('sha256', $canonical), $first->priceHash);

        // Derivados informativos fora do hash (§4.12.2/§6.3.2).
        $this->assertArrayNotHasKey('unit_price', $first->hashPayload());
        $this->assertArrayNotHasKey('commercial_unit_price', $first->hashPayload());
        $this->assertArrayHasKey('unit_price', $first->toArray());
        // 1.485,72 / 1.000 = 1,485720 · sem fator comercial não há preço "por milheiro".
        $this->assertSame('1.485720', $first->unitPrice);
        $this->assertNull($first->commercialUnitPrice);
    }

    /**
     * `T-PZ-04` — nenhum literal de negócio e nenhum arredondamento
     * configurável (teste de **arquitetura** sobre o fonte).
     *
     * Lido pelo `token_get_all`, com comentários removidos: o que o teste
     * inspeciona é código, não a documentação que cita a fórmula.
     */
    public function test_t_pz_04_sem_literal_de_negocio_nem_arredondamento_configuravel(): void
    {
        $source = $this->strippedSource(PricingService::class);

        // Nada de ponto flutuante nem de arredondamento local.
        $this->assertSame(0, preg_match('/\bfloat\b|\(\s*float\s*\)|floatval|number_format/', $source));
        $this->assertSame(0, preg_match('/(?<![A-Za-z_\\\\])round\s*\(/', $source));
        $this->assertSame(0, preg_match('/\b\d+\.\d+\b/', $source), 'Literal fracionário em PricingService.');

        // O modo e a escala não podem ser redefinidos nem parametrizados aqui.
        $this->assertSame(0, preg_match('/ROUNDING_(MODE|SCALE)\s*=/', $source));
        $this->assertSame(0, preg_match('/function\s+\w+\s*\([^)]*rounding/i', $source));

        // A régua é uma só, e é a homologada (`D-F6-02`).
        $this->assertSame('half_up', PricingMechanism::ROUNDING_MODE);
        $this->assertSame(2, PricingMechanism::ROUNDING_SCALE);
        $this->assertSame('sha256', PricingHasher::ALGORITHM);

        // §11.5 — seis códigos, com status e mensagem fixos.
        $this->assertSame([
            PricingCodes::POLICY_MISSING,
            PricingCodes::POLICY_INCOMPLETE,
            PricingCodes::POLICY_VERSION_INVALID,
            PricingCodes::POLICY_NOT_FOUND,
            PricingCodes::COST_UNAVAILABLE,
            PricingCodes::INVALID_RESULT,
        ], PricingCodes::codes());

        $this->assertSame(422, PricingCodes::status(PricingCodes::POLICY_MISSING));
        $this->assertSame(422, PricingCodes::status(PricingCodes::POLICY_INCOMPLETE));
        $this->assertSame(404, PricingCodes::status(PricingCodes::POLICY_NOT_FOUND));
        $this->assertSame(500, PricingCodes::status(PricingCodes::INVALID_RESULT));

        foreach (PricingCodes::codes() as $code) {
            $this->assertSame(0, preg_match('/[{}]/', PricingCodes::message($code)), $code);
        }

        // `[F6-B]` — a superfície de §5.7 existe e é **fechada**: três `GET` e
        // dois `POST` sob `commercial/pricing-policies`. Nenhuma rota de
        // **preço** (cálculo, snapshot): precificar continua sendo serviço, não
        // HTTP, nesta fase.
        $pricingRoutes = [];

        foreach (Route::getRoutes() as $route) {
            if (! str_contains($route->uri(), 'pricing') && ! str_contains($route->uri(), 'price-snapshot')) {
                continue;
            }

            foreach ($route->methods() as $method) {
                if ($method !== 'HEAD') {
                    $pricingRoutes[] = $method . ' ' . $route->uri();
                }
            }
        }

        sort($pricingRoutes);
        $this->assertSame([
            'GET api/v1/commercial/pricing-policies',
            'GET api/v1/commercial/pricing-policies/permissions',
            'GET api/v1/commercial/pricing-policies/{id}',
            'POST api/v1/commercial/pricing-policies',
            'POST api/v1/commercial/pricing-policies/{id}/versions',
        ], $pricingRoutes);
    }

    /**
     * Fonte sem comentários — o teste de arquitetura olha código, não prosa.
     */
    private function strippedSource(string $class): string
    {
        $file = (new \ReflectionClass($class))->getFileName();
        $this->assertIsString($file);

        $code = '';

        foreach (token_get_all((string) file_get_contents($file)) as $token) {
            if (is_array($token) && in_array($token[0], [T_COMMENT, T_DOC_COMMENT], true)) {
                continue;
            }

            $code .= is_array($token) ? $token[1] : $token;
        }

        return $code;
    }


    /**
     * `T-PZ-05` — versionamento imutável (parte observável **sem** superfície).
     *
     * A metade HTTP do caso (`POST` ⇒ 201, `PUT/PATCH/DELETE` ⇒ 405/404,
     * markup negativo ⇒ `422 policy_version_invalid`, auditoria de cada `POST`)
     * é do **F6-B** (`CB1-E15`/`CB1-E16`) e está em `PricingPolicyHttpTest`. O que
     * se prova aqui é o que sustenta aquela superfície: versão é **append-only**,
     * não há `updated_at` para editar, criar a v2 **não** toca a v1 e o preço
     * congelado na v1 continua apontando a v1.
     */
    public function test_t_pz_05_versao_imutavel_e_preco_preso_na_versao(): void
    {
        $scenario = $this->pricingScenario('PZ-05');
        $companyId = (int) $scenario['context']['company']->id;
        $userId = (int) $scenario['context']['user']->id;

        $policy = $this->pricingPolicy($scenario['context'], 'Imutável');
        $v1 = $this->pricingVersion($policy, '20.0000');
        $v1Hash = (string) $v1->policy_hash;

        $snapshot = $this->priceSnapshots()->freeze(
            $companyId,
            (int) $scenario['cost']->id,
            (int) $v1->id,
            $userId
        );

        $this->assertSame((int) $v1->id, (int) $snapshot->pricing_policy_version_id);
        $this->assertSame('1485.72', $snapshot->total_price);
        $this->assertNull($snapshot->updated_at ?? null);

        // v2 é **outra** linha: a política não é reescrita.
        $v2 = $this->pricingVersion($policy, '35.0000', [], 2);

        $v1After = $v1->fresh();

        $this->assertSame('20.0000', $v1After->default_markup_percent);
        $this->assertSame($v1Hash, $v1After->policy_hash);
        $this->assertSame(1, (int) $v1After->version);
        $this->assertSame(2, (int) $v2->version);
        $this->assertNotSame((string) $v2->policy_hash, $v1Hash);

        // O preço da v1 continua reproduzível e idêntico ao gravado.
        $repriced = $this->pricingService()->quote($scenario['cost'], $v1After);

        $this->assertSame($snapshot->price_hash, $repriced->priceHash);
        $this->assertSame('1485.72', $repriced->totalPrice);

        // Precificar com a v2 dá outro preço — e não mexe no snapshot da v1.
        $fromV2 = $this->pricingService()->quote($scenario['cost'], $v2);

        $this->assertSame('1671.44', $fromV2->totalPrice); // 1.238,10 × 1,35
        $this->assertNotSame($repriced->priceHash, $fromV2->priceHash);

        $frozen = $snapshot->fresh();

        $this->assertSame((int) $v1->id, (int) $frozen->pricing_policy_version_id);
        $this->assertSame($snapshot->price_hash, $frozen->price_hash);
        $this->assertSame('1485.72', $frozen->total_price);

        // `[F6-B]` — a superfície de §5.7 **existe** (`PricingPolicyService`,
        // `StorePricingPolicyVersionRequest`), o que não muda o que este caso
        // prova: criar a v2 pela rota não reescreve a v1 e o preço congelado
        // continua preso à versão em que nasceu.
        $this->assertTrue(class_exists('App\Modules\Commercial\Services\PricingPolicyService'));
        $this->assertTrue(class_exists('App\Modules\Commercial\Requests\StorePricingPolicyVersionRequest'));
    }


    /**
     * `T-PZ-06` — arredondamento **único** (`D-F6-02`): `HALF_UP`, escala 2,
     * aplicado uma vez sobre o produto exato.
     *
     * Os casos discriminam: `15.0000` cai exatamente na metade do centavo
     * (1.423,815 → **1.423,82**, não 1.423,81) e `7.5000` produz
     * 1.330,9575, onde **truncar** daria 1.330,95. `unit_price` e
     * `commercial_unit_price` saem do total **já arredondado** e não o
     * recompõem — o item é vendido por milheiro (`f_c` = 1.000), que é onde
     * `P-B1-21` erra por mil.
     */
    public function test_t_pz_06_arredondamento_unico_half_up_escala_2(): void
    {
        $scenario = $this->pricingScenario('PZ-06', ['commercialFactor' => '1000']);
        $policy = $this->pricingPolicy($scenario['context'], 'Régua única');

        // A borda literal do contrato.
        $this->assertSame('1.01', PricingMechanism::totalPrice('1.0050', '0.0000'));
        $this->assertSame('1.00', PricingMechanism::totalPrice('1.0049', '0.0000'));

        $cases = [
            '20.0000' => '1485.72',
            '15.0000' => '1423.82', // metade do centavo sobe
            '7.5000' => '1330.96',  // truncar daria 1.330,95
            '12.3456' => '1390.95', // 1.390,9508… → 1.390,95 (meio aplicado uma só vez)
            '0.0000' => '1238.10',  // preço = custo
            '100.0000' => '2476.20',
        ];

        $number = 1;

        foreach ($cases as $markup => $expectedTotal) {
            $version = $this->pricingVersion($policy, $markup, [], $number++);
            $price = $this->pricingService()->quote($scenario['cost'], $version);

            $this->assertSame($expectedTotal, $price->totalPrice, "markup {$markup}");
            $this->assertSame('half_up', $price->roundingMode);
            $this->assertSame(2, $price->roundingScale);

            // Derivados do total arredondado, em 6 casas (expectativa montada aqui).
            $this->assertSame(bcdiv($expectedTotal, '1000', 6), $price->unitPrice);
            $this->assertSame(bcmul($expectedTotal, '1', 6), $price->commercialUnitPrice);
            $this->assertSame(
                0,
                bccomp(bcmul((string) $price->unitPrice, '1000', 6), $expectedTotal, 2),
                'O unitário não pode recompor o total com sobra.'
            );
        }
    }


    /**
     * `T-PZ-07` — isolamento entre empresas (§8.6).
     *
     * Recurso de outra empresa é tratado como **inexistente**: snapshot ⇒
     * `cost_unavailable`, versão de política ⇒ `policy_not_found` (404) — e
     * `quote()` recusa a combinação mesmo recebendo os dois objetos já
     * carregados. A linha de markup gravada com `company_id` estranho **não**
     * entra no cálculo **nem** no `policy_hash`: se entrasse, o preço mudaria e
     * a conferência do hash acusaria `invalid_result`.
     */
    public function test_t_pz_07_isolamento_entre_empresas(): void
    {
        $mine = $this->pricingScenario('PZ-07A');
        $theirs = $this->pricingScenario('PZ-07B');

        $myCompanyId = (int) $mine['context']['company']->id;
        $theirCompanyId = (int) $theirs['context']['company']->id;

        $myPolicy = $this->pricingPolicy($mine['context'], 'Minha política');
        $myVersion = $this->pricingVersion($myPolicy, '20.0000');
        $theirVersion = $this->pricingVersion($this->pricingPolicy($theirs['context'], 'Alheia'), '50.0000');

        // Snapshot **meu**, versão **deles**: 404 de política.
        try {
            $this->pricingService()->quoteForCompany($myCompanyId, (int) $mine['cost']->id, (int) $theirVersion->id);
            $this->fail('Versão de outra empresa não pode precificar.');
        } catch (PricingException $exception) {
            $this->assertSame(PricingCodes::POLICY_NOT_FOUND, $exception->pricingCode());
            $this->assertSame(404, $exception->status);
        }

        // Snapshot **deles**, minha empresa: o snapshot "não existe".
        try {
            $this->pricingService()->quoteForCompany($myCompanyId, (int) $theirs['cost']->id, (int) $myVersion->id);
            $this->fail('Snapshot de outra empresa não pode precificar.');
        } catch (PricingException $exception) {
            $this->assertSame(PricingCodes::COST_UNAVAILABLE, $exception->pricingCode());
            $this->assertSame(422, $exception->status);
        }

        // Objetos já carregados: a recusa é a mesma.
        try {
            $this->pricingService()->quote($mine['cost'], $theirVersion);
            $this->fail('`quote()` não pode aceitar empresa cruzada.');
        } catch (PricingException $exception) {
            $this->assertSame(PricingCodes::POLICY_NOT_FOUND, $exception->pricingCode());
            $this->assertSame(404, $exception->status);
        }

        // Baseline antes da linha estranha.
        $baseline = $this->pricingService()->quote($mine['cost'], $myVersion);
        $this->assertSame('1485.72', $baseline->totalPrice);

        // Markup gravado com a empresa **errada** para a minha versão e o meu item.
        // 99% aplicado daria 2.463,82 — se o preço mudar, o filtro não existe.
        $foreignRow = $this->pricingMarkupRow(
            $theirCompanyId,
            (int) $myVersion->id,
            (int) $mine['context']['item']->id,
            '99.0000'
        );

        $afterForeignRow = $this->pricingService()->quote($mine['cost'], $myVersion->fresh());

        $this->assertSame('policy_default', $afterForeignRow->markupSource);
        $this->assertSame('20.0000', $afterForeignRow->markupPercent);
        $this->assertSame($baseline->priceHash, $afterForeignRow->priceHash);
        $this->assertSame((int) $theirCompanyId, (int) $foreignRow->company_id);
    }


    /**
     * `T-PZ-08` — **sem realimentação**: o preço não volta para o custo.
     *
     * Criar e versionar política e congelar preço **não** alteram `cost_hash`
     * nem `composition_hash` — mesmos valores antes e depois. Além do número, o
     * fonte é conferido: o motor de custo e o aplicador de regras não citam
     * nada de preço.
     */
    public function test_t_pz_08_preco_nao_realimenta_custo(): void
    {
        $scenario = $this->pricingScenario('PZ-08');
        $context = $scenario['context'];
        $fixture = $scenario['fixture'];
        $companyId = (int) $context['company']->id;

        $costHashBefore = $scenario['cost']->cost_hash;
        $compositionHashBefore = $scenario['cost']->composition_hash;
        $rulesBefore = ItemCostEffectRule::query()->count();

        $engineBefore = $this->pricingCostEngine()->calculate(
            $companyId,
            (int) $fixture['sheet']->id,
            (int) $fixture['version']->id,
            '1000'
        );

        $this->assertSame($costHashBefore, $engineBefore['result']['cost_hash']);
        $this->assertSame(self::COST_TOTAL, $engineBefore['result']['totals']['total']);

        // Precificar duas vezes, com duas versões de política.
        $policy = $this->pricingPolicy($context, 'Sem realimentação');
        $v1 = $this->pricingVersion($policy, '20.0000');

        $priceV1 = $this->priceSnapshots()->freeze(
            $companyId,
            (int) $scenario['cost']->id,
            (int) $v1->id,
            (int) $context['user']->id
        );

        $v2 = $this->pricingVersion($policy, '80.0000', [], 2);
        $priceV2 = $this->priceSnapshots()->freeze(
            $companyId,
            (int) $scenario['cost']->id,
            (int) $v2->id,
            (int) $context['user']->id
        );

        $this->assertNotSame($priceV1->price_hash, $priceV2->price_hash);
        $this->assertSame('2228.58', $priceV2->total_price); // 1.238,10 × 1,80

        // O custo continua idêntico — nem hash, nem dinheiro, nem regras.
        $engineAfter = $this->pricingCostEngine()->calculate(
            $companyId,
            (int) $fixture['sheet']->id,
            (int) $fixture['version']->id,
            '1000'
        );

        $this->assertSame($costHashBefore, $engineAfter['result']['cost_hash']);
        $this->assertSame($compositionHashBefore, $engineAfter['result']['composition_hash']);
        $this->assertSame(self::COST_TOTAL, $engineAfter['result']['totals']['total']);
        $this->assertSame($rulesBefore, ItemCostEffectRule::query()->count());

        $costSnapshotAfter = $scenario['cost']->fresh();

        $this->assertSame($costHashBefore, $costSnapshotAfter->cost_hash);
        $this->assertSame($compositionHashBefore, $costSnapshotAfter->composition_hash);

        // Prova de fonte: nenhum dos dois lados do custo conhece preço.
        foreach ([TechnicalSheetCostService::class, ItemCostEffectApplier::class] as $class) {
            $source = strtolower($this->strippedSource($class));

            $this->assertSame(
                0,
                preg_match('/pricingservice|pricingpolicy|pricinghasher|price_snapshot|price_hash|quoteitemprice/', $source),
                $class . ' referencia preço.'
            );
        }
    }


    /**
     * `T-PZ-09` — governança humano × agente (parte observável **sem**
     * superfície, `F6A-C01`).
     *
     * O caso do contrato (`commercial.pricing_policies`: humano autorizado ⇒
     * 201 + auditoria, humano sem permissão ⇒ 403, agente sem `AutonomyPolicy`
     * ⇒ `deny`) depende de `CB1-E15`, que é **F6-B**. O que a F6-A pode — e
     * deve — provar é o estado de partida: **não** existe escopo
     * `commercial.pricing_policies` provisionado, **não** existe ferramenta de
     * agente nem tabela de autonomia, e a **única** escrita de preço que existe
     * (o snapshot) é atribuída a um humano identificado, com `origin` `api`.
     */
    public function test_t_pz_09_governanca_parte_observavel_sem_superficie(): void
    {
        $scenario = $this->pricingScenario('PZ-09');
        $context = $scenario['context'];
        $companyId = (int) $context['company']->id;
        $userId = (int) $context['user']->id;

        // (a) O escopo de escrita da política existe desde a **M-C** (F6-B) e
        // continua **sem rota** (`route = NULL`): provisionado para a matriz de
        // perfis, não publicado como item de menu. A prova completa de `T-PZ-09`
        // (201 + auditoria, 403 sem permissão) é do `PricingPolicyHttpTest`.
        $this->assertSame(1, Module::query()->where('slug', 'commercial.pricing_policies')->count());
        $this->assertNull(
            Module::query()->where('slug', 'commercial.pricing_policies')->value('route'),
            'O escopo da política não publica item de menu (§5.7).'
        );
        $this->assertSame(1, Module::query()->where('slug', 'commercial.cost_rules')->count());

        // (b) Nada de agente: sem ferramenta, sem política de autonomia.
        $this->assertFalse(Schema::hasTable('agent_tools'));
        $this->assertFalse(class_exists('App\Services\Agents\AutonomyPolicy'));

        // (c) A escrita existente é humana, identificada e auditada — com prova.
        $version = $this->pricingVersion($this->pricingPolicy($context, 'Governança'), '20.0000');

        $snapshot = $this->priceSnapshots()->freeze(
            $companyId,
            (int) $scenario['cost']->id,
            (int) $version->id,
            $userId
        );

        $audit = DB::table('audit_log')
            ->where('action', QuoteItemPriceSnapshotService::AUDIT_CREATED)
            ->where('entity', 'quote_item_price_snapshot')
            ->where('entity_id', (int) $snapshot->id)
            ->first();

        $this->assertNotNull($audit, 'Toda escrita de preço precisa de auditoria.');
        $this->assertSame((int) $userId, (int) $audit->user_id);
        $this->assertSame($companyId, (int) $audit->company_id);
        $this->assertSame(AuditLogService::ORIGIN_API, (string) $audit->origin);
        $this->assertNull($audit->before_json);

        $after = json_decode((string) $audit->after_json, true);

        $this->assertSame($snapshot->price_hash, $after['price_hash']);
        $this->assertSame((int) $version->id, (int) $after['pricing_policy_version_id']);
    }
}

