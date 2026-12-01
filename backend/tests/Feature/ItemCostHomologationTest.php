<?php

namespace Tests\Feature;

use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use App\Modules\TechnicalSheets\Support\BcMath;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\File;
use Illuminate\Testing\TestResponse;
use Tests\Support\BuildsItemCostFixtures;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B1-F7-FINAL-01 — homologação dos dois critérios que faltavam da
 * §13.8 de `GRAF-COM-B1-ARQ-02` (`T-HM-02` e `T-HM-03`).
 *
 * O caminho é o de **produção**: login real, token Sanctum, `CompanyContext`,
 * `module.permission` de `commercial.*` e `productive.*`, controller e
 * `CompositionAssembler`. Nada aqui chama serviço direto nem forja resposta.
 *
 * ## O que cada caso acrescenta ao que já existia
 *
 * - `T-HM-02` — a `F7-H4` provou a prévia **sem regra** (`V4`, `ready`) e a
 *   `F7-H3` provou a **exibição** do bloqueio por injeção. Nenhuma das duas
 *   exercitou uma regra de **área** mudando o consumo com expectativa derivada
 *   da API — que é literalmente a coluna de evidência do critério (“JSON
 *   comparado”). Aqui a expectativa é calculada **de fora** a partir de cinco
 *   respostas da própria API (medidas da configuração, `value_quantity` e
 *   `consumption_source` da regra, `waste_percent` e `base_quantity` da versão,
 *   `reference_cost` do material) e comparada com o envelope do motor.
 * - `T-HM-03` — a `F7-H5` classificou o cenário como `BLOQUEADO POR DADOS`
 *   porque o **DEV** não tem insumo sem custo (`H5-P02`). O bloqueio que faltava
 *   não exige dado corrompido: ele é produzido aqui por uma **regra comercial
 *   real** (`replace_material` → material de custo zero) criada pelo próprio
 *   caminho do produto, e a causa (`material.zero_cost` + `path` + nome do
 *   material) é conferida no `422` — exatamente o corpo que a tela consome. O
 *   artefato `thm03-blockers.json` é o payload **real**, pronto para a captura
 *   de tela (`F7-FINAL-01` §6).
 *
 * ## Custo/dinheiro
 *
 * As escalas são as do contrato (`CostRuleVocabulary`), mas **nenhum número de
 * negócio** é literal: valor da regra, medidas, perda, quantidade e custo
 * unitário vêm das respostas da API. A aritmética local é a fórmula declarada
 * (`GRAF-COM-B1-ARQ-02` §3.9/§3.11) — `declarado = valor × área` e
 * `dinheiro = declarado × Q × (1 + perda/100) × custo`.
 *
 * ## Artefatos
 *
 * Com `F7F_EVIDENCE=1` no ambiente, cada caso grava um JSON em
 * `storage/app/testing/f7-final-01/` (comparação derivado × observado). Sem a
 * variável nada é escrito — a suíte oficial segue sem efeito colateral.
 */
class ItemCostHomologationTest extends TestCase
{
    use BuildsItemCostFixtures;
    use DatabaseTransactions;

    /** Escopos de leitura da derivação — os mesmos declarados nas rotas. */
    private const SCOPE_CONFIGURATIONS = 'commercial.configurations';

    private const SCOPE_COST_RULES = 'commercial.cost_rules';

    private const SCOPE_MATERIALS = 'productive.materials';

    private const SCOPE_SHEETS = 'productive.technical_sheets';

    /** Escala do dinheiro de L3 (`TechnicalSheetCostService::MONEY_SCALE`). */
    private const MONEY_SCALE = 4;

