<?php

namespace Tests\Feature;

use App\Modules\Commercial\Models\QuoteItemCostSnapshot;
use App\Modules\Commercial\Services\QuoteItemCostSnapshotService;
use App\Modules\Commercial\Support\Cost\CostSnapshotRefused;
use App\Modules\Commercial\Support\Cost\QuoteItemMeasureResolver;
use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Services\TechnicalSheetCostService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Tests\Support\BuildsItemCostFixtures;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B1-ARQ-02 §13.5 — `T-SN-01…05` (snapshot e drift).
 *
 * O serviço é exercitado **por unidade**, como §6.1 manda: em B1 o snapshot não
 * tem rota (ele nasce no vínculo configuração → item de orçamento, que é B2).
 * As expectativas de dinheiro e de hash são **externas** ao serviço: os totais
 * vêm do homologado do 04.C1 e os dois hashes são comparados com os que o motor
 * devolve em `GET .../cost` (`TechnicalSheetCostService::calculate()`), que é a
 * fonte única de §6.3.
 *
 * Além dos cinco casos da matriz, dois casos provam invariantes que a F2 deixou
 * escritas como obrigação de F5 (`T-SN-06`/`T-SN-07`): o snapshot **bloqueado**
 * por D-2 grava `result`/`cost_hash`/`calculated_at` nulos juntos (NUL-10) e o
 * snapshot **recusa** versão que deixou de ser ativa (D-5).
 */
class ItemCostSnapshotTest extends TestCase
{
    use BuildsItemCostFixtures;
    use DatabaseTransactions;

    /**
     * `T-SN-01` — o snapshot grava composição + insumos + resultado.
     */
    public function test_t_sn_01_snapshot_freezes_composition_insumos_and_result(): void
    {
        $context = $this->costContext('SN-01');
        $fixture = $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $snapshot = $this->snapshots()->snapshot(
            (int) $context['company']->id,
            (int) $configuration->id,
            '1000',
            (int) $context['user']->id
        );

        // Origem e rastreabilidade (§6.2).
        $this->assertSame((int) $context['company']->id, (int) $snapshot->company_id);
        $this->assertSame((int) $configuration->id, (int) $snapshot->quote_item_configuration_id);
        $this->assertSame((int) $context['item']->id, (int) $snapshot->catalog_item_id);
        $this->assertSame((int) $fixture['sheet']->id, (int) $snapshot->technical_sheet_id);
        $this->assertSame((int) $fixture['version']->id, (int) $snapshot->technical_sheet_version_id);
        $this->assertSame('1000.0000', $snapshot->quantity);
        $this->assertSame((int) $context['user']->id, (int) $snapshot->created_by);
        $this->assertNull($snapshot->supersedes_id);

        // Os dois hashes são os do motor — não há recálculo em L2 (§6.3.1).
        $engine = $this->costService()->calculate(
            (int) $context['company']->id,
            (int) $fixture['sheet']->id,
            (int) $fixture['version']->id,
            '1000'
        );

        $this->assertSame($engine['result']['composition_hash'], $snapshot->composition_hash);
        $this->assertSame($engine['result']['cost_hash'], $snapshot->cost_hash);
        $this->assertMatchesRegularExpression('/^[0-9a-f]{64}$/', (string) $snapshot->composition_hash);
        $this->assertMatchesRegularExpression('/^[0-9a-f]{64}$/', (string) $snapshot->cost_hash);

        // Registro do que a execução usou (§6.2 / D-B1-10 opção a).
        $this->assertSame([], $snapshot->applied_rules);
        $this->assertSame([], $snapshot->substitutions);
        // `measures` ganhou `source` no Pacote 1A (medida da linha > configuração
        // > nenhuma — `QuoteItemMeasureResolver`). `assertEquals` porque o MySQL
        // normaliza a ordem das chaves de coluna JSON.
        $this->assertEquals([
            'width_m' => '0.9000',
            'height_m' => '0.5000',
            'area_m2' => '0.4500',
            'source' => QuoteItemMeasureResolver::SOURCE_CONFIGURATION,
        ], $snapshot->measures);
        $this->assertSame([], $snapshot->blockers);

        /** @var array<int, array<string, mixed>> $insumos */
        $insumos = $snapshot->insumos;

        $this->assertCount(2, $insumos);
        $this->assertSame(['material', 'resource'], array_column($insumos, 'type'));
        $this->assertSame([(int) $context['material']->id, (int) $context['resource']->id], array_column($insumos, 'id'));
        $this->assertSame('85.5000', $insumos[0]['unit_cost']);
        $this->assertSame('120.0000', $insumos[1]['unit_cost']);
        $this->assertSame('MAT-SN-01', $insumos[0]['code']);
        $this->assertSame('sheet', $insumos[0]['unit']);
        $this->assertNull($insumos[1]['unit']);

        // Envelope do motor congelado.
        $this->assertTrue($snapshot->hasResult());
        $this->assertSame('1238.1000', $snapshot->result['totals']['total']);
        $this->assertNotNull($snapshot->calculated_at);
        $this->assertSame(
            $engine['result']['calculated_at'],
            $snapshot->calculated_at->toIso8601String()
        );

        // Auditoria do ato de congelar (§6.5).
        $this->assertSame(1, DB::table('audit_log')
            ->where('action', QuoteItemCostSnapshotService::AUDIT_CREATED)
            ->where('entity_id', (int) $snapshot->id)
            ->count());
    }

