<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Commercial\Models\CatalogAttributeOption;
use App\Modules\Commercial\Models\CatalogCategory;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\CatalogItemAttribute;
use App\Modules\Commercial\Models\ItemCostEffectRule;
use App\Modules\Commercial\Services\CompositionAssembler;
use App\Modules\Commercial\Services\CostRuleValidator;
use App\Modules\Commercial\Services\ItemConfigurationService;
use App\Modules\Commercial\Support\Cost\CostRuleConditionEvaluator;
use App\Modules\Commercial\Support\Cost\ItemCostEffectApplier;
use App\Modules\Commercial\Support\Cost\ItemCostRuleMatcher;
use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\Commercial\Support\ItemConfigurationException;
use App\Modules\Commercial\Support\ItemCostCodes;
use App\Modules\Materials\Models\Material;
use App\Modules\Materials\Models\MaterialCategory;
use App\Modules\Permissions\Models\Group;
use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use App\Modules\ProductiveProcesses\Models\ProductiveProcess;
use App\Modules\ProductiveResources\Models\ProductiveResource;
use App\Modules\TechnicalSheets\Models\TechnicalSheet;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageMaterial;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Services\TechnicalSheetCostService;
use App\Modules\TechnicalSheets\Services\TechnicalSheetService;
use App\Modules\TechnicalSheets\Support\BcMath;
use App\Modules\TechnicalSheets\Support\Cost\AppliedCostComposition;
use App\Modules\TechnicalSheets\Support\Cost\CompositionHasher;
use App\Modules\TechnicalSheets\Support\Cost\CostInsumoMap;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostComposition;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostCompositionProjector;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B1-F4-01 §4 — efeitos de custo declarativos na composição L3.
 *
 * A F4 liga a camada de **regras** (F2: `item_cost_effect_rules`) ao motor de
 * custo compartilhado do F1. A regra nunca declara dinheiro (§4.9): ela altera a
 * **composição** (material, consumo, unidade, tempos, recursos, etapas) e a
 * aritmética continua sendo a única de `TechnicalSheetCostService`. `add_stage`
 * fica de fora por `D-B1-11`.
 *
 * Três famílias de verificação:
 *
 * - **T-RL** — aplicação das regras: efeito sobre a composição e sobre o dinheiro
 *   (números externos, escritos à mão), ordem por precedência, isolamento por
 *   empresa, idempotência, conflito `409`, leitura em lote sem crescimento de
 *   consultas, `422` de medida ausente (`T-CF-09`), identidade de hash quando
 *   não há regra alguma, condições por atributo/opção e por medida decidindo a
 *   aplicação e dado de apoio incompleto recusado **na leitura** (`T-RL-11`);
 * - **T-HS** — higiene da composição: a original **não** é mutada (§2.1, DTOs
 *   `readonly`) e a ordem de entrada das regras não muda o hash (ordenação
 *   interna determinística, §6.3);
 * - **T-VL** — validador de escrita (`CostRuleValidator`): payload válido
 *   normalizado sem `float` (D-B1-08), as recusas do envelope congelado e o
 *   pertencimento de atributo/opção ao item **e** à empresa (`T-VL-03`), mais o
 *   consumo por m² obrigatório e dentro da escala da coluna **sem** `Request`
 *   (`T-VL-04`).
 *
 * Os cenários são montados pelas vias oficiais (`TechnicalSheetService::create`
 * para a ficha, Eloquent para as regras) porque o objeto do teste é o motor; a
 * expectativa de dinheiro é externa ao código (homologado do 04.C1: R$ 85,50 por
 * folha, R$ 120/h, R$ 50,00 fixos de preparação).
 */
class ItemCostRuleEvaluationTest extends TestCase
{
    use DatabaseTransactions;

    // ---------------------------------------------------------------------
    // T-RL-01 — `replace_material` muda a composição **e** o custo
    // ---------------------------------------------------------------------

    /**
     * §4.7: trocar o material do vínculo troca o insumo da conta.
     *
     * Baseline homologado do 04.C1 para Q = 1.000: materiais R$ 188,10
     * (0,0022 folha por peça × R$ 85,50), tempo R$ 1.030,00 (500 min de execução
     * + 15 min de preparação a R$ 120/h) e preparação declarada R$ 20,00.
     * Trocando a chapa por outra de R$ 100,00 e preservando quantidade, unidade,
     * fator e perda (§4.7), o material sobe na proporção 100/85,5 → R$ 220,00 e o
     * total vai a R$ 1.270,00.
     */
    public function test_t_rl_01_replace_material_changes_the_effective_composition_and_the_cost(): void
    {
        $context = $this->context('RL-01');
        $fixture = $this->fixture($context);

        $baseline = $this->evaluate($context, $fixture);

        $this->assertFalse($baseline['applied']->hasAppliedRules());
        $this->assertSame([], $baseline['envelope']['applied_rules']);
        $this->assertSame([], $baseline['envelope']['rule_substitutions']);
        $this->assertSame('188.1000', $baseline['envelope']['totals']['materials']);
        $this->assertSame('1238.1000', $baseline['envelope']['totals']['total']);

        $link = $this->firstMaterialLink($fixture);

        $this->rule($context, $fixture, [
            'code' => 'RUB-RL-01',
            'precedence' => 2,
            'effect_type' => CostRuleVocabulary::EFFECT_REPLACE_MATERIAL,
            'target_material_link_id' => (int) $link->id,
            'value_material_id' => (int) $context['materialAlt']->id,
        ]);

        $effective = $this->evaluate($context, $fixture);

        $this->assertTrue($effective['applied']->hasAppliedRules());
        $this->assertSame(['RUB-RL-01'], $effective['applied']->ruleCodes());
        $this->assertFalse($effective['applied']->isDestructive());

        // A composição efetiva aponta para a chapa nova; a original, não.
        $this->assertSame(
            (int) $context['materialAlt']->id,
            $effective['applied']->composition->stages[0]->materials[0]->materialId
        );
        $this->assertSame(
            (int) $context['material']->id,
            $baseline['composition']->stages[0]->materials[0]->materialId
        );

        // §4.7: quantidade, unidade, fator e perda são preservados literalmente.
        $replaced = $effective['applied']->composition->stages[0]->materials[0];
        $original = $baseline['composition']->stages[0]->materials[0];

        $this->assertSame($original->declaredQuantity, $replaced->declaredQuantity);
        $this->assertSame($original->unit, $replaced->unit);
        $this->assertSame($original->baseUnitFactor, $replaced->baseUnitFactor);
        $this->assertSame($original->wastePercent, $replaced->wastePercent);
        $this->assertSame('RUB-RL-01', $replaced->originRuleCode);

        // Dinheiro: mesma aritmética, insumo novo.
        $this->assertSame('220.0000', $effective['envelope']['totals']['materials']);
        $this->assertSame('1030.0000', $effective['envelope']['totals']['time']);
        $this->assertSame('20.0000', $effective['envelope']['totals']['setup']);
        $this->assertSame('1270.0000', $effective['envelope']['totals']['total']);
        $this->assertSame('1.270000', $effective['envelope']['totals']['unit_cost']);

        // §4.7: a substituição fica auditável no resultado.
        $this->assertCount(1, $effective['envelope']['rule_substitutions']);
        $substitution = $effective['envelope']['rule_substitutions'][0];

        $this->assertSame('RUB-RL-01', $substitution['rule_code']);
        $this->assertSame((int) $context['material']->id, $substitution['from_material_id']);
        $this->assertSame((int) $context['materialAlt']->id, $substitution['to_material_id']);

        // §6.3: composição e dinheiro mudaram, e as duas identidades registram isso.
        $this->assertNotSame(
            $baseline['envelope']['composition_hash'],
            $effective['envelope']['composition_hash']
        );
        $this->assertNotSame(
            $baseline['envelope']['cost_hash'],
            $effective['envelope']['cost_hash']
        );

        foreach (['composition_hash', 'cost_hash'] as $key) {
            $this->assertMatchesRegularExpression('/^[0-9a-f]{64}$/', $effective['envelope'][$key]);
        }
    }


    // ---------------------------------------------------------------------
    // T-RL-02 — ordem de aplicação por precedência
    // ---------------------------------------------------------------------

    /**
     * §4.11 passo 5: as regras são ordenadas por `precedence` (depois tipo e id),
     * independentemente da ordem em que foram gravadas.
     *
     * Os dois efeitos tocam etapas **diferentes**: duas regras que prometem o
     * mesmo campo da mesma etapa são conflito (§4.6, `T-RL-05`), não ordem.
     */
    public function test_t_rl_02_rules_are_applied_in_precedence_order(): void
    {
        $context = $this->context('RL-02');
        $fixture = $this->fixture($context, 2);

        $this->assertCount(2, $fixture['stages']);

        // Gravadas fora de ordem de propósito.
        $this->rule($context, $fixture, [
            'code' => 'RUB-RL-02-B',
            'precedence' => 5,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => (int) $fixture['stages'][1]->id,
            'value_minutes' => '2',
        ]);

        $this->rule($context, $fixture, [
            'code' => 'RUB-RL-02-A',
            'precedence' => 1,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => (int) $fixture['stages'][0]->id,
            'value_minutes' => '0.25',
        ]);

        $effective = $this->evaluate($context, $fixture);

        $this->assertSame(['RUB-RL-02-A', 'RUB-RL-02-B'], $effective['applied']->ruleCodes());
        $this->assertSame(
            0,
            BcMath::compare((string) $effective['applied']->composition->stages[0]->runTimeMinutes, '0.25')
        );
        $this->assertSame(
            0,
            BcMath::compare((string) $effective['applied']->composition->stages[1]->runTimeMinutes, '2')
        );
    }

