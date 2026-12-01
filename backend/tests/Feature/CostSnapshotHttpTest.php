<?php

namespace Tests\Feature;

use App\Modules\Commercial\Models\QuoteItemCostSnapshot;
use App\Modules\Commercial\Requests\StoreCostSnapshotRequest;
use App\Modules\Commercial\Services\CompositionAssembler;
use App\Modules\Commercial\Services\QuoteItemCostSnapshotService;
use App\Modules\Commercial\Support\ItemCostCodes;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Services\TechnicalSheetCostService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Testing\TestResponse;
use Tests\Support\BuildsItemCostFixtures;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B2-DEV-07 (ARQ-02 **R9** §5.8) — `T-PC-01…10`, a superfície
 * HTTP do **custo congelado** (`PC-1`).
 *
 * O caminho é o de **produção** e só ele: login real, token Sanctum,
 * `CompanyContext`, `module.permission:commercial.configurations,update|view`,
 * controller e `QuoteItemCostSnapshotService`. Nenhum caso chama o serviço para
 * produzir o que está testando (a exceção deliberada é **montar o registro
 * prévio** em `T-PC-07`/`T-PC-08`, onde o snapshot é o *estado de entrada*).
 *
 * As expectativas de dinheiro são **externas** (homologadas do 04.C1, em
 * {@see BuildsItemCostFixtures}) e a paridade com o motor é verificada contra
 * `TechnicalSheetCostService::calculate()` — a fonte única de §6.3. Os dois
 * hashes são comparados com os do motor, nunca recalculados aqui.
 *
 * Duas decisões da entrega são **provadas** por caso, porque mudam o contrato
 * que DEV-06 deixou escrito:
 *
 * - **`DEV-07-D01`** — custo bloqueado por D-2 **não** é recusa: o snapshot é
 *   gravado com `result`/`cost_hash`/`calculated_at` nulos (NUL-10) e a
 *   resposta é `201` (`T-PC-05`). O plano de DEV-06 esperava `422`.
 * - **`DEV-07-P01`** — `blockers` **não** é publicado: o oitavo campo é o
 *   último de `PC-1`, e o motivo da pendência já é público em `CB1-E07`.
 */
class CostSnapshotHttpTest extends TestCase
{
    use BuildsItemCostFixtures;
    use DatabaseTransactions;

    /** Os oito campos de `PC-1`, na ordem do presenter. */
    private const DATA_KEYS = [
        'id',
        'quote_item_configuration_id',
        'technical_sheet_version_id',
        'quantity',
        'result',
        'cost_hash',
        'composition_hash',
        'calculated_at',
    ];

