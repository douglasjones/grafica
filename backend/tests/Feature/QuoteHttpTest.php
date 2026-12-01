<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Commercial\Controllers\QuoteController;
use App\Modules\Commercial\Models\Quote;
use App\Modules\Commercial\Models\QuoteItem;
use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Models\QuoteItemCostSnapshot;
use App\Modules\Commercial\Models\QuoteItemPriceSnapshot;
use App\Modules\Commercial\Requests\StoreQuoteItemRequest;
use App\Modules\Commercial\Requests\StoreQuoteRequest;
use App\Modules\Commercial\Services\QuoteService;
use App\Modules\Commercial\Support\Pricing\PricingCodes;
use App\Modules\Commercial\Support\Quote\QuoteCodes;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Support\BuildsPricingFixtures;
use Tests\TestCase;

/**
 * GRAF-COM-B2-ORC-01-DEV — `T-OR-01…12`, a superfície HTTP do **orçamento em
 * rascunho** (`CB2-E01`…`CB2-E03`).
 *
 * `GRAF-COM-B2-ORC-FINAL-01` acrescenta `T-OR-13…18` — listagem, remoção de
 * linha, descarte, prévia sem escrita, recusa de configuração arquivada e
 * prévia sob `view` —, sem tocar em nenhum caso anterior: o que mudou de
 * contrato na linha (`cost_created_at`, `cost_calculated_at`,
 * `price_calculated_at`) está refletido em `ITEM_KEYS`.
 *
 * Task 5 / Pacote 1A acrescenta à linha quatro campos de **medida efetiva**
 * (`width_m`, `height_m`, `area_m2`, `measure_source`), sempre lidos do
 * snapshot de custo congelado. Também refletido em `ITEM_KEYS`; os números dos
 * casos existentes não mudam, porque as configurações daqui não têm medida
 * declarada e o motor não depende dela para calcular.
 *
 * O caminho é o de **produção** e só ele: login real, token Sanctum,
 * `CompanyContext`, `module.permission:commercial.quotes,create|view`,
 * controller fino, `QuoteService` e, por baixo, os dois serviços donos do
 * cálculo (`QuoteItemCostSnapshotService` e `QuoteItemPriceSnapshotService`).
 * Nenhum caso chama o serviço para produzir o que está testando; a única
 * escrita fora do HTTP é o **estado de entrada** de `T-OR-12` (status fora de
 * `draft`, que a superfície desta entrega não sabe produzir) e o cadastro de
 * cliente, que pertence a outro contrato.
 *
 * As expectativas de dinheiro são **externas**, escritas à mão no comentário de
 * cada caso a partir dos números homologados do 04.C1 (chapa a R$ 85,50 por
 * folha, recurso a R$ 120/h com R$ 50,00 fixos, 0,5 min por peça, 15 min de
 * preparação e R$ 20,00 por lote — total de custo **R$ 1.238,10** para
 * Q = 1.000) e da fórmula de §4.12.2 (`total_price = HALF_UP(custo × (1 +
 * markup/100), 2)`). Nenhuma delas é derivada do código sob teste.
 *
 * Três invariantes da entrega são provadas por caso, e não por inspeção:
 *
 * 1. **o preço vem do custo congelado**, não de uma nova conta do motor
 *    (`T-OR-05` compara `total_price` com `snapshot.result.totals.total`);
 * 2. **o total do cabeçalho é a soma exata** dos `total_price` persistidos, e
 *    não uma recomputação (`T-OR-06` usa duas políticas diferentes de propósito:
 *    um novo cálculo sobre o custo daria outro número);
 * 3. **a transação desfaz tudo** quando a precificação recusa (`T-OR-07` conta
 *    linhas e snapshots antes e depois: nenhum snapshot órfão sobrevive).
 */
class QuoteHttpTest extends TestCase
{
    use BuildsPricingFixtures;
    use DatabaseTransactions;

    /**
     * Status fora de `draft` para o portão de `T-OR-12`.
     *
     * O model desta fase conhece **um** estado (`STATUSES` = `[draft]`); os
     * estados comerciais seguintes são contrato de outra fase. A coluna é
     * `string(20)` sem `CHECK`, então o valor é escrito direto — e é isso que o
     * caso prepara de fora do HTTP, sem inventar constante de produto.
     */
    private const NON_DRAFT_STATUS = 'sent';

    /** Os nove campos do cabeçalho, na ordem do presenter. */
    private const DATA_KEYS = [
        'id',
        'customer_id',
        'status',
        'currency',
        'subtotal',
        'total',
        'created_at',
        'updated_at',
        'items',
    ];

    /** Os vinte e um campos da linha, na ordem do presenter. */
    private const ITEM_KEYS = [
        'id',
        'catalog_item_id',
        'quote_item_configuration_id',
        'quote_item_cost_snapshot_id',
        'quote_item_price_snapshot_id',
        'quantity',
        // Task 5 / Pacote 1A: medida efetiva congelada no snapshot de custo e a
        // procedência dela (`line`/`configuration`/`none`). Aditivo.
        'width_m',
        'height_m',
        'area_m2',
        'measure_source',
        'cost_hash',
        'price_hash',
        'pricing_policy_version_id',
        'markup_percent',
        'markup_source',
        'total_price',
        'unit_price',
        'commercial_unit_price',
        // GRAF-COM-B2-ORC-FINAL-01 (`D-AUD-11`): quando o custo foi congelado e
        // quando custo/preço foram calculados. Aditivo, sem recálculo.
        'cost_created_at',
        'cost_calculated_at',
        'price_calculated_at',
    ];

