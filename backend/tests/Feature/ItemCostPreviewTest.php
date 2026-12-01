<?php

namespace Tests\Feature;

use App\Modules\Commercial\Models\ItemCostEffectRule;
use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Models\QuoteItemCostSnapshot;
use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\Commercial\Support\Cost\QuoteItemMeasureResolver;
use App\Modules\Commercial\Support\ItemCostCodes;
use App\Modules\Materials\Models\Material;
use App\Modules\TechnicalSheets\Services\TechnicalSheetCostService;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Tests\Support\BuildsItemCostFixtures;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §13.5 — `T-PV-01…06` (prévia) e `CB1-E08` (cópia).
 *
 * O caminho é o de **produção**: login real, token Sanctum, `CompanyContext`,
 * `module.permission:commercial.configurations,update|create`, controller e
 * `CompositionAssembler`. Nada aqui chama o serviço direto — o que se prova é o
 * contrato HTTP de §5.4 (envelope do motor + bloco `composition`) e a
 * revalidação de `D-B1-09` item 4 na cópia.
 *
 * Expectativas de dinheiro são **externas** (homologadas do 04.C1, ver
 * {@see BuildsItemCostFixtures}) e a paridade com L3 é verificada comparando o
 * `result` com o de `TechnicalSheetCostService::calculate()` para a mesma
 * quantidade — se as duas rotas divergirem, o teste quebra.
 *
 * `T-PV-04` (`add_stage`) **não** é executável nesta fase: o efeito está
 * desabilitado por `D-B1-11` (§3.5.1/§4.8) e o caso prova a suspensão, em vez
 * de fingir cobertura de um efeito que o produto não aceita.
 */
class ItemCostPreviewTest extends TestCase
{
    use BuildsItemCostFixtures;
    use DatabaseTransactions;

    /**
     * `T-PV-01` — o `preview` devolve o envelope do motor + o bloco
     * `composition`, com os campos de §5.4 e os mesmos números de L3.
     */
    public function test_t_pv_01_preview_returns_the_engine_envelope_and_the_composition_block(): void
    {
        $context = $this->costContext('PV-01');
        $fixture = $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $this->costGrant($context['company'], $context['group'], ['view' => true, 'update' => true]);
        $token = $this->costLogin($context['user'], $context['company']);

        $response = $this->preview($token, (int) $configuration->id)->assertOk();

        $this->assertSame('Prévia de custo calculada.', $response->json('message'));

        /** @var array<string, mixed> $data */
        $data = $response->json('data');

        $this->assertSame(['composition', 'ready', 'status', 'blockers', 'result'], array_keys($data));
        $this->assertTrue($data['ready']);
        $this->assertSame('active', $data['status']);
        $this->assertSame([], $data['blockers']);

        /** @var array<string, mixed> $result */
        $result = $data['result'];

        // Números homologados do 04.C1 para Q = 1.000.
        $this->assertSame('188.1000', $result['totals']['materials']);
        $this->assertSame('1030.0000', $result['totals']['time']);
        $this->assertSame('20.0000', $result['totals']['setup']);
        $this->assertSame('1238.1000', $result['totals']['total']);
        $this->assertSame('1.238100', $result['totals']['unit_cost']);
        $this->assertSame('1000.0000', $result['quantity']);
        $this->assertSame('1000.0000', $result['base_quantity']);
        $this->assertSame(1, $result['setup_batches']);
        $this->assertSame([], $result['applied_rules']);
        $this->assertSame([], $result['rule_substitutions']);

        /** @var array<string, mixed> $composition */
        $composition = $data['composition'];

        $this->assertSame([
            'configuration_id',
            'catalog_item_id',
            'technical_sheet_id',
            'technical_sheet_version_id',
            'applied_rules',
            'substitutions',
            'measures',
        ], array_keys($composition));
        $this->assertSame((int) $configuration->id, $composition['configuration_id']);
        $this->assertSame((int) $context['item']->id, $composition['catalog_item_id']);
        $this->assertSame((int) $fixture['sheet']->id, $composition['technical_sheet_id']);
        $this->assertSame((int) $fixture['version']->id, $composition['technical_sheet_version_id']);
        $this->assertSame([], $composition['applied_rules']);
        $this->assertSame([], $composition['substitutions']);
        // `measures` ganhou `source` no Pacote 1A (medida da linha > configuração
        // > nenhuma — `QuoteItemMeasureResolver`).
        $this->assertEquals([
            'width_m' => '0.9000',
            'height_m' => '0.5000',
            'area_m2' => '0.4500',
            'source' => QuoteItemMeasureResolver::SOURCE_CONFIGURATION,
        ], $composition['measures']);

        // Paridade com L3: mesma conta pela rota da ficha (§5.4).
        $engine = $this->costService()->calculate(
            (int) $context['company']->id,
            (int) $fixture['sheet']->id,
            (int) $fixture['version']->id,
            '1000'
        );

        $this->assertSame(
            Arr::except((array) $engine['result'], ['calculated_at']),
            Arr::except($result, ['calculated_at'])
        );
    }

