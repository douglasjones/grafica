<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Commercial\Controllers\ItemConfigurationController;
use App\Modules\Commercial\Models\CatalogAttributeOption;
use App\Modules\Commercial\Models\CatalogCategory;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\CatalogItemAttribute;
use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Services\ItemConfigurationService;
use App\Modules\Commercial\Support\ItemCostCodes;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use App\Modules\TechnicalSheets\Models\TechnicalSheet;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B1-ARQ-02 R4 §5.2/§5.3/§5.5/§8.2 — camada HTTP da configuração
 * de item comercial (`F3`, CB1-08…CB1-11).
 *
 * O teste é **de transporte**, não de domínio: `ItemConfigurationServiceTest`
 * já prova as regras de §8.2 e §5.5 chamando o serviço direto. Aqui o caminho é
 * o de produção — login real, token Sanctum, `CompanyContext`,
 * `module.permission`, controller, presenter — e o que se verifica é o que só
 * existe nesse caminho:
 *
 * - **status HTTP e envelope** de §11.3 (`code` aditivo, `errors.<campo>`): é a
 *   rota que traduz `configuration.locked` em `409` em vez de deixar o
 *   `ValidationException` virar `422` — se o mapeamento quebrar, o cliente
 *   reenvia o que nunca será aceito;
 * - **camada 1** (§8.1): payload inválido é recusado pelo `*Request` **sem**
 *   chegar ao serviço e sem gravar nada;
 * - **campos que o cliente não decide** (§5.3/§5.5): `company_id`,
 *   `technical_sheet_version_id`, `status` e `linked_to_quote_item` enviados
 *   são ignorados, não aceitos (T-CF-08);
 * - **isolamento** (§8.6, T-IS-01…03) pelo caminho real: item e configuração
 *   de outra empresa respondem `404` indistinguível e a listagem não vaza;
 * - **contrato das rotas auxiliares** `/options` e `/permissions` (CB1-08), que
 *   não têm serviço de escrita e só existem no HTTP.
 */
class ItemConfigurationHttpTest extends TestCase
{
    use DatabaseTransactions;

    /**
     * CB1-09 — criação feliz pelo caminho de produto: `201`, versão **pinada
     * pelo servidor**, estado `draft`, escolhas persistidas e auditoria com
     * `origin` de API (B0.1).
     */
    public function test_store_creates_draft_configuration_and_pins_active_version(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [$user, $token] = $this->createActor($company, ['view' => true, 'create' => true]);
        $fixture = $this->createItemFixture($company, $user);

        $response = $this->asUser($token)->postJson('/api/v1/commercial/configurations', [
            'catalog_item_id' => $fixture['item']->id,
            'width_m' => '0.9000',
            'height_m' => '1.2000',
            'choices' => [
                [
                    'catalog_item_attribute_id' => $fixture['attributes']['finish']->id,
                    'option_id' => $fixture['options']['fosco']->id,
                ],
                [
                    'catalog_item_attribute_id' => $fixture['attributes']['note']->id,
                    'value_text' => '  Laminação fosca  ',
                ],
            ],
            // Campos que o cliente **não** decide (§5.3, T-CF-08): precisam ser
            // ignorados, não recusados.
            'technical_sheet_version_id' => $fixture['draft']->id,
            'status' => QuoteItemConfiguration::STATUS_READY,
            'linked_to_quote_item' => true,
            'company_id' => 999999,
        ]);

        $configurationId = (int) $response->assertCreated()
            ->assertJsonPath('message', 'Configuração de item criada com sucesso.')
            ->assertJsonPath('data.status', QuoteItemConfiguration::STATUS_DRAFT)
            ->assertJsonPath('data.linked_to_quote_item', false)
            ->assertJsonPath('data.technical_sheet.version_id', $fixture['version']->id)
            ->assertJsonPath('data.technical_sheet.version_status', TechnicalSheetVersion::STATUS_ACTIVE)
            ->assertJsonPath('data.technical_sheet.code', $fixture['sheet']->code)
            ->assertJsonPath('data.catalog_item.id', $fixture['item']->id)
            ->assertJsonPath('data.width_m', '0.9000')
            ->assertJsonPath('data.height_m', '1.2000')
            ->assertJsonPath('data.area_m2', '1.0800')
            ->assertJsonPath('data.choices.0.attribute', 'Acabamento')
            ->assertJsonPath('data.choices.0.option', 'Fosco')
            ->assertJsonPath('data.choices.1.value', 'Laminação fosca')
            ->json('data.id');

        $this->assertDatabaseHas('quote_item_configurations', [
            'id' => $configurationId,
            'company_id' => $company->id,
            'catalog_item_id' => $fixture['item']->id,
            'technical_sheet_version_id' => $fixture['version']->id,
            'status' => QuoteItemConfiguration::STATUS_DRAFT,
            'linked_to_quote_item' => false,
            'created_by' => $user->id,
        ]);

        $audit = DB::table('audit_log')
            ->where('company_id', $company->id)
            ->where('entity', 'quote_item_configuration')
            ->where('entity_id', $configurationId)
            ->first();

        $this->assertNotNull($audit, 'A criação deve gerar auditoria pelo caminho HTTP.');
        $this->assertSame('api', (string) $audit->origin);
        $this->assertSame($user->id, (int) $audit->user_id);
    }