    /**
     * `T-OR-01` — `POST /api/v1/commercial/quotes` abre o rascunho vazio.
     *
     * Corpo `{}`: cliente é opcional na abertura. O recurso nasce em `draft`,
     * em BRL, com total zero, `items` vazia e **um** evento de auditoria
     * atribuído ao ator autenticado.
     */
    public function test_t_or_01_post_opens_an_empty_draft_and_returns_201(): void
    {
        $scenario = $this->quoteScenario('OR-01');

        $response = $this->openQuote($scenario['token'])->assertStatus(201);

        $this->assertSame('Orçamento criado em rascunho.', $response->json('message'));

        /** @var array<string, mixed> $data */
        $data = $response->json('data');

        $this->assertSame(self::DATA_KEYS, array_keys($data));
        $this->assertNull($data['customer_id']);
        $this->assertSame(Quote::STATUS_DRAFT, $data['status']);
        $this->assertSame(Quote::CURRENCY_BRL, $data['currency']);
        $this->assertSame('0.00', $data['subtotal']);
        $this->assertSame('0.00', $data['total']);
        $this->assertSame([], $data['items']);

        $this->assertDatabaseHas('quotes', [
            'id' => (int) $data['id'],
            'company_id' => (int) $scenario['company']->id,
            'status' => Quote::STATUS_DRAFT,
            'customer_id' => null,
            'created_by' => (int) $scenario['user']->id,
        ]);

        $this->assertSame(1, DB::table('audit_log')
            ->where('action', QuoteService::AUDIT_CREATED)
            ->where('entity_id', (int) $data['id'])
            ->where('user_id', (int) $scenario['user']->id)
            ->count());
    }

    /**
     * `T-OR-02` — cliente **opcional**, mas nunca de outro tenant.
     *
     * O vínculo informado é declarado (§8.4), não derivado: cliente da própria
     * empresa entra no cabeçalho; cliente de outra empresa é
     * `422 quote.customer_not_found` e **nada** é gravado.
     */
    public function test_t_or_02_customer_is_optional_but_never_cross_tenant(): void
    {
        $scenario = $this->quoteScenario('OR-02');
        $companyId = (int) $scenario['company']->id;

        $ownCustomer = $this->insertCustomer($companyId, 'Dono do orçamento');
        $foreignCustomer = $this->insertCustomer((int) $scenario['otherCompany']->id, 'Cliente estrangeiro');

        $response = $this->openQuote($scenario['token'], ['customer_id' => $ownCustomer])
            ->assertStatus(201);

        $this->assertSame($ownCustomer, $response->json('data.customer_id'));

        $before = Quote::query()->count();

        $rejected = $this->openQuote($scenario['token'], ['customer_id' => $foreignCustomer])
            ->assertStatus(422);

        $this->assertSame(QuoteCodes::CUSTOMER_NOT_FOUND, $rejected->json('code'));
        $this->assertArrayHasKey('customer_id', (array) $rejected->json('errors'));
        $this->assertSame($before, Quote::query()->count(), 'Cliente estrangeiro não pode criar orçamento.');
    }

    /**
     * `T-OR-03` — o corpo da abertura é uma whitelist **fechada**.
     *
     * `company_id` e `total` existem no agregado mas não são entrada de cliente.
     * A recusa é `422` de validação, **sem** `code`: erro de transporte não é
     * erro de domínio, e por isso não vira `quote.*`.
     */
    public function test_t_or_03_store_rejects_non_contract_keys_without_domain_code(): void
    {
        $scenario = $this->quoteScenario('OR-03');

        $before = Quote::query()->count();

        $response = $this->costAsUser($scenario['token'])
            ->postJson('/api/v1/commercial/quotes', [
                'company_id' => (int) $scenario['otherCompany']->id,
                'total' => '9999.99',
            ])
            ->assertStatus(422);

        $this->assertNull($response->json('code'));

        /** @var array<string, array<int, string>> $errors */
        $errors = (array) $response->json('errors');

        $this->assertSame(StoreQuoteRequest::REJECTED_KEYS['company_id'], $errors['company_id'][0]);
        $this->assertSame(StoreQuoteRequest::REJECTED_KEYS['total'], $errors['total'][0]);
        $this->assertSame($before, Quote::query()->count());
    }

    /**
     * `T-OR-04` — `GET` devolve o **mesmo** recurso do `POST`, sem `message`.
     *
     * Orçamento de outra empresa e orçamento inexistente têm a **mesma**
     * resposta (`404 quote.not_found`, §8.6): a leitura não distingue "não é
     * seu" de "não existe".
     */
    public function test_t_or_04_get_returns_the_same_resource_and_hides_foreign_quotes(): void
    {
        $scenario = $this->quoteScenario('OR-04');

        /** @var array<string, mixed> $created */
        $created = $this->openQuote($scenario['token'])->assertStatus(201)->json('data');

        $response = $this->costAsUser($scenario['token'])
            ->getJson('/api/v1/commercial/quotes/' . $created['id'])
            ->assertOk();

        $this->assertNull($response->json('message'));
        $this->assertSame($created, $response->json('data'));

        // Orçamento da **outra** empresa, criado pelo ator da outra empresa.
        $foreign = $this->quoteScenario('OR-04-f');

        /** @var array<string, mixed> $foreignQuote */
        $foreignQuote = $this->openQuote($foreign['token'])->assertStatus(201)->json('data');

        $this->costAsUser($scenario['token'])
            ->getJson('/api/v1/commercial/quotes/' . $foreignQuote['id'])
            ->assertStatus(404)
            ->assertJsonPath('code', QuoteCodes::NOT_FOUND);

        $this->costAsUser($scenario['token'])
            ->getJson('/api/v1/commercial/quotes/' . ((int) $foreignQuote['id'] + 100000))
            ->assertStatus(404)
            ->assertJsonPath('code', QuoteCodes::NOT_FOUND);
    }