    /**
     * `T-PV-02` — o `preview` **não escreve nada** (§5.4).
     *
     * Fotografa as tabelas que um cálculo poderia tocar (configuração, snapshot,
     * auditoria, versão e vínculos) antes e depois: nenhuma contagem muda e
     * nenhum `updated_at` de versão avança.
     */
    public function test_t_pv_02_preview_writes_nothing(): void
    {
        $context = $this->costContext('PV-02');
        $fixture = $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $this->costGrant($context['company'], $context['group'], ['view' => true, 'update' => true]);
        $token = $this->costLogin($context['user'], $context['company']);

        $before = $this->costCounters();

        $this->preview($token, (int) $configuration->id)->assertOk();

        $this->assertSame($before, $this->costCounters());
        $this->assertSame(0, QuoteItemCostSnapshot::query()->count());
        $this->assertSame(0, ItemCostEffectRule::query()->count());
    }

    /**
     * `T-PV-03` — `replace_material` muda o custo do material e **nada mais**.
     *
     * Mesma composição, chapa de R$ 100,00 no lugar da de R$ 85,50: materiais
     * sobem na proporção 100/85,5 (R$ 220,00), tempo e preparação não se movem e
     * o total vai a R$ 1.270,00. O bloco `composition` publica a regra e a
     * substituição, que é o que a auditoria de B2/B3 consome.
     */
    public function test_t_pv_03_replace_material_changes_the_material_cost_and_nothing_else(): void
    {
        $context = $this->costContext('PV-03');
        $fixture = $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $this->costGrant($context['company'], $context['group'], ['view' => true, 'update' => true]);
        $token = $this->costLogin($context['user'], $context['company']);

        $link = $this->costMaterialLink($fixture['stages'][0]);

        $this->costRule($context, $fixture, [
            'code' => 'PV-03-LAM',
            'name' => 'Laminação fosca',
            'precedence' => 10,
            'effect_type' => CostRuleVocabulary::EFFECT_REPLACE_MATERIAL,
            'target_material_link_id' => (int) $link->id,
            'value_material_id' => (int) $context['materialAlt']->id,
        ]);

        /** @var array<string, mixed> $data */
        $data = $this->preview($token, (int) $configuration->id)->assertOk()->json('data');

        $this->assertSame('220.0000', $data['result']['totals']['materials']);
        $this->assertSame('1030.0000', $data['result']['totals']['time']);
        $this->assertSame('20.0000', $data['result']['totals']['setup']);
        $this->assertSame('1270.0000', $data['result']['totals']['total']);

        // A composição efetiva aponta para a chapa nova, na forma de §5.4.
        $this->assertSame([
            ['code' => 'PV-03-LAM', 'name' => 'Laminação fosca', 'precedence' => 10],
        ], $data['composition']['applied_rules']);

        $this->assertSame([[
            'stage_sequence' => 1,
            'from_material_id' => (int) $context['material']->id,
            'to_material_id' => (int) $context['materialAlt']->id,
            'rule_code' => 'PV-03-LAM',
        ]], $data['composition']['substitutions']);
    }