    /**
     * §8.2 linha 1 — item inexistente **e** item de outra empresa produzem a
     * mesma resposta (T-IS-01): o `404` não distingue "não existe" de "não é
     * seu", e nada é gravado.
     */
    public function test_store_returns_404_for_unknown_or_foreign_item(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [, $token] = $this->createActor($company, ['view' => true, 'create' => true]);

        $foreignCompany = $this->createCompany('Configuração estrangeira');
        $foreignUser = $this->createForeignUser($foreignCompany);
        $foreign = $this->createItemFixture($foreignCompany, $foreignUser);

        foreach ([$foreign['item']->id, 987654] as $itemId) {
            $this->asUser($token)
                ->postJson('/api/v1/commercial/configurations', [
                    'catalog_item_id' => $itemId,
                    'choices' => [],
                ])
                ->assertNotFound()
                ->assertJsonPath('code', ItemCostCodes::ITEM_NOT_FOUND)
                ->assertJsonStructure(['message', 'code', 'errors' => ['catalog_item_id']]);

            $this->assertDatabaseMissing('quote_item_configurations', [
                'company_id' => $company->id,
                'catalog_item_id' => $itemId,
            ]);
        }

        // O item estrangeiro continua intacto e sem configuração na empresa dele.
        $this->assertDatabaseMissing('quote_item_configurations', [
            'company_id' => $foreignCompany->id,
            'catalog_item_id' => $foreign['item']->id,
        ]);
    }