    // ---------------------------------------------------------------------
    // T-RL-03 — isolamento por empresa e regra desligada
    // ---------------------------------------------------------------------

    /**
     * D-B1-03: a leitura das regras é **sempre** por `company_id`.
     *
     * A regra estrangeira abaixo aponta para a etapa desta empresa de propósito:
     * se o filtro fosse pelo alvo (ou ausente), ela aplicaria. Também cobre a
     * regra desligada: `is_active = 0` não entra na composição efetiva.
     */
    public function test_t_rl_03_inactive_rules_and_rules_of_another_company_do_not_apply(): void
    {
        $context = $this->context('RL-03');
        $fixture = $this->fixture($context);

        $baseline = $this->evaluate($context, $fixture);
        $stageId = (int) $fixture['stages'][0]->id;

        $this->rule($context, $fixture, [
            'code' => 'RUB-RL-03-OFF',
            'is_active' => false,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => $stageId,
            'value_minutes' => '9',
        ]);

        $this->rule($context, $fixture, [
            'code' => 'RUB-RL-03-STRANGER',
            'company_id' => (int) $context['otherCompany']->id,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => $stageId,
            'value_minutes' => '9',
        ]);

        $effective = $this->evaluate($context, $fixture);

        $this->assertFalse($effective['applied']->hasAppliedRules());
        $this->assertSame(
            $baseline['envelope']['composition_hash'],
            $effective['envelope']['composition_hash']
        );
        $this->assertSame($baseline['envelope']['cost_hash'], $effective['envelope']['cost_hash']);
        $this->assertSame($baseline['envelope']['totals'], $effective['envelope']['totals']);
        $this->assertSame(
            0,
            BcMath::compare((string) $effective['applied']->composition->stages[0]->runTimeMinutes, '0.5')
        );
    }


    // ---------------------------------------------------------------------
    // T-RL-04 — idempotência (§4.6)
    // ---------------------------------------------------------------------

    /**
     * Duas regras de mesmo tipo, mesmo alvo e **mesmos valores** aplicam uma vez,
     * e reaplicar sobre a composição já efetiva não muda mais nada.
     *
     * Sem a deduplicação, dois `remove_stage` idênticos derrubariam o segundo em
     * `rule_target_foreign` (a etapa já não existiria), que é o caso em que o
     * contrato manda "sem erro".
     */
    public function test_t_rl_04_reapplication_and_identical_rule_are_idempotent(): void
    {
        $context = $this->context('RL-04');
        $fixture = $this->fixture($context);
        $stageId = (int) $fixture['stages'][0]->id;

        $this->rule($context, $fixture, [
            'code' => 'RUB-RL-04-A',
            'precedence' => 2,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => $stageId,
            'value_minutes' => '1.5',
        ]);

        $this->rule($context, $fixture, [
            'code' => 'RUB-RL-04-B',
            'precedence' => 3,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => $stageId,
            'value_minutes' => '1.5',
        ]);

        $first = $this->evaluate($context, $fixture);
        $second = $this->evaluate($context, $fixture);

        $this->assertSame(['RUB-RL-04-A'], $first['applied']->ruleCodes());
        $this->assertSame(
            $first['envelope']['composition_hash'],
            $second['envelope']['composition_hash']
        );
        $this->assertSame($first['envelope']['cost_hash'], $second['envelope']['cost_hash']);
        $this->assertSame($first['envelope']['totals'], $second['envelope']['totals']);

        // Reaplicar as mesmas regras sobre o resultado é inócuo.
        $rules = $this->app->make(ItemCostRuleMatcher::class)->applicable(
            (int) $context['company']->id,
            (int) $context['item']->id,
            (int) $fixture['version']->id,
            []
        );

        $again = $this->app->make(ItemCostEffectApplier::class)
            ->apply($first['applied']->composition, $rules);

        $this->assertSame(
            $first['envelope']['composition_hash'],
            $this->app->make(CompositionHasher::class)->compositionHash($again->composition)
        );
    }

    // ---------------------------------------------------------------------
    // T-RL-05 — conflito entre regras (§4.6, 409)
    // ---------------------------------------------------------------------

    /**
     * Duas regras que prometem o **mesmo campo** da mesma etapa com valores
     * diferentes não são resolvidas por precedência: a resposta é `409`, porque
     * o motor cumprir uma e descartar a outra seria decisão silenciosa.
     */
    public function test_t_rl_05_rules_that_disagree_about_the_same_field_fail_with_409(): void
    {
        $context = $this->context('RL-05');
        $fixture = $this->fixture($context);
        $stageId = (int) $fixture['stages'][0]->id;

        $this->rule($context, $fixture, [
            'code' => 'RUB-RL-05-A',
            'precedence' => 1,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => $stageId,
            'value_minutes' => '1',
        ]);

        $this->rule($context, $fixture, [
            'code' => 'RUB-RL-05-B',
            'precedence' => 2,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => $stageId,
            'value_minutes' => '2',
        ]);

        try {
            $this->evaluate($context, $fixture);
            $this->fail('Duas regras discordantes sobre o mesmo campo deveriam falhar com 409.');
        } catch (ItemConfigurationException $exception) {
            $this->assertSame(ItemCostCodes::RULE_CONFLICT, $exception->itemCostCode());
            $this->assertSame(ItemCostCodes::HTTP_CONFLICT, $exception->status);
        }
    }


    // ---------------------------------------------------------------------
    // T-RL-06 — leitura em lote (§4.6)
    // ---------------------------------------------------------------------

    /**
     * O número de consultas de regra não cresce com o número de regras.
     *
     * Três regras → exatamente **duas** consultas: as regras (`forCompany` +
     * `is_active` + ordem) e as opções de condição trazidas por `with('options')`.
     * Uma consulta por regra seria o sintoma de avaliação em laço.
     */
    public function test_t_rl_06_rule_loading_does_not_grow_with_the_number_of_rules(): void
    {
        $context = $this->context('RL-06');
        $fixture = $this->fixture($context, 3);

        $this->assertCount(3, $fixture['stages']);

        foreach ($fixture['stages'] as $index => $stage) {
            $this->rule($context, $fixture, [
                'code' => 'RUB-RL-06-' . ($index + 1),
                'precedence' => $index + 1,
                'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
                'target_stage_id' => (int) $stage->id,
                'value_minutes' => (string) ($index + 1),
            ]);
        }

        $composition = $this->compositionOf($context, $fixture);

        DB::flushQueryLog();
        DB::enableQueryLog();

        $applied = $this->assembler()->applyCostRules(
            (int) $context['company']->id,
            (int) $context['item']->id,
            (int) $fixture['version']->id,
            $composition
        );

        $queries = array_values(array_filter(
            DB::getQueryLog(),
            static fn (array $entry): bool => str_contains((string) $entry['query'], 'item_cost_effect_rule')
        ));

        DB::disableQueryLog();

        $this->assertCount(3, $applied->appliedRules);
        $this->assertCount(2, $queries);
    }

    // ---------------------------------------------------------------------
    // T-RL-07 / T-CF-09 — consumo por área sem medida
    // ---------------------------------------------------------------------

    /**
     * §4.3 / `T-CF-09`: consumo por geometria exige medida da configuração.
     *
     * A porta do motor não recebe `QuoteItemConfiguration` (calcula a partir da
     * versão), então a medida não existe e a resposta é `422
     * configuration.measure_missing` — nunca custo zero silencioso.
     */
    public function test_t_rl_07_area_consumption_without_measures_fails_with_422(): void
    {
        $context = $this->context('RL-07');
        $fixture = $this->fixture($context);
        $link = $this->firstMaterialLink($fixture);

        $this->rule($context, $fixture, [
            'code' => 'RUB-RL-07',
            'effect_type' => CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION,
            'target_material_link_id' => (int) $link->id,
            'consumption_source' => CostRuleVocabulary::CONSUMPTION_AREA,
            'value_quantity' => '0.02',
        ]);

        try {
            $this->evaluate($context, $fixture);
            $this->fail('Consumo por área sem medidas deveria falhar com 422 configuration.measure_missing.');
        } catch (ItemConfigurationException $exception) {
            $this->assertSame(ItemCostCodes::MEASURE_MISSING, $exception->itemCostCode());
            $this->assertSame(ItemCostCodes::HTTP_UNPROCESSABLE, $exception->status);
        }
    }

    // ---------------------------------------------------------------------
    // T-RL-08 — sem regra, a identidade é a do motor
    // ---------------------------------------------------------------------

