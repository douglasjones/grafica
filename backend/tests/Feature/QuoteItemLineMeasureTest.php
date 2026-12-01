<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Commercial\Controllers\QuoteController;
use App\Modules\Commercial\Models\ItemCostEffectRule;
use App\Modules\Commercial\Models\Quote;
use App\Modules\Commercial\Models\QuoteItem;
use App\Modules\Commercial\Models\QuoteItemCostSnapshot;
use App\Modules\Commercial\Support\Cost\QuoteItemMeasureResolver;
use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\Commercial\Support\ItemCostCodes;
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
 * Task 5 / Pacote 1A — **medida declarada na linha** do orçamento.
 *
 * O que esta entrega acrescenta ao agregado é uma coisa só: a linha passa a
 * poder declarar `width_m`/`height_m`, e o declarado vence o da configuração
 * (`linha > configuração > ausente`, {@see QuoteItemMeasureResolver}). Todo o
 * resto é consequência, e é isso que os casos abaixo medem **pelo caminho de
 * produto** (login real, `module.permission:commercial.quotes`, controller
 * fino, `QuoteService`, motor de custo e precificação):
 *
 * 1. a medida efetiva é resolvida **uma vez** e é ela que alimenta as condições
 *    por medida, o consumo por área e o `measures` congelado no snapshot;
 * 2. a **procedência** (`source`) é congelada junto: `line`, `configuration` ou
 *    `none` — nunca inferida do valor;
 * 3. a **prévia** atravessa o mesmo rastro da gravação, então não promete número
 *    que a escrita não produziria;
 * 4. **nada muda** para quem não declara medida: a linha continua herdando a
 *    configuração e o `cost_hash` do caminho histórico continua o mesmo.
 *
 * A TAREFA 7 fechou as duas lacunas que sobraram na matriz (TAREFA 6 §6):
 *
 * 5. o **`drift`** refaz a execução com a medida **congelada** no snapshot, não
 *    com a vigente na configuração nem com a coluna da linha: mudar a medida
 *    depois do snapshot descreve outra execução e não vira desvio
 *    (`T-LM-09`…`T-LM-13`);
 * 6. o portão de §4.3 chegou ao **HTTP**: consumo por área sem medida é
 *    `422 configuration.measure_missing` nas duas rotas do orçamento
 *    (`T-LM-14`).
 *
 * ## Expectativas são externas
 *
 * Os números saem do homologado do 04.C1 — chapa a R$ 85,50/folha, 0,002
 * folha/peça com 10% de perda, tempo R$ 1.030,00 e preparação R$ 20,00 para
 * Q = 1.000 → **R$ 1.238,10** — e de aritmética escrita à mão no comentário de
 * cada caso. Nenhum deles é derivado do código sob teste.
 *
 * ## Escopo intocado
 *
 * Motor de custo (`TechnicalSheetCostService`), os hashes e
 * `CostSnapshotPresenter` não foram tocados: os casos de paridade existem
 * justamente para provar que a medida da linha **entra** pelo caminho oficial
 * (`CompositionAssembler::trace`) e não por um segundo cálculo.
 */
class QuoteItemLineMeasureTest extends TestCase
{
    use BuildsPricingFixtures;
    use DatabaseTransactions;

    /**
     * `T-LM-01` — linha **sem** medida herda a configuração e mantém o histórico.
     *
     * O comportamento anterior é preservado para quem não declara medida: a
     * linha nasce com `width_m`/`height_m` nulos (a coluna é a **declaração**, e
     * o ator não declarou nada) e o snapshot congela a medida da configuração,
     * `0,9000 × 0,5000` → área `0,4500`, procedência `configuration`.
     *
     * A paridade de hash é medida contra o caminho **puro da configuração**
     * (`QuoteItemCostSnapshotService::snapshot()` sem medida de linha): se a
     * resolução da linha tivesse mudado uma casa, um nome ou a ordem do que
     * entra na composição, os dois `cost_hash` divergiriam. O total é o
     * homologado do 04.C1: **R$ 1.238,10**.
     */
    public function test_t_lm_01_linha_sem_medida_herda_a_configuracao_e_mantem_o_hash_historico(): void
    {
        $scenario = $this->lineScenario('LM-01');
        $companyId = (int) $scenario['company']->id;
        $quoteId = $this->openQuoteId($scenario['token']);

        $item = $this->addItem($scenario, $quoteId)->assertStatus(201)->json('data.item');

        // O efetivo vem do snapshot; a coluna da linha continua vazia.
        $this->assertSame('0.9000', $item['width_m']);
        $this->assertSame('0.5000', $item['height_m']);
        $this->assertSame('0.4500', $item['area_m2']);
        $this->assertSame(QuoteItemMeasureResolver::SOURCE_CONFIGURATION, $item['measure_source']);

        $stored = QuoteItem::query()->forCompany($companyId)->findOrFail((int) $item['id']);

        $this->assertNull($stored->width_m, 'A coluna da linha guarda a declaração, e não houve declaração.');
        $this->assertNull($stored->height_m);

        $snapshot = $this->costSnapshotOf($companyId, (int) $item['id']);

        $this->assertSame('1238.1000', $snapshot->result['totals']['total']);
        // `assertEquals` e não `assertSame`: o MySQL normaliza a ordem das
        // chaves de uma coluna JSON (comprimento e depois bytes), então o bloco
        // que volta do banco não tem a ordem em que foi gravado. Comparar a
        // ordem aqui seria testar o MySQL, não a medida.
        $this->assertEquals(
            [
                'width_m' => '0.9000',
                'height_m' => '0.5000',
                'area_m2' => '0.4500',
                'source' => QuoteItemMeasureResolver::SOURCE_CONFIGURATION,
            ],
            $snapshot->measures
        );

        // Paridade: o caminho sem medida de linha produz exatamente os mesmos
        // hashes — a resolução da linha devolve a geometria que já existia.
        // `refresh()` é obrigatório: o snapshot recém-criado carrega o bloco na
        // ordem do código, enquanto o lido do banco vem normalizado pelo MySQL.
        $parallel = $this->costSnapshots()->snapshot(
            $companyId,
            (int) $scenario['configuration']->id,
            '1000',
            (int) $scenario['user']->id
        )->refresh();

        $this->assertEquals($snapshot->measures, $parallel->measures);
        $this->assertSame($snapshot->composition_hash, $parallel->composition_hash);
        $this->assertSame($snapshot->cost_hash, $parallel->cost_hash);
    }

