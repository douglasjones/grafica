<?php

namespace Tests\Feature;

use App\Modules\Commercial\Controllers\PriceCalculationController;
use App\Modules\Commercial\Models\PricingPolicyVersion;
use App\Modules\Commercial\Models\QuoteItemCostSnapshot;
use App\Modules\Commercial\Requests\CalculateItemPriceRequest;
use App\Modules\Commercial\Support\Pricing\PriceResult;
use App\Modules\Commercial\Support\Pricing\PricingCodes;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Support\BuildsPricingFixtures;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B2-DEV-08-**R2** — superfície da **operação de preço**
 * (`POST /api/v1/commercial/cost-snapshots/{id}/price`, ARQ-02 **R9** §4.12.1 e
 * §5.8.1), com `PC-3 = A`: calcula e devolve, **não grava**.
 *
 * O caminho é o **de produção**: login real, token Sanctum, `company.context`,
 * `module.permission:commercial.pricing,create`, `CalculateItemPriceRequest`
 * (camada 1), `PriceCalculationController`, `PricingService::quoteForCompany()`
 * e `PriceResult::toArray()`. O motor é objeto de `PricingEngineTest`
 * (`T-PZ-01…09`); aqui se prova **transporte e contrato**.
 *
 * ## Por que a expectativa de dinheiro é externa
 *
 * O custo base é o homologado do 04.C1 (`T-RL-01`): `Q` = 1.000 ⇒ materiais
 * R$ 188,10 + tempo R$ 1.030,00 + preparação R$ 20,00 = **R$ 1.238,10**. Com
 * markup de 30% a conta escrita à mão é `1.238,10 × 1,30 = 1.609,53` e
 * `1.609,53 / 1.000 = 1,609530`. O `price_hash` é conferido contra o `sha256` do
 * JSON canônico **montado no teste**, nunca contra o hasher de produção — senão
 * a prova seria circular.
 *
 * ## Matriz coberta
 *
 * | Regra de §5.8.1 / §4.12.1 | Caso |
 * | --- | --- |
 * | `200` com o preço calculado a partir do custo congelado | `test_dev08_preco_...` |
 * | `PC-3 = A` — nada persistido, nenhuma auditoria de preço | `test_dev08_preco_...` e `test_precificar_e_deterministico_...` |
 * | `commercial_unit_price` só com fator comercial | `test_precificar_e_deterministico_...` |
 * | `commercial.pricing,create` é a permissão, e ela vale | `test_precificar_exige_a_capacidade_create` |
 * | Isolamento: snapshot alheio ⇒ `422`; versão alheia ⇒ `404`, indistinguíveis | `test_snapshot_e_versao_de_outra_empresa_...` |
 * | Custo bloqueado (D-2) não precifica e encaminha os bloqueios | `test_custo_bloqueado_nao_precifica` |
 * | Política sem markup ⇒ `422`; override `0.0000` vale | `test_politica_sem_markup_...` |
 * | Corpo e superfície fechados (`405` no resto) | `test_corpo_e_superficie_do_calculo_sao_fechados` |
 */
class PriceCalculationHttpTest extends TestCase
{
    use BuildsPricingFixtures;
    use DatabaseTransactions;

    /** Custo total homologado do 04.C1 para Q = 1.000 (`T-RL-01`). */
    private const COST_TOTAL = '1238.1000';

    /**
     * As **18** chaves de `PriceResult::toArray()`: os 15 do payload canônico de
     * `price_hash` (§6.3.2) e os 3 que ficam fora dele (o próprio hash e os dois
     * derivados informativos).
     *
     * @var array<int, string>
     */
    private const PRICE_KEYS = [
        'hash_version',
        'cost_snapshot_id',
        'cost_hash',
        'composition_hash',
        'pricing_policy_version_id',
        'policy_hash',
        'markup_percent',
        'markup_source',
        'base_quantity',
        'base_unit',
        'commercial_factor',
        'rounding_mode',
        'rounding_scale',
        'total_price',
        'currency',
        'price_hash',
        'unit_price',
        'commercial_unit_price',
    ];