    /**
     * `T-OR-05` — a linha congela **custo e preço** e o cabeçalho é atualizado.
     *
     * Conta externa, escrita à mão: o custo homologado do 04.C1 para Q = 1.000 é
     * **R$ 1.238,10**; com markup de 30% da política do cenário, `total_price` =
     * HALF_UP(1238,10 × 1,30, 2) = **R$ 1.609,53** e `unit_price` =
     * HALF_UP(1609,53 / 1000, 6) = **1,609530**.
     *
     * `commercial_unit_price` é **nulo** — e isso é contrato, não omissão: o
     * cenário tem unidade de saída igual à unidade comercial do item (Milheiro),
     * e nesse caso o fator é descartado na própria versão
     * (`TechnicalSheetService`: `baseUnit === item.unit ⇒ factor = null`). Sem
     * fator não há parcela comercial a derivar; a coluna fica nula em vez de
     * repetir o preço unitário.
     *
     * O ponto do caso não é o número: é que ele vem do **custo congelado**. A
     * comparação de `total_price` com `snapshot.result.totals.total` amarra as
     * duas provas — se a linha recalculasse o custo, o markup seria aplicado
     * sobre outro número e a igualdade quebraria.
     */
    public function test_t_or_05_item_freezes_cost_and_price_and_updates_the_header(): void
    {
        $scenario = $this->quoteScenario('OR-05');
        $quoteId = $this->openQuoteId($scenario['token']);

        $response = $this->addQuoteItem($scenario, $quoteId, '1000')->assertStatus(201);

        $this->assertSame('Item incluído no orçamento.', $response->json('message'));

        /** @var array<string, mixed> $item */
        $item = $response->json('data.item');
        /** @var array<string, mixed> $quote */
        $quote = $response->json('data.quote');

        $this->assertSame(self::ITEM_KEYS, array_keys($item));

        $this->assertSame('1000.0000', $item['quantity'], 'A quantidade lida é a do snapshot de custo.');
        $this->assertSame('1609.53', $item['total_price']);
        $this->assertSame('1.609530', $item['unit_price']);
        $this->assertNull(
            $item['commercial_unit_price'],
            'Sem fator comercial na versão não há parcela comercial (§4.12.2).'
        );
        $this->assertSame('30.0000', $item['markup_percent']);
        $this->assertSame((int) $scenario['policyVersion']->id, $item['pricing_policy_version_id']);

        // O preço veio do custo congelado, não de uma nova conta do motor.
        $costSnapshot = QuoteItemCostSnapshot::query()
            ->forCompany((int) $scenario['company']->id)
            ->findOrFail((int) $item['quote_item_cost_snapshot_id']);

        $this->assertSame('1238.1000', $costSnapshot->result['totals']['total']);
        $this->assertSame($costSnapshot->cost_hash, $item['cost_hash']);

        // O cabeçalho é a soma gravada, e o recurso devolvido já a reflete.
        $this->assertSame(self::DATA_KEYS, array_keys($quote));
        $this->assertSame('1609.53', $quote['subtotal']);
        $this->assertSame('1609.53', $quote['total']);
        $this->assertCount(1, $quote['items']);

        $this->assertDatabaseHas('quotes', [
            'id' => $quoteId,
            'subtotal' => '1609.53',
            'total' => '1609.53',
            'updated_by' => (int) $scenario['user']->id,
        ]);

        $this->assertDatabaseHas('quote_items', [
            'id' => (int) $item['id'],
            'quote_id' => $quoteId,
            'company_id' => (int) $scenario['company']->id,
            'quote_item_cost_snapshot_id' => (int) $costSnapshot->id,
            'catalog_item_id' => (int) $scenario['item']->id,
            'quote_item_configuration_id' => (int) $scenario['configuration']->id,
        ]);

        $this->assertSame(1, DB::table('audit_log')
            ->where('action', QuoteService::AUDIT_ITEM_CREATED)
            ->where('entity_id', (int) $item['id'])
            ->where('user_id', (int) $scenario['user']->id)
            ->count());
    }

    /**
     * `T-OR-06` — o total do cabeçalho é a **soma exata** dos preços congelados.
     *
     * Duas linhas com a **mesma** composição e a **mesma** quantidade, mas
     * políticas diferentes: 30% na primeira (R$ 1.609,53) e 12,5% na segunda
     * (HALF_UP(1238,10 × 1,125, 2) = R$ 1.392,86). Somar os dois preços
     * congelados dá **R$ 3.002,39**. Se o agregador recalculasse o preço a partir
     * do custo com uma única política, sairia 2 × 1609,53 = 3219,06 ou
     * 2 × 1392,86 = 2785,72 — nenhum deles é 3002,39.
     */
    public function test_t_or_06_header_total_is_the_exact_sum_of_frozen_prices(): void
    {
        $scenario = $this->quoteScenario('OR-06');
        $quoteId = $this->openQuoteId($scenario['token']);

        $second = $this->pricingVersion($scenario['policy'], '12.5', [], 2);

        $first = $this->addQuoteItem($scenario, $quoteId, '1000')->assertStatus(201);
        $this->assertSame('1609.53', $first->json('data.item.total_price'));

        $response = $this->addQuoteItem($scenario, $quoteId, '1000', (int) $second->id)
            ->assertStatus(201);

        $this->assertSame('1392.86', $response->json('data.item.total_price'));
        $this->assertSame('3002.39', $response->json('data.quote.subtotal'));
        $this->assertSame('3002.39', $response->json('data.quote.total'));
        $this->assertCount(2, $response->json('data.quote.items'));

        $this->assertSame(2, QuoteItem::query()->where('quote_id', $quoteId)->count());

        $this->assertDatabaseHas('quotes', [
            'id' => $quoteId,
            'subtotal' => '3002.39',
            'total' => '3002.39',
        ]);
    }

    /**
     * `T-OR-07` — falha de precificação **desfaz tudo** e preserva o diagnóstico.
     *
     * Sem `pricing_policy_version_id` a precificação recusa
     * `422 pricing.policy_missing` (§4.12.1) — a resposta é dela, não traduzida
     * aqui. O que a transação garante é o resto: **nenhuma** linha, **nenhum**
     * snapshot órfão (nem o de custo, que já tinha sido gravado antes da recusa)
     * e o cabeçalho ainda em `0.00`.
     */
    public function test_t_or_07_pricing_failure_rolls_back_the_whole_item(): void
    {
        $scenario = $this->quoteScenario('OR-07');
        $quoteId = $this->openQuoteId($scenario['token']);

        $itemsBefore = QuoteItem::query()->count();
        $costsBefore = QuoteItemCostSnapshot::query()->count();
        $pricesBefore = QuoteItemPriceSnapshot::query()->count();

        $response = $this->costAsUser($scenario['token'])
            ->postJson('/api/v1/commercial/quotes/' . $quoteId . '/items', [
                'quote_item_configuration_id' => (int) $scenario['configuration']->id,
                'catalog_item_id' => (int) $scenario['item']->id,
                'quantity' => '1000',
            ])
            ->assertStatus(422);

        $this->assertSame(PricingCodes::POLICY_MISSING, $response->json('code'));

        $this->assertSame($itemsBefore, QuoteItem::query()->count());
        $this->assertSame(
            $costsBefore,
            QuoteItemCostSnapshot::query()->count(),
            'O snapshot de custo não pode sobreviver sozinho à falha da precificação.'
        );
        $this->assertSame($pricesBefore, QuoteItemPriceSnapshot::query()->count());

        $this->assertDatabaseHas('quotes', [
            'id' => $quoteId,
            'subtotal' => '0.00',
            'total' => '0.00',
            'status' => Quote::STATUS_DRAFT,
        ]);
    }