    /**
     * §6.3 + §4.6: sem regra, a porta da composição devolve **o mesmo** envelope
     * e as **mesmas** identidades da porta congelada (`calculate()`), e o hash é
     * estável entre leituras.
     *
     * É o que garante que o `composition_hash`/`cost_hash` publicados não
     * dependem da camada de regras estar em uso.
     */
    public function test_t_rl_08_without_rules_the_hashes_are_the_engine_ones(): void
    {
        $context = $this->context('RL-08');
        $fixture = $this->fixture($context);

        $engine = $this->costService()->calculate(
            (int) $context['company']->id,
            (int) $fixture['sheet']->id,
            (int) $fixture['version']->id,
            '1000'
        );

        $this->assertTrue($engine['ready']);
        $this->assertSame([], $engine['blockers']);

        $engine = $engine['result'];

        $port = $this->evaluate($context, $fixture);
        $again = $this->evaluate($context, $fixture);

        $this->assertSame($engine['composition_hash'], $port['envelope']['composition_hash']);
        $this->assertSame($engine['cost_hash'], $port['envelope']['cost_hash']);
        $this->assertSame($engine['totals'], $port['envelope']['totals']);
        $this->assertSame($engine['composition_hash'], $again['envelope']['composition_hash']);
        $this->assertSame($engine['cost_hash'], $again['envelope']['cost_hash']);
        $this->assertSame([], $port['envelope']['applied_rules']);
        $this->assertSame([], $port['envelope']['rule_substitutions']);
    }


    // ---------------------------------------------------------------------
    // T-HS-01 — a composição projetada não é mutada
    // ---------------------------------------------------------------------

    /**
     * §2.1: os DTOs são `readonly` e cada efeito **reconstrói** a etapa que toca.
     *
     * A prova é por igualdade da forma canônica antes/depois: se algum efeito
     * mutasse a composição recebida, a leitura seguinte (outra regra, outro
     * cálculo) partiria de um estado já alterado — e o mesmo `composition_hash`
     * deixaria de identificar a mesma ficha.
     */
    public function test_t_hs_01_the_projected_composition_is_not_mutated_by_the_rules(): void
    {
        $context = $this->context('HS-01');
        $fixture = $this->fixture($context);
        $link = $this->firstMaterialLink($fixture);

        $composition = $this->compositionOf($context, $fixture);
        $before = $composition->toArray();

        $this->rule($context, $fixture, [
            'code' => 'RUB-HS-01-MAT',
            'precedence' => 1,
            'effect_type' => CostRuleVocabulary::EFFECT_REPLACE_MATERIAL,
            'target_material_link_id' => (int) $link->id,
            'value_material_id' => (int) $context['materialAlt']->id,
        ]);

        $this->rule($context, $fixture, [
            'code' => 'RUB-HS-01-TIME',
            'precedence' => 2,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => (int) $fixture['stages'][0]->id,
            'value_minutes' => '3',
        ]);

        $applied = $this->assembler()->applyCostRules(
            (int) $context['company']->id,
            (int) $context['item']->id,
            (int) $fixture['version']->id,
            $composition
        );

        $this->assertSame(['RUB-HS-01-MAT', 'RUB-HS-01-TIME'], $applied->ruleCodes());
        $this->assertSame($before, $composition->toArray());
        $this->assertNotSame($before, $applied->composition->toArray());
        $this->assertSame(
            (int) $context['material']->id,
            $composition->stages[0]->materials[0]->materialId
        );
        $this->assertSame(
            (int) $context['materialAlt']->id,
            $applied->composition->stages[0]->materials[0]->materialId
        );
    }

    // ---------------------------------------------------------------------
    // T-HS-02 / §6.3 — a ordem de entrada das regras não muda o hash
    // ---------------------------------------------------------------------

    /**
     * O `composition_hash` é função da composição efetiva, não do array recebido:
     * a ordenação interna (`precedence` → tipo → id) e a aplicação por fases
     * garantem o mesmo resultado para qualquer permutação.
     */
    public function test_t_hs_02_rule_order_does_not_change_the_composition_hash(): void
    {
        $context = $this->context('HS-02');
        $fixture = $this->fixture($context);
        $stageId = (int) $fixture['stages'][0]->id;
        $linkId = (int) $this->firstMaterialLink($fixture)->id;

        $composition = $this->compositionOf($context, $fixture);

        $runTime = new ItemCostEffectRule([
            'code' => 'RUB-HS-02-RUN',
            'precedence' => 5,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => $stageId,
            'value_minutes' => '2',
        ]);

        $consumption = new ItemCostEffectRule([
            'code' => 'RUB-HS-02-CON',
            'precedence' => 1,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION,
            'target_material_link_id' => $linkId,
            'consumption_source' => CostRuleVocabulary::CONSUMPTION_FIXED,
            'value_quantity' => '0.004',
        ]);

        $applier = $this->app->make(ItemCostEffectApplier::class);
        $hasher = $this->app->make(CompositionHasher::class);

        $forward = $applier->apply($composition, [$runTime, $consumption]);
        $reverse = $applier->apply($composition, [$consumption, $runTime]);

        $this->assertSame(['RUB-HS-02-CON', 'RUB-HS-02-RUN'], $forward->ruleCodes());
        $this->assertSame($forward->ruleCodes(), $reverse->ruleCodes());
        $this->assertSame(
            $hasher->compositionHash($forward->composition),
            $hasher->compositionHash($reverse->composition)
        );
        $this->assertSame($forward->composition->toArray(), $reverse->composition->toArray());
    }


    // ---------------------------------------------------------------------
    // T-VL-01 — payload válido é normalizado sem `float` (D-B1-08)
    // ---------------------------------------------------------------------

    /**
     * O validador devolve **só** colunas da tabela, com tipo coerente: `int` para
     * ids e precedência, `bool` para flags e **string** para decimal (o motor não
     * conhece `float`).
     */
    public function test_t_vl_01_a_valid_payload_is_normalized_without_floats(): void
    {
        $context = $this->context('VL-01');
        $fixture = $this->fixture($context);
        $link = $this->firstMaterialLink($fixture);

        $normalized = $this->validator()->validate([
            'company_id' => (string) $context['company']->id,
            'catalog_item_id' => (string) $context['item']->id,
            'technical_sheet_version_id' => (string) $fixture['version']->id,
            'code' => 'RUB-VL-01',
            'name' => 'Troca de chapa',
            'is_active' => true,
            'precedence' => '4',
            'condition_type' => 'always',
            'effect_type' => 'replace_material',
            'target_material_link_id' => (string) $link->id,
            'value_material_id' => (string) $context['materialAlt']->id,
            'notes' => null,
        ]);

        $this->assertSame(4, $normalized['precedence']);
        $this->assertSame((int) $context['company']->id, $normalized['company_id']);
        $this->assertSame((int) $context['item']->id, $normalized['catalog_item_id']);
        $this->assertSame((int) $fixture['version']->id, $normalized['technical_sheet_version_id']);
        $this->assertSame((int) $link->id, $normalized['target_material_link_id']);
        $this->assertSame((int) $context['materialAlt']->id, $normalized['value_material_id']);
        $this->assertTrue($normalized['is_active']);
        $this->assertSame('replace_material', $normalized['effect_type']);
        $this->assertSame('always', $normalized['condition_type']);

        // Nenhuma chave monetária sobrevive à normalização (§4.9).
        foreach (array_keys($normalized) as $column) {
            $this->assertDoesNotMatchRegularExpression('/cost|price|margin|markup/', (string) $column);
        }
    }

    // ---------------------------------------------------------------------
    // T-VL-02 — recusas do envelope congelado
    // ---------------------------------------------------------------------

    /**
     * As recusas de escrita: efeito fora do contrato (`add_stage`), dinheiro em
     * qualquer profundidade, condição sem fonte de dado, alvo duplo e precedência
     * repetida no mesmo item+versão.
     */
    public function test_t_vl_02_validator_rejects_unsupported_effects_money_targets_and_conditions(): void
    {
        $context = $this->context('VL-02');
        $fixture = $this->fixture($context);
        $link = $this->firstMaterialLink($fixture);
        $stageId = (int) $fixture['stages'][0]->id;

        $base = [
            'company_id' => (int) $context['company']->id,
            'catalog_item_id' => (int) $context['item']->id,
            'technical_sheet_version_id' => (int) $fixture['version']->id,
            'code' => 'RUB-VL-02',
            'name' => 'Regra recusada',
            'is_active' => true,
            'precedence' => 7,
            'condition_type' => 'always',
        ];

        // §4.4 #6 / D-B1-11: `add_stage` é reconhecido e **recusado**.
        $this->assertRejected(array_merge($base, [
            'effect_type' => 'add_stage',
            'stage_key' => 'nova-etapa',
        ]), ItemCostCodes::RULE_EFFECT_UNSUPPORTED, 'effect_type');

        // §4.9 proibição 1: dinheiro, em qualquer profundidade.
        $this->assertRejected(array_merge($base, [
            'effect_type' => 'set_run_time',
            'target_stage_id' => $stageId,
            'value_minutes' => '1',
            'effect_payload' => ['setup_cost' => '12.5'],
        ]), ItemCostCodes::RULE_MONEY_FORBIDDEN, 'effect_payload.setup_cost');

        // §4.5: condição documentada e sem fonte de dado é inválida, não "nunca satisfeita".
        $this->assertRejected(array_merge($base, [
            'condition_type' => 'has_customer_material',
            'effect_type' => 'replace_material',
            'target_material_link_id' => (int) $link->id,
            'value_material_id' => (int) $context['materialAlt']->id,
        ]), ItemCostCodes::RULE_CONDITION_INVALID, 'condition_type');

        // §4.4: alvo duplo promete duas estruturas e cumpre uma.
        $this->assertRejected(array_merge($base, [
            'effect_type' => 'replace_material',
            'target_stage_id' => $stageId,
            'target_material_link_id' => (int) $link->id,
            'value_material_id' => (int) $context['materialAlt']->id,
        ]), ItemCostCodes::RULE_TARGET_FOREIGN, 'target_material_link_id');

        // §4.6: precedência única por item+versão (o banco devolveria 500).
        $this->rule($context, $fixture, [
            'code' => 'RUB-VL-02-EXISTING',
            'precedence' => 7,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => $stageId,
            'value_minutes' => '1',
        ]);

        $this->assertRejected(array_merge($base, [
            'effect_type' => 'replace_material',
            'target_material_link_id' => (int) $link->id,
            'value_material_id' => (int) $context['materialAlt']->id,
        ]), ItemCostCodes::RULE_PRECEDENCE_DUPLICATED, 'precedence');
    }