    /**
     * `T-SN-02` — o snapshot é **imutável**: sem rota de escrita, sem
     * `updated_at`, sem método de alteração no serviço e correção por novo
     * registro (§6.5).
     *
     * **Atualizado em DEV-07 (R9 §5.8):** até B1 este caso exigia *zero* rotas
     * (`[]`), porque o snapshot não tinha superfície HTTP. `PC-1` aprovou
     * exatamente duas — `POST` para congelar e `GET` para ler —, então a
     * invariante passou a ser **quais** rotas existem, e não que nenhuma
     * exista: nenhum `PUT`/`PATCH`/`DELETE` e nenhuma rota de `drift`. A
     * superfície é travada, campo a campo, em `CostSnapshotHttpTest::T-PC-09` e
     * `T-PC-10`.
     *
     * **Atualizado em DEV-08 (R2 §5.8.1):** `POST /{id}/price` entra na lista
     * porque é **cálculo**, não escrita: `PC-3 = A` — a rota devolve o preço
     * calculado com a versão de política informada e **não** grava nada, nem no
     * snapshot nem em `quote_item_price_snapshots` (provado, com contagem de
     * linhas e de auditoria antes/depois, em `PriceCalculationHttpTest`). O
     * `POST` existe porque a operação recebe corpo, não porque mute o snapshot;
     * a invariante do §6.5 continua sendo a lista **exata** abaixo, sem nenhum
     * método de alteração e sem rota de `drift`.
     */
    public function test_t_sn_02_snapshot_is_append_only(): void
    {
        $routes = [];

        foreach (Route::getRoutes() as $route) {
            if (str_contains($route->uri(), 'snapshot')) {
                $methods = array_values(array_diff($route->methods(), ['HEAD']));
                sort($methods);

                $routes[] = implode('|', $methods) . ' ' . $route->uri();
            }
        }

        sort($routes);

        $this->assertSame([
            'GET api/v1/commercial/cost-snapshots/{id}',
            'POST api/v1/commercial/configurations/{id}/cost-snapshots',
            'POST api/v1/commercial/cost-snapshots/{id}/price',
        ], $routes, 'Snapshot congela (POST), lê (GET) e tem preço calculado (POST /price, que não grava); sem alteração e sem `drift` (§6.5/PC-1/PC-3).');

        $this->assertNull(QuoteItemCostSnapshot::UPDATED_AT, 'Snapshot não tem `updated_at`.');

        foreach (['update', 'delete', 'destroy', 'restore', 'save'] as $mutator) {
            $this->assertFalse(
                method_exists(QuoteItemCostSnapshotService::class, $mutator),
                'O serviço de snapshot não pode expor ' . $mutator . '().'
            );
        }

        $context = $this->costContext('SN-02');
        $fixture = $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $first = $this->snapshots()->snapshot(
            (int) $context['company']->id,
            (int) $configuration->id,
            '1000',
            (int) $context['user']->id
        );

        $second = $this->snapshots()->snapshot(
            (int) $context['company']->id,
            (int) $configuration->id,
            '1000',
            (int) $context['user']->id,
            null,
            (int) $first->id
        );

        // Duas execuções iguais ⇒ dois registros, mesmo hash, primeiro intacto.
        $this->assertSame(2, QuoteItemCostSnapshot::query()->count());
        $this->assertSame($first->composition_hash, $second->composition_hash);
        $this->assertSame($first->cost_hash, $second->cost_hash);
        $this->assertSame($first->created_at?->toIso8601String(), $first->refresh()->created_at?->toIso8601String());
        $this->assertSame((int) $fixture['version']->id, (int) $second->technical_sheet_version_id);
    }