    /**
     * `T-PV-04` — **suspenso por `D-B1-11`**, não pelo teste.
     *
     * `add_stage` foi nomeado no contrato (§4.4 #6) e está desabilitado até a
     * decisão: o vocabulário de efeitos aceitos não o contém e
     * `CostRuleVocabulary::isDisabled()` responde `true`. A asserção prova a
     * suspensão — quando `D-B1-11` for aprovada, este caso passa a exigir o
     * comportamento de §4.8 e não pode continuar verde do jeito que está.
     */
    public function test_t_pv_04_add_stage_is_suspended_by_d_b1_11(): void
    {
        $this->assertNotContains(
            CostRuleVocabulary::EFFECT_ADD_STAGE,
            CostRuleVocabulary::EFFECTS,
            'Efeito add_stage não pode ser cadastrável enquanto D-B1-11 estiver pendente.'
        );

        $this->assertContains(CostRuleVocabulary::EFFECT_ADD_STAGE, CostRuleVocabulary::DISABLED_EFFECTS);
        $this->assertTrue(CostRuleVocabulary::isEffectDisabled(CostRuleVocabulary::EFFECT_ADD_STAGE));
        $this->assertFalse(CostRuleVocabulary::isEffectSupported(CostRuleVocabulary::EFFECT_ADD_STAGE));
        $this->assertFalse(CostRuleVocabulary::isEffectDisabled(CostRuleVocabulary::EFFECT_REMOVE_STAGE));
        $this->assertTrue(CostRuleVocabulary::isEffectSupported(CostRuleVocabulary::EFFECT_REMOVE_STAGE));
    }

    /**
     * `T-PV-05` — `remove_stage` tira a etapa do total e mantém as demais.
     *
     * Duas etapas idênticas dão R$ 2.476,20 (2 × R$ 1.238,10). Removendo a
     * segunda, o resultado tem uma etapa e o total volta a R$ 1.238,10 — a etapa
     * que sobra não é recalculada nem perde a preparação.
     */
    public function test_t_pv_05_remove_stage_removes_the_stage_from_the_total(): void
    {
        $context = $this->costContext('PV-05');
        $fixture = $this->costSheet($context, 2);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $this->costGrant($context['company'], $context['group'], ['view' => true, 'update' => true]);
        $token = $this->costLogin($context['user'], $context['company']);

        /** @var array<string, mixed> $baseline */
        $baseline = $this->preview($token, (int) $configuration->id)->assertOk()->json('data.result');
        $this->assertSame('2476.2000', $baseline['totals']['total']);
        $this->assertCount(2, $baseline['stages']);

        $this->costRule($context, $fixture, [
            'code' => 'PV-05-CORTE',
            'name' => 'Sem corte nesta versão',
            'effect_type' => CostRuleVocabulary::EFFECT_REMOVE_STAGE,
            'target_stage_id' => (int) $fixture['stages'][1]->id,
        ]);

        /** @var array<string, mixed> $data */
        $data = $this->preview($token, (int) $configuration->id)->assertOk()->json('data');

        $this->assertSame('1238.1000', $data['result']['totals']['total']);
        $this->assertCount(1, $data['result']['stages']);
        $this->assertSame(1, $data['result']['stages'][0]['sequence']);
        $this->assertSame(['PV-05-CORTE'], array_column($data['composition']['applied_rules'], 'code'));
    }

    /**
     * `T-PV-06` — com regra de área, a quantidade do material vem de `area_m2`.
     *
     * Medidas 0,9000 × 0,5000 → área 0,4500 m² (4 casas). A regra consome
     * 2,5 m² por m², logo `declared_quantity` = 2,5 × 0,45 = **1,1250** folha por
     * peça. Para Q = 100: 1,1250 × 100 × 1,10 (perda) × R$ 85,50 =
     * **R$ 10.580,6250**; tempo (0,5 × 100 + 15)/60 h × R$ 120/h = R$ 130,00;
     * preparação R$ 20,00 ⇒ total R$ 10.730,6250.
     */
    public function test_t_pv_06_area_rule_uses_area_m2_in_the_material_quantity(): void
    {
        $context = $this->costContext('PV-06');
        $fixture = $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $this->costGrant($context['company'], $context['group'], ['view' => true, 'update' => true]);
        $token = $this->costLogin($context['user'], $context['company']);

        $link = $this->costMaterialLink($fixture['stages'][0]);

        $this->costRule($context, $fixture, [
            'code' => 'PV-06-AREA',
            'name' => 'Consumo por área',
            'effect_type' => CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION,
            'target_material_link_id' => (int) $link->id,
            'consumption_source' => CostRuleVocabulary::CONSUMPTION_AREA,
            'value_quantity' => '2.5',
        ]);

        /** @var array<string, mixed> $data */
        $data = $this->preview($token, (int) $configuration->id, '100')->assertOk()->json('data');

        $this->assertSame('0.4500', $data['composition']['measures']['area_m2']);
        $this->assertSame('1.1250', $data['result']['stages'][0]['materials'][0]['declared_quantity']);
        $this->assertSame('10580.6250', $data['result']['totals']['materials']);
        $this->assertSame('130.0000', $data['result']['totals']['time']);
        $this->assertSame('20.0000', $data['result']['totals']['setup']);
        $this->assertSame('10730.6250', $data['result']['totals']['total']);
    }

