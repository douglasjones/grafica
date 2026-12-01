<?php

namespace Tests\Feature;

use App\Modules\Commercial\Models\QuoteItemPriceSnapshot;
use App\Modules\Commercial\Services\QuoteItemPriceSnapshotService;
use App\Modules\Commercial\Support\Pricing\PriceSnapshotRefused;
use App\Modules\Commercial\Support\Pricing\PricingCodes;
use App\Modules\Commercial\Support\Pricing\PricingException;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Tests\Support\BuildsPricingFixtures;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B1-F6-A §9.7 — `quote_item_price_snapshots` (**M9**).
 *
 * O snapshot de preço é **append-only** e registra o que o motor executou: ele
 * não calcula, não escolhe política e não grava preço de custo bloqueado. Como
 * em F6-A não existe rota (`CB1-E12`…`CB1-E16` são F6-B), o serviço é exercitado
 * por unidade — mesmo desenho de `ItemCostSnapshotTest` para o snapshot de custo.
 *
 * Nenhuma expectativa é derivada do código sob teste: os totais vêm do
 * homologado do 04.C1 (`1.238,10` para Q = 1.000) e o markup é entrada do
 * cenário.
 */
class QuoteItemPriceSnapshotTest extends TestCase
{
    use BuildsPricingFixtures;
    use DatabaseTransactions;

    /**
     * O que o motor devolveu é o que a linha guarda — com prova e auditoria.
     */
    public function test_snapshot_grava_exatamente_o_preco_calculado(): void
    {
        $scenario = $this->pricingScenario('PS-01', ['commercialFactor' => '1000']);
        $context = $scenario['context'];
        $companyId = (int) $context['company']->id;
        $userId = (int) $context['user']->id;

        $version = $this->pricingVersion($this->pricingPolicy($context, 'Snapshot'), '20.0000');
        $price = $this->pricingService()->quote($scenario['cost'], $version);

        $snapshot = $this->priceSnapshots()->freeze(
            $companyId,
            (int) $scenario['cost']->id,
            (int) $version->id,
            $userId
        );

        // Origem e rastreabilidade.
        $this->assertSame($companyId, (int) $snapshot->company_id);
        $this->assertSame((int) $scenario['cost']->id, (int) $snapshot->quote_item_cost_snapshot_id);
        $this->assertSame((int) $version->id, (int) $snapshot->pricing_policy_version_id);
        $this->assertSame($userId, (int) $snapshot->created_by);
        $this->assertNull($snapshot->supersedes_id);
        $this->assertNotNull($snapshot->calculated_at);

        // Dinheiro: autoritativo + derivados informativos, iguais ao motor.
        $this->assertSame('1485.72', $snapshot->total_price);
        $this->assertSame('1.485720', $snapshot->unit_price);
        $this->assertSame('1485.720000', $snapshot->commercial_unit_price);
        $this->assertSame($price->totalPrice, (string) $snapshot->total_price);
        $this->assertSame($price->unitPrice, (string) $snapshot->unit_price);
        $this->assertSame($price->commercialUnitPrice, (string) $snapshot->commercial_unit_price);

        // Prova da regra aplicada.
        $this->assertSame('20.0000', $snapshot->markup_percent);
        $this->assertSame('policy_default', $snapshot->markup_source);
        $this->assertSame($price->policyHash, (string) $snapshot->policy_hash);
        $this->assertSame($price->priceHash, (string) $snapshot->price_hash);

        // A linha **não** tem quantidade nem moeda: elas vivem no custo (`FINAL-01`).
        $this->assertFalse(Schema::hasColumn('quote_item_price_snapshots', 'quantity'));
        $this->assertFalse(Schema::hasColumn('quote_item_price_snapshots', 'currency'));
        $this->assertFalse(Schema::hasColumn('quote_item_price_snapshots', 'updated_at'));

        // Auditoria da escrita.
        $this->assertSame(1, DB::table('audit_log')
            ->where('action', QuoteItemPriceSnapshotService::AUDIT_CREATED)
            ->where('entity_id', (int) $snapshot->id)
            ->count());
    }

    /**
     * Custo bloqueado por D-2 **não** vira preço: a falha sobe antes do
     * `INSERT`, com os bloqueios do motor apenas **encaminhados** (§11.5).
     */
    public function test_snapshot_recusa_custo_bloqueado_e_nao_grava(): void
    {
        $context = $this->costContext('PS-02');
        $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');

        // Material sem custo de referência: o motor bloqueia (D-2).
        $context['material']->update(['reference_cost' => '0']);

        $cost = $this->costSnapshots()->snapshot(
            (int) $context['company']->id,
            (int) $configuration->id,
            '1000',
            (int) $context['user']->id
        );

        $this->assertNull($cost->result);

        $version = $this->pricingVersion($this->pricingPolicy($context, 'Bloqueado'), '20.0000');

        try {
            $this->priceSnapshots()->freeze(
                (int) $context['company']->id,
                (int) $cost->id,
                (int) $version->id,
                (int) $context['user']->id
            );

            $this->fail('Custo bloqueado não pode ser precificado.');
        } catch (PricingException $exception) {
            $this->assertSame(PricingCodes::COST_UNAVAILABLE, $exception->pricingCode());
            $this->assertSame(422, $exception->status);

            $errors = $exception->errors();

            $this->assertArrayHasKey('cost_snapshot_id', $errors);
            $this->assertArrayHasKey('calculation_blockers', $errors);
            $this->assertNotSame([], $errors['calculation_blockers']);
        }

        $this->assertSame(0, QuoteItemPriceSnapshot::query()->count());
        $this->assertSame(0, DB::table('audit_log')
            ->where('action', QuoteItemPriceSnapshotService::AUDIT_CREATED)
            ->count());
    }