    /**
     * `T-OR-08` — isolamento multiempresa em todas as pontas que a linha toca.
     *
     * Duas fronteiras, duas respostas distintas e nenhuma escrita: configuração
     * de outra empresa → `404 configuration.not_found` (resposta do serviço de
     * configuração, **não** traduzida para `quote.*`); item de catálogo de outra
     * empresa → `422 quote.catalog_item_not_found`. Em nenhum dos dois casos
     * nasce linha nem snapshot.
     */
    public function test_t_or_08_cross_tenant_configuration_and_catalog_item_are_refused(): void
    {
        $scenario = $this->quoteScenario('OR-08');
        $foreign = $this->quoteScenario('OR-08-f');
        $quoteId = $this->openQuoteId($scenario['token']);

        $itemsBefore = QuoteItem::query()->count();
        $costsBefore = QuoteItemCostSnapshot::query()->count();

        $this->addQuoteItem($scenario, $quoteId, '1000', null, (int) $foreign['configuration']->id)
            ->assertStatus(404)
            ->assertJsonPath('code', 'configuration.not_found');

        $this->addQuoteItem($scenario, $quoteId, '1000', null, null, (int) $foreign['item']->id)
            ->assertStatus(422)
            ->assertJsonPath('code', QuoteCodes::CATALOG_ITEM_NOT_FOUND);

        $this->assertSame($itemsBefore, QuoteItem::query()->count());
        $this->assertSame($costsBefore, QuoteItemCostSnapshot::query()->count());

        $this->assertDatabaseHas('quotes', [
            'id' => $quoteId,
            'subtotal' => '0.00',
            'total' => '0.00',
        ]);
    }

    /**
     * `T-OR-09` — a linha não pode apontar item de catálogo diferente do pinado.
     *
     * A configuração já **pina** o item (`quote_item_configurations.catalog_item_id`).
     * Mandar outro item da **mesma** empresa é `422 quote.catalog_item_mismatch`:
     * aceitar significaria congelar o custo de um item e chamá-lo pelo nome de
     * outro no orçamento.
     */
    public function test_t_or_09_catalog_item_must_match_the_configuration_pin(): void
    {
        $scenario = $this->quoteScenario('OR-09');
        $quoteId = $this->openQuoteId($scenario['token']);

        $otherItem = $this->costItem($scenario['company']);

        $this->assertNotSame(
            (int) $scenario['item']->id,
            (int) $otherItem->id,
            'O cenário precisa de dois itens distintos para provar a divergência.'
        );

        $response = $this->addQuoteItem($scenario, $quoteId, '1000', null, null, (int) $otherItem->id)
            ->assertStatus(422);

        $this->assertSame(QuoteCodes::CATALOG_ITEM_MISMATCH, $response->json('code'));
        $this->assertArrayHasKey('catalog_item_id', (array) $response->json('errors'));

        $this->assertSame(0, QuoteItem::query()->where('quote_id', $quoteId)->count());
    }

    /**
     * `T-OR-10` — a funcionalidade `commercial.quotes` é o portão das três rotas.
     *
     * Sem concessão, **nada** é alcançável — inclusive `GET` de um id que não
     * existe: a recusa é `403` (permissão) e não `404` (recurso), porque o gate
     * roda antes da resolução. Com `view` e **sem** `create`, a leitura continua
     * funcionando e as duas escritas seguem negadas: a superfície não tem uma
     * permissão só para o agregado.
     */
    public function test_t_or_10_module_permission_gates_every_route(): void
    {
        $deniedMessage = 'Você não possui permissão para acessar esta funcionalidade.';

        $blind = $this->quoteScenario('OR-10', ['view' => false, 'create' => false]);

        $this->openQuote($blind['token'])
            ->assertStatus(403)
            ->assertJsonPath('message', $deniedMessage);

        $this->costAsUser($blind['token'])
            ->getJson('/api/v1/commercial/quotes/999999')
            ->assertStatus(403)
            ->assertJsonPath('message', $deniedMessage);

        $this->costAsUser($blind['token'])
            ->postJson('/api/v1/commercial/quotes/999999/items', [
                'quote_item_configuration_id' => (int) $blind['configuration']->id,
                'catalog_item_id' => (int) $blind['item']->id,
                'quantity' => '1000',
            ])
            ->assertStatus(403)
            ->assertJsonPath('message', $deniedMessage);

        // Ator que só lê: o rascunho existe como **estado de entrada** (a escrita
        // é negada a ele de propósito), e a leitura precisa funcionar.
        $reader = $this->quoteScenario('OR-10-r', ['view' => true, 'create' => false]);
        $quoteId = $this->insertDraftQuote((int) $reader['company']->id, (int) $reader['user']->id);

        $this->costAsUser($reader['token'])
            ->getJson('/api/v1/commercial/quotes/' . $quoteId)
            ->assertOk()
            ->assertJsonPath('data.status', Quote::STATUS_DRAFT)
            ->assertJsonPath('data.id', $quoteId);

        $this->openQuote($reader['token'])->assertStatus(403);
        $this->addQuoteItem($reader, $quoteId, '1000')->assertStatus(403);

        $this->assertSame(0, QuoteItem::query()->where('quote_id', $quoteId)->count());
    }

