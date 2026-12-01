<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Commercial\Models\CatalogCategory;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Support\Cost\QuoteItemMeasureResolver;
use App\Modules\Materials\Models\Material;
use App\Modules\Materials\Models\MaterialCategory;
use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use App\Modules\ProductiveProcesses\Models\ProductiveProcess;
use App\Modules\ProductiveResources\Models\ProductiveResource;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\Request;
use Tests\Support\BuildsPricingFixtures;
use Tests\TestCase;

/**
 * Pacote 1A (TAREFA 6 §6, cenário 6) — item **por metro quadrado** e item
 * **por metro linear** com custo e hashes **idênticos aos de antes da 1A**.
 *
 * ## A lacuna que este artefato fecha
 *
 * Todos os fixtures do módulo usavam `CatalogItem::UNIT_THOUSAND` e versão com
 * `base_unit = thousand`; nenhum teste exercitava as outras famílias de unidade.
 * A 1A mexeu no caminho da medida — resolução, contexto de condição, consumo por
 * área e snapshot —, então a pergunta honesta é: *um item medido em m² ou em
 * metro linear continua custando o mesmo e produzindo os mesmos hashes?*
 *
 * ## De onde vêm as expectativas
 *
 * De **fora** desta ponta: um `git worktree` em `f1b2680` (último commit antes
 * dos cinco da 1A), banco `scratch` migrado e provisionado com o código daquela
 * ponta, e o **mesmo** fixture (o trait `BuildsItemCostFixtures` é byte a byte
 * igual entre as duas pontas). A sonda rodou nos dois lados; os números abaixo
 * são os que `f1b2680` produziu — total, `unit_cost`, `composition_hash` e
 * `cost_hash` — e a ponta atual reproduziu **exatamente** os mesmos.
 *
 * Medido em `f1b2680` (chapa R$ 85,50/folha, 0,002 folha por unidade base com
 * 10% de perda, recurso R$ 120/h, etapa com 0,5 min por peça, 15 min de
 * preparação e R$ 20,00 por lote):
 *
 * | Item | Q | materials | time | setup | total | unit_cost |
 * |---|---|---|---|---|---|---|
 * | `square_meter` | 2,5 | 0,4703 | 32,5000 | 20,0000 | **52,9702** | 21,188100 |
 * | `linear_meter` | 3,75 | 0,7054 | 33,7500 | 20,0000 | **54,4554** | 14,521433 |
 *
 * ## Por que os insumos têm id fixo
 *
 * `composition_hash` hasheia `material_id`, `productive_resource_id` e
 * `productive_operation_id` (`CompositionHasher::structure()`) e `cost_hash`
 * hasheia o `id` de cada insumo (`money()`). Com id auto-incrementado o hash
 * mediria a **execução** e não o comportamento, e nenhuma comparação entre
 * pontas — nem entre duas execuções da suíte — seria possível. Os ids fixos
 * (987001+ e 987011+, dentro de `DatabaseTransactions`) são o que torna o hash
 * um literal legítimo.
 *
 * ## O que a 1A **não** podia mudar, e aqui não mudou
 *
 * Os quatro hashes e os totais abaixo são idênticos aos de `f1b2680`; e a mesma
 * geometria declarada na **linha** (novidade da 1A) reproduz os mesmos totais e
 * os mesmos hashes do caminho da configuração — a medida é dado de entrada, não
 * um segundo cálculo.
 */
class QuoteItemUnitFamilyCostRegressionTest extends TestCase
{
    use BuildsPricingFixtures;
    use DatabaseTransactions;

