<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Commercial\Models\CatalogAttributeOption;
use App\Modules\Commercial\Models\CatalogCategory;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\CatalogItemAttribute;
use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Models\QuoteItemCostSnapshot;
use App\Modules\Commercial\Services\CompositionAssembler;
use App\Modules\Commercial\Services\ItemConfigurationService;
use App\Modules\Commercial\Services\QuoteItemCostSnapshotService;
use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\Commercial\Support\ItemConfigurationException;
use App\Modules\Commercial\Support\ItemCostCodes;
use App\Modules\TechnicalSheets\Models\TechnicalSheet;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Tests\Support\BuildsItemCostFixtures;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B1-F5-FIX-01 — `T-FX-01…04`.
 *
 * Duas pendências da F5 fechadas no mesmo artefato, cada uma com o seu par de
 * casos (registro × revalidação):
 *
 * **`F5-P07` / `DD-02`** (§6.2/§6.5, `D-B1-10`) — o snapshot registrava a regra
 * e os parâmetros **declarados**, mas não o que a avaliação **usou**: o conjunto
 * de apoio de `attribute_option_in` (`item_cost_effect_rule_options`, tabela
 * filha mutável) e o valor que a configuração forneceu. `T-FX-01` prova o
 * registro; `T-FX-02` prova que ele é **cópia congelada** — apagar as opções e
 * desativar a regra depois não muda um byte do que o orçamento já emitiu, e a
 * execução de hoje passa a divergir (que é o que `T-SN-03` exige).
 *
 * **`F5-P04`** (§5.4/§6.2) — a configuração guarda **ids** e
 * `technical_sheets.catalog_item_id` é mutável: a versão pinada pode deixar de
 * pertencer ao item configurado. `T-FX-03` (ficha reapontada) e `T-FX-04`
 * (versão de outra empresa) provam que `preview` e `snapshot` recusam **antes**
 * de projetar/congelar, com o **mesmo** `404` de `findVersion()` — nenhum código
 * de erro novo (§11.1) e nada gravado na recusa.
 *
 * Nada é montado à mão no caminho de produto: ficha e versão por
 * `TechnicalSheetService::create`, configuração por
 * `ItemConfigurationService::create` (que pina a versão ativa e valida as
 * escolhas) e snapshot pelo serviço oficial. As três adulterações
 * (`options`, `catalog_item_id` da ficha, `technical_sheet_version_id` da
 * configuração) são escritas diretas de propósito: são o estado corrompido que o
 * produto precisa recusar, e não há porta de escrita que as permita.
 */
class ItemCostTraceIntegrityTest extends TestCase
{
    use BuildsItemCostFixtures;
    use DatabaseTransactions;