    // ------------------------------------------------------------------
    // Cenário e transporte
    // ------------------------------------------------------------------

    /**
     * Concessão **explícita** no escopo `commercial.pricing` e token de login
     * real.
     *
     * A linha de `group_module_permissions` é criada mesmo com os quatro flags
     * em `false`: a negação fica explícita no módulo e o teste não depende da
     * herança do pai (F3-SC-R06).
     *
     * @param  array<string, mixed>  $context
     * @param  array{view?: bool, create?: bool, update?: bool, delete?: bool}  $abilities
     */
    private function priceToken(array $context, array $abilities): string
    {
        $parent = Module::query()->firstOrCreate(
            ['slug' => 'commercial'],
            ['name' => 'Comercial', 'is_active' => true, 'order' => 3]
        );

        $module = Module::query()->firstOrCreate(
            ['slug' => PriceCalculationController::MODULE_SLUG],
            [
                'name' => 'Formação de preço',
                'parent_id' => $parent->id,
                'level' => 3,
                'is_permissionable' => true,
                'route' => null,
                'is_active' => true,
                'order' => 7,
            ]
        );

        // A `DEV-07` já provisiona o escopo; o `forceFill` garante a hierarquia
        // mesmo em base migrada antes daquela migration.
        $module->forceFill([
            'parent_id' => $parent->id,
            'level' => 3,
            'is_permissionable' => true,
            'is_active' => true,
        ])->save();

        GroupModulePermission::query()->create([
            'company_id' => (int) $context['company']->id,
            'group_id' => (int) $context['group']->id,
            'module_id' => (int) $module->id,
            'can_view' => (bool) ($abilities['view'] ?? false),
            'can_create' => (bool) ($abilities['create'] ?? false),
            'can_update' => (bool) ($abilities['update'] ?? false),
            'can_delete' => (bool) ($abilities['delete'] ?? false),
        ]);

        return $this->costLogin($context['user'], $context['company']);
    }

    /** Versão de política do cenário, criada pelo caminho de `BuildsPricingFixtures`. */
    private function priceVersion(
        array $context,
        ?string $defaultMarkup,
        array $itemMarkups = [],
        string $name = 'Tabela de preço'
    ): PricingPolicyVersion {
        return $this->pricingVersion($this->pricingPolicy($context, $name), $defaultMarkup, $itemMarkups);
    }

    /** `POST .../cost-snapshots/{id}/price` como o ator do token. */
    private function quote(string $token, int $costSnapshotId, array $payload): TestResponse
    {
        return $this->costAsUser($token)->postJson(
            '/api/v1/commercial/cost-snapshots/' . $costSnapshotId . '/price',
            $payload
        );
    }

    /** Nenhum preço foi persistido nem auditado (`PC-3 = A`). */
    private function assertNothingWasPersisted(int $pricesBefore, int $auditBefore): void
    {
        $this->assertSame(
            $pricesBefore,
            DB::table('quote_item_price_snapshots')->count(),
            'Precificar é cálculo: nenhuma linha em `quote_item_price_snapshots`.'
        );

        $this->assertSame(
            $auditBefore,
            DB::table('audit_log')->where('action', 'like', 'quote_item_price_snapshot%')->count(),
            'Precificar não emite auditoria de preço congelado.'
        );
    }

    // ------------------------------------------------------------------
    // Cálculo — §5.8.1 / §4.12.2
    // ------------------------------------------------------------------