    /**
     * `T-PC-01` — `POST` congela o custo e responde `201` com os oito campos.
     *
     * A resposta é comparada com o envelope do motor para a mesma quantidade
     * (`§6.3.1`: L2 não recalcula). Também se prova o efeito colateral
     * obrigatório: **uma** linha nova e **um** evento de auditoria.
     */
    public function test_t_pc_01_post_freezes_the_cost_and_returns_201(): void
    {
        $context = $this->costContext('PC-01');
        $fixture = $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $this->costGrant($context['company'], $context['group'], ['view' => true, 'update' => true]);
        $token = $this->costLogin($context['user'], $context['company']);

        $before = QuoteItemCostSnapshot::query()->count();

        $response = $this->freeze($token, (int) $configuration->id, ['quantity' => '1000'])
            ->assertStatus(201);

        $this->assertSame('Custo do item congelado com sucesso.', $response->json('message'));

        /** @var array<string, mixed> $data */
        $data = $response->json('data');

        $this->assertSame(self::DATA_KEYS, array_keys($data));
        $this->assertSame((int) $configuration->id, $data['quote_item_configuration_id']);
        $this->assertSame((int) $fixture['version']->id, $data['technical_sheet_version_id']);
        $this->assertSame('1000.0000', $data['quantity']);
        $this->assertMatchesRegularExpression('/^[0-9a-f]{64}$/', (string) $data['composition_hash']);
        $this->assertMatchesRegularExpression('/^[0-9a-f]{64}$/', (string) $data['cost_hash']);
        $this->assertNotNull($data['calculated_at']);

        /** @var array<string, mixed> $result */
        $result = $data['result'];

        $this->assertSame('188.1000', $result['totals']['materials']);
        $this->assertSame('1030.0000', $result['totals']['time']);
        $this->assertSame('20.0000', $result['totals']['setup']);
        $this->assertSame('1238.1000', $result['totals']['total']);
        $this->assertSame('1.238100', $result['totals']['unit_cost']);

        // Paridade com L3 — nenhuma conta nova na camada HTTP.
        $engine = $this->technicalSheetCostService()->calculate(
            (int) $context['company']->id,
            (int) $fixture['sheet']->id,
            (int) $fixture['version']->id,
            '1000'
        );

        $this->assertSame($engine['result']['composition_hash'], $data['composition_hash']);
        $this->assertSame($engine['result']['cost_hash'], $data['cost_hash']);
        $this->assertSame($engine['result']['calculated_at'], $data['calculated_at']);
        $this->assertSame(
            Arr::except((array) $engine['result'], ['calculated_at']),
            Arr::except($result, ['calculated_at'])
        );

        // Efeito colateral: uma linha, auditada pelo ator autenticado.
        $this->assertSame($before + 1, QuoteItemCostSnapshot::query()->count());
        $this->assertSame(1, DB::table('audit_log')
            ->where('action', QuoteItemCostSnapshotService::AUDIT_CREATED)
            ->where('entity_id', (int) $data['id'])
            ->where('user_id', (int) $context['user']->id)
            ->count());
    }

    /**
     * `T-PC-02` — `GET` devolve exatamente o mesmo `data` do `POST`, sem
     * `message`.
     *
     * A leitura é do registro **persistido**: se o presenter recalculasse algo,
     * a comparação com o corpo do `POST` quebraria (o motor é determinístico,
     * mas `calculated_at` vem do registro, não do relógio da leitura).
     */
    public function test_t_pc_02_get_returns_the_frozen_record_without_recalculation(): void
    {
        $context = $this->costContext('PC-02');
        $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $this->costGrant($context['company'], $context['group'], ['view' => true, 'update' => true]);
        $token = $this->costLogin($context['user'], $context['company']);

        /** @var array<string, mixed> $created */
        $created = $this->freeze($token, (int) $configuration->id, ['quantity' => '250.5'])
            ->assertStatus(201)
            ->json('data');

        $response = $this->read($token, (int) $created['id'])->assertStatus(200);

        $this->assertSame(['data'], array_keys($response->json()));
        // O envelope do motor é gravado em coluna JSON e o MySQL devolve as
        // chaves em ordem canônica própria; a comparação é por conteúdo.
        $this->assertSame(
            $this->canonical($created),
            $this->canonical((array) $response->json('data'))
        );
        $this->assertSame('250.5000', $response->json('data.quantity'));

        // A leitura não escreve: nem linha nova, nem auditoria nova.
        $this->assertSame(1, QuoteItemCostSnapshot::query()->count());
        $this->assertSame(1, DB::table('audit_log')
            ->where('action', QuoteItemCostSnapshotService::AUDIT_CREATED)
            ->count());
    }