    /**
     * `CB1-E07` — permissão e isolamento (§8.5/§8.6).
     *
     * Sem `update` a rota responde `403` (o middleware barra antes do serviço) e
     * configuração de outra empresa responde `404` indistinguível — a resposta
     * não cita o outro tenant (§8.4) e nada é gravado.
     */
    public function test_preview_requires_update_permission_and_isolates_company(): void
    {
        $context = $this->costContext('PV-PERM');
        $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        // Ator só com `view`: o `preview` roda o motor e é privilégio de `update`.
        $this->costGrant($context['company'], $context['group'], ['view' => true]);
        $token = $this->costLogin($context['user'], $context['company']);

        $this->preview($token, (int) $configuration->id)->assertStatus(403);

        // Ator de outra empresa: a configuração não existe para ele.
        $stranger = $this->costContext('PV-STRANGER');
        $this->costGrant($stranger['company'], $stranger['group'], ['view' => true, 'update' => true]);
        $strangerToken = $this->costLogin($stranger['user'], $stranger['company']);

        $foreign = $this->preview($strangerToken, (int) $configuration->id)
            ->assertNotFound()
            ->assertJsonPath('code', ItemCostCodes::NOT_FOUND)
            ->assertJsonValidationErrors(['id']);

        $this->assertStringNotContainsString((string) $context['company']->name, $foreign->getContent());
        $this->assertSame(0, QuoteItemCostSnapshot::query()->count());
    }

    /**
     * `CB1-E08` — cópia autorizada: rascunho novo na versão ativa vigente,
     * revalidação completa e auditoria própria (`copied`, com `copied_from_id`).
     */
    public function test_copy_creates_a_revalidated_draft_and_audits_the_origin(): void
    {
        $context = $this->costContext('PV-COPY');
        $fixture = $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $this->costGrant($context['company'], $context['group'], ['view' => true, 'create' => true]);
        $token = $this->costLogin($context['user'], $context['company']);

        $response = $this->costAsUser($token)
            ->postJson('/api/v1/commercial/configurations/' . (int) $configuration->id . '/copy')
            ->assertCreated();

        $this->assertSame('Configuração de item copiada com sucesso.', $response->json('message'));

        /** @var array<string, mixed> $data */
        $data = $response->json('data');

        $this->assertNotSame((int) $configuration->id, (int) $data['id']);
        $this->assertSame(QuoteItemConfiguration::STATUS_DRAFT, $data['status']);
        $this->assertFalse($data['linked_to_quote_item']);
        $this->assertSame((int) $fixture['sheet']->id, (int) $data['technical_sheet']['id']);
        $this->assertSame((int) $fixture['version']->id, (int) $data['technical_sheet']['version_id']);

        $this->assertSame(
            2,
            QuoteItemConfiguration::query()->where('company_id', $context['company']->id)->count()
        );
        $this->assertSame(1, DB::table('audit_log')
            ->where('action', 'quote_item_configuration.copied')
            ->where('entity_id', (int) $data['id'])
            ->count());
    }