    /**
     * `T-FX-01` — `applied_rules` registra a condição **avaliada** (`DD-02`).
     *
     * Duas regras ativas no mesmo snapshot, com as duas formas possíveis:
     *
     * | Regra | Condição | `condition_option_ids` | `condition_observed` |
     * | --- | --- | --- | --- |
     * | tempo de execução | `attribute_option_in` | as 3 opções do conjunto | a opção escolhida |
     * | tempo de preparação | `always` | `[]` | `null` |
     *
     * O `[]` × `null` é a distinção que o histórico precisa: "a condição não
     * tinha conjunto de apoio" não é "a condição não compara nada".
     */
    public function test_t_fx_01_applied_rule_records_the_evaluated_condition(): void
    {
        $context = $this->costContext('FX-01');
        $fixture = $this->costSheet($context);
        $attributes = $this->sheetAttributes($context);

        // A escolha do cliente é a **segunda** opção do conjunto: um registro que
        // trouxesse só a primeira não explicaria a aplicação.
        $configuration = $this->configurationWithChoice(
            $context,
            (int) $attributes['finish']->id,
            (int) $attributes['options']['brilhante']->id
        );

        $optionIn = $this->costRule($context, $fixture, [
            'code' => 'FX-01-IN',
            'precedence' => 2,
            'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN,
            'catalog_item_attribute_id' => (int) $attributes['finish']->id,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => (int) $fixture['stages'][0]->id,
            'value_minutes' => '1',
        ]);

        foreach (['fosco', 'brilhante', 'reciclado'] as $key) {
            $optionIn->options()->create([
                'company_id' => (int) $context['company']->id,
                'item_cost_effect_rule_id' => (int) $optionIn->id,
                'catalog_attribute_option_id' => (int) $attributes['options'][$key]->id,
            ]);
        }

        $this->costRule($context, $fixture, [
            'code' => 'FX-01-SEMPRE',
            'precedence' => 3,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_SETUP_TIME,
            'target_stage_id' => (int) $fixture['stages'][0]->id,
            'value_minutes' => '30',
        ]);

        $snapshot = $this->snapshots()->snapshot(
            (int) $context['company']->id,
            (int) $configuration->id,
            '1000',
            (int) $context['user']->id
        );

        /** @var array<int, array<string, mixed>> $applied */
        $applied = (array) $snapshot->applied_rules;

        $this->assertCount(2, $applied);

        // Fase 4 (tempo de execução) antes da fase 5 (tempo de preparação).
        $this->assertSame('FX-01-IN', $applied[0]['code']);
        $this->assertSame(CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN, $applied[0]['condition_type']);
        $this->assertSame((int) $attributes['finish']->id, $applied[0]['catalog_item_attribute_id']);

        $expected = [
            (int) $attributes['options']['fosco']->id,
            (int) $attributes['options']['brilhante']->id,
            (int) $attributes['options']['reciclado']->id,
        ];
        sort($expected);

        // O conjunto é o que a avaliação usou, normalizado em ordem crescente.
        $this->assertSame($expected, $applied[0]['condition_option_ids']);

        // E o valor comparado é o da **configuração**, não o da regra.
        $this->assertSame(
            (int) $attributes['options']['brilhante']->id,
            $applied[0]['condition_observed']['option_id']
        );
        $this->assertNull($applied[0]['condition_observed']['value_number']);
        $this->assertNull($applied[0]['condition_observed']['value_boolean']);
        $this->assertNull($applied[0]['condition_observed']['measure_value']);

        // `always`: nada foi comparado — `[]` no conjunto, `null` no observado.
        $this->assertSame('FX-01-SEMPRE', $applied[1]['code']);
        $this->assertSame(CostRuleVocabulary::CONDITION_ALWAYS, $applied[1]['condition_type']);
        $this->assertSame([], $applied[1]['condition_option_ids']);
        $this->assertNull($applied[1]['condition_observed']);

        // As duas regras mudaram a composição: o dinheiro sai do homologado base.
        $this->assertTrue($snapshot->hasResult());
        $this->assertNotSame('1238.1000', ((array) $snapshot->result)['totals']['total']);
    }