    /**
     * `T-UR-01` — item **por metro quadrado** mantém custo e hashes.
     *
     * Item de catálogo `square_meter`, versão com `base_unit = square_meter`
     * (coerente com o vínculo de material, que **não** declara rendimento: folha
     * e metro quadrado têm dimensões diferentes e o rendimento seria recusado com
     * `422`), sem regra de geometria, configuração `1,2000 × 0,8000` e Q = 2,5 m².
     *
     * Totais e hashes de `f1b2680`; a segunda execução declara a mesma geometria
     * na linha e reproduz total, `unit_cost` e os dois hashes, mudando apenas a
     * procedência (`line`).
     */
    public function test_t_ur_01_item_por_metro_quadrado_mantem_custo_e_hashes(): void
    {
        $context = $this->unitFamilyContext('UR-01', 987000);
        $companyId = (int) $context['company']->id;

        $item = $this->unitFamilyItem($context['company'], CatalogItem::UNIT_SQUARE_METER);
        $fixture = $this->unitFamilySheet($context, $item, CatalogItem::UNIT_SQUARE_METER);
        $configuration = $this->unitFamilyConfiguration($context, $item, '1.2', '0.8');

        $snapshot = $this->costSnapshots()->snapshot(
            $companyId,
            (int) $configuration->id,
            '2.5',
            (int) $context['user']->id
        );

        $this->assertSame(CatalogItem::UNIT_SQUARE_METER, (string) $fixture['version']->base_unit);
        $this->assertSame('1000.0000', (string) $fixture['version']->base_quantity);

        // Totais de `f1b2680` — expectativa externa, escrita à mão.
        $this->assertSame('0.4703', $snapshot->result['totals']['materials']);
        $this->assertSame('32.5000', $snapshot->result['totals']['time']);
        $this->assertSame('20.0000', $snapshot->result['totals']['setup']);
        $this->assertSame('0.0000', $snapshot->result['totals']['outsourced']);
        $this->assertSame('52.9702', $snapshot->result['totals']['total']);
        $this->assertSame('21.188100', $snapshot->result['totals']['unit_cost']);
        $this->assertSame('2.5000', (string) $snapshot->quantity);

        // Hashes de `f1b2680` — o que a 1A não podia tocar.
        $this->assertSame(
            '410f8779fb8dc6c13e3a23635eb9f6248c7f1829e51e4f4229dd2f6647a13ece',
            (string) $snapshot->composition_hash
        );
        $this->assertSame(
            '00e2441a61d33898ca9597f8a79498dbbada863ad889d95ddd2cfff7b479cc64',
            (string) $snapshot->cost_hash
        );

        // Medida congelada da configuração, com procedência.
        $this->assertEquals([
            'width_m' => '1.2000',
            'height_m' => '0.8000',
            'area_m2' => '0.9600',
            'source' => QuoteItemMeasureResolver::SOURCE_CONFIGURATION,
        ], $snapshot->measures);

        // A mesma geometria declarada **na linha** (novidade da 1A) não muda
        // número nenhum: totais e hashes idênticos, procedência `line`.
        $declared = $this->costSnapshots()->snapshot(
            $companyId,
            (int) $configuration->id,
            '2.5',
            (int) $context['user']->id,
            null,
            null,
            '1.2000',
            '0.8000'
        );

        $this->assertSame(QuoteItemMeasureResolver::SOURCE_LINE, $declared->measures['source']);
        $this->assertEquals($snapshot->result['totals'], $declared->result['totals']);
        $this->assertSame($snapshot->composition_hash, $declared->composition_hash);
        $this->assertSame($snapshot->cost_hash, $declared->cost_hash);
        $this->assertNotSame((int) $snapshot->id, (int) $declared->id);
    }

    /**
     * `T-UR-02` — item **por metro linear** mantém custo e hashes.
     *
     * Item de catálogo `linear_meter`, versão com `base_unit = linear_meter`, sem
     * regra de geometria, configuração `1,2000 × 0,8000` (a medida existe e
     * ninguém a consome) e Q = 3,75 m.
     *
     * Totais e hashes de `f1b2680`; o motor (L3) devolve os mesmos dois hashes
     * que o snapshot persistiu (§6.3.1), e a execução com a medida declarada na
     * linha reproduz os mesmos números.
     */
    public function test_t_ur_02_item_por_metro_linear_mantem_custo_e_hashes(): void
    {
        $context = $this->unitFamilyContext('UR-02', 987010);
        $companyId = (int) $context['company']->id;

        $item = $this->unitFamilyItem($context['company'], CatalogItem::UNIT_LINEAR_METER);
        $fixture = $this->unitFamilySheet($context, $item, CatalogItem::UNIT_LINEAR_METER);
        $configuration = $this->unitFamilyConfiguration($context, $item, '1.2', '0.8');

        $snapshot = $this->costSnapshots()->snapshot(
            $companyId,
            (int) $configuration->id,
            '3.75',
            (int) $context['user']->id
        );

        $this->assertSame(CatalogItem::UNIT_LINEAR_METER, (string) $fixture['version']->base_unit);

        $this->assertSame('0.7054', $snapshot->result['totals']['materials']);
        $this->assertSame('33.7500', $snapshot->result['totals']['time']);
        $this->assertSame('20.0000', $snapshot->result['totals']['setup']);
        $this->assertSame('54.4554', $snapshot->result['totals']['total']);
        $this->assertSame('14.521433', $snapshot->result['totals']['unit_cost']);
        $this->assertSame('3.7500', (string) $snapshot->quantity);

        $this->assertSame(
            '0ea058c9c7510b34d368a08541037d54d688c2f7c275f68cf59d99cd07569c78',
            (string) $snapshot->composition_hash
        );
        $this->assertSame(
            '38f6abba7ea6fe027a4b5edbd7e8975296cc9564c7112fd44e2cbb16ff8675e3',
            (string) $snapshot->cost_hash
        );

        // O motor é a fonte do hash (§6.3.1): o snapshot só persiste o que L3
        // devolveu.
        $engine = $this->pricingCostEngine()->calculate(
            $companyId,
            (int) $fixture['sheet']->id,
            (int) $fixture['version']->id,
            '3.75'
        );

        $this->assertSame($engine['result']['composition_hash'], (string) $snapshot->composition_hash);
        $this->assertSame($engine['result']['cost_hash'], (string) $snapshot->cost_hash);
        $this->assertSame($engine['result']['totals'], $snapshot->result['totals']);

        $declared = $this->costSnapshots()->snapshot(
            $companyId,
            (int) $configuration->id,
            '3.75',
            (int) $context['user']->id,
            null,
            null,
            '1.2000',
            '0.8000'
        );

        $this->assertSame(QuoteItemMeasureResolver::SOURCE_LINE, $declared->measures['source']);
        $this->assertEquals($snapshot->result['totals'], $declared->result['totals']);
        $this->assertSame($snapshot->composition_hash, $declared->composition_hash);
        $this->assertSame($snapshot->cost_hash, $declared->cost_hash);
    }

