<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Commercial\Models\CatalogAttributeOption;
use App\Modules\Commercial\Models\CatalogCategory;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\CatalogItemAttribute;
use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Models\QuoteItemConfigurationChoice;
use App\Modules\Commercial\Services\ItemConfigurationService;
use App\Modules\Commercial\Support\ItemConfigurationException;
use App\Modules\Commercial\Support\ItemCostCodes;
use App\Modules\Permissions\Models\Group;
use App\Modules\TechnicalSheets\Models\TechnicalSheet;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B1-ARQ-02 (R4) §5.3, §5.5, §8.2 e §8.6 — serviço de domínio das
 * configurações de item (`F3-CF-02B`).
 *
 * Dezoito cenários originais (`F3-CF-02B`): as nove linhas de §8.2 que esta fase
 * **emite** (1-6, 8 e 9) mais a linha 16 (R4), o contrato de escrita de §5.5
 * (versão pinada no servidor, substituição integral de escolhas, imutabilidade
 * de item/versão/estado, `draft → archived` terminal), a normalização de medida
 * de P-05/D-B1-08, a listagem paginada e o isolamento multiempresa de §8.6.
 *
 * Os cenários 19-24 vêm da correção `F3-CF-02D` (achados A01-A04): forma
 * decimal de `value_number` (sem expoente, sem quinta casa — cenários 19-21),
 * limite de 255 caracteres de `value_text` sem truncamento (22), leitura
 * bloqueante de `update`/`archive` antes de qualquer leitura de estado, com
 * escopo de empresa (23), e preservação de estado/auditoria com liberação da
 * trava na falha (24).
 *
 * As linhas 7 e 10-15 de §8.2 pertencem ao `CostRuleValidator` (F4) e **não**
 * são emitidas aqui — por isso o cenário 18 confere que os códigos existem no
 * catálogo {@see ItemCostCodes} sem que este serviço os produza.
 *
 * O teste é **de domínio**, não de HTTP: não existe controller nem rota nesta
 * fase, então o serviço é chamado direto e as falhas são conferidas pelo
 * envelope de §11.3 que `ItemConfigurationException::render()` publica.
 */
class ItemConfigurationServiceTest extends TestCase
{
    use DatabaseTransactions;

    /**
     * 1 — criação feliz: versão ativa pinada pelo **servidor**, estado `draft`
     * independente do payload, escolhas dos quatro `value_type` e auditoria.
     */
    public function test_create_pins_active_version_and_persists_choices_with_audit(): void
    {
        $fixture = $this->createFixture();

        $configuration = $this->service()->create(
            $fixture['company']->id,
            $this->payload($fixture, [
                $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                $this->choice($fixture, 'note', ['value_text' => '  Laminação fosca  ']),
                $this->choice($fixture, 'colors', ['value_number' => '4.5']),
                $this->choice($fixture, 'varnish', ['value_boolean' => true]),
            ], [
                // Campos que o cliente **não** decide: precisam ser ignorados.
                'technical_sheet_version_id' => $fixture['draft']->id,
                'status' => QuoteItemConfiguration::STATUS_READY,
                'linked_to_quote_item' => true,
                'company_id' => 999999,
            ]),
            $fixture['user']->id,
            $this->request()
        );

        $this->assertSame($fixture['company']->id, (int) $configuration->company_id);
        $this->assertSame($fixture['item']->id, (int) $configuration->catalog_item_id);
        $this->assertSame(
            $fixture['version']->id,
            (int) $configuration->technical_sheet_version_id,
            'A versão pinada é a ATIVA da ficha, nunca a que o cliente enviou.'
        );
        $this->assertSame(QuoteItemConfiguration::STATUS_DRAFT, $configuration->status);
        $this->assertFalse((bool) $configuration->linked_to_quote_item);
        $this->assertNull($configuration->archived_at);
        $this->assertSame('0.9000', $configuration->width_m);
        $this->assertSame('1.2000', $configuration->height_m);
        $this->assertSame($fixture['user']->id, (int) $configuration->created_by);

        $this->assertTrue($configuration->relationLoaded('catalogItem'));
        $this->assertTrue($configuration->relationLoaded('technicalSheetVersion'));
        $this->assertCount(4, $configuration->choices);

        $this->assertDatabaseHas('quote_item_configurations', [
            'id' => $configuration->id,
            'company_id' => $fixture['company']->id,
            'technical_sheet_version_id' => $fixture['version']->id,
            'status' => 'draft',
            'linked_to_quote_item' => false,
            'archived_at' => null,
        ]);

        // Exatamente uma coluna de valor por escolha (§4.2), nunca duas.
        $this->assertDatabaseHas('quote_item_configuration_choices', [
            'quote_item_configuration_id' => $configuration->id,
            'catalog_item_attribute_id' => $fixture['attributes']['finish']->id,
            'catalog_attribute_option_id' => $fixture['options']['fosco']->id,
            'value_text' => null,
            'value_number' => null,
            'value_boolean' => null,
        ]);
        $this->assertDatabaseHas('quote_item_configuration_choices', [
            'quote_item_configuration_id' => $configuration->id,
            'catalog_item_attribute_id' => $fixture['attributes']['note']->id,
            'value_text' => 'Laminação fosca',
            'catalog_attribute_option_id' => null,
        ]);
        $this->assertDatabaseHas('quote_item_configuration_choices', [
            'quote_item_configuration_id' => $configuration->id,
            'catalog_item_attribute_id' => $fixture['attributes']['colors']->id,
            'value_number' => '4.5000',
        ]);
        $this->assertDatabaseHas('quote_item_configuration_choices', [
            'quote_item_configuration_id' => $configuration->id,
            'catalog_item_attribute_id' => $fixture['attributes']['varnish']->id,
            'value_boolean' => true,
        ]);

        $audit = DB::table('audit_log')
            ->where('company_id', $fixture['company']->id)
            ->where('action', ItemConfigurationService::AUDIT_CREATED)
            ->where('entity', 'quote_item_configuration')
            ->where('entity_id', $configuration->id)
            ->first();

        $this->assertNotNull($audit, 'A criação da configuração deve gerar auditoria.');
        $this->assertSame($fixture['user']->id, (int) $audit->user_id);
        $this->assertNull($audit->before_json);

        $after = json_decode((string) $audit->after_json, true);
        $this->assertSame($fixture['item']->id, (int) $after['catalog_item_id']);
        $this->assertSame($fixture['version']->id, (int) $after['technical_sheet_version_id']);
        $this->assertSame('draft', $after['status']);
        $this->assertCount(4, $after['choices']);
    }

    /**
     * 2 — §8.2 linha 1: item inexistente responde 404 `item_not_found`, nunca
     * 500 e nunca criando configuração órfã.
     */
    public function test_create_fails_with_item_not_found_when_item_does_not_exist(): void
    {
        $fixture = $this->createFixture();

        $exception = $this->assertItemCostFailure(
            fn () => $this->service()->create(
                $fixture['company']->id,
                ['catalog_item_id' => 987654, 'choices' => []],
                $fixture['user']->id,
                $this->request()
            ),
            ItemCostCodes::ITEM_NOT_FOUND,
            'catalog_item_id',
            ItemCostCodes::HTTP_NOT_FOUND
        );

        $this->assertSame('Item de catálogo não encontrado.', $exception->getMessage());
        $this->assertSame(0, QuoteItemConfiguration::query()->count());
    }

    /**
     * 3 — §8.6: item de outra empresa é **indistinguível** de inexistente (404,
     * mesma mensagem) e o payload funciona na empresa dona.
     */
    public function test_create_treats_item_of_another_company_as_not_found(): void
    {
        $mine = $this->createFixture('Empresa A');
        $other = $this->createFixture('Empresa B');

        $payload = $this->payload($other, [
            $this->choice($other, 'finish', ['option_id' => $other['options']['fosco']->id]),
            $this->choice($other, 'note', ['value_text' => 'Escolha do tenant vizinho']),
        ]);

        $this->assertItemCostFailure(
            fn () => $this->service()->create(
                $mine['company']->id,
                $payload,
                $mine['user']->id,
                $this->request()
            ),
            ItemCostCodes::ITEM_NOT_FOUND,
            'catalog_item_id',
            ItemCostCodes::HTTP_NOT_FOUND
        );

        $this->assertSame(
            0,
            QuoteItemConfiguration::query()->where('company_id', $mine['company']->id)->count(),
            'Nenhuma configuração pode ser criada com item de outro tenant.'
        );

        // Simetria: na empresa dona o mesmo payload é aceito.
        $configuration = $this->service()->create(
            $other['company']->id,
            $payload,
            $other['user']->id,
            $this->request()
        );

        $this->assertSame($other['company']->id, (int) $configuration->company_id);
        $this->assertSame($other['item']->id, (int) $configuration->catalog_item_id);
        $this->assertSame(0, QuoteItemConfiguration::query()->where('company_id', $mine['company']->id)->count());
    }