    /**
     * `T-SN-03` — `supersedes_id` encadeia a correção, e a cadeia **não
     * ramifica**: corrigir o mesmo snapshot duas vezes é recusado.
     */
    public function test_t_sn_03_supersedes_chains_the_correction(): void
    {
        $context = $this->costContext('SN-03');
        $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $first = $this->snapshots()->snapshot(
            (int) $context['company']->id,
            (int) $configuration->id,
            '1000',
            (int) $context['user']->id
        );

        $corrected = $this->snapshots()->snapshot(
            (int) $context['company']->id,
            (int) $configuration->id,
            '1000',
            (int) $context['user']->id,
            null,
            (int) $first->id
        );

        $this->assertSame((int) $first->id, (int) $corrected->supersedes_id);
        $this->assertNull($first->refresh()->supersedes_id, 'O snapshot corrigido não muda.');
        $this->assertSame(2, QuoteItemCostSnapshot::query()->count());

        try {
            $this->snapshots()->snapshot(
                (int) $context['company']->id,
                (int) $configuration->id,
                '1000',
                (int) $context['user']->id,
                null,
                (int) $first->id
            );

            $this->fail('Corrigir duas vezes o mesmo snapshot deveria ser recusado (§6.5).');
        } catch (CostSnapshotRefused $refused) {
            $this->assertSame(CostSnapshotRefused::CODE_CHAIN_CLOSED, $refused->costCode);
            $this->assertSame(409, $refused->status);
        }

        $this->assertSame(2, QuoteItemCostSnapshot::query()->count());
    }

    /**
     * `T-SN-04` — o `drift` separa **estrutura** de **dinheiro** (§6.3/§6.4).
     *
     * Reajustar o custo do material não muda a composição (hash de composição
     * igual) mas muda o dinheiro (hash de custo diferente) — é exatamente o caso
     * que `D-B1-06` existe para distinguir. Estrutura alterada (regra de
     * substituição) muda os dois.
     */
    public function test_t_sn_04_drift_detects_cost_change_without_composition_change(): void
    {
        $context = $this->costContext('SN-04');
        $fixture = $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $snapshot = $this->snapshots()->snapshot(
            (int) $context['company']->id,
            (int) $configuration->id,
            '1000',
            (int) $context['user']->id
        );

        $stable = $this->snapshots()->drift(
            (int) $context['company']->id,
            (int) $configuration->id,
            (int) $snapshot->id
        );

        $this->assertFalse($stable['composition_changed']);
        $this->assertFalse($stable['cost_changed']);
        $this->assertSame('0.0000', $stable['delta_total']);
        $this->assertSame($snapshot->composition_hash, $stable['current_composition_hash']);

        // Reajuste de custo: R$ 85,50 → R$ 100,00 na chapa.
        $context['material']->update(['reference_cost' => '100']);

        $repriced = $this->snapshots()->drift(
            (int) $context['company']->id,
            (int) $configuration->id,
            (int) $snapshot->id
        );

        $this->assertFalse($repriced['composition_changed'], 'Estrutura não mudou.');
        $this->assertTrue($repriced['cost_changed'], 'O dinheiro mudou.');
        $this->assertSame($snapshot->composition_hash, $repriced['current_composition_hash']);
        $this->assertNotSame($snapshot->cost_hash, $repriced['current_cost_hash']);
        // Materiais 188,10 → 220,00: R$ 31,90 a mais no total.
        $this->assertSame('31.9000', $repriced['delta_total']);

        // Mudança estrutural: o hash de composição também muda.
        $link = $this->costMaterialLink($fixture['stages'][0]);

        $this->costRule($context, $fixture, [
            'code' => 'SN-04-TROCA',
            'effect_type' => CostRuleVocabulary::EFFECT_REPLACE_MATERIAL,
            'target_material_link_id' => (int) $link->id,
            'value_material_id' => (int) $context['materialAlt']->id,
        ]);

        $structural = $this->snapshots()->drift(
            (int) $context['company']->id,
            (int) $configuration->id,
            (int) $snapshot->id
        );

        $this->assertTrue($structural['composition_changed']);
        $this->assertTrue($structural['cost_changed']);

        // O snapshot original nunca é reescrito (§6.4/§6.5).
        $this->assertSame($snapshot->composition_hash, $snapshot->refresh()->composition_hash);
        $this->assertSame(1, QuoteItemCostSnapshot::query()->count());
    }