    /**
     * `T-PC-03` — o corpo é **fechado**: campo inventado é `422` sem `code`.
     *
     * Cada chave recusada seria um valor **inventado** no registro (§5.8): a
     * empresa vem do contexto, a origem vem da rota e o resultado vem do motor.
     * `supersedes_id` é recusado porque a correção encadeada não tem rota nesta
     * entrega (`DEV-07-P03`).
     */
    public function test_t_pc_03_invented_fields_are_rejected_without_writing(): void
    {
        $context = $this->costContext('PC-03');
        $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $this->costGrant($context['company'], $context['group'], ['view' => true, 'update' => true]);
        $token = $this->costLogin($context['user'], $context['company']);

        $response = $this->freeze($token, (int) $configuration->id, [
            'quantity' => '1000',
            'company_id' => (int) $context['otherCompany']->id,
            'technical_sheet_version_id' => 1,
            'result' => ['totals' => ['total' => '1.0000']],
            'cost_hash' => str_repeat('a', 64),
            'supersedes_id' => 99,
            'campo_inventado' => 'x',
        ])->assertStatus(422);

        $this->assertArrayNotHasKey('code', (array) $response->json(), 'Erro de transporte não tem código de domínio.');

        foreach ([
            'company_id',
            'technical_sheet_version_id',
            'result',
            'cost_hash',
            'supersedes_id',
            'campo_inventado',
        ] as $key) {
            $this->assertArrayHasKey($key, (array) $response->json('errors'), 'Campo aceito em silêncio: ' . $key);

            /** @var array<int, string> $messages */
            $messages = (array) $response->json('errors.' . $key);

            $this->assertNotSame('', trim((string) ($messages[0] ?? '')), 'Mensagem vazia para ' . $key);

            // As chaves do registro têm mensagem própria; a inventada cai na
            // genérica — o que não pode acontecer é sumir.
            if (array_key_exists($key, StoreCostSnapshotRequest::REJECTED_KEYS)) {
                $this->assertSame(
                    StoreCostSnapshotRequest::REJECTED_KEYS[$key],
                    $messages[0],
                    'Mensagem divergente da tabela de recusa: ' . $key
                );
            }
        }

        // A recusa é total: nada foi gravado com os valores inventados.
        $this->assertSame(0, QuoteItemCostSnapshot::query()->count());
        $this->assertSame(0, DB::table('audit_log')
            ->where('action', QuoteItemCostSnapshotService::AUDIT_CREATED)
            ->count());
    }

    /**
     * `T-PC-04` — a quantidade é o único dado do cliente e tem contrato
     * próprio: decimal positivo com até 4 casas, **sem** notação científica.
     *
     * O motor trabalha com string decimal (C7) e a coluna é `decimal(12,4)`;
     * aceitar `1e3`, `-1`, `0` ou `1.23456` faria o valor gravado divergir do
     * valor pedido — em silêncio, que é o pior desfecho para um congelamento.
     *
     * Nenhuma das recusas é erro de domínio: `422` sem `code`, e nada é
     * gravado.
     */
    public function test_t_pc_04_quantity_contract_rejects_invalid_decimals(): void
    {
        $context = $this->costContext('PC-04');
        $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $this->costGrant($context['company'], $context['group'], ['view' => true, 'update' => true]);
        $token = $this->costLogin($context['user'], $context['company']);

        $invalid = [
            'zero' => ['quantity' => '0'],
            'negativa' => ['quantity' => '-5'],
            'cinco_casas' => ['quantity' => '1.23456'],
            'notacao_cientifica' => ['quantity' => '1e3'],
            'texto' => ['quantity' => 'abc'],
            'vazia' => ['quantity' => ''],
            'ausente' => [],
            'booleano' => ['quantity' => true],
        ];

        foreach ($invalid as $label => $payload) {
            $response = $this->freeze($token, (int) $configuration->id, $payload)->assertStatus(422);

            $this->assertArrayHasKey(
                'quantity',
                (array) $response->json('errors'),
                'Quantidade inválida aceita: ' . $label
            );
            $this->assertArrayNotHasKey('code', (array) $response->json(), 'Recusa de campo com `code`: ' . $label);
        }

        $this->assertSame(0, QuoteItemCostSnapshot::query()->count());

        // Limites válidos: 4 casas e o maior inteiro da regex continuam aceitos.
        $this->freeze($token, (int) $configuration->id, ['quantity' => '0.0001'])->assertStatus(201);
        $this->freeze($token, (int) $configuration->id, ['quantity' => '1000.5000'])->assertStatus(201);

        $this->assertSame(2, QuoteItemCostSnapshot::query()->count());
    }