    /**
     * 4 — §8.2 linha 2: item sem versão ativa de ficha não pode ser configurado.
     */
    public function test_create_fails_when_item_has_no_active_version(): void
    {
        $fixture = $this->createFixture();

        // A ficha do cenário passa a ter só rascunho: nenhuma versão ativa.
        $fixture['version']->forceFill([
            'status' => TechnicalSheetVersion::STATUS_INACTIVE,
            'active_guard' => null,
        ])->save();

        $exception = $this->assertItemCostFailure(
            fn () => $this->service()->create(
                $fixture['company']->id,
                $this->payload($fixture, [
                    $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                ]),
                $fixture['user']->id,
                $this->request()
            ),
            ItemCostCodes::ITEM_WITHOUT_ACTIVE_VERSION,
            'catalog_item_id',
            ItemCostCodes::HTTP_UNPROCESSABLE
        );

        $this->assertSame('O item não possui ficha técnica com versão ativa.', $exception->getMessage());
        $this->assertSame(0, QuoteItemConfiguration::query()->count());
    }

    /**
     * 5 — §8.2 linha 16 (R4): duas fichas ativas para o mesmo item não são
     * resolvidas por adivinhação — o erro é do **item** e a mensagem orienta a
     * regularizar as versões.
     */
    public function test_create_fails_when_item_has_multiple_active_versions(): void
    {
        $fixture = $this->createFixture();

        // Segunda ficha (variante) do MESMO item, também com versão ativa.
        $secondSheet = $this->createSheet($fixture['company'], $fixture['item'], 'FT-VARIANTE');
        $this->createVersion(
            $fixture['company'],
            $secondSheet,
            TechnicalSheetVersion::STATUS_ACTIVE,
            1
        );

        $exception = $this->assertItemCostFailure(
            fn () => $this->service()->create(
                $fixture['company']->id,
                $this->payload($fixture, [
                    $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                ]),
                $fixture['user']->id,
                $this->request()
            ),
            ItemCostCodes::ITEM_MULTIPLE_ACTIVE_VERSIONS,
            'catalog_item_id',
            ItemCostCodes::HTTP_UNPROCESSABLE
        );

        $this->assertStringContainsString('mais de uma ficha técnica', $exception->getMessage());

        // Nada gravado: o serviço recusa em vez de escolher a "mais recente".
        $this->assertSame(0, QuoteItemConfiguration::query()->count());
    }

    /**
     * 6 — §8.2 linha 3: atributo `is_required` sem escolha.
     */
    public function test_create_fails_when_required_choice_is_missing(): void
    {
        $fixture = $this->createFixture();

        $exception = $this->assertItemCostFailure(
            fn () => $this->service()->create(
                $fixture['company']->id,
                $this->payload($fixture, [
                    $this->choice($fixture, 'note', ['value_text' => 'Somente o opcional']),
                ]),
                $fixture['user']->id,
                $this->request()
            ),
            ItemCostCodes::REQUIRED_CHOICE_MISSING,
            'choices',
            ItemCostCodes::HTTP_UNPROCESSABLE
        );

        $this->assertStringContainsString('Acabamento', $exception->getMessage());
        $this->assertSame(0, QuoteItemConfiguration::query()->count());
    }

    /**
     * 7 — §8.2 linha 4: valor incompatível com o `value_type` do atributo.
     *
     * O tipo vem do **banco**, não do payload: é isso que impede o cliente de
     * "declarar" outro tipo para furar a validação.
     */
    public function test_create_fails_when_choice_value_is_incompatible_with_value_type(): void
    {
        $fixture = $this->createFixture();

        $cases = [
            'select com texto' => ['attribute' => 'paper', 'name' => 'Papel', 'values' => ['value_text' => 'Couché']],
            'texto em branco' => ['attribute' => 'note', 'name' => 'Observação', 'values' => ['value_text' => '   ']],
            'número com letra' => ['attribute' => 'colors', 'name' => 'Cores', 'values' => ['value_number' => 'quatro']],
            'booleano com string' => ['attribute' => 'varnish', 'name' => 'Verniz', 'values' => ['value_boolean' => 'true']],
        ];

        foreach ($cases as $label => $case) {
            $exception = $this->assertItemCostFailure(
                fn () => $this->service()->create(
                    $fixture['company']->id,
                    $this->payload($fixture, [
                        $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                        $this->choice($fixture, $case['attribute'], $case['values']),
                    ]),
                    $fixture['user']->id,
                    $this->request()
                ),
                ItemCostCodes::CHOICE_TYPE_MISMATCH,
                'choices.1.value',
                ItemCostCodes::HTTP_UNPROCESSABLE
            );

            $this->assertStringContainsString($case['name'], $exception->getMessage(), $label);
        }

        // `value_type` fora do vocabulário: recusa, em vez de gravar quatro NULL.
        $unknown = $this->createAttribute(
            $fixture['company'],
            $fixture['item'],
            'Estranho',
            CatalogItemAttribute::VALUE_TYPE_TEXT,
            false,
            6
        );
        $unknown->forceFill(['value_type' => 'desconhecido'])->save();

        $this->assertItemCostFailure(
            fn () => $this->service()->create(
                $fixture['company']->id,
                $this->payload($fixture, [
                    $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                    ['catalog_item_attribute_id' => $unknown->id, 'value_text' => 'Algum texto'],
                ]),
                $fixture['user']->id,
                $this->request()
            ),
            ItemCostCodes::CHOICE_TYPE_MISMATCH,
            'choices.1.value',
            ItemCostCodes::HTTP_UNPROCESSABLE
        );

        $this->assertSame(0, QuoteItemConfiguration::query()->count());
    }

    /**
     * 8 — §8.2 linha 5: a opção existe, mas não pertence ao **atributo** escolhido.
     *
     * Três casos, do mais brando ao mais adversarial: (a) opção de **outro
     * atributo** da mesma empresa; (b) opção de **outra empresa**, com o vínculo
     * de atributo também estrangeiro; (c) opção com `company_id` de outra empresa
     * apontando para o **meu** atributo — esta é a única linha que só o filtro por
     * `company_id` do mapa de opções descarta (§8.6), e é ela que dá poder de
     * prova ao NC correspondente.
     */
    public function test_create_fails_when_option_does_not_belong_to_attribute(): void
    {
        $fixture = $this->createFixture();

        $exception = $this->assertItemCostFailure(
            fn () => $this->service()->create(
                $fixture['company']->id,
                $this->payload($fixture, [
                    $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                    // Opção do atributo `Acabamento` enviada em `Papel`: a opção
                    // existe e é da empresa, mas não do atributo escolhido.
                    $this->choice($fixture, 'paper', ['option_id' => $fixture['options']['fosco']->id]),
                ]),
                $fixture['user']->id,
                $this->request()
            ),
            ItemCostCodes::CHOICE_FOREIGN_OPTION,
            'choices.1.option_id',
            ItemCostCodes::HTTP_UNPROCESSABLE
        );

        $this->assertStringContainsString('Papel', $exception->getMessage());

        // Opção da **outra empresa**: existe no banco, mas fora do mapa de opções
        // do ato — a consulta filtra por `company_id` (§8.6).
        $other = $this->createFixture('Empresa B');

        $this->assertItemCostFailure(
            fn () => $this->service()->create(
                $fixture['company']->id,
                $this->payload($fixture, [
                    $this->choice($fixture, 'finish', ['option_id' => $other['options']['fosco']->id]),
                ]),
                $fixture['user']->id,
                $this->request()
            ),
            ItemCostCodes::CHOICE_FOREIGN_OPTION,
            'choices.0.option_id',
            ItemCostCodes::HTTP_UNPROCESSABLE
        );

        // Opção com `company_id` da **outra empresa**, mas apontando para o **meu**
        // atributo `Papel`. O vínculo com o atributo, sozinho, a aceitaria — quem a
        // descarta é o filtro por `company_id` da consulta de opções (§8.6).
        $leaked = $this->createOption($other['company'], $fixture['attributes']['paper'], 'Opção vazada', 2);

        $this->assertItemCostFailure(
            fn () => $this->service()->create(
                $fixture['company']->id,
                $this->payload($fixture, [
                    $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                    $this->choice($fixture, 'paper', ['option_id' => $leaked->id]),
                ]),
                $fixture['user']->id,
                $this->request()
            ),
            ItemCostCodes::CHOICE_FOREIGN_OPTION,
            'choices.1.option_id',
            ItemCostCodes::HTTP_UNPROCESSABLE
        );

        $this->assertSame(0, QuoteItemConfiguration::query()->count());
        $this->assertSame(0, QuoteItemConfigurationChoice::query()->count());
    }