    /**
     * `CB1-E08` — a revalidação **desfaz** a cópia quando a versão não permite
     * montar composição.
     *
     * Material inativo é blocker de R-16: o pipeline não produz composição, logo
     * não há custo a revalidar. A cópia não pode existir — nada é gravado e o
     * erro é o mesmo `422 cost.blocked` do `preview` e de `GET .../cost`.
     */
    public function test_copy_rolls_back_when_the_pipeline_cannot_build_a_composition(): void
    {
        $context = $this->costContext('PV-ROLLBACK');
        $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $this->costGrant($context['company'], $context['group'], [
            'view' => true,
            'create' => true,
            'update' => true,
        ]);
        $token = $this->costLogin($context['user'], $context['company']);

        // R-16: insumo inativo bloqueia a aptidão (§2.4 / D-B1-01).
        $context['material']->update(['status' => Material::STATUS_INACTIVE]);

        $this->preview($token, (int) $configuration->id)
            ->assertStatus(422)
            ->assertJsonPath('code', 'cost.blocked')
            ->assertJsonPath('errors.calculation_blockers.0.code', 'stage.material_inactive');

        $response = $this->costAsUser($token)
            ->postJson('/api/v1/commercial/configurations/' . (int) $configuration->id . '/copy')
            ->assertStatus(422);

        $this->assertSame('cost.blocked', $response->json('code'));
        $this->assertSame('stage.material_inactive', $response->json('errors.calculation_blockers.0.code'));

        // Rollback: continua existindo **uma** configuração e nenhuma cópia auditada.
        $this->assertSame(
            1,
            QuoteItemConfiguration::query()->where('company_id', $context['company']->id)->count()
        );
        $this->assertSame(0, DB::table('audit_log')
            ->where('action', 'quote_item_configuration.copied')
            ->count());
    }

    /**
     * Fotografia das tabelas que um cálculo/prévia poderia tocar.
     *
     * @return array<string, mixed>
     */
    private function costCounters(): array
    {
        return [
            'configurations' => QuoteItemConfiguration::query()->count(),
            'snapshots' => QuoteItemCostSnapshot::query()->count(),
            'audit' => DB::table('audit_log')->count(),
            'versions' => TechnicalSheetVersion::query()->count(),
            'version_touch' => (string) DB::table('technical_sheet_versions')->max('updated_at'),
            'links' => DB::table('technical_sheet_stage_materials')->count(),
        ];
    }

    /**
     * §5.4 — versão pinada que deixou de ser ativa responde **409** (D-5),
     * com `errors.status`, igual ao `GET .../cost` da ficha.
     */
    public function test_preview_returns_409_when_the_pinned_version_is_no_longer_active(): void
    {
        $context = $this->costContext('PV-409');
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

        $this->preview($token, (int) $configuration->id)
            ->assertStatus(409)
            ->assertJsonPath('code', TechnicalSheetCostService::CODE_VERSION_NOT_ACTIVE)
            ->assertJsonValidationErrors(['status']);
    }

    /**
     * `CB1-E08` — bloqueio de **custo** (D-2) não desfaz a cópia.
     *
     * A composição existe e o snapshot sabe registrar o estado bloqueado
     * (§6.2/NUL-10): revalidar não é proibir. A cópia nasce e o bloqueio aparece
     * no `preview`, que é onde o vendedor o resolve.
     */
    public function test_copy_keeps_the_draft_when_only_the_cost_is_blocked(): void
    {
        $context = $this->costContext('PV-D2');
        $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $this->costGrant($context['company'], $context['group'], [
            'view' => true,
            'create' => true,
            'update' => true,
        ]);
        $token = $this->costLogin($context['user'], $context['company']);

        $context['material']->update(['reference_cost' => '0']);

        $this->costAsUser($token)
            ->postJson('/api/v1/commercial/configurations/' . (int) $configuration->id . '/copy')
            ->assertCreated();

        $this->assertSame(
            2,
            QuoteItemConfiguration::query()->where('company_id', $context['company']->id)->count()
        );
    }

    /** Requisição de `preview` como o ator do token (`CB1-E07`). */
    private function preview(string $token, int $configurationId, string $quantity = '1000')
    {
        return $this->costAsUser($token)->postJson(
            '/api/v1/commercial/configurations/' . $configurationId . '/preview',
            ['quantity' => $quantity]
        );
    }

    private function costService(): TechnicalSheetCostService
    {
        return $this->app->make(TechnicalSheetCostService::class);
    }
}