    // ---------------------------------------------------------------------
    // Fixtures do cenário
    // ---------------------------------------------------------------------

    /**
     * Contexto padrão do custo (`costContext`) com os três insumos que entram nos
     * hashes recriados com **id fixo** — ver o docblock da classe.
     *
     * `$base` é a âncora do bloco: operação `+1`, material `+2`, material
     * alternativo `+3`, recurso `+4`. Cada caso usa uma âncora diferente para não
     * colidir consigo mesmo.
     *
     * @return array<string, mixed>
     */
    private function unitFamilyContext(string $label, int $base): array
    {
        $context = $this->costContext($label);

        $context['operation'] = $this->unitFamilyOperation($context['company'], $base + 1);
        $context['resource'] = $this->unitFamilyResource($context['company'], $base + 4, 'FIX-REC-' . $label, '120');
        $context['material'] = $this->unitFamilyMaterial($context['company'], $base + 2, 'FIX-MAT-' . $label, '85.5');
        $context['materialAlt'] = $this->unitFamilyMaterial($context['company'], $base + 3, 'FIX-ALT-' . $label, '100');

        return $context;
    }

    /**
     * Item do catálogo na **família de unidade** do cenário.
     *
     * `costContext()` cria o item em `thousand`; ele continua existindo e sem uso,
     * porque o que se mede aqui é a família nova.
     */
    private function unitFamilyItem(Company $company, string $unit): CatalogItem
    {
        $category = CatalogCategory::create([
            'company_id' => $company->id,
            'name' => 'Categoria ' . $unit . ' ' . uniqid(),
            'description' => 'Categoria do cenário de família de unidade (Pacote 1A).',
            'status' => CatalogCategory::STATUS_ACTIVE,
        ]);

        return CatalogItem::create([
            'company_id' => $company->id,
            'catalog_category_id' => $category->id,
            'code' => 'ITEM-' . uniqid(),
            'name' => 'Placa ' . $unit . ' ' . uniqid(),
            'description' => 'Item do cenário de família de unidade (Pacote 1A).',
            'modality' => CatalogItem::MODALITY_CUSTOMIZABLE,
            'unit' => $unit,
            'status' => CatalogItem::STATUS_ACTIVE,
        ]);
    }

    /** Operação com id fixo — o `productive_operation_id` entra no hash. */
    private function unitFamilyOperation(Company $company, int $id): ProductiveOperation
    {
        $process = ProductiveProcess::create([
            'company_id' => $company->id,
            'code' => 'PROC-' . uniqid(),
            'name' => 'Processo do cenário de família de unidade',
            'description' => 'Processo do cenário de família de unidade (Pacote 1A).',
            'sequence' => 1,
            'status' => ProductiveProcess::STATUS_ACTIVE,
        ]);

        $operation = new ProductiveOperation();
        $operation->forceFill([
            'id' => $id,
            'company_id' => $company->id,
            'productive_process_id' => $process->id,
            'code' => 'OP-' . uniqid(),
            'name' => 'Impressão do cenário de família de unidade',
            'description' => 'Operação do cenário de família de unidade (Pacote 1A).',
            'sequence' => 1,
            'setup_time_minutes' => 10,
            'run_time_minutes' => 1.5,
            'status' => ProductiveOperation::STATUS_ACTIVE,
        ])->save();

        return $operation->refresh();
    }