    // ---------------------------------------------------------------------
    // T-RL-09 — condição de atributo e de opção decide a aplicação (§4.5)
    // ---------------------------------------------------------------------

    /**
     * As quatro condições por atributo, avaliadas sobre a **configuração real**
     * do item — não sobre um array montado à mão.
     *
     * Duas configurações do mesmo item, com escolhas opostas, e o **mesmo**
     * conjunto de regras: o que decide a aplicação é a escolha do cliente.
     * `attribute_option_is`, `attribute_option_in` (conjunto de apoio em M4),
     * `attribute_boolean_is` e `attribute_number_between`, cada uma com efeito
     * sobre um campo distinto para não colidir em §4.6 (`409`): material, tempo
     * de execução, tempo de preparação e recurso adicional.
     *
     * O dinheiro é o homologado de `T-RL-01`: a regra `IS` troca a chapa de
     * R$ 85,50 por outra de R$ 100,00 e o total vai de R$ 1.238,10 a
     * R$ 1.270,00 — a aplicação é visível no total, não só em `applied_rules`.
     */
    public function test_t_rl_09_attribute_and_option_conditions_decide_application(): void
    {
        $context = $this->context('RL-09');
        $fixture = $this->fixture($context);
        $attributes = $this->attributesFor($context);
        $link = $this->firstMaterialLink($fixture);

        $fosco = $this->configurationContext($context, $attributes, [
            'finish' => ['option_id' => (int) $attributes['options']['fosco']->id],
            'paper' => ['option_id' => (int) $attributes['options']['couche']->id],
            'colors' => ['value_number' => '2.5'],
            'varnish' => ['value_boolean' => true],
        ]);

        $brilhante = $this->configurationContext($context, $attributes, [
            'finish' => ['option_id' => (int) $attributes['options']['brilhante']->id],
            'paper' => ['option_id' => (int) $attributes['options']['sulfite']->id],
            'colors' => ['value_number' => '5'],
            'varnish' => ['value_boolean' => false],
        ]);

        // §4.5 `attribute_option_is`: a opção escolhida é a da regra.
        $optionIs = $this->rule($context, $fixture, [
            'code' => 'RUB-RL-09-IS',
            'precedence' => 2,
            'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IS,
            'catalog_item_attribute_id' => (int) $attributes['finish']->id,
            'compare_option_id' => (int) $attributes['options']['fosco']->id,
            'effect_type' => CostRuleVocabulary::EFFECT_REPLACE_MATERIAL,
            'target_material_link_id' => (int) $link->id,
            'value_material_id' => (int) $context['materialAlt']->id,
        ]);

        $applied = $this->evaluate($context, $fixture, $fosco);
        $ignored = $this->evaluate($context, $fixture, $brilhante);

        $this->assertTrue($applied['applied']->hasAppliedRules());
        $this->assertSame(['RUB-RL-09-IS'], $applied['applied']->ruleCodes());
        $this->assertSame('1270.0000', $applied['envelope']['totals']['total']);

        $this->assertFalse($ignored['applied']->hasAppliedRules());
        $this->assertSame([], $ignored['applied']->ruleCodes());
        $this->assertSame('1238.1000', $ignored['envelope']['totals']['total']);
        $this->assertSame([], $ignored['envelope']['applied_rules']);

        // §4.5 `attribute_option_in`: conjunto de apoio `{Couché, Reciclado}` — a
        // configuração do cliente escolheu Couché, então aplica; a oposta escolheu
        // Sulfite, que **não** está no conjunto.
        $optionIn = $this->rule($context, $fixture, [
            'code' => 'RUB-RL-09-IN',
            'precedence' => 3,
            'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN,
            'catalog_item_attribute_id' => (int) $attributes['paper']->id,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => (int) $fixture['stages'][0]->id,
            'value_minutes' => '1',
        ]);

        foreach (['couche', 'reciclado'] as $key) {
            $optionIn->options()->create([
                'company_id' => (int) $context['company']->id,
                'item_cost_effect_rule_id' => (int) $optionIn->id,
                'catalog_attribute_option_id' => (int) $attributes['options'][$key]->id,
            ]);
        }

        // §4.5 `attribute_boolean_is` e `attribute_number_between` (faixa
        // inclusiva, 2.0000 ≤ Cores ≤ 3.0000).
        $this->rule($context, $fixture, [
            'code' => 'RUB-RL-09-BOOL',
            'precedence' => 4,
            'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_BOOLEAN_IS,
            'catalog_item_attribute_id' => (int) $attributes['varnish']->id,
            'compare_boolean' => true,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_SETUP_TIME,
            'target_stage_id' => (int) $fixture['stages'][0]->id,
            'value_minutes' => '30',
        ]);

        $numberBetween = $this->rule($context, $fixture, [
            'code' => 'RUB-RL-09-NUM',
            'precedence' => 5,
            'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_NUMBER_BETWEEN,
            'catalog_item_attribute_id' => (int) $attributes['colors']->id,
            'compare_number_min' => '2',
            'compare_number_max' => '3',
            'effect_type' => CostRuleVocabulary::EFFECT_ADD_RESOURCE,
            'target_stage_id' => (int) $fixture['stages'][0]->id,
            'value_resource_id' => (int) $context['resourceAlt']->id,
            'quantity' => '1',
        ]);

        // Todas as quatro de uma vez, na ordem de `precedence`.
        $all = $this->evaluate($context, $fixture, $fosco);
        $none = $this->evaluate($context, $fixture, $brilhante);

        $this->assertSame(
            ['RUB-RL-09-IS', 'RUB-RL-09-IN', 'RUB-RL-09-BOOL', 'RUB-RL-09-NUM'],
            $all['applied']->ruleCodes()
        );
        $this->assertSame([], $none['applied']->ruleCodes());
        $this->assertSame([], $none['envelope']['rule_substitutions']);
        $this->assertSame('1238.1000', $none['envelope']['totals']['total']);

        // Limites da faixa: **inclusivos** nas duas pontas (decimal exato, sem
        // `float` — D-B1-08) e nunca satisfeitos quando o valor não veio.
        $evaluator = $this->app->make(CostRuleConditionEvaluator::class);
        $colors = (int) $attributes['colors']->id;

        $value = static fn (string $number): array => [
            'choices' => [$colors => ['option_id' => null, 'value_number' => $number, 'value_boolean' => null]],
            'width_m' => null,
            'height_m' => null,
        ];

        $this->assertTrue($evaluator->matches($numberBetween, $value('2.0000')), 'Limite inferior é inclusivo.');
        $this->assertFalse($evaluator->matches($numberBetween, $value('1.9999')), 'Abaixo do limite inferior não aplica.');
        $this->assertTrue($evaluator->matches($numberBetween, $value('3.0000')), 'Limite superior é inclusivo.');
        $this->assertFalse($evaluator->matches($numberBetween, $value('3.0001')), 'Acima do limite superior não aplica.');
        $this->assertFalse(
            $evaluator->matches($numberBetween, ['choices' => [], 'width_m' => null, 'height_m' => null]),
            'Sem escolha do atributo, ausência não é satisfação.'
        );

        // Opção ausente também não satisfaz `attribute_option_is`.
        $this->assertFalse($evaluator->matches($optionIs, [
            'choices' => [(int) $attributes['finish']->id => ['option_id' => null, 'value_number' => null, 'value_boolean' => null]],
            'width_m' => null,
            'height_m' => null,
        ]));
    }

    // ---------------------------------------------------------------------
    // T-RL-10 — medida na condição × medida exigida pelo efeito (T-CF-09)
    // ---------------------------------------------------------------------