    /**
     * `T-OR-11` — o corpo do item também é uma whitelist **fechada**.
     *
     * `total_price`, `quote_id` e `quote_item_cost_snapshot_id` são justamente os
     * valores que o cliente não pode declarar: o preço é congelado pelo servidor,
     * o orçamento vem da rota e o snapshot é criado aqui. A recusa é `422` de
     * validação, **sem** `code`, e não grava nada.
     */
    public function test_t_or_11_item_body_rejects_frozen_values_without_domain_code(): void
    {
        $scenario = $this->quoteScenario('OR-11');
        $quoteId = $this->openQuoteId($scenario['token']);

        $response = $this->costAsUser($scenario['token'])
            ->postJson('/api/v1/commercial/quotes/' . $quoteId . '/items', [
                'quote_item_configuration_id' => (int) $scenario['configuration']->id,
                'catalog_item_id' => (int) $scenario['item']->id,
                'quantity' => '1000',
                'pricing_policy_version_id' => (int) $scenario['policyVersion']->id,
                'total_price' => '1.00',
                'quote_id' => $quoteId + 1,
                'quote_item_cost_snapshot_id' => 1,
            ])
            ->assertStatus(422);

        $this->assertNull($response->json('code'));

        /** @var array<string, array<int, string>> $errors */
        $errors = (array) $response->json('errors');

        foreach (['total_price', 'quote_id', 'quote_item_cost_snapshot_id'] as $key) {
            $this->assertSame(StoreQuoteItemRequest::REJECTED_KEYS[$key], $errors[$key][0]);
        }

        $this->assertSame(0, QuoteItem::query()->where('quote_id', $quoteId)->count());
        $this->assertDatabaseHas('quotes', ['id' => $quoteId, 'total' => '0.00']);
    }

    /**
     * `T-OR-12` — fora de `draft`, o orçamento recusa item com `409`.
     *
     * O status é o único **estado de entrada** que este caso prepara fora do
     * HTTP: a superfície desta entrega não muda estado (não há rota de envio,
     * aprovação ou cancelamento), então sem a escrita direta o portão seria
     * inalcançável. Nada além do status é manipulado.
     */
    public function test_t_or_12_item_is_refused_when_the_quote_is_not_a_draft(): void
    {
        $scenario = $this->quoteScenario('OR-12');
        $quoteId = $this->openQuoteId($scenario['token']);

        DB::table('quotes')->where('id', $quoteId)->update(['status' => self::NON_DRAFT_STATUS]);

        $response = $this->addQuoteItem($scenario, $quoteId, '1000')->assertStatus(409);

        $this->assertSame(QuoteCodes::NOT_DRAFT, $response->json('code'));
        $this->assertArrayHasKey('status', (array) $response->json('errors'));

        $this->assertSame(0, QuoteItem::query()->where('quote_id', $quoteId)->count());
        $this->assertDatabaseHas('quotes', [
            'id' => $quoteId,
            'status' => self::NON_DRAFT_STATUS,
            'total' => '0.00',
        ]);
    }

    /**
     * `T-OR-13` — a **listagem** devolve só a empresa do token e esconde o
     * descarte na visão padrão (`D-AUD-04`).
     *
     * Três asserções de comportamento, nenhuma de forma:
     *
     * - o rascunho do próprio ator aparece, o da **outra** empresa não (§8.6);
     * - o resumo publica o nome do cliente e a contagem de itens do
     *   `withCount`/`with('customer')`, sem carregar linhas;
     * - descartado, o orçamento **sai** da lista padrão e volta em
     *   `?status=discarded` — o registro não desaparece, só deixa de competir
     *   com o trabalho em aberto.
     */
    public function test_t_or_13_index_lists_only_own_company_and_hides_discarded_by_default(): void
    {
        $scenario = $this->quoteScenario('OR-13');
        $companyId = (int) $scenario['company']->id;

        $customerId = $this->insertCustomer($companyId, 'Cliente da listagem');
        $ownId = (int) $this->openQuote($scenario['token'], ['customer_id' => $customerId])
            ->assertStatus(201)
            ->json('data.id');

        $foreign = $this->quoteScenario('OR-13-f');
        $foreignId = $this->openQuoteId($foreign['token']);

        $listed = $this->costAsUser($scenario['token'])
            ->getJson('/api/v1/commercial/quotes')
            ->assertOk();

        /** @var array<int, array<string, mixed>> $rows */
        $rows = (array) $listed->json('data');
        $ids = array_map(static fn (array $row): int => (int) $row['id'], $rows);

        $this->assertContains($ownId, $ids);
        $this->assertNotContains($foreignId, $ids, 'Listagem não pode vazar orçamento de outra empresa.');
        $this->assertSame(
            ['id', 'customer_id', 'customer_name', 'status', 'currency', 'item_count', 'subtotal', 'total', 'created_at', 'updated_at'],
            array_keys($rows[0])
        );
        $this->assertSame('Cliente da listagem', $rows[0]['customer_name']);
        $this->assertSame(0, $rows[0]['item_count']);

        $this->costAsUser($scenario['token'])
            ->patchJson('/api/v1/commercial/quotes/' . $ownId . '/discard')
            ->assertOk()
            ->assertJsonPath('data.status', Quote::STATUS_DISCARDED);

        $default = $this->costAsUser($scenario['token'])
            ->getJson('/api/v1/commercial/quotes')
            ->assertOk();
        $defaultIds = array_map(
            static fn (array $row): int => (int) $row['id'],
            (array) $default->json('data')
        );

        $this->assertNotContains($ownId, $defaultIds, 'Descartado não aparece na listagem padrão.');

        $discarded = $this->costAsUser($scenario['token'])
            ->getJson('/api/v1/commercial/quotes?status=discarded')
            ->assertOk();
        $discardedIds = array_map(
            static fn (array $row): int => (int) $row['id'],
            (array) $discarded->json('data')
        );

        $this->assertContains($ownId, $discardedIds, 'Status explícito devolve os descartados.');

        // Estado desconhecido é erro de camada 1, não lista vazia.
        $this->costAsUser($scenario['token'])
            ->getJson('/api/v1/commercial/quotes?status=approved')
            ->assertStatus(422);
    }