    /**
     * `T-PC-05` — custo bloqueado por D-2 é **registro**, não recusa
     * (`DEV-07-D01`, corrigindo `T-PC-04` do plano de DEV-06).
     *
     * Material com custo zero: a composição existe e é hasheada, mas não há
     * número a congelar. Os três campos de resultado saem nulos **em
     * conjunto** (NUL-10) e a resposta é `201` — o registro existe justamente
     * para guardar o que o orçamento não conseguiu calcular (§6.2). Converter
     * isso em `422` esconderia o estado que o histórico precisa mostrar.
     *
     * `blockers` **não** é publicado (`DEV-07-P01`): o motivo já é público em
     * `CB1-E07`, e a lista completa fica no registro para auditoria.
     */
    public function test_t_pc_05_blocked_cost_is_frozen_with_null_result_and_201(): void
    {
        $context = $this->costContext('PC-05');
        $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $context['material']->update(['reference_cost' => '0']);

        $this->costGrant($context['company'], $context['group'], ['view' => true, 'update' => true]);
        $token = $this->costLogin($context['user'], $context['company']);

        $response = $this->freeze($token, (int) $configuration->id, ['quantity' => '1000'])
            ->assertStatus(201);

        /** @var array<string, mixed> $data */
        $data = $response->json('data');

        $this->assertSame(self::DATA_KEYS, array_keys($data));
        $this->assertNull($data['result']);
        $this->assertNull($data['cost_hash']);
        $this->assertNull($data['calculated_at']);
        $this->assertMatchesRegularExpression('/^[0-9a-f]{64}$/', (string) $data['composition_hash']);

        // Nona chave não existe: `blockers` continua fora do contrato.
        $this->assertArrayNotHasKey('blockers', $data);

        $snapshot = QuoteItemCostSnapshot::query()->findOrFail((int) $data['id']);

        $this->assertFalse($snapshot->hasResult());
        $this->assertSame(['material.zero_cost'], array_column((array) $snapshot->blockers, 'code'));
        $this->assertSame('1000.0000', $snapshot->quantity);

        /** @var array<int, array<string, mixed>> $insumos */
        $insumos = (array) $snapshot->insumos;
        $materialRow = null;

        foreach ($insumos as $row) {
            if (($row['type'] ?? null) === 'material') {
                $materialRow = $row;
            }
        }

        $this->assertIsArray($materialRow, 'O insumo material precisa estar congelado.');
        $this->assertSame('0.0000', $materialRow['unit_cost'], 'O insumo foi congelado com o custo zero que bloqueou.');

        // O mesmo corpo é legível pelo `GET` — o estado bloqueado é estável.
        $this->assertNull($this->read($token, (int) $data['id'])->assertStatus(200)->json('data.cost_hash'));
    }

    /**
     * `T-PC-06` — versão pinada que deixou de ser ativa é **recusa** (`409`),
     * e recusa não grava.
     *
     * A diferença com `T-PC-05` é a que o contrato exige que o cliente veja:
     * D-5 invalida o próprio ato (não há composição que se possa datar), então
     * nada é gravado; D-2 bloqueia só o **dinheiro** e o registro nasce.
     * O envelope é o mesmo do `preview`/`GET .../cost` (§5.4), com
     * `errors.status` — o código de domínio de §11.2.
     */
    public function test_t_pc_06_inactive_version_is_refused_with_409_and_writes_nothing(): void
    {
        $context = $this->costContext('PC-06');
        $fixture = $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $this->costGrant($context['company'], $context['group'], ['view' => true, 'update' => true]);
        $token = $this->costLogin($context['user'], $context['company']);

        TechnicalSheetVersion::query()->where('id', (int) $fixture['version']->id)->update([
            'status' => TechnicalSheetVersion::STATUS_INACTIVE,
            'active_guard' => null,
            'draft_guard' => null,
            'inactivated_at' => now(),
        ]);

        $response = $this->freeze($token, (int) $configuration->id, ['quantity' => '1000'])
            ->assertStatus(409)
            ->assertJsonPath('code', TechnicalSheetCostService::CODE_VERSION_NOT_ACTIVE)
            ->assertJsonValidationErrors(['status']);

        $this->assertSame(CompositionAssembler::MESSAGE_VERSION_NOT_ACTIVE, $response->json('message'));
        $this->assertArrayNotHasKey('data', (array) $response->json(), 'Recusa não devolve snapshot.');
        $this->assertSame(0, QuoteItemCostSnapshot::query()->count());
        $this->assertSame(0, DB::table('audit_log')
            ->where('action', QuoteItemCostSnapshotService::AUDIT_CREATED)
            ->count());
    }