    /**
     * `T-LM-02` — a medida da linha vence a da configuração, e vence para o motor.
     *
     * Duas linhas da **mesma** configuração, tamanhos diferentes — que é o motivo
     * de a medida existir na linha. A regra `RUB-LM-WIDTH` troca a chapa quando a
     * largura efetiva cai em `[1, 2]` m (`measure_between` + `replace_material`
     * para a chapa de R$ 100,00/folha):
     *
     * - linha A, sem medida → largura efetiva `0,9000` da configuração, regra
     *   **não** aplicada: 2,2 folhas × R$ 85,50 = **R$ 188,10** de material;
     * - linha B, `1,5000 × 0,5000` → regra aplicada: 2,2 folhas × R$ 100,00 =
     *   **R$ 220,00** de material e total **R$ 1.270,00**.
     *
     * Totais diferentes, snapshots distintos (`id` e `cost_hash`) e a declaração
     * gravada em 4 casas — mesmo enviando `1.5` no corpo.
     */
    public function test_t_lm_02_medida_da_linha_vence_a_configuracao_e_liga_a_regra_por_medida(): void
    {
        $scenario = $this->lineScenario('LM-02');
        $companyId = (int) $scenario['company']->id;
        $quoteId = $this->openQuoteId($scenario['token']);

        $rule = $this->widthRule($scenario);

        $inherited = $this->addItem($scenario, $quoteId)->assertStatus(201)->json('data.item');

        $this->assertSame(QuoteItemMeasureResolver::SOURCE_CONFIGURATION, $inherited['measure_source']);

        $inheritedSnapshot = $this->costSnapshotOf($companyId, (int) $inherited['id']);

        $this->assertSame('188.1000', $inheritedSnapshot->result['totals']['materials']);
        $this->assertSame('1238.1000', $inheritedSnapshot->result['totals']['total']);
        $this->assertSame([], $inheritedSnapshot->applied_rules ?? []);

        $declared = $this->addItem($scenario, $quoteId, ['width_m' => '1.5', 'height_m' => '0.5'])
            ->assertStatus(201)
            ->json('data.item');

        $this->assertSame('1.5000', $declared['width_m'], 'O contrato é decimal em 4 casas, como a coluna.');
        $this->assertSame('0.5000', $declared['height_m']);
        $this->assertSame('0.7500', $declared['area_m2']);
        $this->assertSame(QuoteItemMeasureResolver::SOURCE_LINE, $declared['measure_source']);

        $stored = QuoteItem::query()->forCompany($companyId)->findOrFail((int) $declared['id']);

        $this->assertSame('1.5000', $stored->width_m);
        $this->assertSame('0.5000', $stored->height_m);

        $declaredSnapshot = $this->costSnapshotOf($companyId, (int) $declared['id']);

        $this->assertSame('220.0000', $declaredSnapshot->result['totals']['materials']);
        $this->assertSame('1270.0000', $declaredSnapshot->result['totals']['total']);

        // A regra foi decidida **pela medida da linha**, não pela configuração.
        $this->assertSame([$rule->code], array_column($declaredSnapshot->applied_rules ?? [], 'code'));

        // Mesma configuração, snapshots distintos: a linha B não reusa o custo
        // congelado da linha A — reusar seria cobrar o tamanho errado.
        $this->assertNotSame((int) $inheritedSnapshot->id, (int) $declaredSnapshot->id);
        $this->assertNotSame(
            (int) $inherited['quote_item_cost_snapshot_id'],
            (int) $declared['quote_item_cost_snapshot_id']
        );
        $this->assertNotSame($inheritedSnapshot->cost_hash, $declaredSnapshot->cost_hash);

        $this->assertSame(2, QuoteItem::query()->forCompany($companyId)->where('quote_id', $quoteId)->count());
    }