    /**
     * `T-OR-14` — remover linha **recalcula o cabeçalho no servidor**
     * (`D-AUD-05`).
     *
     * Duas linhas de quantidades diferentes (preços diferentes, porque o custo
     * depende da quantidade). Depois de remover a segunda, `subtotal`/`total`
     * têm de ser **exatamente** o `total_price` da primeira — valor publicado
     * pelo próprio servidor, comparado como string, sem aritmética no teste.
     * Removida a última, zero. Repetir a remoção é `404 quote.item_not_found`.
     */
    public function test_t_or_14_removing_a_line_recalculates_the_header_in_the_server(): void
    {
        $scenario = $this->quoteScenario('OR-14');
        $quoteId = $this->openQuoteId($scenario['token']);

        $first = $this->addQuoteItem($scenario, $quoteId, '1000')->assertStatus(201);
        $firstId = (int) $first->json('data.item.id');
        $firstTotal = (string) $first->json('data.item.total_price');

        $second = $this->addQuoteItem($scenario, $quoteId, '250')->assertStatus(201);
        $secondId = (int) $second->json('data.item.id');
        $secondTotal = (string) $second->json('data.item.total_price');

        $this->assertNotSame($firstTotal, $secondTotal, 'Quantidades diferentes produzem preços diferentes.');

        $removed = $this->costAsUser($scenario['token'])
            ->deleteJson('/api/v1/commercial/quotes/' . $quoteId . '/items/' . $secondId)
            ->assertOk();

        $this->assertSame($secondId, (int) $removed->json('data.removed_item_id'));
        $this->assertSame($firstTotal, (string) $removed->json('data.quote.total'));
        $this->assertSame($firstTotal, (string) $removed->json('data.quote.subtotal'));
        $this->assertCount(1, (array) $removed->json('data.quote.items'));

        $this->costAsUser($scenario['token'])
            ->getJson('/api/v1/commercial/quotes/' . $quoteId)
            ->assertOk()
            ->assertJsonPath('data.total', $firstTotal);

        // O snapshot de preço da linha removida continua existindo: append-only.
        $this->assertDatabaseHas('quote_item_price_snapshots', [
            'id' => (int) $second->json('data.item.quote_item_price_snapshot_id'),
        ]);

        $empty = $this->costAsUser($scenario['token'])
            ->deleteJson('/api/v1/commercial/quotes/' . $quoteId . '/items/' . $firstId)
            ->assertOk();

        $this->assertSame('0.00', (string) $empty->json('data.quote.total'));
        $this->assertSame('0.00', (string) $empty->json('data.quote.subtotal'));
        $this->assertSame([], (array) $empty->json('data.quote.items'));

        $this->assertSame(1, DB::table('audit_log')
            ->where('action', QuoteService::AUDIT_ITEM_REMOVED)
            ->where('entity_id', $secondId)
            ->count());

        $this->costAsUser($scenario['token'])
            ->deleteJson('/api/v1/commercial/quotes/' . $quoteId . '/items/' . $firstId)
            ->assertStatus(404)
            ->assertJsonPath('code', QuoteCodes::ITEM_NOT_FOUND);
    }

    /**
     * `T-OR-15` — descarte é **lógico**, idempotente e bloqueia mutação
     * (`D-AUD-06`).
     *
     * `200` com `status = discarded`; o agregado continua legível (`GET 200`);
     * incluir item e remover linha passam a responder `409` com a mensagem de
     * **alteração** (`quote.not_editable`, não a de inclusão); repetir o
     * descarte responde `200` sem gravar um segundo evento de auditoria.
     */
    public function test_t_or_15_discard_is_logical_idempotent_and_blocks_mutation(): void
    {
        $scenario = $this->quoteScenario('OR-15');
        $quoteId = $this->openQuoteId($scenario['token']);

        $discarded = $this->costAsUser($scenario['token'])
            ->patchJson('/api/v1/commercial/quotes/' . $quoteId . '/discard')
            ->assertOk();

        $this->assertSame('Orçamento descartado.', $discarded->json('message'));
        $this->assertSame(Quote::STATUS_DISCARDED, $discarded->json('data.status'));

        $this->assertDatabaseHas('quotes', [
            'id' => $quoteId,
            'status' => Quote::STATUS_DISCARDED,
            'updated_by' => (int) $scenario['user']->id,
        ]);

        // Continua legível: descarte não apaga registro comercial.
        $this->costAsUser($scenario['token'])
            ->getJson('/api/v1/commercial/quotes/' . $quoteId)
            ->assertOk()
            ->assertJsonPath('data.status', Quote::STATUS_DISCARDED);

        // Repetir não escreve de novo nem audita duas vezes.
        $this->costAsUser($scenario['token'])
            ->patchJson('/api/v1/commercial/quotes/' . $quoteId . '/discard')
            ->assertOk();

        $this->assertSame(1, DB::table('audit_log')
            ->where('action', QuoteService::AUDIT_DISCARDED)
            ->where('entity_id', $quoteId)
            ->count());

        $added = $this->addQuoteItem($scenario, $quoteId, '1000')->assertStatus(409);
        $this->assertSame(QuoteCodes::NOT_DRAFT, $added->json('code'));

        $removal = $this->costAsUser($scenario['token'])
            ->deleteJson('/api/v1/commercial/quotes/' . $quoteId . '/items/1')
            ->assertStatus(409);
        $this->assertSame(QuoteCodes::NOT_EDITABLE, $removal->json('code'));

        $this->assertSame(0, QuoteItem::query()->where('quote_id', $quoteId)->count());
    }