    /**
     * `T-FX-02` — o registro é **cópia congelada**, não reconsulta (`DD-02`).
     *
     * O cenário que `D-B1-10` existe para cobrir: o orçamento foi emitido com a
     * regra valendo, e depois o administrador **edita a regra** — apaga as opções
     * de apoio e desativa a regra. O que já saiu não muda; o que se calcula hoje
     * muda. Se o registro fosse derivado da regra na leitura, o histórico do
     * orçamento reescreveria a próprio passado.
     */
    public function test_t_fx_02_frozen_snapshot_does_not_follow_later_rule_edits(): void
    {
        $context = $this->costContext('FX-02');
        $fixture = $this->costSheet($context);
        $attributes = $this->sheetAttributes($context);

        $configuration = $this->configurationWithChoice(
            $context,
            (int) $attributes['finish']->id,
            (int) $attributes['options']['fosco']->id
        );

        $rule = $this->costRule($context, $fixture, [
            'code' => 'FX-02-IN',
            'precedence' => 2,
            'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IN,
            'catalog_item_attribute_id' => (int) $attributes['finish']->id,
            'effect_type' => CostRuleVocabulary::EFFECT_SET_RUN_TIME,
            'target_stage_id' => (int) $fixture['stages'][0]->id,
            'value_minutes' => '1',
        ]);

        foreach (['fosco', 'brilhante'] as $key) {
            $rule->options()->create([
                'company_id' => (int) $context['company']->id,
                'item_cost_effect_rule_id' => (int) $rule->id,
                'catalog_attribute_option_id' => (int) $attributes['options'][$key]->id,
            ]);
        }

        $snapshot = $this->snapshots()->snapshot(
            (int) $context['company']->id,
            (int) $configuration->id,
            '1000',
            (int) $context['user']->id
        );

        // A referência é lida **do banco**, não do objeto recém-gravado: o MySQL
        // normaliza a ordem das chaves do JSON na gravação, então comparar o array
        // montado em memória com o que a coluna devolve compararia formatos, não
        // conteúdo — e o defeito que este teste persegue é de conteúdo.
        $snapshot->refresh();

        $frozen = (array) $snapshot->applied_rules;
        $frozenHash = $this->snapshots()->ruleSetHash($snapshot);

        // No congelamento a regra valia: 2 opções no conjunto, `fosco` observado.
        /** @var array<int, array<string, mixed>> $before */
        $before = $frozen;

        $this->assertCount(1, $before);
        $this->assertCount(2, $before[0]['condition_option_ids']);

        // Edições posteriores na regra (o passado do orçamento não pode segui-las).
        $rule->options()->delete();
        $rule->update(['is_active' => false]);

        $this->assertSame(0, $rule->options()->count(), 'As opções de apoio foram mesmo apagadas.');

        $snapshot->refresh();

        // Intacto: conteúdo e hash derivado são os de antes da edição da regra.
        $this->assertSame($frozen, (array) $snapshot->applied_rules);
        $this->assertSame($frozenHash, $this->snapshots()->ruleSetHash($snapshot));

        // E o conjunto congelado continua nomeando as opções que já não existem.
        /** @var array<int, array<string, mixed>> $after */
        $after = (array) $snapshot->applied_rules;

        $this->assertSame($before[0]['condition_option_ids'], $after[0]['condition_option_ids']);
        $this->assertSame(
            (int) $attributes['options']['fosco']->id,
            $after[0]['condition_observed']['option_id']
        );

        // A execução de hoje divergiu: sem regra ativa, volta ao homologado do 04.C1.
        $now = $this->assembler()->preview(
            (int) $context['company']->id,
            $configuration,
            '1000'
        );

        $this->assertSame([], $now['result']['applied_rules']);
        $this->assertSame([], $now['composition']['applied_rules']);
        $this->assertSame('1238.1000', $now['result']['totals']['total']);
    }

    /**
     * `T-FX-03` — ficha **reapontada** para outro item: pin recusado (`F5-P04`).
     *
     * `technical_sheets.catalog_item_id` é mutável e a configuração guarda apenas
     * ids. Depois do repontamento, `preview` e `snapshot` custariam o produto
     * errado sem erro nenhum — a configuração continuaria "válida" e o pipeline
     * usaria calmamente o item A com a estrutura do item B.
     *
     * A prova vem com controle positivo antes e "nada gravado" depois: a recusa
     * acontece **antes** de projetar e de congelar.
     */
    public function test_t_fx_03_pinned_version_that_left_the_item_is_refused(): void
    {
        $context = $this->costContext('FX-03');
        $fixture = $this->costSheet($context);
        $configuration = $this->costConfiguration($context, '0.9000', '0.5000');
        $otherItem = $this->otherItem($context['company']);

        $before = $this->assembler()->preview(
            (int) $context['company']->id,
            $configuration,
            '1000'
        );

        $this->assertTrue($before['ready']);
        $this->assertSame('1238.1000', $before['result']['totals']['total']);
        $this->assertSame((int) $fixture['sheet']->id, $before['composition']['technical_sheet_id']);
        $this->assertSame(
            (int) $context['item']->id,
            (int) TechnicalSheet::query()->whereKey($fixture['sheet']->id)->value('catalog_item_id')
        );

        // O que o produto não faz sozinho e o defeito presumia: a ficha passa a
        // pertencer a outro item, sem a configuração saber.
        $fixture['sheet']->update(['catalog_item_id' => (int) $otherItem->id]);

        $this->assertNotSame(
            (int) $configuration->catalog_item_id,
            (int) TechnicalSheet::query()->whereKey($fixture['sheet']->id)->value('catalog_item_id')
        );

        $this->assertPinRefused(
            fn () => $this->assembler()->preview(
                (int) $context['company']->id,
                $configuration,
                '1000'
            ),
            'preview'
        );

        $this->assertPinRefused(
            fn () => $this->snapshots()->snapshot(
                (int) $context['company']->id,
                (int) $configuration->id,
                '1000',
                (int) $context['user']->id
            ),
            'snapshot'
        );

        $this->assertSame(
            0,
            QuoteItemCostSnapshot::query()
                ->where('quote_item_configuration_id', (int) $configuration->id)
                ->count(),
            'A recusa não pode deixar snapshot para trás.'
        );
    }