    /**
     * 9 — §8.2 linha 6: atributo que não pertence ao item (de outro item da mesma
     * empresa), atributo de **outra empresa** e atributo repetido no payload.
     */
    public function test_create_fails_when_attribute_does_not_belong_to_item(): void
    {
        $fixture = $this->createFixture();
        $otherItem = $this->createItem($fixture['company'], 'CFG-OUTRO');
        $foreign = $this->createAttribute(
            $fixture['company'],
            $otherItem,
            'Atributo do vizinho',
            CatalogItemAttribute::VALUE_TYPE_TEXT,
            false,
            1
        );

        $this->assertItemCostFailure(
            fn () => $this->service()->create(
                $fixture['company']->id,
                $this->payload($fixture, [
                    $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                    ['catalog_item_attribute_id' => $foreign->id, 'value_text' => 'Valor'],
                ]),
                $fixture['user']->id,
                $this->request()
            ),
            ItemCostCodes::CHOICE_FOREIGN_ATTRIBUTE,
            'choices.1.catalog_item_attribute_id',
            ItemCostCodes::HTTP_UNPROCESSABLE
        );

        // Mesmo atributo enviado duas vezes: falha de entrada comum (422), sem
        // `code` de §11.1 — não é um erro catalogado de L2.
        $duplicated = $this->assertValidationFailure(
            fn () => $this->service()->create(
                $fixture['company']->id,
                $this->payload($fixture, [
                    $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                    $this->choice($fixture, 'note', ['value_text' => 'Primeiro']),
                    $this->choice($fixture, 'note', ['value_text' => 'Segundo']),
                ]),
                $fixture['user']->id,
                $this->request()
            ),
            'choices.2.catalog_item_attribute_id'
        );

        $this->assertStringContainsString('informado mais de uma vez', $duplicated->getMessage());

        // Atributo de um item da **outra empresa**: o mapa de atributos é montado a
        // partir do item do ato, então o id estrangeiro não resolve (§8.6).
        $stranger = $this->createFixture('Empresa C');

        $this->assertItemCostFailure(
            fn () => $this->service()->create(
                $fixture['company']->id,
                $this->payload($fixture, [
                    $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                    ['catalog_item_attribute_id' => $stranger['attributes']['note']->id, 'value_text' => 'Valor'],
                ]),
                $fixture['user']->id,
                $this->request()
            ),
            ItemCostCodes::CHOICE_FOREIGN_ATTRIBUTE,
            'choices.1.catalog_item_attribute_id',
            ItemCostCodes::HTTP_UNPROCESSABLE
        );

        $this->assertSame(0, QuoteItemConfiguration::query()->count());
    }

    /**
     * 10 — §8.2 linha 8: configuração de outra empresa é **indistinguível** de
     * inexistente (404, mesma mensagem, sem vazar dado do outro tenant).
     */
    public function test_find_treats_configuration_of_another_company_as_not_found(): void
    {
        $mine = $this->createFixture('Empresa A');
        $other = $this->createFixture('Empresa B');

        $configuration = $this->service()->create(
            $other['company']->id,
            $this->payload($other, [
                $this->choice($other, 'finish', ['option_id' => $other['options']['fosco']->id]),
            ]),
            $other['user']->id,
            $this->request()
        );

        $found = $this->service()->find($other['company']->id, $configuration->id);

        $this->assertSame($configuration->id, $found->id);
        $this->assertTrue($found->relationLoaded('catalogItem'));
        $this->assertTrue($found->relationLoaded('technicalSheetVersion'));
        $this->assertTrue($found->relationLoaded('choices'));

        $exception = $this->assertItemCostFailure(
            fn () => $this->service()->find($mine['company']->id, $configuration->id),
            ItemCostCodes::NOT_FOUND,
            'id',
            ItemCostCodes::HTTP_NOT_FOUND
        );

        $this->assertSame('Configuração não encontrada.', $exception->getMessage());

        // Inexistente e "de outro tenant" respondem igual: a tela não distingue.
        $missing = $this->assertItemCostFailure(
            fn () => $this->service()->find($mine['company']->id, 999999),
            ItemCostCodes::NOT_FOUND,
            'id',
            ItemCostCodes::HTTP_NOT_FOUND
        );

        $this->assertSame($exception->getMessage(), $missing->getMessage());
        $this->assertSame($exception->errors(), $missing->errors());
    }

    /**
     * 11 — §5.5: listagem paginada da empresa, com filtros, `per_page` limitado
     * e ordem estável (`created_at` desc, `id` desc) — nunca "todas as linhas".
     */
    public function test_paginate_filters_scopes_to_company_and_clamps_per_page(): void
    {
        $mine = $this->createFixture('Empresa A');
        $other = $this->createFixture('Empresa B');

        $first = $this->createConfiguration($mine, 'Primeira');
        $second = $this->createConfiguration($mine, 'Segunda');
        $third = $this->createConfiguration($mine, 'Terceira');
        $foreign = $this->createConfiguration($other, 'Do vizinho');

        // Arquivar a do meio é o que dá sentido ao filtro por estado.
        $this->service()->archive($mine['company']->id, $second->id, $mine['user']->id, $this->request());

        $all = $this->service()->paginate($mine['company']->id);
        $ids = static fn (array $rows): array => array_map(
            static fn (QuoteItemConfiguration $row): int => (int) $row->id,
            $rows
        );

        $this->assertSame(3, $all->total(), 'Só a empresa do contexto entra na contagem.');
        $this->assertSame(ItemConfigurationService::DEFAULT_PER_PAGE, $all->perPage());
        $this->assertSame(
            [$third->id, $second->id, $first->id],
            $ids($all->items()),
            'Ordem determinística: mais recente primeiro e desempate por `id`.'
        );
        $this->assertNotContains((int) $foreign->id, $ids($all->items()));

        foreach ($all->items() as $row) {
            $this->assertSame($mine['company']->id, (int) $row->company_id);
            $this->assertTrue($row->relationLoaded('catalogItem'));
            $this->assertTrue($row->relationLoaded('technicalSheetVersion'));
            $this->assertTrue($row->relationLoaded('choices'));
        }

        $this->assertSame(1, $this->service()->paginate(
            $mine['company']->id,
            ['status' => QuoteItemConfiguration::STATUS_ARCHIVED]
        )->total());
        $this->assertSame(2, $this->service()->paginate(
            $mine['company']->id,
            ['status' => QuoteItemConfiguration::STATUS_DRAFT]
        )->total());
        $this->assertSame(3, $this->service()->paginate(
            $mine['company']->id,
            ['catalog_item_id' => $mine['item']->id]
        )->total());

        // Item de outra empresa no filtro não vaza linha nenhuma.
        $this->assertSame(0, $this->service()->paginate(
            $mine['company']->id,
            ['catalog_item_id' => $other['item']->id]
        )->total());

        // `per_page` é limitado dos dois lados: `0`/lixo viram 1, `5000` vira 100.
        $this->assertSame(1, $this->service()->paginate($mine['company']->id, ['per_page' => 0])->perPage());
        $this->assertSame(1, $this->service()->paginate($mine['company']->id, ['per_page' => 'lixo'])->perPage());
        $this->assertSame(
            ItemConfigurationService::MAX_PER_PAGE,
            $this->service()->paginate($mine['company']->id, ['per_page' => 5000])->perPage()
        );

        $paged = $this->service()->paginate($mine['company']->id, ['per_page' => 2]);

        $this->assertSame(2, $paged->count());
        $this->assertSame(2, $paged->lastPage());

        // A outra empresa enxerga apenas a própria configuração.
        $this->assertSame(1, $this->service()->paginate($other['company']->id)->total());
    }