    /**
     * `T-SN-05` — o snapshot **não pede preço** (§7.3, DA-03).
     *
     * O envelope congelado tem custo e só custo: nenhuma chave de preço, margem,
     * desconto ou imposto, nem na linha do snapshot.
     */
    public function test_t_sn_05_snapshot_does_not_carry_price(): void
    {
        $context = $this->costContext('SN-05');
        $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $snapshot = $this->snapshots()->snapshot(
            (int) $context['company']->id,
            (int) $configuration->id,
            '1000',
            (int) $context['user']->id
        );

        /** @var array<string, mixed> $result */
        $result = (array) $snapshot->result;

        foreach ([
            'technical_sheet_id',
            'technical_sheet_version_id',
            'status',
            'base_quantity',
            'base_unit',
            'quantity',
            'setup_batches',
            'totals',
            'stages',
            'calculated_at',
            'composition_hash',
            'cost_hash',
            'applied_rules',
            'rule_substitutions',
        ] as $key) {
            $this->assertArrayHasKey($key, $result);
        }

        $this->assertSame([
            'materials',
            'time',
            'setup',
            'setup_stage',
            'setup_resource',
            'outsourced',
            'total',
            'unit_cost',
        ], array_keys($result['totals']));

        $forbidden = '/price|preco|preço|margin|margem|discount|desconto|tax|imposto/';

        foreach (array_keys($result) as $key) {
            $this->assertSame(0, preg_match($forbidden, (string) $key), 'Chave de venda no snapshot: ' . $key);
        }

        foreach (array_keys($snapshot->getAttributes()) as $column) {
            $this->assertSame(0, preg_match($forbidden, (string) $column), 'Coluna de preço no snapshot: ' . $column);
        }
    }

    /**
     * `T-SN-06` — snapshot **bloqueado** por D-2 (NUL-10, obrigação de F5).
     *
     * Material com custo zero: a composição existe (e é hasheada), mas `result`,
     * `cost_hash` e `calculated_at` são nulos **em conjunto** e o bloqueio fica
     * registrado — um orçamento bloqueado também precisa de histórico.
     */
    public function test_t_sn_06_blocked_snapshot_records_null_cost_and_result(): void
    {
        $context = $this->costContext('SN-06');
        $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $context['material']->update(['reference_cost' => '0']);

        $snapshot = $this->snapshots()->snapshot(
            (int) $context['company']->id,
            (int) $configuration->id,
            '1000',
            (int) $context['user']->id
        );

        $this->assertMatchesRegularExpression('/^[0-9a-f]{64}$/', (string) $snapshot->composition_hash);
        $this->assertNull($snapshot->cost_hash);
        $this->assertNull($snapshot->result);
        $this->assertNull($snapshot->calculated_at);
        $this->assertFalse($snapshot->hasResult());
        $this->assertSame(['material.zero_cost'], array_column((array) $snapshot->blockers, 'code'));

        // Os insumos continuam congelados: é o que permite auditar o bloqueio.
        $this->assertSame('0.0000', ((array) $snapshot->insumos)[0]['unit_cost']);
    }