    /**
     * `T-LM-03` — o consumo por área usa a medida efetiva, e a geometria paritária
     * dá o mesmo hash.
     *
     * Regra `RUB-LM-AREA` (`always` + `set_material_consumption` com
     * `consumption_source = area`, 0,02 folha por m² de cada peça):
     *
     * - linha A herda `0,9000 × 0,5000` = 0,45 m² → 0,02 × 0,45 = 0,0090
     *   folha/peça → 1.000 peças = 9 folhas, 10% de perda = 9,9 →
     *   **R$ 846,45**;
     * - linha B declara `1,5000 × 0,5000` = 0,75 m² → 0,0150 folha/peça →
     *   15 folhas, com perda 16,5 → **R$ 1.410,75**;
     * - linha C declara **exatamente** a medida da configuração (`0,9000 ×
     *   0,5000`) e reproduz a linha A, inclusive no `cost_hash`: a procedência
     *   muda (`line`), o número não.
     */
    public function test_t_lm_03_consumo_por_area_usa_a_medida_efetiva_e_a_geometria_paritaria_da_o_mesmo_hash(): void
    {
        $scenario = $this->lineScenario('LM-03');
        $companyId = (int) $scenario['company']->id;
        $quoteId = $this->openQuoteId($scenario['token']);

        $this->areaRule($scenario);

        $inherited = $this->addItem($scenario, $quoteId)->assertStatus(201)->json('data.item');

        $declared = $this->addItem($scenario, $quoteId, ['width_m' => '1.5000', 'height_m' => '0.5000'])
            ->assertStatus(201)
            ->json('data.item');

        $same = $this->addItem($scenario, $quoteId, ['width_m' => '0.9000', 'height_m' => '0.5000'])
            ->assertStatus(201)
            ->json('data.item');

        $inheritedSnapshot = $this->costSnapshotOf($companyId, (int) $inherited['id']);
        $declaredSnapshot = $this->costSnapshotOf($companyId, (int) $declared['id']);
        $sameSnapshot = $this->costSnapshotOf($companyId, (int) $same['id']);

        $this->assertSame('846.4500', $inheritedSnapshot->result['totals']['materials']);
        $this->assertSame('1410.7500', $declaredSnapshot->result['totals']['materials']);

        // Paridade de geometria: procedência diferente, aritmética idêntica.
        $this->assertSame(QuoteItemMeasureResolver::SOURCE_CONFIGURATION, $inherited['measure_source']);
        $this->assertSame(QuoteItemMeasureResolver::SOURCE_LINE, $same['measure_source']);
        $this->assertSame($inheritedSnapshot->result['totals'], $sameSnapshot->result['totals']);
        $this->assertSame($inheritedSnapshot->cost_hash, $sameSnapshot->cost_hash);
        $this->assertSame($inheritedSnapshot->composition_hash, $sameSnapshot->composition_hash);
        $this->assertNotSame($inheritedSnapshot->cost_hash, $declaredSnapshot->cost_hash);
    }

    /**
     * `T-LM-04` — a prévia não promete o que a gravação não grava.
     *
     * Prévia e escrita com a **mesma** entrada e a medida declarada. A prévia
     * (`POST /quotes/preview`, `StoreQuoteItemRequest`) atravessa o mesmo
     * `trace()` da gravação; com a regra de largura ligada o número é
     * **R$ 1.270,00** de custo e `HALF_UP(1270,00 × 1,30, 2) = R$ 1.651,00` de
     * preço. O `measures` publicado é idêntico ao congelado.
     */
    public function test_t_lm_04_previa_e_gravacao_produzem_o_mesmo_numero(): void
    {
        $scenario = $this->lineScenario('LM-04');
        $companyId = (int) $scenario['company']->id;
        $quoteId = $this->openQuoteId($scenario['token']);

        $this->widthRule($scenario);

        $itemsBefore = QuoteItem::query()->count();
        $costsBefore = QuoteItemCostSnapshot::query()->count();

        $measures = ['width_m' => '1.5000', 'height_m' => '0.5000'];

        $preview = $this->previewItem($scenario, $measures)->assertOk()->json('data');

        $this->assertFalse($preview['persisted']);
        $this->assertTrue($preview['cost']['ready']);
        $this->assertSame('1270.0000', $preview['cost']['total']);
        $this->assertSame('1.270000', $preview['cost']['unit_cost']);
        $this->assertSame('1651.00', $preview['price']['total_price']);
        $this->assertSame('1.651000', $preview['price']['unit_price']);
        $this->assertSame(QuoteItemMeasureResolver::SOURCE_LINE, $preview['cost']['measures']['source']);
        $this->assertSame('1.5000', $preview['cost']['measures']['width_m']);
        $this->assertSame('0.7500', $preview['cost']['measures']['area_m2']);

        // A prévia não grava: nenhum snapshot em memória vira linha.
        $this->assertSame($itemsBefore, QuoteItem::query()->count());
        $this->assertSame($costsBefore, QuoteItemCostSnapshot::query()->count());

        $item = $this->addItem($scenario, $quoteId, $measures)->assertStatus(201)->json('data.item');
        $snapshot = $this->costSnapshotOf($companyId, (int) $item['id']);

        $this->assertSame($preview['cost']['total'], $snapshot->result['totals']['total']);
        $this->assertSame($preview['cost']['unit_cost'], $snapshot->result['totals']['unit_cost']);
        // O envelope da prévia monta o bloco na ordem do código e o snapshot o
        // devolve na ordem que o MySQL gravou (JSON normaliza as chaves): o
        // conteúdo é o mesmo, a ordem não é contrato.
        $this->assertEquals($preview['cost']['measures'], $snapshot->measures);
        $this->assertSame($preview['price']['total_price'], $item['total_price']);
        $this->assertSame($preview['price']['unit_price'], $item['unit_price']);
    }