    /**
     * `200` com o preço calculado **do custo congelado** e da versão escolhida,
     * e **nada** persistido (`PC-3 = A`).
     *
     * As 18 chaves são conferidas na ordem de `PriceResult::toArray()`; os
     * valores de dinheiro são os escritos à mão a partir do custo homologado do
     * 04.C1, e o `price_hash` é reproduzido por `sha256` do JSON canônico
     * montado aqui — não pelo hasher de produção.
     */
    public function test_dev08_preco_do_custo_congelado_sem_persistir(): void
    {
        $scenario = $this->pricingScenario('PR-01');
        $version = $this->priceVersion($scenario['context'], '30.0000');
        $token = $this->priceToken($scenario['context'], ['create' => true]);

        $pricesBefore = DB::table('quote_item_price_snapshots')->count();
        $auditBefore = DB::table('audit_log')->where('action', 'like', 'quote_item_price_snapshot%')->count();

        $response = $this->quote($token, (int) $scenario['cost']->id, [
            'pricing_policy_version_id' => (int) $version->id,
        ])->assertOk();

        $this->assertSame(['data'], array_keys((array) $response->json()), 'O envelope publica só `data`.');

        /** @var array<string, mixed> $data */
        $data = $response->json('data');

        $this->assertSame(self::PRICE_KEYS, array_keys($data));
        $this->assertSame(PriceResult::HASH_PAYLOAD_KEYS, array_slice(self::PRICE_KEYS, 0, 15));
        $this->assertCount(15, PriceResult::HASH_PAYLOAD_KEYS);

        // Payload canônico escrito à mão (§6.3.2), com o custo de R$ 1.238,10.
        $expected = [
            'hash_version' => 1,
            'cost_snapshot_id' => (int) $scenario['cost']->id,
            'cost_hash' => $scenario['cost']->cost_hash,
            'composition_hash' => $scenario['cost']->composition_hash,
            'pricing_policy_version_id' => (int) $version->id,
            'policy_hash' => $version->policy_hash,
            'markup_percent' => '30.0000',
            'markup_source' => 'policy_default',
            'base_quantity' => '1000.0000',
            'base_unit' => 'thousand',
            'commercial_factor' => null,
            'rounding_mode' => 'half_up',
            'rounding_scale' => 2,
            // 1.238,1000 × 1,300000 = 1.609,530 → HALF_UP em 2 casas.
            'total_price' => '1609.53',
            'currency' => 'BRL',
        ];

        $this->assertSame(self::COST_TOTAL, (string) $scenario['cost']->result['totals']['total']);
        $this->assertSame($expected, array_slice($data, 0, 15, true));

        // Prova do hash: canonicalização reimplementada no teste (chaves ordenadas).
        ksort($expected);
        $canonical = json_encode($expected, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

        $this->assertSame(hash('sha256', $canonical), $data['price_hash']);
        $this->assertSame('1.609530', $data['unit_price'], '1.609,53 / 1.000 peças.');
        $this->assertNull($data['commercial_unit_price'], 'Sem fator comercial não há preço por milheiro.');

        // `PC-3 = A`: cálculo e resposta, nenhum registro, nenhuma auditoria.
        $this->assertNothingWasPersisted($pricesBefore, $auditBefore);
        $this->assertArrayNotHasKey('id', $data, 'Não há id de preço a devolver: nada foi gravado.');
        $this->assertSame(1, QuoteItemCostSnapshot::query()->count(), 'Precificar não cria snapshot de custo.');
    }

    /**
     * O cálculo é **determinístico** e o fator comercial congelado entra como
     * divisor da quantidade, nunca da unidade base (`P-B1-21`).
     *
     * Com fator 1.000 a quantidade comercial é `1.000 ÷ 1.000 = 1`, logo
     * `commercial_unit_price` = `total_price` — e o `unit_price` continua sendo
     * o do lote, `1,609530`. Duas chamadas idênticas devolvem o mesmo corpo: não
     * há estado, cache nem escrita entre elas.
     */
    public function test_precificar_e_deterministico_e_usa_o_fator_comercial_do_snapshot(): void
    {
        $scenario = $this->pricingScenario('PR-02', ['commercialFactor' => '1000']);
        $version = $this->priceVersion($scenario['context'], '30.0000');
        $token = $this->priceToken($scenario['context'], ['create' => true]);

        $pricesBefore = DB::table('quote_item_price_snapshots')->count();
        $auditBefore = DB::table('audit_log')->where('action', 'like', 'quote_item_price_snapshot%')->count();

        $payload = ['pricing_policy_version_id' => (int) $version->id];

        /** @var array<string, mixed> $first */
        $first = $this->quote($token, (int) $scenario['cost']->id, $payload)->assertOk()->json('data');
        /** @var array<string, mixed> $second */
        $second = $this->quote($token, (int) $scenario['cost']->id, $payload)->assertOk()->json('data');

        $this->assertSame($first, $second, 'Mesmo snapshot e mesma versão ⇒ mesmo corpo.');

        $this->assertSame('1609.53', $first['total_price']);
        $this->assertSame('1000.0000', $first['base_quantity']);
        $this->assertSame('1000.000000', $first['commercial_factor']);
        $this->assertSame('1.609530', $first['unit_price'], 'Unitário do lote (1.609,53 ÷ 1.000).');
        $this->assertSame('1609.530000', $first['commercial_unit_price'], 'Preço por milheiro: 1.609,53 ÷ 1.');

        $this->assertNothingWasPersisted($pricesBefore, $auditBefore);
        $this->assertSame(1, QuoteItemCostSnapshot::query()->count());
    }

    // ------------------------------------------------------------------
    // Permissão e isolamento — §5.8.1 / §8.6
    // ------------------------------------------------------------------

    /**
     * A capacidade exigida é **`create`** do escopo `commercial.pricing`, e só
     * ela: `view` + `update` no escopo **não** autorizam precificar.
     *
     * Formar preço é ato distinto de ler o custo congelado (`commercial.
     * configurations,view`) e de congelar custo (`…,update`) — se `update`
     * bastasse, a `DEV-07` teria provisionado o escopo novo sem efeito.
     */
    public function test_precificar_exige_a_capacidade_create(): void
    {
        $denied = $this->pricingScenario('PR-03A');
        $deniedToken = $this->priceToken($denied['context'], ['view' => true, 'update' => true]);
        $deniedVersion = $this->priceVersion($denied['context'], '30.0000');

        $pricesBefore = DB::table('quote_item_price_snapshots')->count();
        $auditBefore = DB::table('audit_log')->where('action', 'like', 'quote_item_price_snapshot%')->count();

        $response = $this->quote($deniedToken, (int) $denied['cost']->id, [
            'pricing_policy_version_id' => (int) $deniedVersion->id,
        ])->assertForbidden();

        $this->assertSame(
            'Você não possui permissão para acessar esta funcionalidade.',
            $response->json('message')
        );
        $this->assertArrayNotHasKey('code', (array) $response->json(), '403 é transporte, não domínio.');
        $this->assertNothingWasPersisted($pricesBefore, $auditBefore);

        // Mesmo pedido, ator com `create`: autorizado.
        $allowed = $this->pricingScenario('PR-03B');
        $allowedToken = $this->priceToken($allowed['context'], ['create' => true]);
        $allowedVersion = $this->priceVersion($allowed['context'], '30.0000');

        $this->quote($allowedToken, (int) $allowed['cost']->id, [
            'pricing_policy_version_id' => (int) $allowedVersion->id,
        ])->assertOk()->assertJsonPath('data.total_price', '1609.53');

        $this->assertNothingWasPersisted($pricesBefore, $auditBefore);
    }

    /**
     * Isolamento multiempresa (§8.6): recurso de outra empresa é **ausente**, e
     * ausente é a única leitura permitida.
     *
     * - snapshot de outra empresa ⇒ `422 pricing.cost_unavailable`, **idêntico**
     *   ao de um id que não existe;
     * - versão de outra empresa ⇒ `404 pricing.policy_not_found`, **idêntico**
     *   ao de um id que não existe.
     *
     * A comparação é do corpo inteiro, não só do `code`: se a mensagem ou a
     * âncora diferenciassem os casos, o `422`/`404` viraria oráculo de
     * existência de dado alheio.
     */
    public function test_snapshot_e_versao_de_outra_empresa_sao_indistinguiveis_do_inexistente(): void
    {
        $mine = $this->pricingScenario('PR-04A');
        $theirs = $this->pricingScenario('PR-04B');

        $myVersion = $this->priceVersion($mine['context'], '20.0000', [], 'Minha tabela');
        $theirVersion = $this->priceVersion($theirs['context'], '50.0000', [], 'Tabela alheia');

        $token = $this->priceToken($mine['context'], ['create' => true]);

        $pricesBefore = DB::table('quote_item_price_snapshots')->count();
        $auditBefore = DB::table('audit_log')->where('action', 'like', 'quote_item_price_snapshot%')->count();

        // Snapshot **deles** com o token da minha empresa.
        $foreign = $this->quote($token, (int) $theirs['cost']->id, [
            'pricing_policy_version_id' => (int) $myVersion->id,
        ])->assertStatus(422)->assertJsonPath('code', PricingCodes::COST_UNAVAILABLE)
            ->assertJsonValidationErrors(['cost_snapshot_id']);

        $absent = $this->quote($token, 999999999, [
            'pricing_policy_version_id' => (int) $myVersion->id,
        ])->assertStatus(422);

        $this->assertSame($absent->json(), $foreign->json(), 'Snapshot alheio e inexistente: mesma resposta.');

        // Snapshot **meu** com a versão **deles**.
        $crossPolicy = $this->quote($token, (int) $mine['cost']->id, [
            'pricing_policy_version_id' => (int) $theirVersion->id,
        ])->assertNotFound()->assertJsonPath('code', PricingCodes::POLICY_NOT_FOUND)
            ->assertJsonValidationErrors(['pricing_policy_version_id']);

        $absentPolicy = $this->quote($token, (int) $mine['cost']->id, [
            'pricing_policy_version_id' => 999999999,
        ])->assertNotFound();

        $this->assertSame(
            $absentPolicy->json(),
            $crossPolicy->json(),
            'Versão alheia e inexistente: mesma resposta (404, não 422).'
        );

        // Nem nome de empresa alheia, nem preço: nada calculado, nada gravado.
        $bodies = json_encode([$foreign->json(), $crossPolicy->json()], JSON_UNESCAPED_UNICODE);
        $this->assertIsString($bodies);
        $this->assertStringNotContainsString((string) $theirs['context']['company']->name, $bodies);
        $this->assertStringNotContainsString('total_price', $bodies);

        $this->assertNothingWasPersisted($pricesBefore, $auditBefore);
    }

    // ------------------------------------------------------------------
    // Custo bloqueado e política incompleta — §11.5
    // ------------------------------------------------------------------

    /**
     * Snapshot **bloqueado** (D-2/`material.zero_cost`) não precifica: `422
     * pricing.cost_unavailable` com os bloqueios do motor **encaminhados** em
     * `errors.calculation_blockers`.
     *
     * O `code` do motor continua sendo a resposta dele (§11.2) e a mensagem de
     * `cost_snapshot_id` é a do catálogo, nunca a do motor — `PricingCodes`
     * explica por que renomear seria criar um segundo vocabulário.
     */
    public function test_custo_bloqueado_nao_precifica_e_encaminha_os_bloqueios(): void
    {
        $scenario = $this->pricingScenario('PR-05');
        $context = $scenario['context'];
        $version = $this->priceVersion($context, '30.0000');
        $token = $this->priceToken($context, ['create' => true]);

        // O cenário nasceu íntegro; zerar o custo do material é o que o D-2 bloqueia.
        $this->assertNotNull($scenario['cost']->result);

        $context['material']->forceFill(['reference_cost' => '0.0000'])->save();

        $blocked = $this->costSnapshots()->snapshot(
            (int) $context['company']->id,
            (int) $scenario['configuration']->id,
            '1000',
            (int) $context['user']->id
        );

        $this->assertNull($blocked->result, 'Custo bloqueado tem `result` nulo (NUL-10).');
        $this->assertNotEmpty($blocked->blockers);

        $pricesBefore = DB::table('quote_item_price_snapshots')->count();
        $auditBefore = DB::table('audit_log')->where('action', 'like', 'quote_item_price_snapshot%')->count();

        $response = $this->quote($token, (int) $blocked->id, [
            'pricing_policy_version_id' => (int) $version->id,
        ])->assertStatus(422)->assertJsonPath('code', PricingCodes::COST_UNAVAILABLE);

        /** @var array<string, array<int, string>> $errors */
        $errors = (array) $response->json('errors');

        $this->assertEqualsCanonicalizing(['cost_snapshot_id', 'calculation_blockers'], array_keys($errors));
        $this->assertSame(
            [PricingCodes::message(PricingCodes::COST_UNAVAILABLE)],
            $errors['cost_snapshot_id']
        );

        $blockerMessage = (string) (((array) $blocked->blockers)[0]['message'] ?? '');
        $this->assertNotSame('', $blockerMessage);
        $this->assertContains($blockerMessage, $errors['calculation_blockers'], 'A mensagem do motor é encaminhada, não reescrita.');

        $this->assertNothingWasPersisted($pricesBefore, $auditBefore);
    }

    /**
     * Sem markup não há preço; com override `0.0000` **há** — vender pelo custo é
     * decisão registrada, não ausência de regra (§4.12.2).
     *
     * O caso zero também fecha a aritmética pela esquerda: `1.238,10 × 1,00 =
     * 1.238,10` e `1,238100` por peça.
     */
    public function test_politica_sem_markup_nao_precifica_mas_override_zero_precifica(): void
    {
        $scenario = $this->pricingScenario('PR-06');
        $context = $scenario['context'];
        $token = $this->priceToken($context, ['create' => true]);

        $pricesBefore = DB::table('quote_item_price_snapshots')->count();
        $auditBefore = DB::table('audit_log')->where('action', 'like', 'quote_item_price_snapshot%')->count();

        // (a) Versão sem default e sem override do item.
        $empty = $this->priceVersion($context, null, [], 'Sem markup');

        $incomplete = $this->quote($token, (int) $scenario['cost']->id, [
            'pricing_policy_version_id' => (int) $empty->id,
        ])->assertStatus(422)->assertJsonPath('code', PricingCodes::POLICY_INCOMPLETE);

        $this->assertSame(['markup_percent'], array_keys((array) $incomplete->json('errors')));
        $this->assertSame(
            PricingCodes::message(PricingCodes::POLICY_INCOMPLETE),
            $incomplete->json('errors.markup_percent.0')
        );

        $this->assertNothingWasPersisted($pricesBefore, $auditBefore);

        // (b) Override `0.0000` para o item: preço = custo.
        $zero = $this->priceVersion($context, '25.0000', [[
            'catalog_item_id' => (int) $context['item']->id,
            'markup_percent' => '0.0000',
        ]], 'Custo como preço');

        /** @var array<string, mixed> $data */
        $data = $this->quote($token, (int) $scenario['cost']->id, [
            'pricing_policy_version_id' => (int) $zero->id,
        ])->assertOk()->json('data');

        $this->assertSame('0.0000', $data['markup_percent']);
        $this->assertSame('item_override', $data['markup_source'], 'A linha do item vence o default de 25%.');
        $this->assertSame('1238.10', $data['total_price']);
        $this->assertSame('1.238100', $data['unit_price']);
        $this->assertNull($data['commercial_unit_price']);

        $this->assertNothingWasPersisted($pricesBefore, $auditBefore);
    }

    // ------------------------------------------------------------------
    // Entrada e superfície — §5.8.1 / §8.1
    // ------------------------------------------------------------------

    /** Sem token, `401` — a rota não é pública nem "calcula para anônimo". */
    public function test_precificar_exige_autenticacao(): void
    {
        $scenario = $this->pricingScenario('PR-07');

        $this->postJson(
            '/api/v1/commercial/cost-snapshots/' . (int) $scenario['cost']->id . '/price',
            ['pricing_policy_version_id' => 1]
        )->assertUnauthorized();

        $this->assertSame(0, DB::table('quote_item_price_snapshots')->count());
    }

    /**
     * O corpo é **fechado** em `pricing_policy_version_id`.
     *
     * Toda chave fora da whitelist é `422` de **transporte**, portanto **sem**
     * `code`: `company_id`, `quantity` e o próprio preço não são entrada, e uma
     * chave inventada não é ignorada em silêncio (§8.1). Também se prova que a
     * validação de tipo/presença da única chave aceita funciona.
     */
    public function test_corpo_do_calculo_e_fechado_em_uma_unica_chave(): void
    {
        $scenario = $this->pricingScenario('PR-08');
        $version = $this->priceVersion($scenario['context'], '30.0000');
        $token = $this->priceToken($scenario['context'], ['create' => true]);
        $costId = (int) $scenario['cost']->id;

        $pricesBefore = DB::table('quote_item_price_snapshots')->count();
        $auditBefore = DB::table('audit_log')->where('action', 'like', 'quote_item_price_snapshot%')->count();

        $this->assertSame(['pricing_policy_version_id'], CalculateItemPriceRequest::ACCEPTED_KEYS);

        // (a) Sem a chave obrigatória.
        $missing = $this->quote($token, $costId, [])->assertStatus(422)
            ->assertJsonValidationErrors(['pricing_policy_version_id']);

        $this->assertSame(
            'Informe a versão da política de precificação a aplicar.',
            $missing->json('errors.pricing_policy_version_id.0')
        );
        $this->assertArrayNotHasKey('code', (array) $missing->json());

        // (b) Tipo e faixa da chave aceita.
        $this->quote($token, $costId, ['pricing_policy_version_id' => 'trinta'])
            ->assertStatus(422)->assertJsonValidationErrors(['pricing_policy_version_id']);

        $this->quote($token, $costId, ['pricing_policy_version_id' => 0])
            ->assertStatus(422)->assertJsonValidationErrors(['pricing_policy_version_id']);

        // (c) Chaves de domínio recusadas com mensagem própria + chave inventada.
        $payload = [
            'pricing_policy_version_id' => (int) $version->id,
            'company_id' => (int) $scenario['context']['company']->id,
            'quantity' => '1000',
            'price' => '0.01',
            'price_hash' => str_repeat('a', 64),
            'supersedes_id' => 1,
            'campo_inventado' => 'x',
        ];

        $closed = $this->quote($token, $costId, $payload)->assertStatus(422);

        /** @var array<string, array<int, string>> $errors */
        $errors = (array) $closed->json('errors');

        $this->assertArrayNotHasKey('code', (array) $closed->json(), 'Whitelist é transporte, não domínio.');
        $this->assertEqualsCanonicalizing([
            'company_id',
            'quantity',
            'price',
            'price_hash',
            'supersedes_id',
            'campo_inventado',
        ], array_keys($errors));

        foreach (['company_id', 'quantity', 'price', 'price_hash', 'supersedes_id'] as $key) {
            $this->assertSame([CalculateItemPriceRequest::REJECTED_KEYS[$key]], $errors[$key]);
        }

        $this->assertSame(
            ['O campo campo_inventado não é aceito no cálculo do preço do item.'],
            $errors['campo_inventado']
        );

        $this->assertNothingWasPersisted($pricesBefore, $auditBefore);
    }

    /**
     * A superfície é uma rota só: `POST /{id}/price`. Nada de `GET`, `PUT`,
     * `PATCH` ou `DELETE` no mesmo caminho (`405`), e `/{id}` não numérico não
     * casa a rota (`404`).
     */
    public function test_caminho_do_preco_so_aceita_post(): void
    {
        $scenario = $this->pricingScenario('PR-09');
        $token = $this->priceToken($scenario['context'], ['create' => true]);
        $url = '/api/v1/commercial/cost-snapshots/' . (int) $scenario['cost']->id . '/price';

        $this->costAsUser($token)->getJson($url)->assertStatus(405);
        $this->costAsUser($token)->putJson($url, ['pricing_policy_version_id' => 1])->assertStatus(405);
        $this->costAsUser($token)->patchJson($url, ['pricing_policy_version_id' => 1])->assertStatus(405);
        $this->costAsUser($token)->deleteJson($url)->assertStatus(405);

        // `whereNumber('id')`: id não numérico não chega ao controller.
        $payload = ['pricing_policy_version_id' => 1];
        $this->costAsUser($token)
            ->postJson('/api/v1/commercial/cost-snapshots/abc/price', $payload)
            ->assertNotFound();

        $this->assertSame(0, DB::table('quote_item_price_snapshots')->count());
    }
}