    /**
     * §8.2 linha 2 — item sem versão ativa (`422`): a versão pinada é derivada do
     * servidor, logo não existe criação "sem ficha".
     */
    public function test_store_returns_422_when_item_has_no_active_version(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [, $token] = $this->createActor($company, ['view' => true, 'create' => true]);
        $fixture = $this->createItemFixture($company, null, withActiveVersion: false);

        $this->asUser($token)
            ->postJson('/api/v1/commercial/configurations', [
                'catalog_item_id' => $fixture['item']->id,
                'choices' => [
                    [
                        'catalog_item_attribute_id' => $fixture['attributes']['finish']->id,
                        'option_id' => $fixture['options']['fosco']->id,
                    ],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', ItemCostCodes::ITEM_WITHOUT_ACTIVE_VERSION);

        $this->assertNoConfigurationFor($company);
    }

    /**
     * §8.2 linha 16 (R4) — item com **duas** versões ativas em fichas distintas
     * responde `422` em vez de eleger uma: escolher mudaria o custo de todos os
     * orçamentos do item sem que ninguém tenha decidido isso.
     */
    public function test_store_returns_422_when_item_has_multiple_active_versions(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [, $token] = $this->createActor($company, ['view' => true, 'create' => true]);
        $fixture = $this->createItemFixture($company, null);

        // Segunda ficha do mesmo item, também com versão ativa.
        $secondSheet = $this->createSheet($company, $fixture['item'], 'FT-CFG-2');
        $this->createVersion($company, $secondSheet, TechnicalSheetVersion::STATUS_ACTIVE, 1);

        $this->asUser($token)
            ->postJson('/api/v1/commercial/configurations', [
                'catalog_item_id' => $fixture['item']->id,
                'choices' => [
                    [
                        'catalog_item_attribute_id' => $fixture['attributes']['finish']->id,
                        'option_id' => $fixture['options']['fosco']->id,
                    ],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', ItemCostCodes::ITEM_MULTIPLE_ACTIVE_VERSIONS);

        $this->assertNoConfigurationFor($company);
    }

    /**
     * §8.1 camada 1 — o formato da medida é do `*Request`: recusa **antes** do
     * serviço, com `errors.width_m` e **sem** `code` de §11.1 (o `code` nomeado é
     * do defeito de domínio; formato de transporte não tem código de negócio).
     */
    public function test_store_rejects_invalid_measure_format_in_layer_one(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [, $token] = $this->createActor($company, ['view' => true, 'create' => true]);
        $fixture = $this->createItemFixture($company, null);

        // `"0"` é o caso que exige `numeric` antes de `gt:0`: sem ele o Laravel
        // compararia o comprimento da string e aceitaria zero.
        foreach (['0', '-1', '1.23456', 'abc', '1,5', '1.5e3'] as $invalid) {
            $response = $this->asUser($token)->postJson('/api/v1/commercial/configurations', [
                'catalog_item_id' => $fixture['item']->id,
                'width_m' => $invalid,
                'height_m' => '1.2000',
                'choices' => [
                    [
                        'catalog_item_attribute_id' => $fixture['attributes']['finish']->id,
                        'option_id' => $fixture['options']['fosco']->id,
                    ],
                ],
            ]);

            $response->assertStatus(422)->assertJsonValidationErrors(['width_m']);
            $response->assertJsonMissingPath('code');

            $this->assertNoConfigurationFor($company);
        }
    }

    /**
     * §8.1 camada 1 — a **forma** da lista de escolhas: lista, teto de 50 e
     * atributo obrigatório em cada item. Nada disso chega ao serviço.
     */
    public function test_store_rejects_choice_list_shape_in_layer_one(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [, $token] = $this->createActor($company, ['view' => true, 'create' => true]);
        $fixture = $this->createItemFixture($company, null);

        $base = ['catalog_item_id' => $fixture['item']->id];

        $this->asUser($token)
            ->postJson('/api/v1/commercial/configurations', $base + ['choices' => 'nao-e-lista'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['choices']);

        $this->asUser($token)
            ->postJson('/api/v1/commercial/configurations', $base + [
                'choices' => array_fill(0, 51, [
                    'catalog_item_attribute_id' => $fixture['attributes']['finish']->id,
                    'option_id' => $fixture['options']['fosco']->id,
                ]),
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['choices']);

        $this->asUser($token)
            ->postJson('/api/v1/commercial/configurations', $base + [
                'choices' => [['value_text' => 'sem atributo']],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['choices.0.catalog_item_attribute_id']);

        $this->assertNoConfigurationFor($company);
    }

    /**
     * §8.2 linha 3 — atributo obrigatório sem escolha: `422` nomeado, vindo da
     * camada 2 (a camada 1 não sabe o que é obrigatório no item).
     */
    public function test_store_rejects_missing_required_choice(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [, $token] = $this->createActor($company, ['view' => true, 'create' => true]);
        $fixture = $this->createItemFixture($company, null);

        $this->asUser($token)
            ->postJson('/api/v1/commercial/configurations', [
                'catalog_item_id' => $fixture['item']->id,
                'choices' => [
                    [
                        'catalog_item_attribute_id' => $fixture['attributes']['note']->id,
                        'value_text' => 'Somente o opcional',
                    ],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', ItemCostCodes::REQUIRED_CHOICE_MISSING)
            ->assertJsonValidationErrors(['choices']);

        $this->assertNoConfigurationFor($company);
    }

    /**
     * §8.2 linha 6 — atributo de outro item (ou de outra empresa) recusado com o
     * campo ancorado na escolha culpada, não no payload inteiro.
     */
    public function test_store_rejects_attribute_that_is_not_from_the_item(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [, $token] = $this->createActor($company, ['view' => true, 'create' => true]);
        $fixture = $this->createItemFixture($company, null);

        $otherItem = $this->createItem($company, 'CFG-OUTRO');
        $foreignAttribute = $this->createAttribute(
            $company,
            $otherItem,
            'Acabamento do outro item',
            CatalogItemAttribute::VALUE_TYPE_TEXT,
            false,
            1
        );

        $this->asUser($token)
            ->postJson('/api/v1/commercial/configurations', [
                'catalog_item_id' => $fixture['item']->id,
                'choices' => [
                    [
                        'catalog_item_attribute_id' => $fixture['attributes']['finish']->id,
                        'option_id' => $fixture['options']['fosco']->id,
                    ],
                    [
                        'catalog_item_attribute_id' => $foreignAttribute->id,
                        'value_text' => 'Atributo emprestado',
                    ],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', ItemCostCodes::CHOICE_FOREIGN_ATTRIBUTE)
            ->assertJsonValidationErrors(['choices.1.catalog_item_attribute_id']);

        $this->assertNoConfigurationFor($company);
    }

    /**
     * §8.2 linha 5 — opção de **outro atributo** (ou de outra empresa) recusada
     * com o campo ancorado em `option_id`.
     */
    public function test_store_rejects_option_that_belongs_to_another_attribute(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [, $token] = $this->createActor($company, ['view' => true, 'create' => true]);
        $fixture = $this->createItemFixture($company, null);

        $this->asUser($token)
            ->postJson('/api/v1/commercial/configurations', [
                'catalog_item_id' => $fixture['item']->id,
                'choices' => [
                    [
                        'catalog_item_attribute_id' => $fixture['attributes']['finish']->id,
                        'option_id' => $fixture['options']['fosco']->id,
                    ],
                    [
                        // `Fosco` é do atributo `Acabamento`, enviada em `Papel`.
                        'catalog_item_attribute_id' => $fixture['attributes']['paper']->id,
                        'option_id' => $fixture['options']['fosco']->id,
                    ],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', ItemCostCodes::CHOICE_FOREIGN_OPTION)
            ->assertJsonValidationErrors(['choices.1.option_id']);

        // Opção de outra **empresa** (a tela não pode vazar opção alheia) falha
        // igual, mesmo apontando para um atributo meu.
        $foreignCompany = $this->createCompany('Configuração estrangeira');
        $foreign = $this->createItemFixture($foreignCompany, null);

        $this->asUser($token)
            ->postJson('/api/v1/commercial/configurations', [
                'catalog_item_id' => $fixture['item']->id,
                'choices' => [
                    [
                        'catalog_item_attribute_id' => $fixture['attributes']['finish']->id,
                        'option_id' => $foreign['options']['fosco']->id,
                    ],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', ItemCostCodes::CHOICE_FOREIGN_OPTION)
            ->assertJsonValidationErrors(['choices.0.option_id']);

        $this->assertNoConfigurationFor($company);
    }

    /**
     * §8.2 linha 4 — coluna de valor incompatível com o `value_type`: booleano em
     * atributo de texto responde `choices.0.value`, não `choices.0.value_boolean`
     * (o cliente precisa ver o valor, não o nome da coluna).
     */
    public function test_store_rejects_value_column_that_does_not_match_attribute_type(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [, $token] = $this->createActor($company, ['view' => true, 'create' => true]);
        $fixture = $this->createItemFixture($company, null);

        $this->asUser($token)
            ->postJson('/api/v1/commercial/configurations', [
                'catalog_item_id' => $fixture['item']->id,
                'choices' => [
                    [
                        'catalog_item_attribute_id' => $fixture['attributes']['finish']->id,
                        'option_id' => $fixture['options']['fosco']->id,
                    ],
                    [
                        // `Observação` é `text`: `value_boolean` não é uma coluna dela.
                        'catalog_item_attribute_id' => $fixture['attributes']['note']->id,
                        'value_boolean' => true,
                    ],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', ItemCostCodes::CHOICE_TYPE_MISMATCH)
            ->assertJsonValidationErrors(['choices.1.value']);

        $this->assertNoConfigurationFor($company);
    }

    /**
     * §8.2 linha 8 / T-IS-01 — detalhe feliz e `404` **indistinguível** para
     * configuração de outra empresa e para id inexistente.
     */
    public function test_show_returns_configuration_and_hides_foreign_ones(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [, $token] = $this->createActor($company, ['view' => true, 'create' => true]);
        $fixture = $this->createItemFixture($company, null);

        $configurationId = $this->createConfigurationViaHttp($token, $fixture);

        $this->asUser($token)
            ->getJson('/api/v1/commercial/configurations/' . $configurationId)
            ->assertOk()
            ->assertJsonPath('data.id', $configurationId)
            ->assertJsonPath('data.technical_sheet.version_id', $fixture['version']->id)
            ->assertJsonPath('data.width_m', '0.9000')
            ->assertJsonPath('data.area_m2', '1.0800')
            ->assertJsonMissingPath('data.company_id')
            ->assertJsonMissingPath('data.created_by')
            ->assertJsonMissingPath('data.technical_sheet_version_id');

        // Configuração **real** da outra empresa: o id existe no banco, mas a
        // resposta é a mesma de um id que nunca existiu.
        $foreignCompany = $this->createCompany('Configuração estrangeira');
        [, $foreignToken] = $this->createActor($foreignCompany, ['view' => true, 'create' => true]);
        $foreignFixture = $this->createItemFixture($foreignCompany, null);
        $foreignId = $this->createConfigurationViaHttp($foreignToken, $foreignFixture);

        foreach ([$foreignId, 987654] as $hiddenId) {
            $this->asUser($token)
                ->getJson('/api/v1/commercial/configurations/' . $hiddenId)
                ->assertNotFound()
                ->assertJsonPath('code', ItemCostCodes::NOT_FOUND)
                ->assertJsonValidationErrors(['id']);
        }
    }

    /**
     * CB1-11 / §5.5 — o `PUT` troca medidas e **substitui** as escolhas, mas não
     * mexe no item nem na versão pinada, mesmo recebendo os dois no payload.
     */
    public function test_update_replaces_choices_and_keeps_item_and_pinned_version(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [, $token] = $this->createActor($company, ['view' => true, 'create' => true, 'update' => true]);
        $fixture = $this->createItemFixture($company, null);

        $configurationId = $this->createConfigurationViaHttp($token, $fixture);

        $otherItem = $this->createItem($company, 'CFG-TROCA');

        $this->asUser($token)
            ->putJson('/api/v1/commercial/configurations/' . $configurationId, [
                'width_m' => '2.5000',
                'height_m' => '2.0000',
                'choices' => [
                    [
                        'catalog_item_attribute_id' => $fixture['attributes']['finish']->id,
                        'option_id' => $fixture['options']['brilhante']->id,
                    ],
                    [
                        'catalog_item_attribute_id' => $fixture['attributes']['colors']->id,
                        'value_number' => '4.5',
                    ],
                    [
                        'catalog_item_attribute_id' => $fixture['attributes']['note']->id,
                        'value_text' => 'Revisado no PUT',
                    ],
                ],
                // Imutáveis (§5.5, T-CF-06): ignorados, nunca aceitos.
                'catalog_item_id' => $otherItem->id,
                'technical_sheet_version_id' => $fixture['draft']->id,
                'status' => QuoteItemConfiguration::STATUS_READY,
                'linked_to_quote_item' => true,
            ])
            ->assertOk()
            ->assertJsonPath('message', 'Configuração de item atualizada com sucesso.')
            ->assertJsonPath('data.id', $configurationId)
            ->assertJsonPath('data.width_m', '2.5000')
            ->assertJsonPath('data.height_m', '2.0000')
            ->assertJsonPath('data.area_m2', '5.0000')
            ->assertJsonPath('data.status', QuoteItemConfiguration::STATUS_DRAFT)
            ->assertJsonPath('data.linked_to_quote_item', false)
            ->assertJsonPath('data.catalog_item.id', $fixture['item']->id)
            ->assertJsonPath('data.technical_sheet.version_id', $fixture['version']->id)
            ->assertJsonCount(3, 'data.choices');

        $this->assertDatabaseHas('quote_item_configurations', [
            'id' => $configurationId,
            'catalog_item_id' => $fixture['item']->id,
            'technical_sheet_version_id' => $fixture['version']->id,
            'status' => QuoteItemConfiguration::STATUS_DRAFT,
            'linked_to_quote_item' => false,
        ]);

        // Substituição integral: as escolhas antigas não sobreviveram.
        $this->assertSame(
            3,
            DB::table('quote_item_configuration_choices')
                ->where('quote_item_configuration_id', $configurationId)
                ->count()
        );

        $this->assertSame(
            1,
            DB::table('quote_item_configuration_choices')
                ->where('quote_item_configuration_id', $configurationId)
                ->where('catalog_item_attribute_id', $fixture['attributes']['note']->id)
                ->where('value_text', 'Revisado no PUT')
                ->count()
        );
    }

    /**
     * §5.5 — `choices` ausente **não** apaga as escolhas: o campo só substitui
     * quando vem no payload.
     */
    public function test_update_without_choices_keeps_the_existing_ones(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [, $token] = $this->createActor($company, ['view' => true, 'create' => true, 'update' => true]);
        $fixture = $this->createItemFixture($company, null);

        $configurationId = $this->createConfigurationViaHttp($token, $fixture);

        $this->asUser($token)
            ->putJson('/api/v1/commercial/configurations/' . $configurationId, [
                'width_m' => '1.5000',
            ])
            ->assertOk()
            ->assertJsonPath('data.width_m', '1.5000')
            ->assertJsonCount(2, 'data.choices');
    }

    /**
     * §8.2 linha 9 — configuração vinculada a orçamento responde **`409`**, não
     * `422`: é conflito de estado, e o cliente precisa parar de tentar em vez de
     * corrigir o payload. Nada é gravado.
     */
    public function test_update_returns_409_when_configuration_is_linked_to_a_quote_item(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [, $token] = $this->createActor($company, ['view' => true, 'create' => true, 'update' => true]);
        $fixture = $this->createItemFixture($company, null);

        $configurationId = $this->createConfigurationViaHttp($token, $fixture);

        QuoteItemConfiguration::query()->whereKey($configurationId)->firstOrFail()
            ->forceFill(['linked_to_quote_item' => true])
            ->save();

        $this->asUser($token)
            ->putJson('/api/v1/commercial/configurations/' . $configurationId, [
                'width_m' => '9.9999',
            ])
            ->assertStatus(ItemCostCodes::HTTP_CONFLICT)
            ->assertJsonPath('code', ItemCostCodes::LOCKED)
            ->assertJsonValidationErrors(['linked_to_quote_item']);

        // A medida não mudou: a recusa acontece antes de qualquer escrita.
        $this->assertSame(
            '0.9000',
            (string) QuoteItemConfiguration::query()->whereKey($configurationId)->value('width_m')
        );

        // Tentativa recusada não vira auditoria de alteração: o `409` acontece na
        // sessão de leitura, antes do `audit_log` de `updated`.
        $this->assertSame(
            0,
            DB::table('audit_log')
                ->where('entity', 'quote_item_configuration')
                ->where('entity_id', $configurationId)
                ->where('action', ItemConfigurationService::AUDIT_UPDATED)
                ->count()
        );
    }

    /**
     * §5.5 — fora de `draft` o `PUT` responde `422` com `errors.status` e **sem**
     * `code` de §11.1: não é conflito de vínculo, é estado terminal.
     */
    public function test_update_returns_422_when_configuration_is_not_a_draft(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [, $token] = $this->createActor($company, ['view' => true, 'create' => true, 'update' => true]);
        $fixture = $this->createItemFixture($company, null);

        $configurationId = $this->createConfigurationViaHttp($token, $fixture);

        QuoteItemConfiguration::query()->whereKey($configurationId)->firstOrFail()
            ->forceFill(['status' => QuoteItemConfiguration::STATUS_ARCHIVED, 'archived_at' => now()])
            ->save();

        $response = $this->asUser($token)
            ->putJson('/api/v1/commercial/configurations/' . $configurationId, [
                'width_m' => '1.1111',
            ]);

        $response->assertStatus(422)->assertJsonValidationErrors(['status']);
        $response->assertJsonMissingPath('code');

        $this->assertSame(
            '0.9000',
            (string) QuoteItemConfiguration::query()->whereKey($configurationId)->value('width_m')
        );
    }

    /**
     * T-IS-01 na escrita — configuração de outra empresa é `404` no `PUT` e
     * permanece intacta (medida, escolhas e auditoria).
     */
    public function test_update_returns_404_for_configuration_of_another_company(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [, $token] = $this->createActor($company, ['view' => true, 'create' => true, 'update' => true]);

        $foreignCompany = $this->createCompany('Configuração estrangeira');
        [, $foreignToken] = $this->createActor($foreignCompany, ['view' => true, 'create' => true, 'update' => true]);
        $foreignFixture = $this->createItemFixture($foreignCompany, null);
        $foreignId = $this->createConfigurationViaHttp($foreignToken, $foreignFixture);

        $this->asUser($token)
            ->putJson('/api/v1/commercial/configurations/' . $foreignId, [
                'width_m' => '9.9999',
                'choices' => [],
            ])
            ->assertNotFound()
            ->assertJsonPath('code', ItemCostCodes::NOT_FOUND)
            ->assertJsonValidationErrors(['id']);

        $this->assertDatabaseHas('quote_item_configurations', [
            'id' => $foreignId,
            'company_id' => $foreignCompany->id,
            'width_m' => '0.9000',
        ]);

        $this->assertSame(
            2,
            DB::table('quote_item_configuration_choices')
                ->where('quote_item_configuration_id', $foreignId)
                ->count(),
            'As escolhas da outra empresa não podem ser substituídas por um PUT alheio.'
        );
    }

    /**
     * T-IS-02 — a listagem é escopada pela empresa **do token**: `company_id` na
     * query não muda o escopo, e filtros/paginação só restringem dentro dele.
     */
    public function test_index_is_scoped_to_the_token_company_and_applies_filters(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [$user, $token] = $this->createActor($company, ['view' => true, 'create' => true]);

        $firstFixture = $this->createItemFixture($company, $user);
        $secondFixture = $this->createItemFixture($company, $user, code: 'CFG-LISTA');

        $first = $this->createConfigurationViaHttp($token, $firstFixture);
        $second = $this->createConfigurationViaHttp($token, $secondFixture);

        $foreignCompany = $this->createCompany('Configuração estrangeira');
        [, $foreignToken] = $this->createActor($foreignCompany, ['view' => true, 'create' => true]);
        $foreignFixture = $this->createItemFixture($foreignCompany, null);
        $foreignId = $this->createConfigurationViaHttp($foreignToken, $foreignFixture);

        $list = $this->asUser($token)->getJson('/api/v1/commercial/configurations')
            ->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertJsonCount(2, 'data');

        $ids = array_column($list->json('data'), 'id');
        $this->assertEqualsCanonicalizing([$first, $second], $ids);
        $this->assertNotContains($foreignId, $ids, 'Configuração de outra empresa não pode aparecer.');

        // `company_id` do cliente não é autoridade (T-IS-02).
        $this->asUser($token)
            ->getJson('/api/v1/commercial/configurations?company_id=' . $foreignCompany->id)
            ->assertOk()
            ->assertJsonPath('meta.total', 2);

        $this->asUser($token)
            ->getJson('/api/v1/commercial/configurations?catalog_item_id=' . $firstFixture['item']->id)
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $first);

        $this->asUser($token)
            ->getJson('/api/v1/commercial/configurations?status=draft')
            ->assertOk()
            ->assertJsonPath('meta.total', 2);

        $this->asUser($token)
            ->getJson('/api/v1/commercial/configurations?status=archived')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        $this->asUser($token)
            ->getJson('/api/v1/commercial/configurations?per_page=1')
            ->assertOk()
            ->assertJsonPath('meta.per_page', 1)
            ->assertJsonPath('meta.total', 2)
            ->assertJsonCount(1, 'data');

        // Filtros e paginação impossíveis são camada 1: `422` sem `code`.
        $this->asUser($token)
            ->getJson('/api/v1/commercial/configurations?status=desconhecido')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['status']);

        $this->asUser($token)
            ->getJson('/api/v1/commercial/configurations?per_page=101')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['per_page']);
    }

    /**
     * `GRAF-COM-B2-ORC-FINAL-01` (`D-AUD-01`) — `exclude_archived` é **opt-in**.
     *
     * A listagem padrão continua devolvendo o conjunto completo (arquivadas
     * inclusive), porque é o contrato que a tela de configurações usa. Quem pede
     * a exclusão é o seletor do orçamento, que não pode oferecer insumo
     * encerrado; `status` explícito continua vencendo a flag.
     */
    public function test_index_can_exclude_archived_configurations_on_request(): void
    {
        $company = $this->createCompany('Configuração exclui arquivada');
        [$user, $token] = $this->createActor($company, ['view' => true, 'create' => true]);

        $firstFixture = $this->createItemFixture($company, $user);
        $secondFixture = $this->createItemFixture($company, $user, code: 'CFG-ARQUIVADA');

        $aliveId = $this->createConfigurationViaHttp($token, $firstFixture);
        $archivedId = $this->createConfigurationViaHttp($token, $secondFixture);

        // Estado de entrada: o arquivamento não tem rota nesta fase (§5.2).
        DB::table('quote_item_configurations')
            ->where('id', $archivedId)
            ->update(['status' => 'archived', 'archived_at' => now()]);

        $this->asUser($token)
            ->getJson('/api/v1/commercial/configurations')
            ->assertOk()
            ->assertJsonPath('meta.total', 2);

        $scoped = $this->asUser($token)
            ->getJson('/api/v1/commercial/configurations?exclude_archived=1')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $aliveId);

        $this->assertNotContains($archivedId, array_column($scoped->json('data'), 'id'));

        $this->asUser($token)
            ->getJson('/api/v1/commercial/configurations?exclude_archived=1&status=archived')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $archivedId);
    }

    /**
     * CB1-08 — `/options` só lista o que é configurável: item ativo **da
     * empresa** com versão ativa. Item sem versão ativa fica de fora; item com
     * duas aparece com `technical_sheet` nulo e a contagem, sem eleição.
     */
    public function test_options_lists_only_items_with_active_version_of_the_company(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [$user, $token] = $this->createActor($company, ['view' => true, 'create' => true]);

        $ready = $this->createItemFixture($company, $user);

        // Item ativo, mas sem versão ativa: não é configurável.
        $withoutVersion = $this->createItemFixture($company, $user, withActiveVersion: false, code: 'CFG-SEM-FT');

        // Item com **duas** versões ativas em fichas distintas: listado, sem eleger.
        $ambiguous = $this->createItem($company, 'CFG-AMBIGUO');
        $ambiguousSheet = $this->createSheet($company, $ambiguous, 'FT-AMB');
        $this->createVersion($company, $ambiguousSheet, TechnicalSheetVersion::STATUS_ACTIVE, 1, $user);
        $ambiguousSheet2 = $this->createSheet($company, $ambiguous, 'FT-AMB-2');
        $this->createVersion($company, $ambiguousSheet2, TechnicalSheetVersion::STATUS_ACTIVE, 1, $user);

        // Item de outra empresa, pronto: nunca aparece.
        $foreignCompany = $this->createCompany('Configuração estrangeira');
        $foreign = $this->createItemFixture($foreignCompany, null, code: 'CFG-ESTRANGEIRO');

        $response = $this->asUser($token)->getJson('/api/v1/commercial/configurations/options')
            ->assertOk()
            ->assertJsonCount(2, 'data.items');

        $items = collect($response->json('data.items'))->keyBy('id');

        $this->assertTrue($items->has($ready['item']->id));
        $this->assertTrue($items->has($ambiguous->id));
        $this->assertFalse($items->has($withoutVersion['item']->id));
        $this->assertFalse($items->has($foreign['item']->id));

        $readyOption = $items[$ready['item']->id];
        $this->assertSame($ready['version']->id, $readyOption['technical_sheet']['version_id']);
        $this->assertSame(TechnicalSheetVersion::STATUS_ACTIVE, $readyOption['technical_sheet']['version_status']);
        $this->assertSame(1, $readyOption['active_versions_count']);
        $this->assertSame(CatalogItem::unitLabel($ready['item']->unit), $readyOption['unit_label']);

        // Atributos na ordem de `position`, com as opções de cada um.
        $this->assertSame('Acabamento', $readyOption['attributes'][0]['name']);
        $this->assertTrue($readyOption['attributes'][0]['is_required']);
        $this->assertSame(
            [$ready['options']['fosco']->id, $ready['options']['brilhante']->id],
            array_column($readyOption['attributes'][0]['options'], 'id')
        );
        $this->assertSame([], $readyOption['attributes'][1]['options']);

        $ambiguousOption = $items[$ambiguous->id];
        $this->assertNull($ambiguousOption['technical_sheet'], 'Item ambíguo não pode eleger versão.');
        $this->assertSame(2, $ambiguousOption['active_versions_count']);
    }

    /**
     * CB1-08 — `/permissions` publica **só** as três habilidades que existem.
     * `delete` não é anunciada porque não há operação de exclusão em L2 (§5.1):
     * oferecer a tecla seria prometer uma ação impossível.
     */
    public function test_permissions_reports_only_the_abilities_that_exist(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [, $limitedToken] = $this->createActor($company, ['view' => true, 'create' => true]);

        $this->asUser($limitedToken)
            ->getJson('/api/v1/commercial/configurations/permissions')
            ->assertOk()
            ->assertJsonPath('data.view', true)
            ->assertJsonPath('data.create', true)
            ->assertJsonPath('data.update', false)
            ->assertJsonMissingPath('data.delete');
    }

    /**
     * §8.6 / D-B1-07 — a rota é fechada nas duas pontas: sem token é `401`;
     * com token de perfil sem a habilidade é `403`, por habilidade (`view` para
     * leitura, `create` para o `POST`, `update` para o `PUT`).
     */
    public function test_endpoints_require_a_token_and_the_matching_permission(): void
    {
        $company = $this->createCompany('Configuração HTTP');
        [$user, $token] = $this->createActor($company, ['view' => false, 'create' => false, 'update' => false]);
        $fixture = $this->createItemFixture($company, $user);

        // Sem token: `401` em todas as rotas.
        foreach (['permissions', 'options', ''] as $path) {
            $this->getJson('/api/v1/commercial/configurations' . ($path === '' ? '' : '/' . $path))
                ->assertUnauthorized();
        }

        $this->postJson('/api/v1/commercial/configurations', ['catalog_item_id' => $fixture['item']->id])
            ->assertUnauthorized();

        // Sem as habilidades: `403` e nada é gravado.
        $this->asUser($token)
            ->getJson('/api/v1/commercial/configurations')
            ->assertForbidden();

        $this->asUser($token)
            ->getJson('/api/v1/commercial/configurations/permissions')
            ->assertForbidden();

        $this->asUser($token)
            ->postJson('/api/v1/commercial/configurations', [
                'catalog_item_id' => $fixture['item']->id,
                'choices' => [
                    [
                        'catalog_item_attribute_id' => $fixture['attributes']['finish']->id,
                        'option_id' => $fixture['options']['fosco']->id,
                    ],
                ],
            ])
            ->assertForbidden();

        $this->asUser($token)
            ->putJson('/api/v1/commercial/configurations/1', ['width_m' => '1.0000'])
            ->assertForbidden();

        $this->assertNoConfigurationFor($company);
    }

    // ------------------------------------------------------------------
    // Fixtures do caminho real (empresa → perfil → token de login)
    // ------------------------------------------------------------------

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

    private function createGroup(Company $company, string $label = 'Comercial'): Group
    {
        return Group::create([
            'company_id' => $company->id,
            'name' => $label . ' ' . uniqid(),
            'is_active' => true,
        ]);
    }

    /**
     * Usuário ativo com grupo, vínculo de empresa e senha conhecida — o material
     * mínimo para o login real que emite o token (o teste não usa token
     * sintético: `CompanyContext` lê `company_id` **do token**).
     */
    private function createUser(Company $company, ?Group $group = null): User
    {
        $group ??= $this->createGroup($company);

        $user = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Usuário de configuração',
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

    /** Usuário de **outra** empresa, usado para dar dono a fixtures alheias. */
    private function createForeignUser(Company $company): User
    {
        return $this->createUser($company, $this->createGroup($company, 'Estrangeiro'));
    }

    /**
     * Ator com as habilidades pedidas em `commercial.configurations` e token de
     * **login real** (D-B1-07: permissão própria, não herdada do catálogo).
     *
     * A linha de `group_module_permissions` é sempre criada — inclusive com os
     * quatro flags em `false` — para que a negação seja **explícita** no módulo e
     * o teste não dependa do fallback de herança do módulo-pai.
     *
     * @param  array{view?: bool, create?: bool, update?: bool, delete?: bool}  $abilities
     * @return array{0: User, 1: string} usuário e token em texto puro
     */
    private function createActor(Company $company, array $abilities): array
    {
        $group = $this->createGroup($company);
        $user = $this->createUser($company, $group);

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $this->configurationModule()->id,
            'can_view' => (bool) ($abilities['view'] ?? false),
            'can_create' => (bool) ($abilities['create'] ?? false),
            'can_update' => (bool) ($abilities['update'] ?? false),
            'can_delete' => (bool) ($abilities['delete'] ?? false),
        ]);

        $token = (string) $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
            'company_id' => $company->id,
        ])->assertOk()->json('data.token');

        return [$user, $token];
    }

    /**
     * Requisição como o ator do token.
     *
     * `forgetGuards()` é obrigatório: sem ele o `RequestGuard` guarda o usuário
     * resolvido da requisição anterior e a troca de ator é mascarada — o teste de
     * isolamento passaria sem estar isolando nada.
     */
    private function asUser(string $token): self
    {
        Auth::forgetGuards();

        return $this->withHeader('Authorization', 'Bearer ' . $token);
    }

    /**
     * Garante a funcionalidade `commercial.configurations` sem depender do
     * provisionamento completo do núcleo (mesmo padrão dos testes de módulo).
     * O `route` fica como está: a funcionalidade existe para a matriz de perfis,
     * não para publicar menu (§5.1).
     */
    private function configurationModule(): Module
    {
        $parent = Module::query()->firstOrCreate(
            ['slug' => 'commercial'],
            ['name' => 'Comercial', 'is_active' => true, 'order' => 3]
        );

        $module = Module::query()->firstOrCreate(
            ['slug' => ItemConfigurationController::MODULE_SLUG],
            [
                'name' => 'Configurações de itens',
                'parent_id' => $parent->id,
                'level' => 3,
                'is_permissionable' => true,
                'route' => null,
                'is_active' => true,
                'order' => 4,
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
     * Nenhuma configuração da empresa foi criada — a prova de "recusa antes da
     * escrita" que os casos de camada 1 e de permissão precisam.
     */
    private function assertNoConfigurationFor(Company $company): void
    {
        $this->assertSame(
            0,
            QuoteItemConfiguration::query()->where('company_id', $company->id)->count(),
            'Requisição recusada não pode deixar configuração gravada.'
        );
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

    /**
     * Item configurável completo: categoria, item ativo, os cinco atributos (um
     * por `value_type`, com um segundo `single_select` para provar "opção de
     * outro atributo") e a ficha com **uma** versão ativa e um rascunho mais
     * novo — assim "versão ativa" nunca se confunde com "última versão".
     *
     * `withActiveVersion: false` deixa a ficha só com o rascunho e devolve
     * `version => null`: é o cenário de §8.2 linha 2.
     *
     * @return array<string, mixed>
     */
    private function createItemFixture(
        Company $company,
        ?User $user,
        bool $withActiveVersion = true,
        string $code = 'CFG-ITEM'
    ): array {
        $category = $this->createCategory($company, $user);
        $item = $this->createItem($company, $code, $category, $user);

        $finish = $this->createAttribute($company, $item, 'Acabamento', CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT, true, 1);
        $paper = $this->createAttribute($company, $item, 'Papel', CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT, false, 2);
        $note = $this->createAttribute($company, $item, 'Observação', CatalogItemAttribute::VALUE_TYPE_TEXT, false, 3);
        $colors = $this->createAttribute($company, $item, 'Cores', CatalogItemAttribute::VALUE_TYPE_NUMBER, false, 4);
        $varnish = $this->createAttribute($company, $item, 'Verniz', CatalogItemAttribute::VALUE_TYPE_BOOLEAN, false, 5);

        // Opções só no `Acabamento`: `Papel` fica com lista vazia para o teste de
        // `/options` provar que atributo sem opção sai com `options: []`.
        $options = [
            'fosco' => $this->createOption($company, $finish, 'Fosco', 1),
            'brilhante' => $this->createOption($company, $finish, 'Brilhante', 2),
        ];

        $sheet = $this->createSheet($company, $item, 'FT-' . $code, $user);

        if ($withActiveVersion) {
            $version = $this->createVersion($company, $sheet, TechnicalSheetVersion::STATUS_ACTIVE, 1, $user);
            $draft = $this->createVersion($company, $sheet, TechnicalSheetVersion::STATUS_DRAFT, 2, $user);
        } else {
            $version = null;
            $draft = $this->createVersion($company, $sheet, TechnicalSheetVersion::STATUS_DRAFT, 1, $user);
        }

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

    /**
     * Configuração mínima criada pelo **caminho de produto** (`POST` real): a
     * escolha obrigatória `Acabamento = Fosco` e uma observação livre, com as
     * medidas padrão do teste (`0.9000 × 1.2000` → `1.0800 m²`).
     *
     * Usa o helper de requisição compartilhado com os casos de escrita para que
     * qualquer mudança de contrato apareça em um lugar só.
     *
     * @param  array<string, mixed>  $fixture
     */
    private function createConfigurationViaHttp(string $token, array $fixture): int
    {
        return (int) $this->asUser($token)
            ->postJson('/api/v1/commercial/configurations', [
                'catalog_item_id' => $fixture['item']->id,
                'width_m' => '0.9000',
                'height_m' => '1.2000',
                'choices' => [
                    [
                        'catalog_item_attribute_id' => $fixture['attributes']['finish']->id,
                        'option_id' => $fixture['options']['fosco']->id,
                    ],
                    [
                        'catalog_item_attribute_id' => $fixture['attributes']['note']->id,
                        'value_text' => 'Configuração criada pelo caminho HTTP',
                    ],
                ],
            ])
            ->assertCreated()
            ->json('data.id');
    }
}