    /** Recurso com id fixo — entra no hash de estrutura e no de dinheiro. */
    private function unitFamilyResource(Company $company, int $id, string $code, string $hourlyCost): ProductiveResource
    {
        $resource = new ProductiveResource();
        $resource->forceFill([
            'id' => $id,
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
            'fixed_setup_cost' => '50',
            'cost_updated_at' => '2026-10-01',
            'status' => ProductiveResource::STATUS_ACTIVE,
        ])->save();

        return $resource->refresh();
    }

    /** Material com id fixo — entra no hash de estrutura e no de dinheiro. */
    private function unitFamilyMaterial(Company $company, int $id, string $code, string $referenceCost): Material
    {
        $category = MaterialCategory::query()->firstOrCreate(
            ['company_id' => $company->id, 'name' => 'Categoria de custo'],
            ['status' => MaterialCategory::STATUS_ACTIVE]
        );

        $material = new Material();
        $material->forceFill([
            'id' => $id,
            'company_id' => $company->id,
            'material_category_id' => $category->id,
            'code' => $code,
            'name' => 'Chapa ' . $code,
            'unit' => Material::UNIT_SHEET,
            'type' => Material::TYPE_PAPER,
            'reference_cost' => $referenceCost,
            'cost_updated_at' => '2026-10-01',
            'status' => Material::STATUS_ACTIVE,
        ])->save();

        return $material->refresh();
    }

    /**
     * Ficha com versão **ativa** na família de unidade do cenário.
     *
     * Mesmo caminho de `BuildsItemCostFixtures::costSheet()` (serviço oficial,
     * ativação por `update` com os *guards* coerentes) com duas diferenças
     * deliberadas:
     *
     * - `base_unit` é a família do item (o cenário não usa `thousand`);
     * - o vínculo de material **não** declara rendimento (`base_unit_factor`),
     *   porque folha e metro têm dimensões diferentes e o serviço recusa o fator
     *   com `422` (`TechnicalSheetService::syncStageMaterials`). O consumo
     *   continua sendo por unidade base, como no homologado do 04.C1.
     *
     * @return array{sheet: mixed, version: TechnicalSheetVersion}
     */
    private function unitFamilySheet(array $context, CatalogItem $item, string $baseUnit): array
    {
        $stage = $this->costStageSpec($context);

        $stage['materials'] = [
            $this->costMaterialLinkSpec((int) $context['material']->id, ['base_unit_factor' => null]),
        ];

        $sheet = $this->costSheetService()->create(
            (int) $context['company']->id,
            [
                'catalog_item_id' => (int) $item->id,
                'code' => 'FT-' . uniqid(),
                'name' => 'Ficha técnica ' . uniqid(),
                'notes' => 'Cenário de família de unidade (Pacote 1A).',
                'version' => [
                    'base_quantity' => 1000,
                    'base_unit' => $baseUnit,
                    'effective_from' => '2026-11-09',
                    'notes' => 'Versão do cenário de família de unidade.',
                    'variables' => [],
                    'stages' => [$stage],
                ],
            ],
            (int) $context['user']->id,
            Request::create('/api/v1/technical-sheets', 'POST')
        );

        $version = TechnicalSheetVersion::query()
            ->where('technical_sheet_id', $sheet->id)
            ->orderBy('version')
            ->firstOrFail();

        TechnicalSheetVersion::query()->where('id', $version->id)->update([
            'status' => TechnicalSheetVersion::STATUS_ACTIVE,
            'active_guard' => 1,
            'draft_guard' => null,
            'activated_at' => now(),
            'activated_by' => (int) $context['user']->id,
        ]);

        return ['sheet' => $sheet, 'version' => $version->refresh()];
    }

    /** Configuração pinada na versão ativa, pelo caminho oficial. */
    private function unitFamilyConfiguration(
        array $context,
        CatalogItem $item,
        ?string $width,
        ?string $height
    ): QuoteItemConfiguration {
        return $this->costConfigurations()->create(
            (int) $context['company']->id,
            [
                'catalog_item_id' => (int) $item->id,
                'width_m' => $width,
                'height_m' => $height,
                'choices' => [],
            ],
            (int) $context['user']->id,
            Request::create('/api/v1/commercial/configurations', 'POST', [], [], [], [
                'HTTP_ACCEPT' => 'application/json',
            ])
        );
    }
}