    /**
     * `T-PC-07` — as duas operações têm permissões **diferentes** e cada uma
     * exige a sua (§5.8): `update` no `POST`, `view` no `GET`.
     *
     * Dois atores, dois sentidos, para que o caso não passe por acidente:
     *
     * - só `view`: o `POST` é `403` (congelar muda o estado comercial) e o
     *   `GET` é `200`;
     * - só `update`: o `POST` é `201` e o `GET` é `403` (ler não é inerente a
     *   alterar — são flags independentes, como `CB1-E07`/`CB1-E08`).
     *
     * Nas duas recusas nada é gravado, e o snapshot prévio é montado pelo
     * serviço para que o `GET` tenha o que ler (ele é o **estado de entrada** do
     * caso, não o objeto sob teste).
     */
    public function test_t_pc_07_update_freezes_and_view_reads(): void
    {
        // Ator só com `view`: lê, não congela.
        $reader = $this->costContext('PC-07-VIEW');
        $this->costSheet($reader);
        $readerConfiguration = $this->costConfiguration($reader, '0.9000', '0.5000');

        $existing = $this->snapshots()->snapshot(
            (int) $reader['company']->id,
            (int) $readerConfiguration->id,
            '1000',
            (int) $reader['user']->id
        );

        $this->costGrant($reader['company'], $reader['group'], ['view' => true]);
        $readerToken = $this->costLogin($reader['user'], $reader['company']);

        $this->read($readerToken, (int) $existing->id)->assertStatus(200);
        $this->freeze($readerToken, (int) $readerConfiguration->id, ['quantity' => '1000'])->assertStatus(403);
        $this->assertSame(1, QuoteItemCostSnapshot::query()
            ->where('company_id', (int) $reader['company']->id)
            ->count(), 'O 403 não pode gravar snapshot.');

        // Ator só com `update`: congela, não lê.
        $writer = $this->costContext('PC-07-UPDATE');
        $this->costSheet($writer);
        $writerConfiguration = $this->costConfiguration($writer, '0.9000', '0.5000');

        $this->costGrant($writer['company'], $writer['group'], ['update' => true]);
        $writerToken = $this->costLogin($writer['user'], $writer['company']);

        $created = $this->freeze($writerToken, (int) $writerConfiguration->id, ['quantity' => '1000'])
            ->assertStatus(201)
            ->json('data');

        $this->read($writerToken, (int) $created['id'])->assertStatus(403);
    }