    /**
     * Sem versão de política não há preço — e nada é gravado.
     */
    public function test_snapshot_recusa_politica_ausente_ou_inexistente(): void
    {
        $scenario = $this->pricingScenario('PS-03');
        $companyId = (int) $scenario['context']['company']->id;
        $userId = (int) $scenario['context']['user']->id;

        try {
            $this->priceSnapshots()->freeze($companyId, (int) $scenario['cost']->id, null, $userId);
            $this->fail('Sem política o snapshot não pode existir.');
        } catch (PricingException $exception) {
            $this->assertSame(PricingCodes::POLICY_MISSING, $exception->pricingCode());
        }

        try {
            $this->priceSnapshots()->freeze($companyId, (int) $scenario['cost']->id, 999999999, $userId);
            $this->fail('Versão inexistente não pode precificar.');
        } catch (PricingException $exception) {
            $this->assertSame(PricingCodes::POLICY_NOT_FOUND, $exception->pricingCode());
        }

        $this->assertSame(0, QuoteItemPriceSnapshot::query()->count());
    }

    /**
     * Correção **encadeia**, não ramifica: cada snapshot de custo é corrigido
     * uma única vez (§6.5) e o anterior nunca é reescrito.
     */
    public function test_correcao_encadeia_e_nao_ramifica(): void
    {
        $scenario = $this->pricingScenario('PS-04');
        $companyId = (int) $scenario['context']['company']->id;
        $userId = (int) $scenario['context']['user']->id;
        $costSnapshotId = (int) $scenario['cost']->id;

        $policy = $this->pricingPolicy($scenario['context'], 'Correção');
        $v1 = $this->pricingVersion($policy, '20.0000');
        $v2 = $this->pricingVersion($policy, '80.0000', [], 2);

        $first = $this->priceSnapshots()->freeze($companyId, $costSnapshotId, (int) $v1->id, $userId);

        $corrected = $this->priceSnapshots()->freeze(
            $companyId,
            $costSnapshotId,
            (int) $v2->id,
            $userId,
            null,
            (int) $first->id
        );

        $this->assertSame((int) $first->id, (int) $corrected->supersedes_id);
        $this->assertNull($first->refresh()->supersedes_id, 'O snapshot corrigido não muda.');
        $this->assertSame('1485.72', (string) $first->total_price);
        $this->assertSame('2228.58', (string) $corrected->total_price);
        $this->assertSame(2, QuoteItemPriceSnapshot::query()->count());

        try {
            $this->priceSnapshots()->freeze(
                $companyId,
                $costSnapshotId,
                (int) $v2->id,
                $userId,
                null,
                (int) $first->id
            );

            $this->fail('Corrigir duas vezes o mesmo preço deveria ser recusado (§6.5).');
        } catch (PriceSnapshotRefused $refused) {
            $this->assertSame(PriceSnapshotRefused::CODE_CHAIN_CLOSED, $refused->pricingSnapshotCode);
            $this->assertSame(409, $refused->status);
        }

        $this->assertSame(2, QuoteItemPriceSnapshot::query()->count());
    }

    /**
     * Preço não atravessa empresa: cadeia alheia é "inexistente" (404) e custo
     * alheio é `cost_unavailable` (422), sem escrita nova.
     */
    public function test_snapshot_nao_atravessa_empresa(): void
    {
        $mine = $this->pricingScenario('PS-05A');
        $theirs = $this->pricingScenario('PS-05B');

        $myCompanyId = (int) $mine['context']['company']->id;
        $theirCompanyId = (int) $theirs['context']['company']->id;
        $myUser = (int) $mine['context']['user']->id;

        $myVersion = $this->pricingVersion($this->pricingPolicy($mine['context'], 'Minha'), '20.0000');
        $theirVersion = $this->pricingVersion($this->pricingPolicy($theirs['context'], 'Alheia'), '20.0000');

        $mineSnapshot = $this->priceSnapshots()->freeze(
            $myCompanyId,
            (int) $mine['cost']->id,
            (int) $myVersion->id,
            $myUser
        );

        // Corrigir o snapshot **deles** apontando o **meu**: 404 (não existe).
        try {
            $this->priceSnapshots()->freeze(
                $theirCompanyId,
                (int) $theirs['cost']->id,
                (int) $theirVersion->id,
                (int) $theirs['context']['user']->id,
                null,
                (int) $mineSnapshot->id
            );

            $this->fail('Cadeia de preço não atravessa empresa.');
        } catch (NotFoundHttpException $exception) {
            $this->assertSame(404, $exception->getStatusCode());
        }

        // Custo **deles** na minha empresa: 422 e zero escrita nova.
        try {
            $this->priceSnapshots()->freeze($myCompanyId, (int) $theirs['cost']->id, (int) $myVersion->id, $myUser);
            $this->fail('Custo de outra empresa não pode ser precificado.');
        } catch (PricingException $exception) {
            $this->assertSame(PricingCodes::COST_UNAVAILABLE, $exception->pricingCode());
        }

        $this->assertSame(1, QuoteItemPriceSnapshot::query()->count());
        $this->assertSame(1, QuoteItemPriceSnapshot::query()->where('company_id', $myCompanyId)->count());
        $this->assertSame(0, QuoteItemPriceSnapshot::query()->where('company_id', $theirCompanyId)->count());
    }
}