    /**
     * `T-OR-16` — a **prévia** não grava nada e produz o mesmo número da
     * gravação (`D-AUD-07`/`D-AUD-08`).
     *
     * O invariante é duplo: (a) `POST /preview` não cria linha, não cria
     * snapshot, não audita e não toca `quotes.updated_at`; (b) o `total_price`,
     * o `unit_price`, o `markup_percent` e a `quantity` que a inclusão congela
     * são **idênticos** aos da prévia para o mesmo corpo. Se a prévia
     * reimplementasse a conta, (b) quebraria na primeira correção do motor.
     */
    public function test_t_or_16_preview_does_not_persist_and_matches_the_frozen_item(): void
    {
        $scenario = $this->quoteScenario('OR-16');
        $quoteId = $this->openQuoteId($scenario['token']);

        $payload = [
            'quote_item_configuration_id' => (int) $scenario['configuration']->id,
            'catalog_item_id' => (int) $scenario['item']->id,
            'quantity' => '1000',
            'pricing_policy_version_id' => (int) $scenario['policyVersion']->id,
        ];

        $before = $this->snapshotCounts();
        $quoteStampBefore = (string) Quote::query()->whereKey($quoteId)->value('updated_at');

        $preview = $this->costAsUser($scenario['token'])
            ->postJson('/api/v1/commercial/quotes/preview', $payload)
            ->assertOk();

        $this->assertSame($before, $this->snapshotCounts(), 'A prévia não pode gravar linha, snapshot nem auditoria.');
        $this->assertSame(
            $quoteStampBefore,
            (string) Quote::query()->whereKey($quoteId)->value('updated_at'),
            'A prévia não pode tocar o cabeçalho do orçamento.'
        );

        $this->assertFalse((bool) $preview->json('data.persisted'));
        $this->assertTrue((bool) $preview->json('data.cost.ready'));
        $this->assertSame('1000.0000', (string) $preview->json('data.quantity'));
        $this->assertSame('BRL', $preview->json('data.price.currency'));
        $this->assertNotNull($preview->json('data.price.total_price'));
        $this->assertNull($preview->json('data.price.price_hash'));

        $written = $this->costAsUser($scenario['token'])
            ->postJson('/api/v1/commercial/quotes/' . $quoteId . '/items', $payload)
            ->assertStatus(201);

        $item = (array) $written->json('data.item');

        $this->assertSame(
            (string) $preview->json('data.price.total_price'),
            (string) $item['total_price'],
            'Prévia e gravação têm de produzir o mesmo preço.'
        );
        $this->assertSame((string) $preview->json('data.price.unit_price'), (string) $item['unit_price']);
        $this->assertSame((string) $preview->json('data.price.markup_percent'), (string) $item['markup_percent']);
        $this->assertSame((string) $preview->json('data.quantity'), (string) $item['quantity']);
        $this->assertSame('30.0000', (string) $item['markup_percent']);

        // `D-AUD-11`: as datas do congelamento viajam na linha.
        $this->assertNotNull($item['cost_created_at']);
        $this->assertNotNull($item['price_calculated_at']);
    }
    /**
     * `T-OR-17` — configuração **arquivada** não entra no orçamento, nem na
     * prévia (`D-AUD-01`).
     *
     * `archived` é terminal na configuração, mas o caminho de escrita não
     * conferia: o vendedor congelava custo e preço de um insumo que o sistema
     * declara encerrado, com número aparentemente válido. A recusa é do **uso**
     * (`422 quote.configuration_archived`), com o campo ancorado, e vale para os
     * dois caminhos — se a prévia aceitasse o que a escrita recusa, o operador
     * veria um preço que não consegue gravar.
     */
    public function test_t_or_17_archived_configuration_is_refused_by_preview_and_write(): void
    {
        $scenario = $this->quoteScenario('OR-17');
        $configurationId = (int) $scenario['configuration']->id;
        $quoteId = $this->openQuoteId($scenario['token']);

        DB::table('quote_item_configurations')
            ->where('id', $configurationId)
            ->update(['status' => QuoteItemConfiguration::STATUS_ARCHIVED, 'archived_at' => now()]);

        $payload = [
            'quote_item_configuration_id' => $configurationId,
            'catalog_item_id' => (int) $scenario['item']->id,
            'quantity' => '1000',
            'pricing_policy_version_id' => (int) $scenario['policyVersion']->id,
        ];

        $preview = $this->costAsUser($scenario['token'])
            ->postJson('/api/v1/commercial/quotes/preview', $payload)
            ->assertStatus(422);

        $this->assertSame(QuoteCodes::CONFIGURATION_ARCHIVED, $preview->json('code'));
        $this->assertArrayHasKey('quote_item_configuration_id', (array) $preview->json('errors'));

        $written = $this->addQuoteItem($scenario, $quoteId, '1000')->assertStatus(422);

        $this->assertSame(QuoteCodes::CONFIGURATION_ARCHIVED, $written->json('code'));
        $this->assertSame(0, QuoteItem::query()->where('quote_id', $quoteId)->count());
        $this->assertSame(0, QuoteItemCostSnapshot::query()->where('quote_item_configuration_id', $configurationId)->count());
    }

    /**
     * `T-OR-18` — a prévia exige só `view`; as escritas continuam exigindo
     * `create` (`P-AUD-04`).
     *
     * O vendedor precisa **simular** sem poder alterar configuração, política
     * ou o orçamento de outro caminho. Este caso fecha a assimetria que a
     * auditoria registrou: antes, quem podia congelar preço não podia simular
     * preço.
     */
    public function test_t_or_18_preview_runs_with_view_while_writes_still_require_create(): void
    {
        $scenario = $this->quoteScenario('OR-18', ['view' => true, 'create' => false]);

        $payload = [
            'quote_item_configuration_id' => (int) $scenario['configuration']->id,
            'catalog_item_id' => (int) $scenario['item']->id,
            'quantity' => '1000',
            'pricing_policy_version_id' => (int) $scenario['policyVersion']->id,
        ];

        $this->costAsUser($scenario['token'])
            ->postJson('/api/v1/commercial/quotes/preview', $payload)
            ->assertOk()
            ->assertJsonPath('data.cost.ready', true);

        $this->costAsUser($scenario['token'])
            ->getJson('/api/v1/commercial/quotes')
            ->assertOk();

        $this->costAsUser($scenario['token'])
            ->postJson('/api/v1/commercial/quotes', [])
            ->assertStatus(403);

        // Rascunho como estado de entrada (o ator não pode abrir o próprio).
        $quoteId = $this->insertDraftQuote((int) $scenario['company']->id, (int) $scenario['user']->id);

        $this->costAsUser($scenario['token'])
            ->postJson('/api/v1/commercial/quotes/' . $quoteId . '/items', $payload)
            ->assertStatus(403);

        $this->costAsUser($scenario['token'])
            ->patchJson('/api/v1/commercial/quotes/' . $quoteId . '/discard')
            ->assertStatus(403);

        $this->costAsUser($scenario['token'])
            ->deleteJson('/api/v1/commercial/quotes/' . $quoteId . '/items/1')
            ->assertStatus(403);
    }