    /**
     * `T-HM-02` — regra de área altera o consumo, com expectativa derivada da
     * API (nunca escrita à mão) e comparação registrada em JSON.
     */
    public function test_t_hm_02_area_rule_changes_consumption_with_expectation_derived_from_the_api(): void
    {
        $context = $this->costContext('HM-02');
        $fixture = $this->costSheet($context);
        $link = $this->costMaterialLink($fixture['stages'][0]);

        // Duas configurações do mesmo item/versão: só a largura muda, para que a
        // relação entre elas seja uma **derivação** (dobro da área ⇒ dobro do
        // consumo) e não um segundo literal.
        $narrow = $this->costConfiguration($context, '0.9000', '0.5000');
        $wide = $this->costConfiguration($context, '1.8000', '0.5000');

        $token = $this->actorWithReaderScopes($context);

        // A regra nasce pelo caminho do produto (`CB1-E10`), não por fixture.
        $this->createRuleThroughHttp($token, $context, $fixture, [
            'code' => 'HM-02-AREA',
            'name' => 'Consumo por área (homologação T-HM-02)',
            'effect_type' => CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION,
            'target_material_link_id' => (int) $link->id,
            'consumption_source' => CostRuleVocabulary::CONSUMPTION_AREA,
            'value_quantity' => '2.5',
        ]);

        // 1) Expectativa: **tudo** vem da API.
        $narrowData = $this->configurationPayload($token, (int) $narrow->id);
        $wideData = $this->configurationPayload($token, (int) $wide->id);
        $ruleData = $this->rulePayload($token, (int) $context['item']->id, 'HM-02-AREA');
        $versionData = $this->versionPayload($token, $fixture);
        $materialData = $this->materialPayload($token, (int) $link->material_id);

        $quantity = (string) $versionData['base_quantity'];
        $wastePercent = (string) $versionData['stages'][0]['materials'][0]['waste_percent'];
        $unitCost = (string) $materialData['reference_cost'];
        $declaredOnSheet = BcMath::round(
            (string) $versionData['stages'][0]['materials'][0]['quantity'],
            CostRuleVocabulary::MEASURE_SCALE
        );

        $this->assertSame('area', $ruleData['consumption_source']);
        $this->assertSame((int) $link->id, (int) $ruleData['target_material_link_id']);
        $this->assertTrue((bool) $ruleData['is_active']);

        $narrowExpected = $this->areaExpectation($narrowData, $ruleData, $quantity, $wastePercent, $unitCost);
        $wideExpected = $this->areaExpectation($wideData, $ruleData, $quantity, $wastePercent, $unitCost);

        // A área derivada de fora é a que a API publica (`area_m2`), sem folga.
        $this->assertSame($narrowData['area_m2'], $narrowExpected['area']);
        $this->assertSame($wideData['area_m2'], $wideExpected['area']);
        $this->assertSame(
            '2.000000',
            BcMath::div($wideExpected['area'], $narrowExpected['area'], 6),
            'Dobrar a largura tinha de dobrar a área — base da derivação.'
        );

        // 2) Prévia estreita: consumo e dinheiro exatamente como derivados.
        $narrowBody = $this->preview($token, (int) $narrow->id, $quantity)->assertOk()->json('data');

        $this->assertTrue((bool) $narrowBody['ready']);
        $this->assertSame([], $narrowBody['blockers']);
        $this->assertSame(
            [[
                'code' => 'HM-02-AREA',
                'name' => 'Consumo por área (homologação T-HM-02)',
                'precedence' => (int) $ruleData['precedence'],
            ]],
            $narrowBody['composition']['applied_rules'],
            'A regra de área tinha de aparecer como aplicada no rastro.'
        );
        $this->assertSame($narrowExpected['area'], $narrowBody['composition']['measures']['area_m2']);

        $narrowRow = $this->materialRow($narrowBody, (int) $link->id);
        $this->assertSame($narrowExpected['declared'], $narrowRow['declared_quantity']);
        $this->assertSame($narrowExpected['money'], $narrowRow['cost']);
        $this->assertSame($narrowExpected['money'], $narrowBody['result']['totals']['materials']);

        // O consumo derivado **difere** do declarado na ficha: se a regra não
        // tivesse rodado, o valor seria o da versão.
        $this->assertNotSame($declaredOnSheet, $narrowExpected['declared']);

        // 3) Prévia larga: a área dobrada dobra o consumo declarado.
        $wideBody = $this->preview($token, (int) $wide->id, $quantity)->assertOk()->json('data');
        $wideRow = $this->materialRow($wideBody, (int) $link->id);

        $this->assertSame($wideExpected['declared'], $wideRow['declared_quantity']);
        $this->assertSame($wideExpected['money'], $wideBody['result']['totals']['materials']);
        $this->assertSame(
            '2.000000',
            BcMath::div($wideExpected['declared'], $narrowExpected['declared'], 6),
            'Consumo declarado tinha de acompanhar a área.'
        );

        // 4) Regra desligada pela rota do produto (`CB1-E11`): o consumo volta ao
        //    declarado na versão e o dinheiro ao valor derivado dele.
        $this->costAsUser($token)
            ->patchJson('/api/v1/commercial/cost-rules/' . (int) $ruleData['id'] . '/status', ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $offBody = $this->preview($token, (int) $narrow->id, $quantity)->assertOk()->json('data');
        $offRow = $this->materialRow($offBody, (int) $link->id);
        $offExpected = $this->sheetExpectation($declaredOnSheet, $quantity, $wastePercent, $unitCost);

        $this->assertSame([], $offBody['composition']['applied_rules']);
        $this->assertSame($declaredOnSheet, $offRow['declared_quantity']);
        $this->assertSame($offExpected, $offBody['result']['totals']['materials']);

        // 5) Regra religada: o efeito volta — prova de que o desvio vinha dela.
        $this->costAsUser($token)
            ->patchJson('/api/v1/commercial/cost-rules/' . (int) $ruleData['id'] . '/status', ['is_active' => true])
            ->assertOk()
            ->assertJsonPath('data.is_active', true);

        $backBody = $this->preview($token, (int) $narrow->id, $quantity)->assertOk()->json('data');

        $this->assertSame(
            $narrowExpected['declared'],
            $this->materialRow($backBody, (int) $link->id)['declared_quantity']
        );

        $this->writeArtifact('thm02-comparacao.json', [
            'criterio' => 'T-HM-02',
            'regra' => [
                'code' => $ruleData['code'],
                'consumption_source' => $ruleData['consumption_source'],
                'value_quantity' => $ruleData['value_quantity'],
                'precedence' => (int) $ruleData['precedence'],
            ],
            'derivacao' => [
                'quantidade_base' => $quantity,
                'perda_percentual' => $wastePercent,
                'custo_unitario_material' => $unitCost,
                'formula' => [
                    'area = largura x altura (4 casas)',
                    'declarado = value_quantity x area (4 casas)',
                    'dinheiro = declarado x Q x (1 + perda/100) x custo_unitario (4 casas)',
                ],
            ],
            'comparacoes' => [
                [
                    'cenario' => 'configuracao estreita (0.9 x 0.5)',
                    'area_derivada' => $narrowExpected['area'],
                    'area_api' => $narrowData['area_m2'],
                    'declarado_derivado' => $narrowExpected['declared'],
                    'declarado_observado' => $narrowRow['declared_quantity'],
                    'dinheiro_derivado' => $narrowExpected['money'],
                    'dinheiro_observado' => $narrowBody['result']['totals']['materials'],
                    'igual' => $narrowExpected['declared'] === $narrowRow['declared_quantity']
                        && $narrowExpected['money'] === $narrowBody['result']['totals']['materials'],
                ],
                [
                    'cenario' => 'configuracao larga (1.8 x 0.5)',
                    'area_derivada' => $wideExpected['area'],
                    'area_api' => $wideData['area_m2'],
                    'declarado_derivado' => $wideExpected['declared'],
                    'declarado_observado' => $wideRow['declared_quantity'],
                    'dinheiro_derivado' => $wideExpected['money'],
                    'dinheiro_observado' => $wideBody['result']['totals']['materials'],
                    'igual' => $wideExpected['declared'] === $wideRow['declared_quantity']
                        && $wideExpected['money'] === $wideBody['result']['totals']['materials'],
                ],
                [
                    'cenario' => 'regra desligada (CB1-E11)',
                    'declarado_derivado' => $declaredOnSheet,
                    'declarado_observado' => $offRow['declared_quantity'],
                    'dinheiro_derivado' => $offExpected,
                    'dinheiro_observado' => $offBody['result']['totals']['materials'],
                    'igual' => $declaredOnSheet === $offRow['declared_quantity']
                        && $offExpected === $offBody['result']['totals']['materials'],
                ],
            ],
            'metodos_nao_seguros_do_cenario_de_teste' => $this->writeCounters(),
        ]);
    }

    /**
     * `T-HM-03` — bloqueio **real** do motor (D-2) no caminho comercial.
     *
     * O insumo sem custo é produzido por uma **regra comercial** (`replace_material`)
     * aplicada a um material de custo zero criado no próprio cenário — nada é
     * lido nem alterado no DEV. Os dois lados do critério são cobertos: o motor
     * **emite** o bloqueio (`422 cost.blocked` + `errors.calculation_blockers`) e o
     * corpo sai registrado em `thm03-blockers.json`, byte a byte, para a captura
     * da tela (`F7-FINAL-01` §6).
     */
    public function test_t_hm_03_real_engine_blocker_of_zero_cost_material_on_commercial_path(): void
    {
        $context = $this->costContext('HM-03');
        $fixture = $this->costSheet($context);
        $link = $this->costMaterialLink($fixture['stages'][0]);

        // Insumo de custo zero **do cenário** (o DEV não tem nenhum — `H5-P02`).
        $zero = $this->costMaterial($context['company'], 'MAT-ZERO-HM-03', '0');

        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');
        $token = $this->actorWithReaderScopes($context);

        $version = $this->versionPayload($token, $fixture);
        $quantity = (string) $version['base_quantity'];
        $zeroData = $this->materialPayload($token, (int) $zero->id);
        $sheetMaterial = $this->materialPayload($token, (int) $link->material_id);

        // A ficha está saudável: o material **dela** tem custo. Se o bloqueio
        // aparecesse sem a regra, não seria efeito do cenário.
        $this->assertSame('0.0000', $zeroData['reference_cost']);
        $this->assertNotSame('0.0000', $sheetMaterial['reference_cost']);
        $this->assertSame((int) $link->material_id, (int) $version['stages'][0]['materials'][0]['material_id']);

        // 1) Antes da regra: prévia pronta, zero bloqueio.
        $before = $this->preview($token, (int) $configuration->id, $quantity)->assertOk()->json('data');
        $this->assertTrue((bool) $before['ready']);
        $this->assertSame([], $before['blockers']);

        // 2) A regra — pelo caminho do produto (`CB1-E10`) — troca o insumo da
        //    etapa pelo insumo sem custo.
        $ruleData = $this->createRuleThroughHttp($token, $context, $fixture, [
            'code' => 'HM-03-SEM-CUSTO',
            'name' => 'Substitui por insumo sem custo (homologação T-HM-03)',
            'effect_type' => CostRuleVocabulary::EFFECT_REPLACE_MATERIAL,
            'target_material_link_id' => (int) $link->id,
            'value_material_id' => (int) $zero->id,
        ]);

        // 3) O motor recusa: `422 cost.blocked`, causa no `calculation_blockers`.
        $blocked = $this->preview($token, (int) $configuration->id, $quantity)->assertStatus(422);
        $body = $blocked->json();

        // A recusa não vaza preço (§5.4): só `message`, `code` e `errors`.
        $this->assertSame(['message', 'code', 'errors'], array_keys($body));
        $this->assertSame('cost.blocked', $body['code']);

        // Expectativa derivada da API: código de §11.2, etapa e nome do insumo
        // vêm das respostas, não do teste.
        $expectedBlocker = [
            'code' => 'material.zero_cost',
            'message' => sprintf(
                'Etapa %d: o material "%s" está com custo unitário zero. Atualize o custo do material para calcular.',
                (int) $version['stages'][0]['sequence'],
                (string) $zeroData['name']
            ),
            'path' => 'stages.0.materials.0.material_id',
        ];

        $this->assertSame([$expectedBlocker], $body['errors']['calculation_blockers']);
        $this->assertStringContainsString((string) $zeroData['name'], $body['errors']['calculation_blockers'][0]['message']);
        $this->assertStringNotContainsString((string) $sheetMaterial['name'], $body['errors']['calculation_blockers'][0]['message']);

        // 4) Desligar a regra devolve a prévia: o bloqueio veio da composição
        //    efetiva, e D-2 julga o que a regra fez (§4.11 passos 6-9).
        $this->costAsUser($token)
            ->patchJson('/api/v1/commercial/cost-rules/' . (int) $ruleData['id'] . '/status', ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $restored = $this->preview($token, (int) $configuration->id, $quantity)->assertOk()->json('data');
        $this->assertTrue((bool) $restored['ready']);

        // Payload real para a captura de tela do caminho comercial.
        $this->writeArtifact('thm03-blockers.json', [
            'criterio' => 'T-HM-03',
            'origem' => 'POST /api/v1/commercial/configurations/{id}/preview — motor real (D-2)',
            'http_status' => 422,
            'body' => $body,
            'configuration_id' => (int) $configuration->id,
            'technical_sheet_version_id' => (int) $version['id'],
            'regra' => [
                'id' => (int) $ruleData['id'],
                'code' => (string) $ruleData['code'],
                'effect_type' => (string) $ruleData['effect_type'],
                'is_active' => false,
                'desligada_apos_a_captura' => true,
                'origem' => 'POST /api/v1/commercial/cost-rules (CB1-E10)',
            ],
            'insumo_sem_custo' => [
                'id' => (int) $zeroData['id'],
                'code' => (string) $zeroData['code'],
                'name' => (string) $zeroData['name'],
                'reference_cost' => (string) $zeroData['reference_cost'],
            ],
            'antes_da_regra' => ['ready' => (bool) $before['ready'], 'blockers' => $before['blockers']],
            'depois_de_desligar' => ['ready' => (bool) $restored['ready'], 'blockers' => $restored['blockers']],
        ]);
    }

    // ------------------------------------------------------------------ ator

    /**
     * Ator com **exatamente** os escopos que o caminho exige, concedidos por
     * `GroupModulePermission` (mesma tabela da matriz de perfis).
     *
     * `create` + `update` em `commercial.cost_rules` porque a regra é criada por
     * `CB1-E10` (`POST`) e ligada/desligada por `CB1-E11` (`PATCH /status`), e
     * `update` em `commercial.configurations` porque `preview` é `CB1-E07` com
     * permissão de alteração (§5.2). `view` nos insumos e na ficha é só para ler
     * as respostas que servem de expectativa.
     */
    private function actorWithReaderScopes(array $context): string
    {
        $this->grantScope($context, self::SCOPE_CONFIGURATIONS, ['view' => true, 'update' => true]);
        $this->grantScope($context, self::SCOPE_COST_RULES, ['view' => true, 'create' => true, 'update' => true]);
        $this->grantScope($context, self::SCOPE_MATERIALS);
        $this->grantScope($context, self::SCOPE_SHEETS);

        return $this->costLogin($context['user'], $context['company']);
    }

    /**
     * Regra criada pelo **caminho do produto** (`CB1-E10`, `POST /cost-rules`).
     *
     * Diferente da fixture de `BuildsItemCostFixtures::costRule()` (Eloquent, F4),
     * aqui a escrita passa por `StoreItemCostRuleRequest` → `CostRuleValidator` →
     * `ItemCostRuleService`, com os mesmos portões da tela: é o cadastro real, não
     * um atalho de teste.
     *
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed> corpo de `data` do `201`
     */
    private function createRuleThroughHttp(
        string $token,
        array $context,
        array $fixture,
        array $overrides
    ): array {
        $payload = array_merge([
            'catalog_item_id' => (int) $context['item']->id,
            'technical_sheet_version_id' => (int) $fixture['version']->id,
            'code' => 'REGRA-' . uniqid(),
            'name' => 'Regra do cenário',
            'condition_type' => CostRuleVocabulary::CONDITION_ALWAYS,
            'precedence' => 1,
        ], $overrides);

        $data = $this->costAsUser($token)
            ->postJson('/api/v1/commercial/cost-rules', $payload)
            ->assertCreated()
            ->json('data');

        $this->assertIsArray($data);
        $this->assertSame($payload['code'], $data['code'] ?? null);
        $this->assertTrue((bool) ($data['is_active'] ?? false), 'A regra nasce ativa (estado é CB1-E11).');

        /** @var array<string, mixed> $data */
        return $data;
    }

    /** Funcionalidade por slug, nível 3 sob o módulo-pai do prefixo. */
    private function scopeModule(string $slug): Module
    {
        [$parentSlug] = explode('.', $slug, 2);

        $parent = Module::query()->firstOrCreate(
            ['slug' => $parentSlug],
            ['name' => ucfirst($parentSlug), 'is_active' => true, 'order' => 3]
        );

        $module = Module::query()->firstOrCreate(
            ['slug' => $slug],
            [
                'name' => 'Escopo ' . $slug,
                'parent_id' => $parent->id,
                'level' => 3,
                'is_permissionable' => true,
                'route' => null,
                'is_active' => true,
                'order' => 4,
            ]
        );

        // O banco oficial de testes pode já ter a funcionalidade com outra forma
        // (provisionamento do Core): o teste não depende disso.
        $module->forceFill([
            'parent_id' => $parent->id,
            'level' => 3,
            'is_permissionable' => true,
            'is_active' => true,
        ])->save();

        return $module->refresh();
    }

    /** @param  array{view?: bool, create?: bool, update?: bool, delete?: bool}  $abilities */
    private function grantScope(array $context, string $slug, array $abilities = ['view' => true]): void
    {
        GroupModulePermission::query()->updateOrCreate(
            [
                'company_id' => (int) $context['company']->id,
                'group_id' => (int) $context['group']->id,
                'module_id' => (int) $this->scopeModule($slug)->id,
            ],
            [
                'can_view' => (bool) ($abilities['view'] ?? false),
                'can_create' => (bool) ($abilities['create'] ?? false),
                'can_update' => (bool) ($abilities['update'] ?? false),
                'can_delete' => (bool) ($abilities['delete'] ?? false),
            ]
        );
    }

    // ------------------------------------------------------- leitura da API

    /** @return array<string, mixed> */
    private function configurationPayload(string $token, int $id): array
    {
        return $this->costAsUser($token)
            ->getJson('/api/v1/commercial/configurations/' . $id)
            ->assertOk()
            ->json('data');
    }

    /**
     * Regra publicada pela listagem (`CB1-E09`) — só o que o contrato expõe.
     *
     * @return array<string, mixed>
     */
    private function rulePayload(string $token, int $itemId, string $code): array
    {
        $rules = $this->costAsUser($token)
            ->getJson('/api/v1/commercial/cost-rules?catalog_item_id=' . $itemId . '&per_page=100')
            ->assertOk()
            ->json('data');

        foreach ((array) $rules as $rule) {
            if ((string) ($rule['code'] ?? '') === $code) {
                return $rule;
            }
        }

        $this->fail('A regra ' . $code . ' não foi publicada por CB1-E09.');
    }

    /** @return array<string, mixed> */
    private function versionPayload(string $token, array $fixture): array
    {
        return $this->costAsUser($token)
            ->getJson(
                '/api/v1/technical-sheets/' . (int) $fixture['sheet']->id
                . '/versions/' . (int) $fixture['version']->id
            )
            ->assertOk()
            ->json('data');
    }

    /** @return array<string, mixed> */
    private function materialPayload(string $token, int $materialId): array
    {
        return $this->costAsUser($token)
            ->getJson('/api/v1/materials/' . $materialId)
            ->assertOk()
            ->json('data');
    }

    /** `CB1-E07` — a prévia roda o motor para quem pode alterar a configuração. */
    private function preview(string $token, int $configurationId, string $quantity): TestResponse
    {
        return $this->costAsUser($token)->postJson(
            '/api/v1/commercial/configurations/' . $configurationId . '/preview',
            ['quantity' => $quantity]
        );
    }

    // ------------------------------------------------------- derivação

    /**
     * `consumption_source = area` de §4.4 #2: `declarado = valor × área` (4 casas)
     * e `dinheiro = declarado × Q × (1 + perda/100) × custo` (4 casas).
     *
     * @param  array<string, mixed>  $configuration
     * @param  array<string, mixed>  $rule
     * @return array{area: string, declared: string, money: string}
     */
    private function areaExpectation(
        array $configuration,
        array $rule,
        string $quantity,
        string $wastePercent,
        string $unitCost
    ): array {
        $area = BcMath::round(
            BcMath::mul((string) $configuration['width_m'], (string) $configuration['height_m']),
            CostRuleVocabulary::MEASURE_SCALE
        );

        $declared = BcMath::round(
            BcMath::mul((string) $rule['value_quantity'], $area),
            CostRuleVocabulary::MEASURE_SCALE
        );

        return [
            'area' => $area,
            'declared' => $declared,
            'money' => $this->sheetExpectation($declared, $quantity, $wastePercent, $unitCost),
        ];
    }

    /** Custo de material de §3.9/§3.11 com as quantidades já derivadas. */
    private function sheetExpectation(
        string $declared,
        string $quantity,
        string $wastePercent,
        string $unitCost
    ): string {
        $wasteFactor = BcMath::add('1', BcMath::div($wastePercent, '100'));

        return BcMath::round(
            BcMath::mul(BcMath::mul(BcMath::mul($declared, $quantity), $wasteFactor), $unitCost),
            self::MONEY_SCALE
        );
    }

    // ------------------------------------------------------- envelope

    /**
     * Linha do material no envelope, localizada pelo **id do vínculo** (que o
     * próprio motor publica em `stages[].materials[].id`).
     *
     * @param  array<string, mixed>  $preview
     * @return array<string, mixed>
     */
    private function materialRow(array $preview, int $linkId): array
    {
        foreach ((array) ($preview['result']['stages'] ?? []) as $stage) {
            foreach ((array) ($stage['materials'] ?? []) as $material) {
                if ((int) ($material['id'] ?? 0) === $linkId) {
                    return $material;
                }
            }
        }

        $this->fail('O vínculo ' . $linkId . ' não apareceu no envelope da prévia.');
    }

    /**
     * Métodos não seguros usados pelo cenário **de teste** — não é o `T-HM-04`.
     *
     * O `T-HM-04` conta os métodos não seguros de um **roteiro de navegador**
     * (`unexpectedWrites = 0`, medido nas `F7-H4`/`F7-H5`). Aqui o cenário roda
     * em `DatabaseTransactions` e nada permanece gravado: os dois `PATCH` são o
     * próprio objeto do `CB1-E11` e a prévia é `POST` **de leitura** (§7.3).
     */
    private function writeCounters(): array
    {
        return [
            'POST /api/v1/auth/login' => 1,
            'POST /api/v1/commercial/cost-rules' => 1,
            'PATCH /api/v1/commercial/cost-rules/{id}/status' => 2,
            'POST /api/v1/commercial/configurations/{id}/preview' => 4,
            'escritas_persistidas' => 0,
        ];
    }

    /**
     * Artefato JSON da fase (captura de tela, comparação, anexo do relatório).
     *
     * Só grava com `F7F_EVIDENCE=1`: a suíte oficial não deixa efeito colateral.
     *
     * @param  array<string, mixed>  $payload
     */
    private function writeArtifact(string $fileName, array $payload): void
    {
        if ((string) getenv('F7F_EVIDENCE') !== '1') {
            return;
        }

        $directory = storage_path('app/testing/f7-final-01');
        File::ensureDirectoryExists($directory);
        File::put(
            $directory . '/' . $fileName,
            (string) json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
        );
    }
}