    /**
     * A **mesma** ausência de medida tem dois desfechos distintos, e essa
     * diferença é o que `T-CF-09` fixa:
     *
     * - medida que falta **na condição** → a regra simplesmente não se aplica
     *   (`false`), o cálculo segue sem regra e **sem** `422`: o cliente não
     *   informou a geometria, então a condição não é satisfeita (§4.5);
     * - medida que falta **no efeito** depois de a regra ser aplicada →
     *   `422 configuration.measure_missing` (T-CF-09, §8.2 linha 7), porque aí a
     *   regra prometeu um consumo que não há como calcular.
     *
     * O consumo fixo de 0,004 folha/peça é externo e verifica-se no total: o
     * dobro de 0,002 → R$ 376,20 de material (2 × R$ 188,10).
     */
    public function test_t_rl_10_measure_condition_and_measure_required_by_the_effect(): void
    {
        $context = $this->context('RL-10');
        $fixture = $this->fixture($context);
        $link = $this->firstMaterialLink($fixture);

        $measured = $this->configurationContext($context, [], [], '0.9', '1.2');
        $unmeasured = $this->configurationContext($context, [], [], null, null);
        // Largura sem altura: é o caso que separa condição de efeito — a
        // condição por largura é satisfeita, o consumo por área não é calculável.
        $widthOnly = $this->configurationContext($context, [], [], '0.9', null);

        // Área = 0,9 × 1,2 = 1,08 m², dentro de [1, 2].
        $byArea = $this->rule($context, $fixture, [
            'code' => 'RUB-RL-10-AREA',
            'precedence' => 2,
            'condition_type' => CostRuleVocabulary::CONDITION_MEASURE_BETWEEN,
            'measure_field' => CostRuleVocabulary::MEASURE_AREA,
            'compare_number_min' => '1',
            'compare_number_max' => '2',
            'effect_type' => CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION,
            'target_material_link_id' => (int) $link->id,
            'consumption_source' => CostRuleVocabulary::CONSUMPTION_FIXED,
            'value_quantity' => '0.004',
        ]);

        $applied = $this->evaluate($context, $fixture, $measured);
        $notApplied = $this->evaluate($context, $fixture, $unmeasured);

        $this->assertSame(['RUB-RL-10-AREA'], $applied['applied']->ruleCodes());
        $this->assertSame('376.2000', $applied['envelope']['totals']['materials']);

        // Sem geometria a condição não é satisfeita — e isso **não** é 422.
        $this->assertFalse($notApplied['applied']->hasAppliedRules());
        $this->assertSame([], $notApplied['envelope']['applied_rules']);
        $this->assertSame('188.1000', $notApplied['envelope']['totals']['materials']);

        // Agora a medida que falta é a do **efeito**: a condição olha só a
        // largura (0,9 dentro de [0,5, 1,0]) é satisfeita, e o consumo por área
        // precisa da altura. A regra **foi aplicada**, então a ausência deixa de
        // ser "condição não satisfeita" e passa a ser configuração incompleta.
        $byArea->forceDelete();

        $this->rule($context, $fixture, [
            'code' => 'RUB-RL-10-CONSUME',
            'precedence' => 3,
            'condition_type' => CostRuleVocabulary::CONDITION_MEASURE_BETWEEN,
            'measure_field' => CostRuleVocabulary::MEASURE_WIDTH,
            'compare_number_min' => '0.5',
            'compare_number_max' => '1',
            'effect_type' => CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION,
            'target_material_link_id' => (int) $link->id,
            'consumption_source' => CostRuleVocabulary::CONSUMPTION_AREA,
            'value_quantity' => '0.02',
        ]);

        // Controle: falta a largura que a **condição** exige, então a regra nem
        // aplica — e isso continua não sendo `422` (ausência na condição não é
        // configuração incompleta).
        $noWidth = $this->evaluate($context, $fixture, $unmeasured);

        $this->assertFalse($noWidth['applied']->hasAppliedRules());
        $this->assertSame('188.1000', $noWidth['envelope']['totals']['materials']);

        try {
            $this->evaluate($context, $fixture, $widthOnly);
            $this->fail('Regra aplicada com efeito por área e sem altura deveria falhar com 422.');
        } catch (ItemConfigurationException $exception) {
            $this->assertSame(ItemCostCodes::MEASURE_MISSING, $exception->itemCostCode());
            $this->assertSame(ItemCostCodes::HTTP_UNPROCESSABLE, $exception->status);
            $this->assertSame('measures', $exception->field());
        }

        // Com as duas medidas o mesmo cenário calcula.
        $consumed = $this->evaluate($context, $fixture, $measured);

        $this->assertSame(['RUB-RL-10-CONSUME'], $consumed['applied']->ruleCodes());
        $this->assertNotSame('188.1000', $consumed['envelope']['totals']['materials']);
    }

    // ---------------------------------------------------------------------
    // T-RL-11 — linha gravada fora do cadastro: 422, nunca "sempre verdadeira"
    // ---------------------------------------------------------------------

    /**
     * A barreira de **leitura** de §4.5, exercitada pelo caminho de produto
     * (`applyCostRules`), com linhas criadas direto no model — é assim que uma
     * importação, um seed ou uma edição manual entra no banco.
     *
     * Sem `assertConditionData()`, dois defeitos silenciosos seriam possíveis e
     * nenhum deles é aceitável numa regra que decide custo:
     *
     * - `attribute_number_between` **sem o limite superior**: `max` ausente
     *   tornava a condição satisfeita por **qualquer** valor — regra sempre
     *   verdadeira;
     * - `measure_between` com `measure_field` desconhecido: nunca satisfeita,
     *   regra muda.
     *
     * Os dois, mais a falta de atributo, o conjunto de apoio vazio, a opção de
     * comparação ausente, o booleano ausente e `has_customer_material` (sem
     * fonte de dado), respondem `422 configuration.rule_condition_invalid` com o
     * **campo** que faltou — o mesmo `field` que o validador de escrita devolve.
     */
    public function test_t_rl_11_incomplete_condition_data_is_rejected_on_read(): void
    {
        $context = $this->context('RL-11');
        $fixture = $this->fixture($context);
        $attributes = $this->attributesFor($context);
        $stageId = (int) $fixture['stages'][0]->id;

        $condition = $this->configurationContext($context, $attributes, [
            'finish' => ['option_id' => (int) $attributes['options']['fosco']->id],
            'colors' => ['value_number' => '2.5'],
            'varnish' => ['value_boolean' => true],
        ]);

        $cases = [
            'faixa sem limite superior' => [
                [
                    'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_NUMBER_BETWEEN,
                    'catalog_item_attribute_id' => (int) $attributes['colors']->id,
                    'compare_number_min' => '1',
                ],
                'compare_number_max',
            ],
            'faixa invertida' => [
                [
                    'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_NUMBER_BETWEEN,
                    'catalog_item_attribute_id' => (int) $attributes['colors']->id,
                    'compare_number_min' => '3',
                    'compare_number_max' => '1',
                ],
                'compare_number_min',
            ],
            'medida fora do vocabulário' => [
                [
                    'condition_type' => CostRuleVocabulary::CONDITION_MEASURE_BETWEEN,
                    'measure_field' => 'weight_kg',
                    'compare_number_min' => '1',
                    'compare_number_max' => '2',
                ],
                'measure_field',
            ],
            'sem atributo' => [
                [
                    'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IS,
                    'compare_option_id' => (int) $attributes['options']['fosco']->id,
                ],
                'catalog_item_attribute_id',
            ],
            'conjunto de apoio vazio' => [
                [
                    'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN,
                    'catalog_item_attribute_id' => (int) $attributes['paper']->id,
                ],
                'option_ids',
            ],
            'sem opção de comparação' => [
                [
                    'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IS,
                    'catalog_item_attribute_id' => (int) $attributes['finish']->id,
                ],
                'compare_option_id',
            ],
            'sem booleano de comparação' => [
                [
                    'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_BOOLEAN_IS,
                    'catalog_item_attribute_id' => (int) $attributes['varnish']->id,
                ],
                'compare_boolean',
            ],
            'condição sem fonte de dado' => [
                [
                    'condition_type' => CostRuleVocabulary::CONDITION_HAS_CUSTOMER_MATERIAL,
                ],
                'condition_type',
            ],
        ];

        foreach ($cases as $label => [$attributesOfRule, $field]) {
            $rule = $this->rule($context, $fixture, array_merge([
                'code' => 'RUB-RL-11-' . uniqid(),
                'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
                'target_stage_id' => $stageId,
                'value_minutes' => '1',
            ], $attributesOfRule));

            try {
                $this->evaluate($context, $fixture, $condition);
                $this->fail(sprintf('Regra com %s deveria ser recusada na leitura com 422.', $label));
            } catch (ItemConfigurationException $exception) {
                $this->assertSame(ItemCostCodes::RULE_CONDITION_INVALID, $exception->itemCostCode(), $label);
                $this->assertSame($field, $exception->field(), $label);
                $this->assertSame(ItemCostCodes::HTTP_UNPROCESSABLE, $exception->status, $label);
            } finally {
                // A linha ruim sai antes do caso seguinte: cada recusa é provada
                // sozinha, sem herdar o defeito da anterior.
                $rule->options()->delete();
                $rule->forceDelete();
            }
        }

        // Sem a linha inválida, o mesmo cenário volta a calcular normalmente: a
        // recusa é do **dado**, não do motor.
        $clean = $this->evaluate($context, $fixture, $condition);

        $this->assertFalse($clean['applied']->hasAppliedRules());
        $this->assertSame('1238.1000', $clean['envelope']['totals']['total']);
    }

    // ---------------------------------------------------------------------
    // T-VL-03 — atributo e opção precisam ser do item **e** da empresa
    // ---------------------------------------------------------------------