    /**
     * `T-LM-05` — par incompleto, zero e escala são `422` e não gravam.
     *
     * A medida da linha é **par indivisível** e decimal positivo em 4 casas: o
     * mesmo contrato da configuração (`required_with` + `gt:0` + regex de 4
     * casas). Largura sem altura (e o contrário) é recusada com o erro no campo
     * que falta; `0` e `1.23456` são recusados pelo valor.
     *
     * As duas rotas que aceitam a medida — inclusão e prévia — usam a **mesma**
     * classe de requisição (`StoreQuoteItemRequest`), e é isso que impede a tela
     * de exibir número para um corpo que a escrita rejeitaria. Nenhuma linha e
     * nenhum snapshot nascem: a recusa é antes do motor.
     */
    public function test_t_lm_05_par_incompleto_zero_e_escala_sao_recusados_sem_gravar(): void
    {
        $scenario = $this->lineScenario('LM-05');
        $quoteId = $this->openQuoteId($scenario['token']);

        $itemsBefore = QuoteItem::query()->count();
        $costsBefore = QuoteItemCostSnapshot::query()->count();

        $onlyWidth = $this->addItem($scenario, $quoteId, ['width_m' => '1.5000'])->assertStatus(422);
        $this->assertArrayHasKey('height_m', (array) $onlyWidth->json('errors'));

        $onlyHeight = $this->addItem($scenario, $quoteId, ['height_m' => '1.5000'])->assertStatus(422);
        $this->assertArrayHasKey('width_m', (array) $onlyHeight->json('errors'));

        $zero = $this->addItem($scenario, $quoteId, ['width_m' => '0', 'height_m' => '0.5000'])
            ->assertStatus(422);
        $this->assertArrayHasKey('width_m', (array) $zero->json('errors'));

        $scale = $this->addItem($scenario, $quoteId, ['width_m' => '1.23456', 'height_m' => '0.5000'])
            ->assertStatus(422);
        $this->assertArrayHasKey('width_m', (array) $scale->json('errors'));

        // A prévia valida com a **mesma** requisição: o que a escrita recusa, ela
        // também recusa.
        $this->previewItem($scenario, ['width_m' => '1.5000'])
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['height_m']]);

        $this->assertSame($itemsBefore, QuoteItem::query()->count());
        $this->assertSame($costsBefore, QuoteItemCostSnapshot::query()->count());
    }

    /**
     * `T-LM-06` — a leitura publica a medida **efetiva** e a procedência.
     *
     * As três procedências na leitura do agregado (`GET /quotes/{id}`):
     *
     * - `none`: configuração **sem** medida e linha sem declaração → `width_m`,
     *   `height_m` e `area_m2` nulos (ausência propagada, nunca `0`);
     * - `configuration`: só a configuração declarou (`1,2 × 0,8` = 0,96 m²);
     * - `line`: a linha declarou o par (`0,5 × 0,8` = 0,40 m²) e ele venceu.
     *
     * O custo dessas linhas continua calculável (nenhuma regra por medida): a
     * medida é dado de entrada, não portão.
     */
    public function test_t_lm_06_leitura_publica_a_medida_efetiva_e_a_procedencia(): void
    {
        $unmeasured = $this->lineScenario('LM-06', null, null);
        $unmeasuredQuote = $this->openQuoteId($unmeasured['token']);

        $none = $this->addItem($unmeasured, $unmeasuredQuote)->assertStatus(201)->json('data.item');

        $this->assertNull($none['width_m']);
        $this->assertNull($none['height_m']);
        $this->assertNull($none['area_m2']);
        $this->assertSame(QuoteItemMeasureResolver::SOURCE_NONE, $none['measure_source']);

        // Noutra empresa: configuração **com** medida, linha que declara e linha
        // que herda.
        $scenario = $this->lineScenario('LM-06-c', '1.2', '0.8');
        $quoteId = $this->openQuoteId($scenario['token']);

        $inherited = $this->addItem($scenario, $quoteId)->assertStatus(201)->json('data.item');

        $this->assertSame(QuoteItemMeasureResolver::SOURCE_CONFIGURATION, $inherited['measure_source']);
        $this->assertSame('0.9600', $inherited['area_m2']);

        $declared = $this->addItem($scenario, $quoteId, ['width_m' => '0.5000', 'height_m' => '0.8000'])
            ->assertStatus(201)
            ->json('data.item');

        $this->assertSame(QuoteItemMeasureResolver::SOURCE_LINE, $declared['measure_source']);
        $this->assertSame('0.4000', $declared['area_m2']);

        // E a leitura do agregado devolve exatamente o que a escrita publicou.
        $read = $this->costAsUser($scenario['token'])
            ->getJson('/api/v1/commercial/quotes/' . $quoteId)
            ->assertOk()
            ->json('data.items');

        $this->assertCount(2, $read);
        $this->assertSame([$inherited['id'], $declared['id']], array_column($read, 'id'));
        $this->assertSame(
            [QuoteItemMeasureResolver::SOURCE_CONFIGURATION, QuoteItemMeasureResolver::SOURCE_LINE],
            array_column($read, 'measure_source')
        );
        $this->assertSame(['0.9600', '0.4000'], array_column($read, 'area_m2'));
    }

    /**
     * `T-LM-07` — snapshot legado (sem `source`) é lido como `configuration`, sem
     * inferir do valor.
     *
     * `measures` é JSON gravado por versões diferentes do produto, e os snapshots
     * anteriores a esta fase **não têm** `source`. A leitura devolve
     * `configuration` — a única origem que existia quando aquele snapshot foi
     * gravado —, e o faz **sem** olhar o valor: no caso abaixo a linha declarou
     * `1,5`, que não veio da configuração (`0,9`), e a procedência publicada
     * continua `configuration`. Inferir `line` a partir do número seria inventar
     * procedência, que é justamente o que o snapshot congelado deve provar.
     */
    public function test_t_lm_07_snapshot_legado_sem_source_le_como_configuration_sem_inferir(): void
    {
        $scenario = $this->lineScenario('LM-07');
        $companyId = (int) $scenario['company']->id;
        $quoteId = $this->openQuoteId($scenario['token']);

        $item = $this->addItem($scenario, $quoteId, ['width_m' => '1.5000', 'height_m' => '0.5000'])
            ->assertStatus(201)
            ->json('data.item');

        $snapshot = $this->costSnapshotOf($companyId, (int) $item['id']);

        $this->assertSame(QuoteItemMeasureResolver::SOURCE_LINE, $snapshot->measures['source']);

        $legacy = $snapshot->measures;
        unset($legacy['source']);

        DB::table('quote_item_cost_snapshots')->where('id', (int) $snapshot->id)->update([
            'measures' => json_encode($legacy, JSON_UNESCAPED_UNICODE),
        ]);

        $read = $this->costAsUser($scenario['token'])
            ->getJson('/api/v1/commercial/quotes/' . $quoteId)
            ->assertOk()
            ->json('data.items.0');

        $this->assertSame('1.5000', $read['width_m'], 'O valor congelado continua sendo o do snapshot.');
        $this->assertSame('0.7500', $read['area_m2']);
        $this->assertSame(QuoteItemMeasureResolver::SOURCE_CONFIGURATION, $read['measure_source']);
    }

    /**
     * `T-LM-08` — a medida não abre caminho entre empresas.
     *
     * Nenhuma combinação de medida alcança dado alheio: configuração de outra
     * empresa continua `404 configuration.not_found` e item de catálogo
     * estrangeiro continua `422 quote.catalog_item_not_found`, com medida
     * declarada ou não — e nada é gravado.
     *
     * A medida é dado do corpo, então ela não pode servir de "chave" para chegar
     * a uma composição alheia: quem resolve configuração/item é o
     * `QuoteItemSourceGate`, antes do motor, e é ele que barra nas três rotas.
     */
    public function test_t_lm_08_medida_nao_atravessa_empresa(): void
    {
        $scenario = $this->lineScenario('LM-08');
        $foreign = $this->lineScenario('LM-08-f');
        $quoteId = $this->openQuoteId($scenario['token']);

        $itemsBefore = QuoteItem::query()->count();
        $costsBefore = QuoteItemCostSnapshot::query()->count();

        $measures = ['width_m' => '1.5000', 'height_m' => '0.5000'];

        $this->addItem($scenario, $quoteId, $measures + [
            'quote_item_configuration_id' => (int) $foreign['configuration']->id,
        ])
            ->assertStatus(404)
            ->assertJsonPath('code', 'configuration.not_found');

        $this->addItem($scenario, $quoteId, $measures + [
            'catalog_item_id' => (int) $foreign['item']->id,
        ])
            ->assertStatus(422)
            ->assertJsonPath('code', QuoteCodes::CATALOG_ITEM_NOT_FOUND);

        $this->previewItem($scenario, $measures + [
            'quote_item_configuration_id' => (int) $foreign['configuration']->id,
        ])
            ->assertStatus(404)
            ->assertJsonPath('code', 'configuration.not_found');

        $this->assertSame($itemsBefore, QuoteItem::query()->count());
        $this->assertSame($costsBefore, QuoteItemCostSnapshot::query()->count());

        $this->assertDatabaseHas('quotes', [
            'id' => $quoteId,
            'status' => Quote::STATUS_DRAFT,
            'subtotal' => '0.00',
            'total' => '0.00',
        ]);
    }

    // ---------------------------------------------------------------------
    // Pacote 1A — lacunas de cobertura fechadas na TAREFA 7
    // ---------------------------------------------------------------------

    /**
     * `T-LM-09` — o `drift` refaz a execução com a medida **congelada** (`A-01`).
     *
     * O snapshot nasce de uma linha que declarou `1,5000 × 0,5000` e a regra de
     * largura (`[1, 2] m`) troca a chapa: 2,2 folhas × R$ 100,00 = R$ 220,00 de
     * material e **R$ 1.270,00** de total. A configuração continua declarando
     * `0,9000` — e é essa divergência que dá sentido ao caso: recompor pela
     * medida vigente aplicaria a geometria errada, a regra não seria aplicada e
     * um snapshot que ninguém tocou acusaria `composition_changed` **e**
     * `cost_changed`, com `delta_total` de −R$ 31,90.
     *
     * Depois da correção o veredito é limpo nas duas dimensões, com os hashes
     * atuais **idênticos** aos congelados e `delta_total` zero. E o `drift`
     * continua sendo só aviso: um snapshot, inalterado (§6.4/§6.5).
     */
    public function test_t_lm_09_drift_usa_a_medida_congelada_e_nao_a_da_configuracao(): void
    {
        $scenario = $this->lineScenario('LM-09');
        $companyId = (int) $scenario['company']->id;
        $quoteId = $this->openQuoteId($scenario['token']);

        $this->widthRule($scenario);

        $item = $this->addItem($scenario, $quoteId, ['width_m' => '1.5000', 'height_m' => '0.5000'])
            ->assertStatus(201)
            ->json('data.item');

        $snapshot = $this->costSnapshotOf($companyId, (int) $item['id']);

        $this->assertSame('1270.0000', $snapshot->result['totals']['total']);
        $this->assertSame('1.5000', $snapshot->measures['width_m']);
        $this->assertSame(QuoteItemMeasureResolver::SOURCE_LINE, $snapshot->measures['source']);
        $this->assertSame('0.9000', (string) $scenario['configuration']->refresh()->width_m);

        $drift = $this->costSnapshots()->drift(
            $companyId,
            (int) $scenario['configuration']->id,
            (int) $snapshot->id
        );

        $this->assertFalse($drift['composition_changed'], 'A estrutura congelada não mudou.');
        $this->assertFalse($drift['cost_changed'], 'O dinheiro congelado não mudou.');
        $this->assertSame('0.0000', $drift['delta_total']);
        $this->assertSame($snapshot->composition_hash, $drift['current_composition_hash']);
        $this->assertSame($snapshot->cost_hash, $drift['current_cost_hash']);

        // Aviso, nunca reescrita (§6.4/§6.5).
        $this->assertSame(1, QuoteItemCostSnapshot::query()->count());
        $this->assertSame($snapshot->composition_hash, $snapshot->refresh()->composition_hash);
    }

    /**
     * `T-LM-10` — mudar a medida da configuração **depois** do snapshot não vira drift.
     *
     * A configuração declarava `0,9000 × 0,5000` quando o snapshot nasceu
     * (0,02 folha/m² → 0,0090 folha/peça → 9,9 folhas × R$ 85,50 = **R$ 846,45**
     * de material). Depois ela passa a declarar `1,5000` de largura.
     *
     * O `drift` do snapshot antigo continua limpo: refazer a execução com
     * `0,7500` m² não é "o mesmo orçamento mudou", é **outro** orçamento. E a
     * prova de que a mudança é real — não um `no-op` do teste — é uma execução
     * nova pela configuração de hoje: 0,0150 folha/peça → 16,5 folhas × R$ 85,50
     * = **R$ 1.410,75**, com `cost_hash` diferente.
     */
    public function test_t_lm_10_drift_ignora_mudanca_posterior_da_medida_da_configuracao(): void
    {
        $scenario = $this->lineScenario('LM-10');
        $companyId = (int) $scenario['company']->id;
        $quoteId = $this->openQuoteId($scenario['token']);

        $this->areaRule($scenario);

        $item = $this->addItem($scenario, $quoteId)->assertStatus(201)->json('data.item');

        $snapshot = $this->costSnapshotOf($companyId, (int) $item['id']);

        $this->assertSame('846.4500', $snapshot->result['totals']['materials']);
        $this->assertSame(QuoteItemMeasureResolver::SOURCE_CONFIGURATION, $snapshot->measures['source']);

        $scenario['configuration']->forceFill(['width_m' => '1.5'])->save();

        $drift = $this->costSnapshots()->drift(
            $companyId,
            (int) $scenario['configuration']->id,
            (int) $snapshot->id
        );

        $this->assertFalse($drift['composition_changed']);
        $this->assertFalse($drift['cost_changed']);
        $this->assertSame('0.0000', $drift['delta_total']);
        $this->assertSame($snapshot->cost_hash, $drift['current_cost_hash']);

        // A medida de hoje é outra de verdade: uma execução nova prova isso.
        $today = $this->costSnapshots()->snapshot(
            $companyId,
            (int) $scenario['configuration']->id,
            '1000',
            (int) $scenario['user']->id
        );

        $this->assertSame('1410.7500', $today->result['totals']['materials']);
        $this->assertNotSame($snapshot->cost_hash, $today->cost_hash);

        // E a execução nova não contamina o snapshot antigo.
        $this->assertSame('0.0000', $this->costSnapshots()->drift(
            $companyId,
            (int) $scenario['configuration']->id,
            (int) $snapshot->id
        )['delta_total']);
    }

    /**
     * `T-LM-11` — o `drift` continua detectando o que **deve** detectar.
     *
     * A medida congelada não pode virar um "sempre limpo": com a geometria fixa
     * no snapshot, o que resta é exatamente o que §6.4 quer separar.
     *
     * Reajustar a chapa que a regra aplicou de R$ 100,00 para R$ 130,00 mantém a
     * estrutura (2,2 folhas) e muda o dinheiro: `composition_changed = false`,
     * `cost_changed = true` e `delta_total = 2,2 × (130 − 100) = R$ 66,00`.
     */
    public function test_t_lm_11_drift_continua_detectando_material_e_ficha(): void
    {
        $scenario = $this->lineScenario('LM-11');
        $companyId = (int) $scenario['company']->id;
        $quoteId = $this->openQuoteId($scenario['token']);

        $this->widthRule($scenario);

        $item = $this->addItem($scenario, $quoteId, ['width_m' => '1.5000', 'height_m' => '0.5000'])
            ->assertStatus(201)
            ->json('data.item');

        $snapshot = $this->costSnapshotOf($companyId, (int) $item['id']);

        $scenario['materialAlt']->update(['reference_cost' => '130']);

        $repriced = $this->costSnapshots()->drift(
            $companyId,
            (int) $scenario['configuration']->id,
            (int) $snapshot->id
        );

        $this->assertFalse($repriced['composition_changed'], 'A estrutura não mudou.');
        $this->assertTrue($repriced['cost_changed'], 'O dinheiro mudou.');
        $this->assertSame('66.0000', $repriced['delta_total']);
        $this->assertSame($snapshot->composition_hash, $repriced['current_composition_hash']);
    }

    /**
     * `T-LM-12` — mudança **estrutural** da ficha continua mudando os dois hashes.
     *
     * O snapshot nasce de `1,5000 × 0,5000` **sem** regra nenhuma (R$ 1.238,10) e
     * depois recebe uma regra de substituição de chapa. O `drift` é refeito com a
     * geometria congelada, mas a estrutura nova entra — `composition_changed` e
     * `cost_changed` verdadeiros, como em `T-SN-04`.
     */
    public function test_t_lm_12_drift_detecta_mudanca_estrutural_da_ficha(): void
    {
        $scenario = $this->lineScenario('LM-12-e');
        $companyId = (int) $scenario['company']->id;
        $quoteId = $this->openQuoteId($scenario['token']);

        $item = $this->addItem($scenario, $quoteId, ['width_m' => '1.5000', 'height_m' => '0.5000'])
            ->assertStatus(201)
            ->json('data.item');

        $snapshot = $this->costSnapshotOf($companyId, (int) $item['id']);

        $this->assertSame('1238.1000', $snapshot->result['totals']['total']);

        $link = $this->costMaterialLink($scenario['fixture']['stages'][0]);

        $this->costRule($scenario, $scenario['fixture'], [
            'code' => 'RUB-LM-12-TROCA',
            'effect_type' => CostRuleVocabulary::EFFECT_REPLACE_MATERIAL,
            'target_material_link_id' => (int) $link->id,
            'value_material_id' => (int) $scenario['materialAlt']->id,
        ]);

        $drift = $this->costSnapshots()->drift(
            $companyId,
            (int) $scenario['configuration']->id,
            (int) $snapshot->id
        );

        $this->assertTrue($drift['composition_changed']);
        $this->assertTrue($drift['cost_changed']);
        $this->assertNotSame($snapshot->composition_hash, $drift['current_composition_hash']);
    }

    /**
     * `T-LM-13` — snapshot **legado** (bloco sem `source`) continua válido no drift.
     *
     * Os snapshots gravados antes do Pacote 1A têm `width_m`/`height_m`/`area_m2`
     * e nenhuma procedência. O bloco é lido como está — geometria congelada,
     * procedência `configuration`, como na leitura do agregado (`T-LM-07`) — e o
     * `drift` de um snapshot com medida de linha continua limpo.
     */
    public function test_t_lm_13_drift_de_snapshot_legado_sem_source_continua_limpo(): void
    {
        $scenario = $this->lineScenario('LM-13-l');
        $companyId = (int) $scenario['company']->id;
        $quoteId = $this->openQuoteId($scenario['token']);

        $this->widthRule($scenario);

        $item = $this->addItem($scenario, $quoteId, ['width_m' => '1.5000', 'height_m' => '0.5000'])
            ->assertStatus(201)
            ->json('data.item');

        $snapshot = $this->costSnapshotOf($companyId, (int) $item['id']);

        $legacy = $snapshot->measures;
        unset($legacy['source']);

        DB::table('quote_item_cost_snapshots')->where('id', (int) $snapshot->id)->update([
            'measures' => json_encode($legacy, JSON_UNESCAPED_UNICODE),
        ]);

        $drift = $this->costSnapshots()->drift(
            $companyId,
            (int) $scenario['configuration']->id,
            (int) $snapshot->id
        );

        $this->assertFalse($drift['composition_changed']);
        $this->assertFalse($drift['cost_changed']);
        $this->assertSame('0.0000', $drift['delta_total']);
        $this->assertSame($snapshot->composition_hash, $drift['current_composition_hash']);
    }

    /**
     * `T-LM-14` — consumo por área **sem medida** é `422 configuration.measure_missing`
     * nas **duas** rotas; com a medida na linha, o mesmo corpo calcula.
     *
     * O código nasceu em L2 (`T-RL-07`) e nunca havia passado pelo caminho HTTP do
     * orçamento. Aqui a configuração **não** declara medida e a regra
     * `RUB-LM-AREA` consome por m²: inclusão (`POST .../items`) e prévia
     * (`POST .../preview`) recusam com o **mesmo** `code`, a **mesma** mensagem
     * (o rótulo é o `code` da regra) e o erro ancorado em `errors.measures` —
     * nenhuma linha e nenhum snapshot nascem.
     *
     * Declarada a medida **na linha** (`0,9000 × 0,5000`), o mesmo cenário passa:
     * 0,02 × 0,45 = 0,0090 folha/peça → 9,9 folhas × R$ 85,50 = **R$ 846,45**.
     */
    public function test_t_lm_14_consumo_por_area_sem_medida_e_recusado_pelas_duas_rotas(): void
    {
        $scenario = $this->lineScenario('LM-14', null, null);
        $companyId = (int) $scenario['company']->id;
        $quoteId = $this->openQuoteId($scenario['token']);

        $this->areaRule($scenario);

        $itemsBefore = QuoteItem::query()->count();
        $costsBefore = QuoteItemCostSnapshot::query()->count();

        $expected = 'Informe largura e altura: a regra RUB-LM-AREA consome por área.';

        $write = $this->addItem($scenario, $quoteId)
            ->assertStatus(422)
            ->assertJsonPath('code', ItemCostCodes::MEASURE_MISSING)
            ->assertJsonPath('message', $expected);

        $this->assertArrayHasKey('measures', (array) $write->json('errors'));

        $preview = $this->previewItem($scenario)
            ->assertStatus(422)
            ->assertJsonPath('code', ItemCostCodes::MEASURE_MISSING)
            ->assertJsonPath('message', $expected);

        $this->assertArrayHasKey('measures', (array) $preview->json('errors'));

        $this->assertSame($itemsBefore, QuoteItem::query()->count());
        $this->assertSame($costsBefore, QuoteItemCostSnapshot::query()->count());

        $item = $this->addItem($scenario, $quoteId, ['width_m' => '0.9000', 'height_m' => '0.5000'])
            ->assertStatus(201)
            ->json('data.item');

        $this->assertSame(QuoteItemMeasureResolver::SOURCE_LINE, $item['measure_source']);
        $this->assertSame('0.4500', $item['area_m2']);

        $snapshot = $this->costSnapshotOf($companyId, (int) $item['id']);

        $this->assertSame('846.4500', $snapshot->result['totals']['materials']);
    }

    // ---------------------------------------------------------------------
    // Fixtures do cenário
    // ---------------------------------------------------------------------

    /**
     * Cenário completo do item: empresa/ator, ficha ativa, configuração pinada
     * com a medida informada, política de 30% e concessão explícita em
     * `commercial.quotes`.
     *
     * A política é **fixture** pelo mesmo motivo de `BuildsPricingFixtures`
     * (`P-B1-11`); o custo continua saindo do caminho oficial
     * (`TechnicalSheetService` → `ItemConfigurationService` → motor).
     *
     * `materialAlt` (de `costContext()`) é a chapa de R$ 100,00/folha que a regra
     * de largura injeta — ela **não** está vinculada à ficha, então só aparece no
     * custo pela regra. Nenhuma chapa extra é criada aqui: a união `+` manteria a
     * do contexto e a criada ficaria sem uso.
     */
    private function lineScenario(
        string $label,
        ?string $width = '0.9',
        ?string $height = '0.5'
    ): array {
        $context = $this->costContext($label);
        $fixture = $this->costSheet($context);
        $configuration = $this->costConfiguration($context, $width, $height);
        $policy = $this->pricingPolicy($context);

        $this->lineGrant($context['company'], $context['group']);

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
     * provisionamento completo — mesmo padrão de `costModule()`/`quoteModule()`.
     */
    private function lineModule(): Module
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
     * Concessão **explícita** de `view` + `create`.
     *
     * A linha é criada mesmo com os flags de escrita negados, para que a
     * negação não dependa do fallback de herança do módulo-pai (`F3-SC-R06`).
     */
    private function lineGrant(Company $company, Group $group): void
    {
        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $this->lineModule()->id,
            'can_view' => true,
            'can_create' => true,
            'can_update' => false,
            'can_delete' => false,
        ]);
    }

    /** `POST /api/v1/commercial/quotes` — abre o rascunho e devolve o id. */
    private function openQuoteId(string $token): int
    {
        return (int) $this->costAsUser($token)
            ->postJson('/api/v1/commercial/quotes', [])
            ->assertStatus(201)
            ->json('data.id');
    }

    /**
     * `POST /api/v1/commercial/quotes/{id}/items` com o cenário e os desvios que
     * o caso precisa (medida declarada, configuração/item estrangeiros).
     *
     * @param  array<string, mixed>  $overrides
     */
    private function addItem(array $scenario, int $quoteId, array $overrides = []): TestResponse
    {
        return $this->costAsUser($scenario['token'])->postJson(
            '/api/v1/commercial/quotes/' . $quoteId . '/items',
            $this->itemPayload($scenario, $overrides)
        );
    }

    /**
     * `POST /api/v1/commercial/quotes/preview` — **mesmo** corpo da inclusão, que
     * é o que torna a comparação dos dois números honesta.
     *
     * @param  array<string, mixed>  $overrides
     */
    private function previewItem(array $scenario, array $overrides = []): TestResponse
    {
        return $this->costAsUser($scenario['token'])->postJson(
            '/api/v1/commercial/quotes/preview',
            $this->itemPayload($scenario, $overrides)
        );
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function itemPayload(array $scenario, array $overrides): array
    {
        return array_merge([
            'quote_item_configuration_id' => (int) $scenario['configuration']->id,
            'catalog_item_id' => (int) $scenario['item']->id,
            'quantity' => '1000',
            'pricing_policy_version_id' => (int) $scenario['policyVersion']->id,
        ], $overrides);
    }

    /** Snapshot de custo da linha, sempre com o escopo da empresa. */
    private function costSnapshotOf(int $companyId, int $itemId): QuoteItemCostSnapshot
    {
        $item = QuoteItem::query()->forCompany($companyId)->findOrFail($itemId);

        return QuoteItemCostSnapshot::query()
            ->forCompany($companyId)
            ->findOrFail((int) $item->quote_item_cost_snapshot_id);
    }

    /**
     * Regra de **largura**: troca a chapa quando a largura efetiva está em
     * `[1, 2]` m. É ela que transforma "a linha declarou 1,5" em número, e é por
     * isso que só a linha que declara paga R$ 100,00/folha.
     */
    private function widthRule(array $scenario): ItemCostEffectRule
    {
        $link = $this->costMaterialLink($scenario['fixture']['stages'][0]);

        return $this->costRule($scenario, $scenario['fixture'], [
            'code' => 'RUB-LM-WIDTH',
            'name' => 'Chapa de linha larga',
            'precedence' => 1,
            'condition_type' => CostRuleVocabulary::CONDITION_MEASURE_BETWEEN,
            'measure_field' => CostRuleVocabulary::MEASURE_WIDTH,
            'compare_number_min' => '1',
            'compare_number_max' => '2',
            'effect_type' => CostRuleVocabulary::EFFECT_REPLACE_MATERIAL,
            'target_material_link_id' => (int) $link->id,
            'value_material_id' => (int) $scenario['materialAlt']->id,
        ]);
    }

    /**
     * Regra de **consumo por área**: 0,02 folha por m² de cada peça.
     *
     * A condição é `always` — o que se mede aqui é só a geometria: a área que o
     * motor consome é a **efetiva**, não a da configuração.
     */
    private function areaRule(array $scenario): ItemCostEffectRule
    {
        $link = $this->costMaterialLink($scenario['fixture']['stages'][0]);

        return $this->costRule($scenario, $scenario['fixture'], [
            'code' => 'RUB-LM-AREA',
            'name' => 'Consumo por metro quadrado',
            'precedence' => 2,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION,
            'target_material_link_id' => (int) $link->id,
            'consumption_source' => CostRuleVocabulary::CONSUMPTION_AREA,
            'value_quantity' => '0.02',
        ]);
    }
}