    /**
     * `T-PC-08` — isolamento por empresa (§8.6): o snapshot de outra empresa é
     * **indistinguível** de inexistente, e a configuração alheia não é
     * congelável.
     *
     * A prova não é só o `404`: é a **igualdade** dos dois corpos. Se o
     * estrangeiro recebesse mensagem diferente do inexistente, o erro passaria a
     * revelar quais ids existem — vazamento por oráculo. Vale nos dois sentidos
     * e nada é gravado.
     */
    public function test_t_pc_08_snapshots_are_isolated_by_company(): void
    {
        $owner = $this->costContext('PC-08-A');
        $this->costSheet($owner);
        $ownerConfiguration = $this->costConfiguration($owner, '0.9000', '0.5000');

        $this->costGrant($owner['company'], $owner['group'], ['view' => true, 'update' => true]);
        $ownerToken = $this->costLogin($owner['user'], $owner['company']);

        /** @var array<string, mixed> $mine */
        $mine = $this->freeze($ownerToken, (int) $ownerConfiguration->id, ['quantity' => '1000'])
            ->assertStatus(201)
            ->json('data');

        $this->read($ownerToken, (int) $mine['id'])->assertStatus(200);

        // Estrangeiro: mesma rota, mesmo id — e a configuração de A também.
        $stranger = $this->costContext('PC-08-B');
        $this->costGrant($stranger['company'], $stranger['group'], ['view' => true, 'update' => true]);
        $strangerToken = $this->costLogin($stranger['user'], $stranger['company']);

        $foreignSnapshot = $this->read($strangerToken, (int) $mine['id'])->assertNotFound();
        $missingSnapshot = $this->read($strangerToken, (int) $mine['id'] + 999999)->assertNotFound();

        // O corpo é idêntico exceto pelo rastro de exceção (arquivo/linha do
        // chamador), que é diagnóstico do framework, não dado do recurso.
        $this->assertSame(
            $this->canonical(Arr::except((array) $missingSnapshot->json(), ['trace', 'file', 'line'])),
            $this->canonical(Arr::except((array) $foreignSnapshot->json(), ['trace', 'file', 'line'])),
            'Snapshot alheio e inexistente devem ser indistinguíveis (§8.6).'
        );
        $this->assertArrayNotHasKey('code', (array) $foreignSnapshot->json());
        $this->assertStringNotContainsString((string) $owner['company']->name, $foreignSnapshot->getContent());

        // Congelar a configuração de A como B: `404 configuration.not_found`.
        $foreignFreeze = $this->freeze($strangerToken, (int) $ownerConfiguration->id, ['quantity' => '1000'])
            ->assertNotFound()
            ->assertJsonPath('code', ItemCostCodes::NOT_FOUND)
            ->assertJsonValidationErrors(['id']);

        $this->assertStringNotContainsString((string) $owner['company']->name, $foreignFreeze->getContent());
        $this->assertSame(1, QuoteItemCostSnapshot::query()->count(), 'Nenhum snapshot novo nas recusas.');
        $this->assertSame(1, QuoteItemCostSnapshot::query()
            ->where('company_id', (int) $owner['company']->id)
            ->count());
        $this->assertSame(0, QuoteItemCostSnapshot::query()
            ->where('company_id', (int) $stranger['company']->id)
            ->count());
    }