    /**
     * `T-FX-04` — versão pinada de **outra empresa**: `404`, nunca custo (§8.6).
     *
     * Duas empresas completas (cada uma com a própria ficha, versão e
     * configuração). A corrupção é uma única coluna: a configuração de A passa a
     * apontar para a versão de B. Três recusas são provadas — `preview` e
     * `snapshot` de A pela empresa A (`404` de `findVersion()`) e a leitura da
     * configuração de A pela empresa B (`configuration.not_found`) — mais o
     * controle de que a configuração **legítima** de B segue congelando.
     */
    public function test_t_fx_04_pinned_version_of_another_company_is_refused(): void
    {
        $a = $this->costContext('FX-04-A');
        $fixtureA = $this->costSheet($a);
        $configA = $this->costConfiguration($a, '0.9000', '0.5000');

        $b = $this->costContext('FX-04-B');
        $fixtureB = $this->costSheet($b);
        $configB = $this->costConfiguration($b, '0.9000', '0.5000');

        // Contexto válido de A, antes da corrupção (controle positivo).
        $beforeA = $this->assembler()->preview((int) $a['company']->id, $configA, '1000');

        $this->assertTrue($beforeA['ready']);
        $this->assertSame('1238.1000', $beforeA['result']['totals']['total']);
        $this->assertSame(
            (int) $fixtureA['version']->id,
            $beforeA['composition']['technical_sheet_version_id']
        );

        // A passa a apontar para a versão da empresa B.
        $configA->update(['technical_sheet_version_id' => (int) $fixtureB['version']->id]);
        $configA->refresh();

        $this->assertSame((int) $fixtureB['version']->id, (int) $configA->technical_sheet_version_id);

        $this->assertPinRefused(
            fn () => $this->assembler()->preview((int) $a['company']->id, $configA, '1000'),
            'preview'
        );

        $this->assertPinRefused(
            fn () => $this->snapshots()->snapshot(
                (int) $a['company']->id,
                (int) $configA->id,
                '1000',
                (int) $a['user']->id
            ),
            'snapshot'
        );

        // Nem a configuração de A é alcançável pela empresa B (§8.6, linha 1).
        try {
            $this->snapshots()->snapshot(
                (int) $b['company']->id,
                (int) $configA->id,
                '1000',
                (int) $b['user']->id
            );

            $this->fail('A configuração da empresa A não pode ser congelada pela empresa B.');
        } catch (ItemConfigurationException $exception) {
            $this->assertSame(ItemCostCodes::NOT_FOUND, $exception->itemCostCode());
        }

        // Controle: a configuração legítima de B segue calculando e congelando.
        $snapshotB = $this->snapshots()->snapshot(
            (int) $b['company']->id,
            (int) $configB->id,
            '1000',
            (int) $b['user']->id
        );

        $this->assertSame((int) $b['company']->id, (int) $snapshotB->company_id);
        $this->assertSame((int) $fixtureB['version']->id, (int) $snapshotB->technical_sheet_version_id);
        $this->assertSame('1238.1000', ((array) $snapshotB->result)['totals']['total']);

        // Só o snapshot legítimo de B existe.
        $this->assertSame(1, QuoteItemCostSnapshot::query()->count());
    }