    /**
     * 12 — §5.5: `choices` é **substituição integral** quando vem no payload e
     * fica intacta quando não vem; nem a versão pinada nem o item mudam.
     */
    public function test_update_replaces_choices_only_when_the_field_is_present(): void
    {
        $fixture = $this->createFixture();
        $configuration = $this->createConfiguration($fixture);

        // O ator autenticado é o contexto real da escrita (F4 chama o serviço
        // depois do middleware): `TracksUserAudit` alinha `updated_by` com
        // `auth()->id()`, então o teste não pode omitir a sessão.
        $this->actingAs($fixture['user']);

        $updated = $this->service()->update(
            $fixture['company']->id,
            $configuration->id,
            [
                'width_m' => '0.5',
                'choices' => [
                    $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['brilhante']->id]),
                    $this->choice($fixture, 'note', ['value_text' => 'Segundo']),
                ],
            ],
            $fixture['user']->id,
            $this->request()
        );

        $this->assertSame('0.5000', $updated->width_m);
        $this->assertSame('1.2000', $updated->height_m, 'Altura fora do payload continua como estava.');
        $this->assertSame($fixture['item']->id, (int) $updated->catalog_item_id);
        $this->assertSame($fixture['version']->id, (int) $updated->technical_sheet_version_id);
        $this->assertSame(QuoteItemConfiguration::STATUS_DRAFT, $updated->status);
        $this->assertSame($fixture['user']->id, (int) $updated->updated_by);
        $this->assertCount(2, $updated->choices);
        $this->assertSame(
            [$fixture['options']['brilhante']->id],
            $updated->choices->pluck('catalog_attribute_option_id')->filter()->values()->all(),
            'O `fosco` saiu: a atualização é substituição, não merge.'
        );

        $this->assertDatabaseMissing('quote_item_configuration_choices', [
            'quote_item_configuration_id' => $configuration->id,
            'catalog_item_attribute_id' => $fixture['attributes']['finish']->id,
            'catalog_attribute_option_id' => $fixture['options']['fosco']->id,
        ]);

        // Sem `choices` no payload, o conjunto atual permanece.
        $onlyMeasure = $this->service()->update(
            $fixture['company']->id,
            $configuration->id,
            ['height_m' => '2'],
            $fixture['user']->id,
            $this->request()
        );

        $this->assertSame('2.0000', $onlyMeasure->height_m);
        $this->assertCount(2, $onlyMeasure->choices);

        // `choices` vazio é substituição por nada — e falha porque `Acabamento`
        // é obrigatório; a transação desfaz e nenhuma escolha é apagada.
        $this->assertItemCostFailure(
            fn () => $this->service()->update(
                $fixture['company']->id,
                $configuration->id,
                ['choices' => []],
                $fixture['user']->id,
                $this->request()
            ),
            ItemCostCodes::REQUIRED_CHOICE_MISSING,
            'choices',
            ItemCostCodes::HTTP_UNPROCESSABLE
        );

        $this->assertSame(2, QuoteItemConfigurationChoice::query()
            ->where('quote_item_configuration_id', $configuration->id)
            ->count());
    }

    /**
     * 13 — §5.5/D-B1-09: `PUT` não troca item, não troca a versão pinada e não
     * muda estado nem empresa — mesmo que o cliente envie os campos.
     */
    public function test_update_ignores_immutable_fields_sent_by_client(): void
    {
        $fixture = $this->createFixture();
        $other = $this->createFixture('Empresa B');

        $configuration = $this->createConfiguration($fixture);

        $updated = $this->service()->update(
            $fixture['company']->id,
            $configuration->id,
            [
                'width_m' => '0.9',
                'catalog_item_id' => $other['item']->id,
                'technical_sheet_version_id' => $fixture['draft']->id,
                'status' => QuoteItemConfiguration::STATUS_READY,
                'linked_to_quote_item' => true,
                'company_id' => $other['company']->id,
                'archived_at' => '2026-01-01 00:00:00',
            ],
            $fixture['user']->id,
            $this->request()
        );

        $this->assertSame($fixture['item']->id, (int) $updated->catalog_item_id);
        $this->assertSame(
            $fixture['version']->id,
            (int) $updated->technical_sheet_version_id,
            'Trocar a versão pinada mudaria o custo já calculado por baixo.'
        );
        $this->assertSame(QuoteItemConfiguration::STATUS_DRAFT, $updated->status);
        $this->assertFalse((bool) $updated->linked_to_quote_item, 'Só o orçamento trava a configuração.');
        $this->assertSame($fixture['company']->id, (int) $updated->company_id);
        $this->assertNull($updated->archived_at);

        $this->assertDatabaseHas('quote_item_configurations', [
            'id' => $configuration->id,
            'company_id' => $fixture['company']->id,
            'catalog_item_id' => $fixture['item']->id,
            'technical_sheet_version_id' => $fixture['version']->id,
            'status' => 'draft',
            'linked_to_quote_item' => false,
            'archived_at' => null,
        ]);

        // Nenhuma linha da outra empresa é criada por uma escrita "com company_id".
        $this->assertSame(0, QuoteItemConfiguration::query()
            ->where('company_id', $other['company']->id)
            ->count());
    }

    /**
     * 14 — §5.5/§8.2 linha 9: configuração usada por orçamento é **imutável** —
     * `409 configuration.locked` em `update` e em `archive`, com a linha intacta.
     */
    public function test_update_and_archive_fail_when_configuration_is_linked_to_quote(): void
    {
        $fixture = $this->createFixture();
        $configuration = $this->createConfiguration($fixture);

        // O vínculo é escrito pelo orçamento (F5), não pelo payload: nasce aqui
        // para isolar a regra.
        $configuration->forceFill(['linked_to_quote_item' => true])->save();

        $this->assertItemCostFailure(
            fn () => $this->service()->update(
                $fixture['company']->id,
                $configuration->id,
                ['width_m' => '0.1'],
                $fixture['user']->id,
                $this->request()
            ),
            ItemCostCodes::LOCKED,
            'linked_to_quote_item',
            ItemCostCodes::HTTP_CONFLICT
        );

        $this->assertItemCostFailure(
            fn () => $this->service()->archive(
                $fixture['company']->id,
                $configuration->id,
                $fixture['user']->id,
                $this->request()
            ),
            ItemCostCodes::LOCKED,
            'linked_to_quote_item',
            ItemCostCodes::HTTP_CONFLICT
        );

        $persisted = QuoteItemConfiguration::query()->findOrFail($configuration->id);

        $this->assertSame('0.9000', $persisted->width_m, 'A medida não mudou.');
        $this->assertSame(QuoteItemConfiguration::STATUS_DRAFT, $persisted->status);
        $this->assertNull($persisted->archived_at);
    }

    /**
     * 15 — §5.5: `archived` é terminal e `ready` não é desta fase — `update` e
     * `archive` só valem em `draft`, e a recusa é `ValidationException` pura
     * (não é erro catalogado de §11.1).
     */
    public function test_update_and_archive_reject_configuration_out_of_draft(): void
    {
        $fixture = $this->createFixture();
        $configuration = $this->createConfiguration($fixture);

        $configuration->forceFill([
            'status' => QuoteItemConfiguration::STATUS_ARCHIVED,
            'archived_at' => now(),
        ])->save();

        $update = $this->assertValidationFailure(
            fn () => $this->service()->update(
                $fixture['company']->id,
                $configuration->id,
                ['width_m' => '0.1'],
                $fixture['user']->id,
                $this->request()
            ),
            'status'
        );

        $this->assertStringContainsString('rascunho', $update->getMessage());

        $archive = $this->assertValidationFailure(
            fn () => $this->service()->archive(
                $fixture['company']->id,
                $configuration->id,
                $fixture['user']->id,
                $this->request()
            ),
            'status'
        );

        $this->assertStringContainsString('rascunho', $archive->getMessage());

        // `ready` existe no schema, mas `draft → ready` está fora desta entrega:
        // a configuração fica congelada até a fase que implementar a transição.
        $configuration->forceFill([
            'status' => QuoteItemConfiguration::STATUS_READY,
            'archived_at' => null,
        ])->save();

        $this->assertValidationFailure(
            fn () => $this->service()->update(
                $fixture['company']->id,
                $configuration->id,
                ['width_m' => '0.1'],
                $fixture['user']->id,
                $this->request()
            ),
            'status'
        );

        $persisted = QuoteItemConfiguration::query()->findOrFail($configuration->id);

        $this->assertSame('0.9000', $persisted->width_m, 'Nenhuma das recusas gravou nada.');
        $this->assertSame(QuoteItemConfiguration::STATUS_READY, $persisted->status);
    }

    /**
     * 16 — §5.5 e §8.6: `draft → archived` grava `archived_at`, audita, **não**
     * apaga e é terminal; e, na escrita, configuração de outra empresa é 404 sem
     * tocar a linha do outro tenant.
     */
    public function test_archive_is_terminal_and_isolation_holds_on_write(): void
    {
        $mine = $this->createFixture('Empresa A');
        $other = $this->createFixture('Empresa B');

        $configuration = $this->createConfiguration($mine);

        // Mesma razão do cenário 11: o `updated_by` é do ator autenticado.
        $this->actingAs($mine['user']);

        $archived = $this->service()->archive(
            $mine['company']->id,
            $configuration->id,
            $mine['user']->id,
            $this->request()
        );

        $this->assertSame(QuoteItemConfiguration::STATUS_ARCHIVED, $archived->status);
        $this->assertNotNull($archived->archived_at);
        $this->assertSame($mine['user']->id, (int) $archived->updated_by);
        $this->assertTrue($archived->relationLoaded('choices'));
        $this->assertCount(2, $archived->choices, 'Arquivar não apaga as escolhas.');

        $audit = DB::table('audit_log')
            ->where('company_id', $mine['company']->id)
            ->where('action', ItemConfigurationService::AUDIT_ARCHIVED)
            ->where('entity', 'quote_item_configuration')
            ->where('entity_id', $configuration->id)
            ->first();

        $this->assertNotNull($audit, 'O arquivamento deve gerar auditoria.');
        $this->assertSame($mine['user']->id, (int) $audit->user_id);

        $before = json_decode((string) $audit->before_json, true);
        $after = json_decode((string) $audit->after_json, true);

        $this->assertSame('draft', $before['status']);
        $this->assertSame('archived', $after['status']);
        $this->assertNotNull($after['archived_at']);

        // Terminal: nem novo `archive`, nem edição — e o registro continua lá.
        $this->assertValidationFailure(
            fn () => $this->service()->archive(
                $mine['company']->id,
                $configuration->id,
                $mine['user']->id,
                $this->request()
            ),
            'status'
        );

        $this->assertSame(
            $configuration->id,
            $this->service()->find($mine['company']->id, $configuration->id)->id,
            'Arquivar é estado, não exclusão.'
        );
        $this->assertSame(1, QuoteItemConfiguration::query()
            ->where('company_id', $mine['company']->id)
            ->count());

        // Isolamento na escrita: o id do outro tenant responde 404 e nada muda lá.
        $foreignConfiguration = $this->createConfiguration($other, 'Do vizinho');

        $this->assertItemCostFailure(
            fn () => $this->service()->update(
                $mine['company']->id,
                $foreignConfiguration->id,
                ['width_m' => '0.1'],
                $mine['user']->id,
                $this->request()
            ),
            ItemCostCodes::NOT_FOUND,
            'id',
            ItemCostCodes::HTTP_NOT_FOUND
        );

        $this->assertItemCostFailure(
            fn () => $this->service()->archive(
                $mine['company']->id,
                $foreignConfiguration->id,
                $mine['user']->id,
                $this->request()
            ),
            ItemCostCodes::NOT_FOUND,
            'id',
            ItemCostCodes::HTTP_NOT_FOUND
        );

        $untouched = QuoteItemConfiguration::query()->findOrFail($foreignConfiguration->id);

        $this->assertSame('0.9000', $untouched->width_m);
        $this->assertSame(QuoteItemConfiguration::STATUS_DRAFT, $untouched->status);
        $this->assertNull($untouched->archived_at);
    }

    /**
     * 17 — P-05/D-B1-08: a medida é `decimal(10,4)` em metros e o serviço
     * normaliza com escala fixa, **sem arredondar**. Cinco casas, `float`, zero,
     * negativa, texto vazio, texto não numérico e mais de seis dígitos inteiros
     * são recusados como `422` de campo **sem** `code` (não é erro catalogado de
     * §11.1) e nada é gravado; `null` limpa a medida de forma explícita.
     */
    public function test_create_rejects_measures_outside_the_four_decimal_scale(): void
    {
        $fixture = $this->createFixture();

        $choices = [
            $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
        ];

        // `0.12345` é o caso que motiva a regra: aceitar `float` o transformaria
        // em `0.1235` em silêncio, que é exatamente o que a escala 4 proíbe.
        $invalid = [
            'width_m' => ['0.12345', 1.5, '0', '-0.5', '', 'abc', '1234567'],
            'height_m' => ['0.12345', 1.5],
        ];

        foreach ($invalid as $field => $values) {
            foreach ($values as $value) {
                $this->assertValidationFailure(
                    function () use ($fixture, $choices, $field, $value): void {
                        $this->service()->create(
                            $fixture['company']->id,
                            $this->payload($fixture, $choices, [$field => $value]),
                            $fixture['user']->id,
                            $this->request()
                        );
                    },
                    $field
                );
            }
        }

        $this->assertSame(0, QuoteItemConfiguration::query()->count(), 'Medida inválida não grava nada.');

        $configuration = $this->service()->create(
            $fixture['company']->id,
            $this->payload($fixture, $choices, ['width_m' => '0.5', 'height_m' => 2]),
            $fixture['user']->id,
            $this->request()
        );

        $this->assertSame('0.5000', $configuration->width_m);
        $this->assertSame('2.0000', $configuration->height_m, '`int` também é decimal, na escala 4.');

        $cleared = $this->service()->update(
            $fixture['company']->id,
            $configuration->id,
            ['width_m' => null],
            $fixture['user']->id,
            $this->request()
        );

        $this->assertNull($cleared->width_m, '`null` limpa a medida de forma explícita.');
        $this->assertSame('2.0000', $cleared->height_m, 'A outra medida não foi tocada.');
    }

    /**
     * 18 — §11.1: o catálogo de L2 tem os **19** códigos com status e mensagem, e
     * este serviço **não** emite as dez linhas de §8.2 do `CostRuleValidator`/da
     * escrita da regra (F4) — `measure_missing`, as seis `rule_*`, as duas
     * acrescentadas pela `F4-HTTP-02` (`rule_not_found` por `D-2`,
     * `reference_not_found` por `D-6`) e a décima nona da `CORR-01`
     * (`rule_code_duplicated`, §8.2 linha 19) —, que nascem no catálogo e são
     * emitidas pela escrita da regra.
     *
     * **[R6.3]** A contagem passa de **18** para **19** com o código da
     * `GRAF-COM-B1-CORR-01`: o catálogo é a fonte única, e a fronteira continua
     * sendo a mesma — configuração não emite código de regra.
     */
    public function test_catalog_has_all_sixteen_codes_and_service_does_not_emit_cost_rule_codes(): void
    {
        $this->assertCount(19, ItemCostCodes::codes(), '§11.1 tem 19 códigos de L2 (18 da R6.2 + `rule_code_duplicated` da R6.3).');

        $examples = ['{atributo}' => 'Acabamento', '{regra}' => 'Área', '{effect_type}' => 'x', '{n}' => 1];

        foreach (ItemCostCodes::codes() as $code) {
            $parameters = [];

            foreach (ItemCostCodes::REQUIRED_PARAMETERS[$code] ?? [] as $label) {
                $this->assertArrayHasKey($label, $examples, "Rótulo {$label} de {$code} sem exemplo no teste.");
                $parameters[$label] = $examples[$label];
            }

            $this->assertContains(ItemCostCodes::status($code), [404, 409, 422], $code);
            $this->assertNotSame('', trim(ItemCostCodes::message($code, $parameters)), $code);
        }

        $constants = (new \ReflectionClass(ItemCostCodes::class))->getConstants();

        $names = array_keys(array_filter(
            $constants,
            static fn (mixed $value): bool => is_string($value) && str_starts_with($value, 'configuration.')
        ));

        $this->assertCount(19, $names, 'Constantes de código em §11.1: 19, nem uma a mais.');

        foreach ($names as $name) {
            $this->assertContains($constants[$name], ItemCostCodes::codes(), "{$name} fora do catálogo.");
        }

        // Fronteira de fase: as dez linhas de §8.2 do F4 vivem no catálogo, não
        // no serviço de configuração.
        $l3 = [
            'MEASURE_MISSING',
            'RULE_EFFECT_UNSUPPORTED',
            'RULE_TARGET_FOREIGN',
            'RULE_CONDITION_INVALID',
            'RULE_CONFLICT',
            'RULE_MONEY_FORBIDDEN',
            'RULE_PRECEDENCE_DUPLICATED',
            'RULE_NOT_FOUND',
            'REFERENCE_NOT_FOUND',
            'RULE_CODE_DUPLICATED',
        ];

        $file = (new \ReflectionClass(ItemConfigurationService::class))->getFileName();

        $this->assertIsString($file);

        $source = (string) file_get_contents($file);

        $this->assertNotSame('', $source);

        foreach ($l3 as $name) {
            $this->assertArrayHasKey($name, $constants, "{$name} precisa existir em §11.1.");

            $this->assertStringNotContainsString(
                'ItemCostCodes::' . $name,
                $source,
                "{$name} é do `CostRuleValidator`/da escrita da regra (F4): este serviço não pode emiti-lo."
            );
        }
    }

    /**
     * 19 — C01 (`F3-CF-02D`): `value_number` só aceita a **forma decimal**.
     *
     * Notação exponencial derrubava o serviço: `bcadd()` lança `ValueError` com
     * `1e5`/`1E5`/`1e-3`, e `ValueError` não é `ValidationException` — nenhum
     * handler de domínio o captura, então a resposta era **500** em vez do `422
     * configuration.choice_type_mismatch` que §8.2 linha 4 manda.
     *
     * O caso é sensível de propósito: se o serviço voltar a chamar `bcadd()` sem
     * conferir a forma, este teste quebra com `Error` (e não com falha de
     * asserção) — que é a diferença entre 500 e 422.
     */
    public function test_create_rejects_number_values_in_exponential_notation(): void
    {
        $fixture = $this->createFixture();

        foreach (['1e5', '1E5', '1e-3', '2.5E+3', '1E-5'] as $value) {
            $exception = $this->assertItemCostFailure(
                fn () => $this->service()->create(
                    $fixture['company']->id,
                    $this->payload($fixture, [
                        $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                        $this->choice($fixture, 'colors', ['value_number' => $value]),
                    ]),
                    $fixture['user']->id,
                    $this->request()
                ),
                ItemCostCodes::CHOICE_TYPE_MISMATCH,
                'choices.1.value',
                ItemCostCodes::HTTP_UNPROCESSABLE
            );

            $this->assertStringContainsString('Cores', $exception->getMessage(), "Expoente `{$value}`.");
        }

        $this->assertSame(
            0,
            QuoteItemConfiguration::query()->count(),
            'Expoente é 422 e não grava nada.'
        );
    }

    /**
     * 20 — C02 (`F3-CF-02D`): a **quinta casa** é recusada, nunca truncada.
     *
     * `bcadd($valor, '0', 4)` truncava `0.12345` em `0.1234` e devolvia sucesso:
     * perda de precisão silenciosa, exatamente o que D-B1-08 proíbe. O limite é o
     * `decimal(15,4)` da coluna — a mesma regra que o cenário 17 aplica à medida.
     */
    public function test_create_rejects_number_values_with_more_than_four_decimals(): void
    {
        $fixture = $this->createFixture();

        foreach (['0.12345', '9.99999', '1.00001', '99999999999.99999'] as $value) {
            $this->assertItemCostFailure(
                fn () => $this->service()->create(
                    $fixture['company']->id,
                    $this->payload($fixture, [
                        $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                        $this->choice($fixture, 'colors', ['value_number' => $value]),
                    ]),
                    $fixture['user']->id,
                    $this->request()
                ),
                ItemCostCodes::CHOICE_TYPE_MISMATCH,
                'choices.1.value',
                ItemCostCodes::HTTP_UNPROCESSABLE
            );
        }

        $this->assertSame(
            0,
            QuoteItemConfiguration::query()->count(),
            'Recusar em vez de truncar: `0.12345` não pode existir como `0.1234`.'
        );
    }

    /**
     * 21 — C02 (`F3-CF-02D`): normalização na escala 4 e os **limites** de
     * `decimal(15,4)` (11 dígitos inteiros + 4 decimais, com sinal).
     *
     * Os limites são provados pelos valores que a coluna comporta
     * (`99999999999.9999` e o simétrico negativo) e pelos que ela não comporta (12
     * dígitos inteiros): aceitar o excedente faria o `INSERT` estourar no MySQL e
     * virar 500.
     */
    public function test_number_values_normalize_at_scale_four_and_respect_decimal_15_4_limits(): void
    {
        $fixture = $this->createFixture();
        $colors = $fixture['attributes']['colors']->id;

        $accepted = [
            '4.5' => '4.5000',
            '0.0001' => '0.0001',
            '9.9999' => '9.9999',
            '12.3456' => '12.3456',
            ' 4.25 ' => '4.2500',
            '99999999999.9999' => '99999999999.9999',
            '-99999999999.9999' => '-99999999999.9999',
            '-0.0001' => '-0.0001',
        ];

        foreach ($accepted as $input => $expected) {
            $configuration = $this->service()->create(
                $fixture['company']->id,
                $this->payload($fixture, [
                    $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                    $this->choice($fixture, 'colors', ['value_number' => $input]),
                ]),
                $fixture['user']->id,
                $this->request()
            );

            $this->assertSame(
                $expected,
                $this->storedChoiceValue($configuration->id, $colors, 'value_number'),
                "Entrada `{$input}` precisa ser gravada como `{$expected}`."
            );
        }

        // `int` também é decimal na escala 4 — mesma regra da medida (cenário 17).
        $integer = $this->service()->create(
            $fixture['company']->id,
            $this->payload($fixture, [
                $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                $this->choice($fixture, 'colors', ['value_number' => 7]),
            ]),
            $fixture['user']->id,
            $this->request()
        );

        $this->assertSame('7.0000', $this->storedChoiceValue($integer->id, $colors, 'value_number'));

        foreach (['100000000000', '100000000000.0000', '-100000000000.0000', '123456789012'] as $value) {
            $this->assertItemCostFailure(
                fn () => $this->service()->create(
                    $fixture['company']->id,
                    $this->payload($fixture, [
                        $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                        $this->choice($fixture, 'colors', ['value_number' => $value]),
                    ]),
                    $fixture['user']->id,
                    $this->request()
                ),
                ItemCostCodes::CHOICE_TYPE_MISMATCH,
                'choices.1.value',
                ItemCostCodes::HTTP_UNPROCESSABLE
            );
        }
    }

    /**
     * 22 — C03 (`F3-CF-02D`): `value_text` é `varchar(255)`; 256 caracteres são
     * **recusados**, não cortados.
     *
     * O serviço truncava com `mb_substr($texto, 0, 255)`: gravava 255 dos 256
     * caracteres digitados e devolvia sucesso, sem dizer que algo se perdeu. A
     * contagem é de **caracteres** (`mb_strlen`), coerente com `utf8mb4` — 255
     * caracteres acentuados ocupam 510 bytes e continuam válidos.
     */
    public function test_choice_text_above_255_characters_is_rejected_instead_of_truncated(): void
    {
        $fixture = $this->createFixture();
        $note = $fixture['attributes']['note']->id;

        $limit = str_repeat('A', 255);

        // 255 caracteres com espaço em volta: o `trim` normaliza e grava íntegro.
        $configuration = $this->service()->create(
            $fixture['company']->id,
            $this->payload($fixture, [
                $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                $this->choice($fixture, 'note', ['value_text' => '  ' . $limit . '  ']),
            ]),
            $fixture['user']->id,
            $this->request()
        );

        $this->assertSame($limit, $this->storedChoiceValue($configuration->id, $note, 'value_text'));

        // Multibyte: o limite é de caracteres, não de bytes.
        $accented = str_repeat('ç', 255);

        $updated = $this->service()->update(
            $fixture['company']->id,
            $configuration->id,
            [
                'choices' => [
                    $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                    $this->choice($fixture, 'note', ['value_text' => $accented]),
                ],
            ],
            $fixture['user']->id,
            $this->request()
        );

        $this->assertSame($accented, $this->storedChoiceValue($updated->id, $note, 'value_text'));

        $this->assertItemCostFailure(
            fn () => $this->service()->update(
                $fixture['company']->id,
                $configuration->id,
                [
                    'choices' => [
                        $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                        $this->choice($fixture, 'note', ['value_text' => str_repeat('B', 256)]),
                    ],
                ],
                $fixture['user']->id,
                $this->request()
            ),
            ItemCostCodes::CHOICE_TYPE_MISMATCH,
            'choices.1.value',
            ItemCostCodes::HTTP_UNPROCESSABLE
        );

        $this->assertSame(
            $accented,
            $this->storedChoiceValue($configuration->id, $note, 'value_text'),
            'A recusa não corta nem altera o que já estava gravado.'
        );
    }

    /**
     * 23 — C04 (`F3-CF-02D`): `update` e `archive` leem a configuração com
     * `SELECT ... FOR UPDATE`, **antes** de qualquer leitura de estado, e a trava
     * é escopada por empresa.
     *
     * Sem a trava, dois `archive` concorrentes leem `draft`, gravam `archived` duas
     * vezes e o segundo publica `before.status = draft` — um `before` falso,
     * porque a linha já estava arquivada quando a escrita efetivou.
     *
     * O teste aqui é **estrutural** (ordem e escopo da consulta emitida). A prova
     * de bloqueio real, com duas conexões, é o roteiro
     * `docs/reports/evidence/GRAF-COM-B1-F3-CF-02D/f3cf02d-concorrencia.php`: o
     * harness de `DatabaseTransactions` roda tudo em **uma** transação, e uma
     * segunda conexão não enxerga linha não confirmada — logo uma "concorrência"
     * aqui seria apenas sequencial e não valeria como prova.
     */
    public function test_update_and_archive_lock_the_row_before_reading_state(): void
    {
        $mine = $this->createFixture('Empresa A');
        $other = $this->createFixture('Empresa B');

        $configuration = $this->createConfiguration($mine);

        $operations = [
            'update' => fn () => $this->service()->update(
                $mine['company']->id,
                $configuration->id,
                ['width_m' => '0.8'],
                $mine['user']->id,
                $this->request()
            ),
            'archive' => fn () => $this->service()->archive(
                $mine['company']->id,
                $configuration->id,
                $mine['user']->id,
                $this->request()
            ),
        ];

        foreach ($operations as $operation => $call) {
            $queries = $this->queriesOf($call);

            $lock = $this->firstQueryIndex($queries, '/\bfor update\b/i');

            $this->assertNotNull($lock, "`{$operation}` precisa emitir `SELECT ... FOR UPDATE`.");

            $this->assertSame(
                $this->firstQueryIndex($queries, '/from\s+`quote_item_configurations`/i'),
                $lock,
                "`{$operation}` trava antes de ler o estado: a leitura bloqueante é a primeira consulta à tabela."
            );

            $this->assertCount(
                1,
                $this->lockQueries($queries),
                "`{$operation}` adquire **uma** trava: uma linha, uma tabela, sem inversão de ordem."
            );

            $sql = (string) $queries[$lock]['query'];

            $this->assertStringContainsString('`company_id` = ?', $sql, 'A trava é escopada por empresa.');
            $this->assertContains(
                (string) $mine['company']->id,
                $this->queryBindings($queries[$lock]),
                'O `company_id` da própria empresa é o primeiro filtro da leitura bloqueante.'
            );
        }

        // Isolamento preservado com a trava: a configuração do vizinho continua 404
        // e a linha dele **não** entra na consulta bloqueante.
        $foreign = $this->createConfiguration($other, 'Do vizinho');

        $queries = $this->queriesOf(fn () => $this->assertItemCostFailure(
            fn () => $this->service()->update(
                $mine['company']->id,
                $foreign->id,
                ['width_m' => '0.1'],
                $mine['user']->id,
                $this->request()
            ),
            ItemCostCodes::NOT_FOUND,
            'id',
            ItemCostCodes::HTTP_NOT_FOUND
        ));

        $lock = $this->firstQueryIndex($queries, '/\bfor update\b/i');

        $this->assertNotNull($lock, 'A leitura bloqueante acontece antes de descobrir que a linha não é da empresa.');
        $this->assertStringContainsString('`company_id` = ?', (string) $queries[$lock]['query']);
        $this->assertNotContains(
            (string) $other['company']->id,
            $this->queryBindings($queries[$lock]),
            'A empresa vizinha não entra na consulta bloqueante.'
        );

        $untouched = QuoteItemConfiguration::query()->findOrFail($foreign->id);

        $this->assertSame('0.9000', $untouched->width_m);
        $this->assertSame(QuoteItemConfiguration::STATUS_DRAFT, $untouched->status);
    }

    /**
     * 24 — C04 (`F3-CF-02D`), preservação: a falha dentro da transação não deixa
     * estado parcial, não publica auditoria e **libera** a trava — a operação
     * seguinte funciona normalmente.
     *
     * O `update` inválido envia medida **e** escolha: a medida é gravada antes de a
     * escolha ser resolvida (é ela que falha), então o estado só fica intacto se o
     * `rollback` realmente acontecer.
     */
    public function test_failed_write_preserves_state_and_audit_and_releases_the_lock(): void
    {
        $fixture = $this->createFixture();
        $companyId = $fixture['company']->id;
        $note = $fixture['attributes']['note']->id;

        $configuration = $this->createConfiguration($fixture, 'Rascunho original');

        $this->assertSame(0, $this->auditCount($companyId, $configuration->id, ItemConfigurationService::AUDIT_UPDATED));

        $this->assertItemCostFailure(
            fn () => $this->service()->update(
                $companyId,
                $configuration->id,
                [
                    'width_m' => '0.5',
                    'choices' => [
                        $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                        $this->choice($fixture, 'colors', ['value_number' => '0.12345']),
                    ],
                ],
                $fixture['user']->id,
                $this->request()
            ),
            ItemCostCodes::CHOICE_TYPE_MISMATCH,
            'choices.1.value',
            ItemCostCodes::HTTP_UNPROCESSABLE
        );

        $persisted = QuoteItemConfiguration::query()->findOrFail($configuration->id);

        $this->assertSame('0.9000', $persisted->width_m, 'A medida enviada junto não foi gravada: houve rollback.');
        $this->assertSame(QuoteItemConfiguration::STATUS_DRAFT, $persisted->status);
        $this->assertSame(
            'Rascunho original',
            $this->storedChoiceValue($configuration->id, $note, 'value_text'),
            'As escolhas antigas continuam intactas.'
        );
        $this->assertSame(
            0,
            $this->auditCount($companyId, $configuration->id, ItemConfigurationService::AUDIT_UPDATED),
            'Falha não publica auditoria.'
        );

        // A linha **não** ficou travada: a próxima operação entra normalmente.
        $updated = $this->service()->update(
            $companyId,
            $configuration->id,
            ['width_m' => '0.7'],
            $fixture['user']->id,
            $this->request()
        );

        $this->assertSame('0.7000', $updated->width_m);
        $this->assertSame(1, $this->auditCount($companyId, $configuration->id, ItemConfigurationService::AUDIT_UPDATED));

        // `archive` já arquivado: 422 fora de `draft`, sem nova auditoria e sem
        // reescrever `archived_at`.
        $archived = $this->service()->archive(
            $companyId,
            $configuration->id,
            $fixture['user']->id,
            $this->request()
        );

        $archivedAt = $archived->archived_at?->toDateTimeString();

        // `assertValidationFailure` já confere que a recusa **não** é código de
        // §11.1: estado fora de `draft` é 422 de campo, sem `code` no envelope.
        $this->assertValidationFailure(
            fn () => $this->service()->archive(
                $companyId,
                $configuration->id,
                $fixture['user']->id,
                $this->request()
            ),
            'status'
        );

        $reloaded = QuoteItemConfiguration::query()->findOrFail($configuration->id);

        $this->assertSame(1, $this->auditCount($companyId, $configuration->id, ItemConfigurationService::AUDIT_ARCHIVED));
        $this->assertSame($archivedAt, $reloaded->archived_at?->toDateTimeString(), 'A recusa não reescreve `archived_at`.');
    }

    // -----------------------------------------------------------------
    // Infraestrutura do teste
    // -----------------------------------------------------------------

    private function service(): ItemConfigurationService
    {
        return $this->app->make(ItemConfigurationService::class);
    }

    /**
     * `Request` de transporte para `AuditLogService::log`.
     *
     * Não há HTTP nesta fase (sem controller/rota): o objeto só carrega
     * método/rota/IP para o registro de auditoria.
     */
    private function request(): Request
    {
        return Request::create('/api/v1/commercial/item-configurations', 'POST', [], [], [], [
            'HTTP_ACCEPT' => 'application/json',
        ]);
    }

    /**
     * Confere a falha de domínio de L2 no envelope de §11.3: código, campo
     * ancorado, status HTTP e o corpo que `render()` publica.
     */
    private function assertItemCostFailure(
        callable $operation,
        string $expectedCode,
        string $expectedField,
        int $expectedStatus
    ): ItemConfigurationException {
        try {
            $operation();
        } catch (ItemConfigurationException $exception) {
            $this->assertSame($expectedCode, $exception->itemCostCode(), 'Código de §11.1.');
            $this->assertSame($expectedField, $exception->field(), 'Campo ancorado em `errors`.');
            $this->assertSame($expectedStatus, $exception->status, 'Status HTTP de §11.1.');
            $this->assertArrayHasKey(
                $expectedField,
                $exception->errors(),
                'O erro precisa estar ancorado no campo, não em `errors` genérico.'
            );

            $payload = $exception->render($this->request())->getData(true);

            $this->assertSame($expectedStatus, $exception->render($this->request())->getStatusCode());
            $this->assertSame($expectedCode, $payload['code']);
            $this->assertSame($exception->getMessage(), $payload['message']);
            $this->assertArrayHasKey($expectedField, $payload['errors']);

            return $exception;
        }

        $this->fail("Esperava a falha {$expectedCode} em {$expectedField}.");
    }

    /**
     * Consultas SQL emitidas durante a operação, na ordem em que chegaram ao banco
     * (query log do Laravel), com `query` e `bindings`.
     *
     * O log é ligado só durante a chamada e desligado no `finally`: nenhum outro
     * cenário depende dele e o coletor não pode vazar para fora do teste.
     *
     * @return array<int, array<string, mixed>>
     */
    private function queriesOf(callable $operation): array
    {
        DB::flushQueryLog();
        DB::enableQueryLog();

        try {
            $operation();
        } finally {
            $queries = DB::getQueryLog();

            DB::disableQueryLog();
            DB::flushQueryLog();
        }

        return $queries;
    }

    /**
     * Índice da primeira consulta que casa com o padrão, ou `null` se nenhuma casa.
     *
     * @param  array<int, array<string, mixed>>  $queries
     */
    private function firstQueryIndex(array $queries, string $pattern): ?int
    {
        foreach ($queries as $index => $entry) {
            if (preg_match($pattern, (string) ($entry['query'] ?? '')) === 1) {
                return (int) $index;
            }
        }

        return null;
    }

    /**
     * Apenas as consultas bloqueantes (`SELECT ... FOR UPDATE`) do log.
     *
     * @param  array<int, array<string, mixed>>  $queries
     * @return array<int, array<string, mixed>>
     */
    private function lockQueries(array $queries): array
    {
        return array_values(array_filter(
            $queries,
            static fn (array $entry): bool => preg_match('/\bfor update\b/i', (string) ($entry['query'] ?? '')) === 1
        ));
    }

    /**
     * Bindings de uma consulta do log, todos como string (para comparar com ids sem
     * depender do tipo que o driver devolveu).
     *
     * @param  array<string, mixed>  $entry
     * @return array<int, string>
     */
    private function queryBindings(array $entry): array
    {
        return array_map(
            static fn (mixed $binding): string => (string) $binding,
            (array) ($entry['bindings'] ?? [])
        );
    }

    /**
     * Valor **cru** da coluna da escolha, lido direto da tabela (sem cast do
     * model), para conferir exatamente o que o MySQL guardou — inclusive a escala 4
     * de `value_number` e o texto íntegro de `value_text`.
     */
    private function storedChoiceValue(int $configurationId, int $attributeId, string $column): ?string
    {
        $value = DB::table('quote_item_configuration_choices')
            ->where('quote_item_configuration_id', $configurationId)
            ->where('catalog_item_attribute_id', $attributeId)
            ->value($column);

        return $value === null ? null : (string) $value;
    }

    /**
     * Quantas entradas de auditoria existem para a configuração naquela ação.
     */
    private function auditCount(int $companyId, int $configurationId, string $action): int
    {
        return DB::table('audit_log')
            ->where('company_id', $companyId)
            ->where('action', $action)
            ->where('entity', 'quote_item_configuration')
            ->where('entity_id', $configurationId)
            ->count();
    }

    /**
     * Falha de entrada **sem** código de §11.1 (tipo incompatível de escolha,
     * medida inválida, configuração fora de `draft`): `ValidationException` pura,
     * 422 e sem `code` no envelope.
     */
    private function assertValidationFailure(callable $operation, string $expectedField): ValidationException
    {
        try {
            $operation();
        } catch (ValidationException $exception) {
            $this->assertFalse(
                $exception instanceof ItemConfigurationException,
                'Este caso não é um erro catalogado de L2: não deve carregar `code`.'
            );
            $this->assertSame(422, $exception->status);
            $this->assertArrayHasKey($expectedField, $exception->errors());

            return $exception;
        }

        $this->fail("Esperava ValidationException em {$expectedField}.");
    }

    /**
     * Payload de criação, no formato que o `*Request` de F4 entrega ao serviço.
     *
     * @param  array<string, mixed>  $fixture
     * @param  array<int, array<string, mixed>>  $choices
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function payload(array $fixture, array $choices, array $overrides = []): array
    {
        return array_merge([
            'catalog_item_id' => $fixture['item']->id,
            'width_m' => '0.9',
            'height_m' => '1.2',
            'choices' => $choices,
        ], $overrides);
    }

    /**
     * Uma escolha do payload: atributo da fixture + valores do caso.
     *
     * @param  array<string, mixed>  $fixture
     * @param  array<string, mixed>  $values
     * @return array<string, mixed>
     */
    private function choice(array $fixture, string $attribute, array $values): array
    {
        return array_merge(
            ['catalog_item_attribute_id' => $fixture['attributes'][$attribute]->id],
            $values
        );
    }

    /**
     * Configuração em `draft` da fixture, com as duas escolhas mínimas (o
     * `Acabamento` obrigatório e uma observação livre).
     *
     * @param  array<string, mixed>  $fixture
     */
    private function createConfiguration(array $fixture, string $note = 'Configuração'): QuoteItemConfiguration
    {
        return $this->service()->create(
            $fixture['company']->id,
            $this->payload($fixture, [
                $this->choice($fixture, 'finish', ['option_id' => $fixture['options']['fosco']->id]),
                $this->choice($fixture, 'note', ['value_text' => $note]),
            ]),
            $fixture['user']->id,
            $this->request()
        );
    }

    /**
     * Empresa completa: catálogo, ficha com **versão ativa e rascunho** e o
     * usuário dono.
     *
     * Tudo é criado por model porque nesta fase não existe rota (F3-CF-02B) — o
     * sujeito do teste é o serviço, não a camada HTTP.
     *
     * @return array<string, mixed>
     */
    private function createFixture(?string $label = null): array
    {
        $company = $this->createCompany($label ?? 'Configuração ' . uniqid());
        $user = $this->createUser($company);

        $category = $this->createCategory($company, $user);

        $item = $this->createItem($company, 'CFG-ITEM', $category, $user);

        // Os quatro `value_type` mais um segundo `single_select` opcional: é ele
        // que permite provar "opção de outro atributo" sem repetir atributo no
        // mesmo payload (o repetido falha antes, em outra regra).
        $finish = $this->createAttribute($company, $item, 'Acabamento', CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT, true, 1);
        $paper = $this->createAttribute($company, $item, 'Papel', CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT, false, 2);
        $note = $this->createAttribute($company, $item, 'Observação', CatalogItemAttribute::VALUE_TYPE_TEXT, false, 3);
        $colors = $this->createAttribute($company, $item, 'Cores', CatalogItemAttribute::VALUE_TYPE_NUMBER, false, 4);
        $varnish = $this->createAttribute($company, $item, 'Verniz', CatalogItemAttribute::VALUE_TYPE_BOOLEAN, false, 5);

        $options = [
            'fosco' => $this->createOption($company, $finish, 'Fosco', 1),
            'brilhante' => $this->createOption($company, $finish, 'Brilhante', 2),
            'couche' => $this->createOption($company, $paper, 'Couché', 1),
        ];

        // A versão ativa é a 1 e o rascunho é a 2: a mais **nova** é o rascunho,
        // então o cenário 1 prova que "versão ativa" não é "última versão".
        $sheet = $this->createSheet($company, $item, 'FT-CFG', $user);
        $version = $this->createVersion($company, $sheet, TechnicalSheetVersion::STATUS_ACTIVE, 1, $user);
        $draft = $this->createVersion($company, $sheet, TechnicalSheetVersion::STATUS_DRAFT, 2, $user);

        return [
            'company' => $company,
            'user' => $user,
            'category' => $category,
            'item' => $item,
            'sheet' => $sheet,
            'version' => $version,
            'draft' => $draft,
            'attributes' => [
                'finish' => $finish,
                'paper' => $paper,
                'note' => $note,
                'colors' => $colors,
                'varnish' => $varnish,
            ],
            'options' => $options,
        ];
    }

    private function createCompany(string $label): Company
    {
        return Company::create([
            'name' => $label . ' ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);
    }

    private function createUser(Company $company): User
    {
        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Comercial ' . uniqid(),
            'is_active' => true,
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Usuário da configuração',
            'email' => 'configuracao-' . uniqid() . '@example.com',
            'password' => Hash::make('Password#123'),
            'role' => 'admin',
            'status' => 'active',
        ]);

        UserCompanyAccess::create([
            'user_id' => $user->id,
            'company_id' => $company->id,
            'role' => 'admin',
            'is_active' => true,
            'is_default' => true,
        ]);

        return $user;
    }

    private function createCategory(Company $company, ?User $user = null): CatalogCategory
    {
        return CatalogCategory::create([
            'company_id' => $company->id,
            'name' => 'Impressos ' . uniqid(),
            'description' => null,
            'status' => CatalogCategory::STATUS_ACTIVE,
            'created_by' => $user?->id,
            'updated_by' => $user?->id,
        ]);
    }

    private function createItem(
        Company $company,
        string $code,
        ?CatalogCategory $category = null,
        ?User $user = null
    ): CatalogItem {
        $category ??= $this->createCategory($company, $user);

        return CatalogItem::create([
            'company_id' => $company->id,
            'catalog_category_id' => $category->id,
            'code' => $code,
            'name' => 'Cartão de visita ' . $code,
            'description' => null,
            'modality' => CatalogItem::MODALITY_CUSTOMIZABLE,
            'unit' => CatalogItem::UNIT_THOUSAND,
            'status' => CatalogItem::STATUS_ACTIVE,
            'notes' => null,
            'created_by' => $user?->id,
            'updated_by' => $user?->id,
        ]);
    }

    private function createAttribute(
        Company $company,
        CatalogItem $item,
        string $name,
        string $valueType,
        bool $isRequired,
        int $position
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

    private function createOption(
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

    private function createSheet(
        Company $company,
        CatalogItem $item,
        string $code,
        ?User $user = null
    ): TechnicalSheet {
        return TechnicalSheet::create([
            'company_id' => $company->id,
            'catalog_item_id' => $item->id,
            'code' => $code,
            'name' => 'Ficha ' . $code,
            'notes' => null,
            'last_version_number' => 2,
            'created_by' => $user?->id,
            'updated_by' => $user?->id,
        ]);
    }

    /**
     * Versão da ficha com os guards de unicidade já materializados, como o
     * `TechnicalSheetService` faria: `1` no guard do status, `NULL` no outro.
     */
    private function createVersion(
        Company $company,
        TechnicalSheet $sheet,
        string $status,
        int $version,
        ?User $user = null
    ): TechnicalSheetVersion {
        $isActive = $status === TechnicalSheetVersion::STATUS_ACTIVE;

        return TechnicalSheetVersion::create([
            'company_id' => $company->id,
            'technical_sheet_id' => $sheet->id,
            'version' => $version,
            'status' => $status,
            'active_guard' => $isActive ? 1 : null,
            'draft_guard' => $status === TechnicalSheetVersion::STATUS_DRAFT ? 1 : null,
            'base_quantity' => '1',
            'base_unit' => CatalogItem::UNIT_UNIT,
            'commercial_unit_factor' => null,
            'effective_from' => null,
            'notes' => null,
            'activated_at' => $isActive ? now() : null,
            'activated_by' => $isActive ? $user?->id : null,
            'inactivated_at' => null,
            'inactivated_by' => null,
            'created_by' => $user?->id,
            'updated_by' => $user?->id,
        ]);
    }
}