    /**
     * `T-SN-07` — versão que deixou de ser ativa **não** gera snapshot (D-5).
     *
     * Sem composição não há estrutura para hashear nem insumos para congelar, e
     * `composition_hash` é NOT NULL (§9.5). A recusa reusa o código herdado
     * `version.not_active` (§11.2) — nenhuma superfície de erro nova.
     */
    public function test_t_sn_07_snapshot_refuses_version_that_is_no_longer_active(): void
    {
        $context = $this->costContext('SN-07');
        $fixture = $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        TechnicalSheetVersion::query()->where('id', (int) $fixture['version']->id)->update([
            'status' => TechnicalSheetVersion::STATUS_INACTIVE,
            'active_guard' => null,
            'draft_guard' => null,
            'inactivated_at' => now(),
        ]);

        try {
            $this->snapshots()->snapshot(
                (int) $context['company']->id,
                (int) $configuration->id,
                '1000',
                (int) $context['user']->id
            );

            $this->fail('Versão inativa não pode ser congelada (D-5).');
        } catch (CostSnapshotRefused $refused) {
            $this->assertSame(TechnicalSheetCostService::CODE_VERSION_NOT_ACTIVE, $refused->costCode);
            $this->assertSame(409, $refused->status);
            $this->assertSame(
                [TechnicalSheetCostService::CODE_VERSION_NOT_ACTIVE],
                array_column($refused->blockers, 'code')
            );
        }

        $this->assertSame(0, QuoteItemCostSnapshot::query()->count());
    }

    /**
     * `T-SN-08` — o snapshot registra o **conjunto de regras aplicado**
     * (`D-B1-10`, opção **a**: cópia do conjunto + hash derivado).
     *
     * O registro é o que a F4 produziu (`rule_id`, `code`, `name`, `effect_type`,
     * `precedence`, `destructive`), a substituição leva o `rule_id` de §6.2 e o
     * hash do conjunto (`ruleSetHash()`) é determinístico e recomputável — sem
     * coluna nova, sem tabela de versão de regras.
     */
    public function test_t_sn_08_snapshot_records_the_applied_rule_set(): void
    {
        $context = $this->costContext('SN-08');
        $fixture = $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        $link = $this->costMaterialLink($fixture['stages'][0]);

        $rule = $this->costRule($context, $fixture, [
            'code' => 'SN-08-TROCA',
            'name' => 'Chapa especial',
            'precedence' => 3,
            'effect_type' => CostRuleVocabulary::EFFECT_REPLACE_MATERIAL,
            'target_material_link_id' => (int) $link->id,
            'value_material_id' => (int) $context['materialAlt']->id,
        ]);

        $snapshot = $this->snapshots()->snapshot(
            (int) $context['company']->id,
            (int) $configuration->id,
            '1000',
            (int) $context['user']->id
        );

        /** @var array<int, array<string, mixed>> $applied */
        $applied = (array) $snapshot->applied_rules;

        $this->assertCount(1, $applied);
        $this->assertSame('SN-08-TROCA', $applied[0]['code']);
        $this->assertSame('Chapa especial', $applied[0]['name']);
        $this->assertSame(3, $applied[0]['precedence']);
        $this->assertSame(CostRuleVocabulary::EFFECT_REPLACE_MATERIAL, $applied[0]['effect_type']);
        $this->assertSame((int) $rule->id, $applied[0]['rule_id']);
        $this->assertFalse($applied[0]['destructive']);

        /** @var array<int, array<string, mixed>> $substitutions */
        $substitutions = (array) $snapshot->substitutions;

        $this->assertCount(1, $substitutions);
        $this->assertSame((int) $rule->id, $substitutions[0]['rule_id']);
        $this->assertSame((int) $context['material']->id, $substitutions[0]['from_material_id']);
        $this->assertSame((int) $context['materialAlt']->id, $substitutions[0]['to_material_id']);

        // Hash do conjunto: 64 hex, estável entre leituras e diferente sem regra.
        $ruleSetHash = $this->snapshots()->ruleSetHash($snapshot);

        $this->assertMatchesRegularExpression('/^[0-9a-f]{64}$/', $ruleSetHash);
        $this->assertSame($ruleSetHash, $this->snapshots()->ruleSetHash($snapshot->refresh()));

        $plainContext = $this->costContext('SN-08-PLAIN');
        $this->costSheet($plainContext);

        $plain = $this->snapshots()->snapshot(
            (int) $plainContext['company']->id,
            (int) $this->costConfiguration($plainContext)->id,
            '1000'
        );

        $this->assertNotSame($ruleSetHash, $this->snapshots()->ruleSetHash($plain));
    }

    private function snapshots(): QuoteItemCostSnapshotService
    {
        return $this->app->make(QuoteItemCostSnapshotService::class);
    }

    private function costService(): TechnicalSheetCostService
    {
        return $this->app->make(TechnicalSheetCostService::class);
    }
}