    /**
     * §4.5 no **cadastro**: a condição não pode apontar para característica ou
     * opção de fora do escopo do item.
     *
     * Sem esta checagem o `422` só apareceria muito depois, na primeira cotação:
     * um atributo de outro item (ou de outro tenant) produz uma regra que
     * **nunca** é satisfeita — dinheiro errado em silêncio, que é exatamente o
     * que §8.4 proíbe. A recusa é `422 configuration.rule_condition_invalid` com
     * o campo culpado.
     *
     * A checagem de pertencimento é **escopada**: sem `company_id`,
     * `catalog_item_id` e `catalog_item_attribute_id` no payload não há o que
     * decidir e ela é pulada (é o `Request` da F7 que torna as três
     * obrigatórias), e a condição `measure_between` não consulta nada.
     */
    public function test_t_vl_03_validator_rejects_foreign_attribute_and_option(): void
    {
        $context = $this->context('VL-03');
        $fixture = $this->fixture($context);
        $link = $this->firstMaterialLink($fixture);
        $attributes = $this->attributesFor($context);

        $base = [
            'company_id' => (int) $context['company']->id,
            'catalog_item_id' => (int) $context['item']->id,
            'technical_sheet_version_id' => (int) $fixture['version']->id,
            'code' => 'RUB-VL-03',
            'name' => 'Regra com característica',
            'is_active' => true,
            'precedence' => 11,
            'effect_type' => 'replace_material',
            'target_material_link_id' => (int) $link->id,
            'value_material_id' => (int) $context['materialAlt']->id,
        ];

        // Caminho positivo primeiro: atributo e opção do próprio item passam e
        // voltam como inteiros.
        $normalized = $this->validator()->validate(array_merge($base, [
            'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IS,
            'catalog_item_attribute_id' => (string) $attributes['finish']->id,
            'compare_option_id' => (string) $attributes['options']['fosco']->id,
        ]));

        $this->assertSame((int) $attributes['finish']->id, $normalized['catalog_item_attribute_id']);
        $this->assertSame((int) $attributes['options']['fosco']->id, $normalized['compare_option_id']);

        // Característica de **outro item** da mesma empresa: o id existe, mas não
        // é característica deste item.
        $foreignItem = $this->catalogItemFor($context['company']);
        $foreignAttribute = $this->attributeFor(
            $context['company'],
            $foreignItem,
            'Acabamento',
            CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT,
            1
        );

        $this->assertRejected(array_merge($base, [
            'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IS,
            'catalog_item_attribute_id' => (int) $foreignAttribute->id,
            'compare_option_id' => (int) $attributes['options']['fosco']->id,
        ]), ItemCostCodes::RULE_CONDITION_INVALID, 'catalog_item_attribute_id');

        // Característica de **outra empresa** (§8.4): indistinguível de inexistente.
        $otherItem = $this->catalogItemFor($context['otherCompany']);
        $otherAttribute = $this->attributeFor(
            $context['otherCompany'],
            $otherItem,
            'Acabamento',
            CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT,
            1
        );

        $this->assertRejected(array_merge($base, [
            'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IS,
            'catalog_item_attribute_id' => (int) $otherAttribute->id,
            'compare_option_id' => (int) $this->optionFor($context['otherCompany'], $otherAttribute, 'Fosco', 1)->id,
        ]), ItemCostCodes::RULE_CONDITION_INVALID, 'catalog_item_attribute_id');

        // Opção de **outro atributo** do próprio item: o id existe e é da
        // empresa, mas não pertence ao atributo da regra.
        $this->assertRejected(array_merge($base, [
            'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IS,
            'catalog_item_attribute_id' => (int) $attributes['paper']->id,
            'compare_option_id' => (int) $attributes['options']['fosco']->id,
        ]), ItemCostCodes::RULE_CONDITION_INVALID, 'compare_option_id');

        // Conjunto de apoio com uma opção estrangeira: o conjunto inteiro é
        // recusado (não há "aplica parcialmente" numa condição).
        $this->assertRejected(array_merge($base, [
            'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN,
            'catalog_item_attribute_id' => (int) $attributes['paper']->id,
            'option_ids' => [
                (int) $attributes['options']['couche']->id,
                (int) $attributes['options']['fosco']->id,
            ],
        ]), ItemCostCodes::RULE_CONDITION_INVALID, 'option_ids');

        // Conjunto vazio: a regra nunca seria satisfeita — erro de cadastro.
        $this->assertRejected(array_merge($base, [
            'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN,
            'catalog_item_attribute_id' => (int) $attributes['paper']->id,
            'option_ids' => [],
        ]), ItemCostCodes::RULE_CONDITION_INVALID, 'option_ids');

        // E o conjunto coerente passa, com o atributo normalizado. (`option_ids`
        // não é coluna da regra — as opções vivem em
        // `item_cost_effect_rule_options`, gravadas pelo serviço da F7.)
        $normalized = $this->validator()->validate(array_merge($base, [
            'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN,
            'catalog_item_attribute_id' => (string) $attributes['paper']->id,
            'option_ids' => [
                (string) $attributes['options']['couche']->id,
                (int) $attributes['options']['reciclado']->id,
            ],
        ]));

        $this->assertSame((int) $attributes['paper']->id, $normalized['catalog_item_attribute_id']);
        $this->assertSame(CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN, $normalized['condition_type']);

        // `measure_between` não consulta cadastro nenhum: o payload sem
        // `catalog_item_attribute_id` é aceito (a medida vem da configuração).
        $normalized = $this->validator()->validate(array_merge($base, [
            'condition_type' => CostRuleVocabulary::CONDITION_MEASURE_BETWEEN,
            'measure_field' => CostRuleVocabulary::MEASURE_AREA,
            'compare_number_min' => '1',
            'compare_number_max' => '2',
        ]));

        $this->assertSame(CostRuleVocabulary::MEASURE_AREA, $normalized['measure_field']);
        $this->assertSame('1', $normalized['compare_number_min']);
    }

    // ---------------------------------------------------------------------
    // T-VL-04 — consumo por m²: obrigatório e dentro da escala da coluna
    // ---------------------------------------------------------------------

    /**
     * `T10-P02` no **validador**: `consumption_source = area` exige o consumo
     * por m² **positivo** e com até 4 casas — a escala de `decimal(12,4)`.
     *
     * A camada 1 (`StoreItemCostRuleRequest`, `DECIMAL_12_4`) já recusa a quinta
     * casa no caminho HTTP; esta prova chama o validador **direto**, como fazem
     * o serviço, um seed ou um teste — sem o `Request`, o texto de escala do
     * `assertAreaConsumption()` seria código morto.
     *
     * As duas recusas saem no envelope de camada 1 (`ValidationException` em
     * `value_quantity`, **sem** `code`): o efeito é suportado, o que falta é um
     * valor obrigatório — nenhum `configuration.*` de §8.2 diz isso sem afirmar
     * que o efeito é inválido. O ramo `fixed` continua com o código congelado.
     */
    public function test_t_vl_04_validator_requires_area_consumption_within_scale(): void
    {
        $context = $this->context('VL-04');
        $fixture = $this->fixture($context);
        $link = $this->firstMaterialLink($fixture);

        $base = [
            'company_id' => (int) $context['company']->id,
            'catalog_item_id' => (int) $context['item']->id,
            'technical_sheet_version_id' => (int) $fixture['version']->id,
            'code' => 'RUB-VL-04',
            'name' => 'Consumo por área',
            'is_active' => true,
            'precedence' => 12,
            'condition_type' => CostRuleVocabulary::CONDITION_ALWAYS,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION,
            'target_material_link_id' => (int) $link->id,
            'consumption_source' => CostRuleVocabulary::CONSUMPTION_AREA,
        ];

        // Caminho positivo: o consumo por m² é normalizado como decimal textual,
        // sem passar por `float` (D-B1-08).
        $normalized = $this->validator()->validate(array_merge($base, ['value_quantity' => '2.5000']));

        $this->assertSame(CostRuleVocabulary::CONSUMPTION_AREA, $normalized['consumption_source']);
        $this->assertSame('2.5000', $normalized['value_quantity']);

        // Ausente, zero e negativo: a mesma exigência de consumo positivo.
        foreach ([null, '0', '0.0000', '-1'] as $invalid) {
            $this->assertValidationMessage(
                array_merge($base, ['value_quantity' => $invalid]),
                'value_quantity',
                CostRuleValidator::AREA_CONSUMPTION_REQUIRED
            );
        }

        // Quinta casa: recusa de escala (o `Request` já faria isso no HTTP).
        $this->assertValidationMessage(
            array_merge($base, ['value_quantity' => '2.50001']),
            'value_quantity',
            CostRuleValidator::AREA_CONSUMPTION_SCALE
        );

        // `fixed` inalterado: sem quantidade continua o código congelado.
        $this->assertRejected(
            array_merge($base, ['consumption_source' => CostRuleVocabulary::CONSUMPTION_FIXED, 'value_quantity' => null]),
            ItemCostCodes::RULE_EFFECT_UNSUPPORTED,
            'value_quantity'
        );
    }

    // ---------------------------------------------------------------------
    // Apoio de cenário — montado pelas vias oficiais
    // ---------------------------------------------------------------------