    /**
     * Contagens que a prévia **não** pode alterar (`T-OR-16`).
     *
     * @return array<string, int>
     */
    private function snapshotCounts(): array
    {
        return [
            'quotes' => Quote::query()->count(),
            'quote_items' => QuoteItem::query()->count(),
            'cost_snapshots' => QuoteItemCostSnapshot::query()->count(),
            'price_snapshots' => QuoteItemPriceSnapshot::query()->count(),
            'audit' => DB::table('audit_log')->count(),
        ];
    }

    /**
     * Cenário completo: empresa, ator, ficha ativa, configuração pinada, política
     * com markup de 30% e concessão explícita na funcionalidade do orçamento.
     *
     * A política é **fixture** pelo mesmo motivo de `BuildsPricingFixtures`: em
     * B1 nenhum markup foi aprovado (`P-B1-11`) e não existe serviço de escrita
     * de política nesta fase. O custo, esse, sai do caminho oficial
     * (`TechnicalSheetService` → `ItemConfigurationService`).
     *
     * @param  array{view?: bool, create?: bool}  $abilities
     * @return array<string, mixed>
     */
    private function quoteScenario(string $label, array $abilities = ['view' => true, 'create' => true]): array
    {
        $context = $this->costContext($label);

        $fixture = $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');
        $policy = $this->pricingPolicy($context);

        $this->quoteGrant($context['company'], $context['group'], $abilities);

        return $context + [
            'fixture' => $fixture,
            'configuration' => $configuration,
            'policy' => $policy,
            'policyVersion' => $this->pricingVersion($policy, '30'),
            'token' => $this->costLogin($context['user'], $context['company']),
        ];
    }

    /**
     * Funcionalidade do escopo (`migrations-core`), garantida sem depender do
     * provisionamento completo — mesmo padrão de `costModule()`.
     */
    private function quoteModule(): Module
    {
        $parent = Module::query()->firstOrCreate(
            ['slug' => 'commercial'],
            ['name' => 'Comercial', 'is_active' => true, 'order' => 3]
        );

        $module = Module::query()->firstOrCreate(
            ['slug' => QuoteController::MODULE_SLUG],
            [
                'name' => 'Orçamentos',
                'parent_id' => $parent->id,
                'level' => 3,
                'is_permissionable' => true,
                'route' => null,
                'is_active' => true,
                'order' => 8,
            ]
        );

        $module->forceFill([
            'parent_id' => $parent->id,
            'level' => 3,
            'is_permissionable' => true,
            'is_active' => true,
        ])->save();

        return $module->refresh();
    }

    /**
     * Concessão **explícita** — a linha é criada inclusive com os flags em
     * `false`, para que a negação não dependa do fallback de herança do
     * módulo-pai (`F3-SC-R06`).
     *
     * @param  array{view?: bool, create?: bool}  $abilities
     */
    private function quoteGrant(Company $company, Group $group, array $abilities): void
    {
        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $this->quoteModule()->id,
            'can_view' => (bool) ($abilities['view'] ?? false),
            'can_create' => (bool) ($abilities['create'] ?? false),
            'can_update' => false,
            'can_delete' => false,
        ]);
    }

    /** `POST /api/v1/commercial/quotes` como o ator do token. */
    private function openQuote(string $token, array $payload = []): TestResponse
    {
        return $this->costAsUser($token)->postJson('/api/v1/commercial/quotes', $payload);
    }

    /** Abre o rascunho e devolve o id — o prelúdio de todo caso de item. */
    private function openQuoteId(string $token): int
    {
        return (int) $this->openQuote($token)->assertStatus(201)->json('data.id');
    }

    /**
     * `POST /api/v1/commercial/quotes/{id}/items` com o corpo do contrato.
     *
     * Os parâmetros anuláveis existem para os casos **negativos** que precisam
     * apontar configuração, item ou política específicos (estrangeiros, pin
     * divergente, política nula); o caminho feliz usa os três defaults do
     * cenário.
     */
    private function addQuoteItem(
        array $scenario,
        int $quoteId,
        string $quantity,
        ?int $policyVersionId = null,
        ?int $configurationId = null,
        ?int $catalogItemId = null
    ): TestResponse {
        $payload = [
            'quote_item_configuration_id' => $configurationId ?? (int) $scenario['configuration']->id,
            'catalog_item_id' => $catalogItemId ?? (int) $scenario['item']->id,
            'quantity' => $quantity,
        ];

        if ($policyVersionId !== null) {
            $payload['pricing_policy_version_id'] = $policyVersionId;
        } elseif ($configurationId === null && $catalogItemId === null) {
            // Só o caminho feliz herda a política do cenário; os casos negativos
            // a informam (ou omitem) de propósito.
            $payload['pricing_policy_version_id'] = (int) $scenario['policyVersion']->id;
        }

        return $this->costAsUser($scenario['token'])
            ->postJson('/api/v1/commercial/quotes/' . $quoteId . '/items', $payload);
    }

    /**
     * Cliente mínimo da tabela `customers` (PF nesta fixture).
     *
     * Cadastro de cliente é outro contrato (`T-CL`), então a linha entra direto:
     * o que `T-OR-02` mede é o vínculo do orçamento, não a criação do cliente.
     */
    private function insertCustomer(int $companyId, string $name): int
    {
        return (int) DB::table('customers')->insertGetId([
            'company_id' => $companyId,
            'person_type' => 'pf',
            'name' => $name,
            'document' => (string) random_int(10000000000, 99999999999),
            'email' => 'cliente-' . uniqid() . '@example.com',
            'phone' => '11999999999',
            'status' => 'active',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    /**
     * Rascunho como **estado de entrada** de `T-OR-10`.
     *
     * O ator daquele caso só tem `view` — de propósito —, então não pode abrir o
     * próprio rascunho pela rota. A linha entra direto, com os defaults do
     * agregado, e nada além dela é preparado.
     */
    private function insertDraftQuote(int $companyId, int $userId): int
    {
        return (int) DB::table('quotes')->insertGetId([
            'company_id' => $companyId,
            'customer_id' => null,
            'status' => Quote::STATUS_DRAFT,
            'currency' => Quote::CURRENCY_BRL,
            'subtotal' => '0.00',
            'total' => '0.00',
            'created_by' => $userId,
            'updated_by' => $userId,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}