    /**
     * `T-PC-09` — a superfície é **append-only**: `POST` + `GET`, e nada mais.
     *
     * Duas coisas distintas se provam aqui:
     *
     * 1. **Nenhum método de alteração existe** (§6.5): não há `PUT`/`PATCH`/
     *    `DELETE` de snapshot, então corrigir = congelar de novo. Dois `POST`
     *    idênticos produzem **duas** linhas com os **mesmos** hashes e
     *    `supersedes_id` nulo — pela rota não há como encadear a correção
     *    (`DEV-07-P03`), e mesmo assim o primeiro registro nunca é tocado.
     * 2. **Congelar custo não grava preço** (`PC-2`/§7): a tabela de preço
     *    (`quote_item_price_snapshots`) continua intocada e nenhuma chave de
     *    preço aparece na resposta. Preço é decisão de DEV-08; o custo é insumo.
     */
    public function test_t_pc_09_surface_is_append_only_and_writes_no_price(): void
    {
        $context = $this->costContext('PC-09');
        $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $this->costGrant($context['company'], $context['group'], ['view' => true, 'update' => true]);
        $token = $this->costLogin($context['user'], $context['company']);

        // 1. Superfície: três rotas, nenhum método que altere o registro.
        //    A terceira é `POST /{id}/price` (DEV-08 §5.8.1): calcula e devolve,
        //    não grava — por isso também não há `PUT`/`PATCH`/`DELETE` nela.
        $snapshotRoutes = [];

        foreach (Route::getRoutes() as $route) {
            if (! str_contains($route->uri(), 'snapshot')) {
                continue;
            }

            $methods = array_values(array_diff($route->methods(), ['HEAD']));
            sort($methods);

            $this->assertSame(
                [],
                array_values(array_intersect($methods, ['PUT', 'PATCH', 'DELETE'])),
                'Snapshot é append-only: ' . $route->uri() . ' não pode aceitar alteração.'
            );

            $snapshotRoutes[] = implode('|', $methods) . ' ' . $route->uri();
        }

        sort($snapshotRoutes);

        $this->assertSame([
            'GET api/v1/commercial/cost-snapshots/{id}',
            'POST api/v1/commercial/configurations/{id}/cost-snapshots',
            'POST api/v1/commercial/cost-snapshots/{id}/price',
        ], $snapshotRoutes, 'A superfície de snapshot é congelar + ler + precificar (§5.8/§5.8.1).');

        // 2. Dois congelamentos: duas linhas, mesmo hash, primeiro intacto.
        $pricesBefore = DB::table('quote_item_price_snapshots')->count();

        /** @var array<string, mixed> $first */
        $first = $this->freeze($token, (int) $configuration->id, ['quantity' => '1000'])
            ->assertStatus(201)
            ->json('data');

        /** @var array<string, mixed> $second */
        $second = $this->freeze($token, (int) $configuration->id, ['quantity' => '1000'])
            ->assertStatus(201)
            ->json('data');

        $this->assertNotSame($first['id'], $second['id']);
        $this->assertSame($first['composition_hash'], $second['composition_hash']);
        $this->assertSame($first['cost_hash'], $second['cost_hash']);
        $this->assertSame(
            $this->canonical($first),
            $this->canonical((array) $this->read($token, (int) $first['id'])->json('data'))
        );

        $stored = QuoteItemCostSnapshot::query()->findOrFail((int) $first['id']);

        $this->assertNull($stored->supersedes_id, 'A rota não encadeia correção (DEV-07-P03).');
        $this->assertSame(0, QuoteItemCostSnapshot::query()->whereNotNull('supersedes_id')->count());

        // 3. Nenhum preço persistido, nenhuma chave de preço publicada.
        $this->assertSame($pricesBefore, DB::table('quote_item_price_snapshots')->count());

        foreach (['price', 'unit_price', 'total_price', 'margin', 'markup', 'price_hash'] as $priceKey) {
            $this->assertArrayNotHasKey($priceKey, $first, 'O custo não publica preço: ' . $priceKey);
        }
    }