    /**
     * O pin inválido é recusado com o `404` contratado, sem projeto nem escrita.
     *
     * O `404` (e não `409`/`422`) é o mesmo de `findVersion()`: para o chamador,
     * "a versão pinada não serve" e "a versão não existe" são a mesma resposta —
     * que é o que impede descobrir ficha de outro tenant pela diferença de erro.
     *
     * @param  callable(): mixed  $action
     */
    private function assertPinRefused(callable $action, string $path): void
    {
        try {
            $action();
        } catch (NotFoundHttpException $exception) {
            $this->assertSame(ItemCostCodes::HTTP_NOT_FOUND, $exception->getStatusCode(), $path);
            $this->assertSame('Ficha técnica não encontrada.', $exception->getMessage(), $path);

            return;
        }

        $this->fail('O pin inválido foi aceito em ' . $path . '.');
    }

    /**
     * Atributo de acabamento com três opções — base de `attribute_option_in`.
     *
     * As três opções ficam no **mesmo** atributo de propósito: o conjunto de apoio
     * só é coerente se as opções pertencerem ao atributo da condição.
     *
     * @param  array<string, mixed>  $context
     * @return array{finish: CatalogItemAttribute, options: array<string, CatalogAttributeOption>}
     */
    private function sheetAttributes(array $context): array
    {
        $company = $context['company'];

        $finish = CatalogItemAttribute::create([
            'company_id' => $company->id,
            'catalog_item_id' => $context['item']->id,
            'name' => 'Acabamento',
            'is_required' => false,
            'value_type' => CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT,
            'position' => 1,
        ]);

        return [
            'finish' => $finish,
            'options' => [
                'fosco' => $this->optionFor($company, $finish, 'Fosco', 1),
                'brilhante' => $this->optionFor($company, $finish, 'Brilhante', 2),
                'reciclado' => $this->optionFor($company, $finish, 'Reciclado', 3),
            ],
        ];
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
     * Configuração com **uma** escolha, criada pelo serviço oficial (o pin da
     * versão ativa é do servidor, não do teste) e com as medidas do homologado.
     *
     * @param  array<string, mixed>  $context
     */
    private function configurationWithChoice(
        array $context,
        int $attributeId,
        int $optionId
    ): QuoteItemConfiguration {
        return $this->configurations()->create(
            (int) $context['company']->id,
            [
                'catalog_item_id' => (int) $context['item']->id,
                'width_m' => '0.9000',
                'height_m' => '0.5000',
                'choices' => [
                    [
                        'catalog_item_attribute_id' => $attributeId,
                        'option_id' => $optionId,
                    ],
                ],
            ],
            (int) $context['user']->id,
            Request::create('/api/v1/commercial/configurations', 'POST', [], [], [], [
                'HTTP_ACCEPT' => 'application/json',
            ])
        );
    }

    /**
     * Segundo item ativo da **mesma** empresa — alvo do repontamento de `T-FX-03`.
     *
     * Sem ficha e sem configuração: ele só precisa existir para que
     * `technical_sheets.catalog_item_id` aponte para um item que não é o da
     * configuração.
     */
    private function otherItem(Company $company): CatalogItem
    {
        $category = CatalogCategory::create([
            'company_id' => $company->id,
            'name' => 'Impressos alternativos ' . uniqid(),
            'description' => 'Categoria do item alternativo (B1-F5-FIX-01).',
            'status' => CatalogCategory::STATUS_ACTIVE,
        ]);

        return CatalogItem::create([
            'company_id' => $company->id,
            'catalog_category_id' => $category->id,
            'code' => 'ITEM-ALT-' . uniqid(),
            'name' => 'Placa ACM alternativa ' . uniqid(),
            'description' => 'Item alternativo do cenário de pin (B1-F5-FIX-01).',
            'modality' => CatalogItem::MODALITY_STANDARDIZED,
            'unit' => CatalogItem::UNIT_THOUSAND,
            'status' => CatalogItem::STATUS_ACTIVE,
        ]);
    }

    private function snapshots(): QuoteItemCostSnapshotService
    {
        return $this->app->make(QuoteItemCostSnapshotService::class);
    }

    private function assembler(): CompositionAssembler
    {
        return $this->app->make(CompositionAssembler::class);
    }

    private function configurations(): ItemConfigurationService
    {
        return $this->app->make(ItemConfigurationService::class);
    }
}