    /**
     * Empresa, usuário, item, operação e insumos do cenário, mais uma segunda
     * empresa para provar isolamento (D-B1-03).
     *
     * Os valores são os homologados do 04.C1 (`T-RL-01`): chapa a R$ 85,50 e
     * R$ 100,00 por folha, recurso a R$ 120/h com R$ 50,00 fixos por lote.
     *
     * @return array{company: Company, otherCompany: Company, item: CatalogItem, operation: ProductiveOperation, resource: ProductiveResource, resourceAlt: ProductiveResource, material: Material, materialAlt: Material}
     */
    private function context(string $label): array
    {
        $company = Company::create([
            'name' => 'Empresa ' . $label . ' ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Grupo ' . $label . ' ' . uniqid(),
            'is_active' => true,
        ]);

        User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Usuário ' . $label,
            'email' => 'b1f4-' . uniqid() . '@example.com',
            'password' => Hash::make('Password#123'),
            'role' => 'admin',
            'status' => 'active',
        ]);

        // Empresa estranha: as regras dela nunca entram nesta composição.
        $otherCompany = Company::create([
            'name' => 'Empresa estranha ' . $label . ' ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);

        return [
            'company' => $company,
            'otherCompany' => $otherCompany,
            'item' => $this->catalogItemFor($company),
            'operation' => $this->operationFor($company),
            'resource' => $this->resourceFor($company, 'REC-' . $label, '120'),
            'resourceAlt' => $this->resourceFor($company, 'REC-ALT-' . $label, '60', '10'),
            'material' => $this->materialFor($company, 'MAT-' . $label, '85.5'),
            'materialAlt' => $this->materialFor($company, 'MAT-ALT-' . $label, '100'),
        ];
    }

    private function catalogItemFor(Company $company): CatalogItem
    {
        $category = CatalogCategory::create([
            'company_id' => $company->id,
            'name' => 'Impressos ' . uniqid(),
            'description' => 'Categoria criada pela avaliação das regras de custo.',
            'status' => 'active',
        ]);

        return CatalogItem::create([
            'company_id' => $company->id,
            'catalog_category_id' => $category->id,
            'code' => 'ITEM-' . uniqid(),
            'name' => 'Placa ACM ' . uniqid(),
            'description' => 'Item usado na avaliação das regras de custo.',
            'modality' => CatalogItem::MODALITY_STANDARDIZED,
            'unit' => CatalogItem::UNIT_THOUSAND,
            'status' => CatalogItem::STATUS_ACTIVE,
        ]);
    }

    private function operationFor(Company $company): ProductiveOperation
    {
        $process = ProductiveProcess::create([
            'company_id' => $company->id,
            'code' => 'PROC-' . uniqid(),
            'name' => 'Processo de custo',
            'description' => 'Processo criado pela avaliação das regras de custo.',
            'sequence' => 1,
            'status' => ProductiveProcess::STATUS_ACTIVE,
        ]);

        return ProductiveOperation::create([
            'company_id' => $company->id,
            'productive_process_id' => $process->id,
            'code' => 'OP-' . uniqid(),
            'name' => 'Impressão para custo',
            'description' => 'Operação criada pela avaliação das regras de custo.',
            'sequence' => 1,
            'setup_time_minutes' => 10,
            'run_time_minutes' => 1.5,
            'status' => ProductiveOperation::STATUS_ACTIVE,
        ]);
    }

    private function resourceFor(
        Company $company,
        string $code,
        string $hourlyCost,
        string $fixedSetupCost = '50'
    ): ProductiveResource {
        return ProductiveResource::create([
            'company_id' => $company->id,
            'code' => $code,
            'name' => 'Impressora ' . $code,
            'type' => ProductiveResource::TYPE_LARGE_FORMAT,
            'capacity_per_hour' => 30,
            'capacity_unit' => ProductiveResource::CAPACITY_UNIT_SQUARE_METERS,
            'nominal_speed' => 30,
            'speed_unit' => ProductiveResource::CAPACITY_UNIT_SQUARE_METERS,
            'setup_time_minutes' => 15,
            'hourly_cost' => $hourlyCost,
            'fixed_setup_cost' => $fixedSetupCost,
            'cost_updated_at' => '2026-10-01',
            'status' => ProductiveResource::STATUS_ACTIVE,
        ]);
    }

    private function materialFor(Company $company, string $code, string $referenceCost): Material
    {
        $category = MaterialCategory::query()->firstOrCreate(
            ['company_id' => $company->id, 'name' => 'Categoria de custo'],
            ['status' => MaterialCategory::STATUS_ACTIVE]
        );

        return Material::create([
            'company_id' => $company->id,
            'material_category_id' => $category->id,
            'code' => $code,
            'name' => 'Chapa ' . $code,
            'unit' => Material::UNIT_SHEET,
            'type' => Material::TYPE_PAPER,
            'reference_cost' => $referenceCost,
            'cost_updated_at' => '2026-10-01',
            'status' => Material::STATUS_ACTIVE,
        ]);
    }

    /**
     * Ficha ativa com `$stageCount` etapas (0,5 min de execução por peça, 15 min
     * de preparação e R$ 20,00 declarados por lote), mais as etapas persistidas
     * em ordem de `sequence`.
     *
     * @return array{sheet: TechnicalSheet, version: TechnicalSheetVersion, stages: array<int, TechnicalSheetStage>}
     */
    private function fixture(array $context, int $stageCount = 1): array
    {
        $stages = [];

        for ($index = 1; $index <= $stageCount; $index++) {
            $stages[] = $this->stageSpec($context, [
                'sequence' => $index,
                'label' => $index === 1 ? 'Impressão' : 'Corte ' . $index,
            ]);
        }

        $fixture = $this->sheetWith($context['company'], $context['item'], $stages);

        $fixture['stages'] = TechnicalSheetStage::query()
            ->where('technical_sheet_version_id', (int) $fixture['version']->id)
            ->orderBy('sequence')
            ->orderBy('id')
            ->get()
            ->all();

        return $fixture;
    }

    /**
     * Etapa do cenário — os números homologados do 04.C1.
     *
     * `array_key_exists` (e não `array_merge`) para que um `null` explícito
     * sobreviva: em cenários de "não declarado" é justamente isso que se prova.
     *
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function stageSpec(array $context, array $overrides = []): array
    {
        $stage = [
            'sequence' => 1,
            'label' => 'Impressão',
            'productive_operation_id' => (int) $context['operation']->id,
            'setup_time_minutes' => 15,
            'setup_cost' => 20,
            'run_time_minutes' => 0.5,
            'is_outsourced' => false,
            'resources' => [$this->resourceLinkSpec((int) $context['resource']->id)],
            'materials' => [$this->materialLinkSpec((int) $context['material']->id)],
        ];

        foreach ($overrides as $key => $value) {
            $stage[$key] = $value;
        }

        return $stage;
    }

    /**
     * 0,0020 folha por peça, fator 1.000 da unidade base e 10% de perda.
     *
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function materialLinkSpec(int $materialId, array $overrides = []): array
    {
        return array_merge([
            'material_id' => $materialId,
            'consumption_mode' => TechnicalSheetStageMaterial::CONSUMPTION_MODE_PER_UNIT,
            'quantity' => 0.002,
            'unit' => Material::UNIT_SHEET,
            'base_unit_factor' => 1000,
            'waste_percent' => 10,
        ], $overrides);
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function resourceLinkSpec(int $resourceId, array $overrides = []): array
    {
        return array_merge([
            'productive_resource_id' => $resourceId,
            'quantity' => 1,
            'is_primary' => true,
        ], $overrides);
    }


    /**
     * Cria a ficha pelo serviço oficial (04.B) e ativa a versão.
     *
     * A ativação é `update` direto porque o portão de aptidão é objeto de
     * `TechnicalSheetsModuleTest`; aqui interessa o estado persistido. As guardas
     * `active_guard`/`draft_guard` são mantidas coerentes para não violar a
     * unicidade de versão ativa/rascunho por ficha.
     *
     * @param  array<int, array<string, mixed>>  $stages
     * @return array{sheet: TechnicalSheet, version: TechnicalSheetVersion}
     */
    private function sheetWith(
        Company $company,
        CatalogItem $item,
        array $stages,
        string $status = TechnicalSheetVersion::STATUS_ACTIVE
    ): array {
        $request = Request::create('/api/v1/technical-sheets', 'POST');

        $sheet = $this->sheetService()->create(
            (int) $company->id,
            [
                'catalog_item_id' => (int) $item->id,
                'code' => 'FT-' . uniqid(),
                'name' => 'Ficha técnica ' . uniqid(),
                'notes' => 'Cenário da avaliação das regras de custo (B1-F4).',
                'version' => [
                    'base_quantity' => 1000,
                    'base_unit' => CatalogItem::UNIT_THOUSAND,
                    'effective_from' => '2026-11-04',
                    'notes' => 'Versão da avaliação das regras de custo.',
                    'variables' => [],
                    'stages' => $stages,
                ],
            ],
            (int) User::query()->where('company_id', $company->id)->value('id'),
            $request
        );

        $version = TechnicalSheetVersion::query()
            ->where('technical_sheet_id', $sheet->id)
            ->orderBy('version')
            ->firstOrFail();

        if ($status === TechnicalSheetVersion::STATUS_ACTIVE) {
            TechnicalSheetVersion::query()->where('id', $version->id)->update([
                'status' => TechnicalSheetVersion::STATUS_ACTIVE,
                'active_guard' => 1,
                'draft_guard' => null,
                'activated_at' => now(),
            ]);

            $version = $version->refresh();
        }

        return ['sheet' => $sheet, 'version' => $version];
    }

    /**
     * Versão carregada pelas relações oficiais (`findVersion`) — o insumo do
     * projector.
     */
    private function loadVersion(array $context, array $fixture): TechnicalSheetVersion
    {
        return $this->sheetService()->findVersion(
            (int) $context['company']->id,
            (int) $fixture['sheet']->id,
            (int) $fixture['version']->id
        );
    }

    private function compositionOf(array $context, array $fixture): TechnicalSheetCostComposition
    {
        return $this->app->make(TechnicalSheetCostCompositionProjector::class)
            ->project($this->loadVersion($context, $fixture));
    }

    /**
     * Mapa de insumos do cenário, montado em memória a partir dos modelos que
     * ele conhece — nenhuma consulta por insumo (§3.1).
     */
    private function insumos(array $context): CostInsumoMap
    {
        return CostInsumoMap::fromModels(
            [$context['material'], $context['materialAlt']],
            [$context['resource'], $context['resourceAlt']],
            [$context['operation']]
        );
    }


    /**
     * Caminho completo do F4: composição projetada → regras → núcleo de cálculo,
     * com o `AppliedCostComposition` entregue ao envelope (é isso que liga
     * `applied_rules`/`rule_substitutions` ao resultado).
     *
     * `calculateFromComposition()` é usado de propósito: o portão de versão ativa
     * e o D-2/R-16 são objeto das provas anteriores (`calculate()`), e aqui o
     * objeto é o efeito das regras sobre a composição efetiva.
     *
     * @param  array<string, mixed>  $ruleContext
     * @return array{composition: TechnicalSheetCostComposition, applied: AppliedCostComposition, envelope: array<string, mixed>}
     */
    private function evaluate(
        array $context,
        array $fixture,
        array $ruleContext = [],
        string $quantity = '1000'
    ): array {
        $composition = $this->compositionOf($context, $fixture);

        $applied = $this->assembler()->applyCostRules(
            (int) $context['company']->id,
            (int) $context['item']->id,
            (int) $fixture['version']->id,
            $composition,
            $ruleContext
        );

        $envelope = $this->costService()->calculateFromComposition(
            $applied->composition,
            $context['item'],
            $quantity,
            $this->insumos($context),
            $applied
        );

        return ['composition' => $composition, 'applied' => $applied, 'envelope' => $envelope];
    }

    /**
     * Regra persistida com os defaults do contrato (`always`, ativa, precedência
     * 1) e os atributos que o cenário precisa.
     *
     * @param  array<string, mixed>  $attributes
     */
    private function rule(array $context, array $fixture, array $attributes): ItemCostEffectRule
    {
        return ItemCostEffectRule::create(array_merge([
            'company_id' => (int) $context['company']->id,
            'catalog_item_id' => (int) $context['item']->id,
            'technical_sheet_version_id' => (int) $fixture['version']->id,
            'code' => 'RUB-' . uniqid(),
            'name' => 'Regra de custo',
            'is_active' => true,
            'precedence' => 1,
            'condition_type' => CostRuleVocabulary::CONDITION_ALWAYS,
        ], $attributes));
    }

    /**
     * Primeiro vínculo de material da primeira etapa — o alvo mais usado.
     */
    private function firstMaterialLink(array $fixture): TechnicalSheetStageMaterial
    {
        return TechnicalSheetStageMaterial::query()
            ->where('technical_sheet_stage_id', (int) $fixture['stages'][0]->id)
            ->orderBy('id')
            ->firstOrFail();
    }

    /**
     * Características do item do cenário, com as opções de cada uma.
     *
     * Criadas por model (o cenário é do motor, não do cadastro): duas de seleção
     * única (Acabamento e Papel, esta com **três** opções para o conjunto de
     * apoio), uma numérica e uma booleana. Nenhuma é obrigatória — a escolha é do
     * teste, não uma exigência de cadastro.
     *
     * @return array{finish: CatalogItemAttribute, paper: CatalogItemAttribute, colors: CatalogItemAttribute, varnish: CatalogItemAttribute, options: array<string, CatalogAttributeOption>}
     */
    private function attributesFor(array $context): array
    {
        $company = $context['company'];
        $item = $context['item'];

        $finish = $this->attributeFor($company, $item, 'Acabamento', CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT, 1);
        $paper = $this->attributeFor($company, $item, 'Papel', CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT, 2);
        $colors = $this->attributeFor($company, $item, 'Cores', CatalogItemAttribute::VALUE_TYPE_NUMBER, 3);
        $varnish = $this->attributeFor($company, $item, 'Verniz', CatalogItemAttribute::VALUE_TYPE_BOOLEAN, 4);

        return [
            'finish' => $finish,
            'paper' => $paper,
            'colors' => $colors,
            'varnish' => $varnish,
            'options' => [
                'fosco' => $this->optionFor($company, $finish, 'Fosco', 1),
                'brilhante' => $this->optionFor($company, $finish, 'Brilhante', 2),
                'couche' => $this->optionFor($company, $paper, 'Couché', 1),
                'sulfite' => $this->optionFor($company, $paper, 'Sulfite', 2),
                'reciclado' => $this->optionFor($company, $paper, 'Reciclado', 3),
            ],
        ];
    }

    private function attributeFor(
        Company $company,
        CatalogItem $item,
        string $name,
        string $valueType,
        int $position,
        bool $isRequired = false
    ): CatalogItemAttribute {
        return CatalogItemAttribute::create([
            'company_id' => $company->id,
            'catalog_item_id' => $item->id,
            'name' => $name,
            'is_required' => $isRequired,
            'value_type' => $valueType,
            'position' => $position,
        ]);
    }

    private function optionFor(
        Company $company,
        CatalogItemAttribute $attribute,
        string $value,
        int $position
    ): CatalogAttributeOption {
        return CatalogAttributeOption::create([
            'company_id' => $company->id,
            'catalog_item_attribute_id' => $attribute->id,
            'value' => $value,
            'position' => $position,
        ]);
    }

    /**
     * Contexto de avaliação vindo da **configuração real** do item, criada pelo
     * serviço oficial (`ItemConfigurationService::create`, com a versão ativa
     * pinada no servidor).
     *
     * Nada aqui é montado à mão: as escolhas passam pela validação de tipo e de
     * pertencimento do serviço e as medidas pela validação de escala, então
     * `contextFromConfiguration()` é exercitado no formato que o produto grava.
     *
     * @param  array<string, array<string, mixed>>  $choices  nome do atributo => coluna de valor
     * @return array<string, mixed> contexto de {@see CostRuleConditionEvaluator::matches()}
     */
    private function configurationContext(
        array $context,
        array $attributes,
        array $choices,
        ?string $width = null,
        ?string $height = null
    ): array {
        $payload = [];

        foreach ($choices as $name => $values) {
            $payload[] = array_merge(
                ['catalog_item_attribute_id' => (int) $attributes[$name]->id],
                $values
            );
        }

        $configuration = $this->configurations()->create(
            (int) $context['company']->id,
            [
                'catalog_item_id' => (int) $context['item']->id,
                'width_m' => $width,
                'height_m' => $height,
                'choices' => $payload,
            ],
            (int) User::query()->where('company_id', $context['company']->id)->value('id'),
            Request::create('/api/v1/commercial/item-configurations', 'POST', [], [], [], ['HTTP_ACCEPT' => 'application/json'])
        );

        return CostRuleConditionEvaluator::contextFromConfiguration($configuration);
    }

    /**
     * O validador recusou o payload com o código, o campo e o HTTP esperados?
     *
     * @param  array<string, mixed>  $payload
     */
    private function assertRejected(array $payload, string $code, string $field): void
    {
        try {
            $this->validator()->validate($payload);
            $this->fail(sprintf('O payload deveria ser recusado com %s em "%s".', $code, $field));
        } catch (ItemConfigurationException $exception) {
            $this->assertSame($code, $exception->itemCostCode());
            $this->assertSame($field, $exception->field());
            $this->assertSame(ItemCostCodes::HTTP_UNPROCESSABLE, $exception->status);
        }
    }

    /**
     * O validador recusou o payload na **camada 1** (sem `code`)?
     *
     * É o envelope de forma (`ValidationException`): `message` + `errors.<campo>`,
     * o mesmo das recusas do `StoreItemCostRuleRequest`.
     *
     * @param  array<string, mixed>  $payload
     */
    private function assertValidationMessage(array $payload, string $field, string $message): void
    {
        try {
            $this->validator()->validate($payload);
            $this->fail(sprintf('O payload deveria ser recusado em "%s" com "%s".', $field, $message));
        } catch (ValidationException $exception) {
            $this->assertSame([$message], $exception->errors()[$field] ?? []);
            $this->assertSame($message, $exception->getMessage());
            $this->assertSame(ItemCostCodes::HTTP_UNPROCESSABLE, $exception->status);
        }
    }

    private function validator(): CostRuleValidator
    {
        return $this->app->make(CostRuleValidator::class);
    }

    private function sheetService(): TechnicalSheetService
    {
        return $this->app->make(TechnicalSheetService::class);
    }

    private function costService(): TechnicalSheetCostService
    {
        return $this->app->make(TechnicalSheetCostService::class);
    }

    /**
     * Aplicação de regras é de L2 desde a SPEC GRAF-COM-B1-ARQ-FIX-02 §3.2.
     *
     * O método saiu de `TechnicalSheetCostService` para cá — é a mesma
     * matcher/aplicador, agora sem obrigar L3 a importar o Comercial.
     */
    private function assembler(): CompositionAssembler
    {
        return $this->app->make(CompositionAssembler::class);
    }

    private function configurations(): ItemConfigurationService
    {
        return $this->app->make(ItemConfigurationService::class);
    }
}