    /**
     * `T-PC-10` — contrato publicado: rotas, permissões, corpo fechado e os
     * oito campos de `PC-1`.
     *
     * É o caso que **trava a superfície**: qualquer rota, middleware, chave
     * aceita ou campo de resposta que apareça depois quebra aqui, e a mudança
     * passa a exigir revisão de contrato em vez de deslizar junto com uma
     * alteração de código.
     */
    public function test_t_pc_10_published_contract_is_closed(): void
    {
        $expected = [
            'GET api/v1/commercial/cost-snapshots/{id}' => [
                'module.permission:commercial.configurations,view',
            ],
            'POST api/v1/commercial/configurations/{id}/cost-snapshots' => [
                'module.permission:commercial.configurations,update',
            ],
            'POST api/v1/commercial/cost-snapshots/{id}/price' => [
                'module.permission:commercial.pricing,create',
            ],
        ];

        $found = [];

        foreach (Route::getRoutes() as $route) {
            if (! str_contains($route->uri(), 'snapshot')) {
                continue;
            }

            $methods = array_values(array_diff($route->methods(), ['HEAD']));
            sort($methods);

            $key = implode('|', $methods) . ' ' . $route->uri();
            $middleware = $route->gatherMiddleware();

            foreach (['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'] as $guard) {
                $this->assertContains($guard, $middleware, $key . ' sem ' . $guard);
            }

            $found[$key] = array_values(array_filter(
                $middleware,
                static fn (string $name): bool => str_starts_with($name, 'module.permission:')
            ));
        }

        ksort($found);

        $this->assertSame($expected, $found);

        // Corpo fechado: uma chave aceita, e as 15 do registro recusadas.
        $this->assertSame(['quantity'], StoreCostSnapshotRequest::ACCEPTED_KEYS);
        $this->assertSame([
            'company_id',
            'quote_item_configuration_id',
            'catalog_item_id',
            'technical_sheet_id',
            'technical_sheet_version_id',
            'result',
            'totals',
            'unit_cost',
            'cost_hash',
            'composition_hash',
            'blockers',
            'insumos',
            'applied_rules',
            'calculated_at',
            'supersedes_id',
        ], array_keys(StoreCostSnapshotRequest::REJECTED_KEYS));

        // Resposta fechada: os oito campos de `PC-1`, na ordem do presenter.
        $context = $this->costContext('PC-10');
        $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $this->costGrant($context['company'], $context['group'], ['view' => true, 'update' => true]);
        $token = $this->costLogin($context['user'], $context['company']);

        $created = $this->freeze($token, (int) $configuration->id, ['quantity' => '1'])
            ->assertStatus(201)
            ->assertJsonStructure(['data' => self::DATA_KEYS, 'message']);

        $this->assertSame(self::DATA_KEYS, array_keys((array) $created->json('data')));
        $this->assertSame(
            self::DATA_KEYS,
            array_keys((array) $this->read($token, (int) $created->json('data.id'))->json('data')),
            'POST e GET publicam o mesmo conjunto de campos.'
        );

        // Configuração inexistente: `404` de domínio, não `422` de corpo.
        $this->freeze($token, 999999999, ['quantity' => '1'])
            ->assertNotFound()
            ->assertJsonPath('code', ItemCostCodes::NOT_FOUND)
            ->assertJsonValidationErrors(['id']);
    }

    /** `POST .../configurations/{id}/cost-snapshots` como o ator do token. */
    private function freeze(string $token, int $configurationId, array $payload): TestResponse
    {
        return $this->costAsUser($token)->postJson(
            '/api/v1/commercial/configurations/' . $configurationId . '/cost-snapshots',
            $payload
        );
    }

    /** `GET .../cost-snapshots/{id}` como o ator do token. */
    private function read(string $token, int $snapshotId): TestResponse
    {
        return $this->costAsUser($token)->getJson('/api/v1/commercial/cost-snapshots/' . $snapshotId);
    }

    /** O serviço de snapshot (registro prévio de `T-PC-07`). */
    private function snapshots(): QuoteItemCostSnapshotService
    {
        return $this->app->make(QuoteItemCostSnapshotService::class);
    }

    /** O motor de custo — fonte única de §6.3 para as expectativas. */
    private function technicalSheetCostService(): TechnicalSheetCostService
    {
        return $this->app->make(TechnicalSheetCostService::class);
    }

    /**
     * Ordena as chaves recursivamente para comparar **conteúdo**, e não ordem.
     *
     * O envelope do motor é persistido em coluna JSON e o MySQL devolve as
     * chaves na ordem canônica dele (por tamanho e depois lexicográfica), que
     * não é a ordem de produção do PHP. Comparar o corpo do `POST` com o do
     * `GET` sem normalizar acusaria diferença onde só há reordenação.
     *
     * @param  array<mixed>  $value
     * @return array<mixed>
     */
    private function canonical(array $value): array
    {
        foreach ($value as $key => $item) {
            if (is_array($item)) {
                $value[$key] = $this->canonical($item);
            }
        }

        if (array_keys($value) !== range(0, count($value) - 1)) {
            ksort($value);
        }

        return $value;
    }
}
