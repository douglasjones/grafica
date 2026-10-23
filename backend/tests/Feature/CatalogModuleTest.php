<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use Database\Seeders\CoreModuleSeeder;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-02 — catálogo comercial (categorias, itens e características
 * técnicas).
 *
 * Cobre §3.1 (categorias e não cascateamento), §3.2/§3.3 (itens, características
 * relacionais e inativação sem exclusão), §4 (contratos, filtros e paginação),
 * §5 (isolamento multiempresa) e §6 (permissões e auditoria).
 */
class CatalogModuleTest extends TestCase
{
    use DatabaseTransactions;

    public function test_store_category_persists_normalized_record_with_audit(): void
    {
        [$user, $company, $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $response = $this->asUser($token)->postJson('/api/v1/catalog/categories', [
            'name' => '  Impressos  ',
            'description' => 'Materiais impressos em geral',
        ]);

        $categoryId = (int) $response->assertCreated()
            ->assertJsonPath('data.name', 'Impressos')
            ->assertJsonPath('data.description', 'Materiais impressos em geral')
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.items_count', 0)
            ->json('data.id');

        $this->assertDatabaseHas('catalog_categories', [
            'id' => $categoryId,
            'company_id' => $company->id,
            'name' => 'Impressos',
            'status' => 'active',
            'created_by' => $user->id,
            'updated_by' => $user->id,
            'deleted_at' => null,
        ]);

        $audit = DB::table('audit_log')
            ->where('company_id', $company->id)
            ->where('action', 'catalog_category.created')
            ->where('entity', 'catalog_category')
            ->where('entity_id', $categoryId)
            ->first();

        $this->assertNotNull($audit, 'A criação da categoria deve gerar auditoria.');
        $this->assertSame($user->id, (int) $audit->user_id);

        $after = json_decode((string) $audit->after_json, true);
        $this->assertSame('Impressos', $after['name']);
        $this->assertSame('active', $after['status']);
    }

    public function test_category_name_is_unique_per_company_ignoring_case_and_spaces(): void
    {
        [, $company, $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $this->asUser($token)
            ->postJson('/api/v1/catalog/categories', ['name' => 'Impressos'])
            ->assertCreated();

        $this->asUser($token)
            ->postJson('/api/v1/catalog/categories', ['name' => '  impressos '])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name']);

        $this->assertSame(
            1,
            DB::table('catalog_categories')->where('company_id', $company->id)->count(),
            'A empresa não pode ter duas categorias com o mesmo nome.'
        );
    }

    public function test_category_name_can_repeat_across_companies(): void
    {
        [, , $tokenA] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Gráfica A');
        [, , $tokenB] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Gráfica B');

        $this->asUser($tokenA)
            ->postJson('/api/v1/catalog/categories', ['name' => 'Impressos'])
            ->assertCreated();

        $this->asUser($tokenB)
            ->postJson('/api/v1/catalog/categories', ['name' => 'Impressos'])
            ->assertCreated();
    }

    public function test_category_status_change_does_not_cascade_to_items(): void
    {
        [, $company, $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $categoryId = $this->createCategory($token, 'Impressos');
        $itemId = $this->createItem($token, $categoryId);

        $this->asUser($token)
            ->patchJson("/api/v1/catalog/categories/{$categoryId}/status", ['status' => 'inactive'])
            ->assertOk()
            ->assertJsonPath('data.status', 'inactive')
            ->assertJsonPath('data.items_count', 1);

        $this->assertDatabaseHas('catalog_categories', [
            'id' => $categoryId,
            'company_id' => $company->id,
            'status' => 'inactive',
            'deleted_at' => null,
        ]);

        $this->assertDatabaseHas('catalog_items', [
            'id' => $itemId,
            'company_id' => $company->id,
            'status' => 'active',
        ]);

        $this->asUser($token)
            ->getJson("/api/v1/catalog/items/{$itemId}")
            ->assertOk()
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.catalog_category_id', $categoryId);

        $audit = DB::table('audit_log')
            ->where('company_id', $company->id)
            ->where('action', 'catalog_category.status_changed')
            ->where('entity_id', $categoryId)
            ->first();

        $this->assertNotNull($audit, 'A inativação da categoria deve gerar auditoria.');
        $this->assertSame('active', json_decode((string) $audit->before_json, true)['status']);
        $this->assertSame('inactive', json_decode((string) $audit->after_json, true)['status']);
    }

    public function test_store_item_creates_attributes_options_and_audit(): void
    {
        [$user, $company, $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $categoryId = $this->createCategory($token, 'Cartões');

        $response = $this->asUser($token)->postJson('/api/v1/catalog/items', $this->itemPayload([
            'catalog_category_id' => $categoryId,
            'code' => '  car-001 ',
        ]));

        $itemId = (int) $response->assertCreated()
            ->assertJsonPath('data.code', 'CAR-001')
            ->assertJsonPath('data.modality', 'customizable')
            ->assertJsonPath('data.modality_label', 'Personalizável')
            ->assertJsonPath('data.unit', 'thousand')
            ->assertJsonPath('data.unit_label', 'Milheiro')
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.category.name', 'Cartões')
            ->assertJsonPath('data.attributes_count', 2)
            ->assertJsonPath('data.attributes.0.name', 'Acabamento')
            ->assertJsonPath('data.attributes.0.is_required', true)
            ->assertJsonPath('data.attributes.0.options.0.value', 'Fosco')
            ->assertJsonPath('data.attributes.0.options.1.value', 'Brilho')
            ->json('data.id');

        $this->assertDatabaseHas('catalog_items', [
            'id' => $itemId,
            'company_id' => $company->id,
            'catalog_category_id' => $categoryId,
            'code' => 'CAR-001',
            'created_by' => $user->id,
            'updated_by' => $user->id,
            'deleted_at' => null,
        ]);

        $this->assertSame(
            2,
            DB::table('catalog_item_attributes')->where('catalog_item_id', $itemId)->count()
        );

        $this->assertSame(
            3,
            DB::table('catalog_attribute_options')
                ->whereIn('catalog_item_attribute_id', function ($query) use ($itemId) {
                    $query->select('id')
                        ->from('catalog_item_attributes')
                        ->where('catalog_item_id', $itemId);
                })
                ->count(),
            'Opções vazias são descartadas e as demais persistidas.'
        );

        $audit = DB::table('audit_log')
            ->where('company_id', $company->id)
            ->where('action', 'catalog_item.created')
            ->where('entity', 'catalog_item')
            ->where('entity_id', $itemId)
            ->first();

        $this->assertNotNull($audit, 'A criação do item deve gerar auditoria.');

        $after = json_decode((string) $audit->after_json, true);
        $this->assertSame('CAR-001', $after['code']);
        $this->assertSame('Cartões', $after['catalog_category']);
        $this->assertSame('Acabamento', $after['attributes'][0]['name']);
        $this->assertSame(['Fosco', 'Brilho'], $after['attributes'][0]['options']);
    }

    public function test_item_code_is_unique_per_company(): void
    {
        [, , $tokenA] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Gráfica A');
        [, , $tokenB] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Gráfica B');

        $categoryA = $this->createCategory($tokenA, 'Impressos');
        $this->createItem($tokenA, $categoryA, ['code' => 'IMP-001']);

        $this->asUser($tokenA)
            ->postJson('/api/v1/catalog/items', $this->itemPayload([
                'catalog_category_id' => $categoryA,
                'code' => ' imp-001 ',
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['code']);

        $categoryB = $this->createCategory($tokenB, 'Impressos');

        $this->asUser($tokenB)
            ->postJson('/api/v1/catalog/items', $this->itemPayload([
                'catalog_category_id' => $categoryB,
                'code' => 'IMP-001',
            ]))
            ->assertCreated();
    }

    public function test_item_rejects_category_from_another_company(): void
    {
        [, , $tokenA] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Gráfica A');
        [, $companyB, $tokenB] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ], 'Gráfica B');

        $categoryA = $this->createCategory($tokenA, 'Impressos');

        $this->asUser($tokenB)
            ->postJson('/api/v1/catalog/items', $this->itemPayload([
                'catalog_category_id' => $categoryA,
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['catalog_category_id']);

        $this->assertSame(
            0,
            DB::table('catalog_items')->where('company_id', $companyB->id)->count(),
            'Nenhum item pode ser criado com categoria de outra empresa.'
        );
    }

    public function test_update_item_synchronizes_attributes_preserving_ids(): void
    {
        [, $company, $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $categoryId = $this->createCategory($token, 'Cartões');
        $itemId = $this->createItem($token, $categoryId);

        $created = $this->asUser($token)
            ->getJson("/api/v1/catalog/items/{$itemId}")
            ->assertOk()
            ->json('data');

        $acabamento = $created['attributes'][0];
        $formato = $created['attributes'][1];

        $this->assertSame('Acabamento', $acabamento['name']);
        $this->assertSame('Formato', $formato['name']);

        $payload = $this->itemPayload([
            'catalog_category_id' => $categoryId,
            'code' => 'CAR-001',
            'status' => 'inactive',
            'attributes' => [
                [
                    'id' => $acabamento['id'],
                    'name' => 'Acabamento',
                    'is_required' => false,
                    'options' => ['fosco', ' Fosco ', 'Verniz', ''],
                ],
                [
                    'name' => 'Gramatura',
                    'is_required' => true,
                    'options' => ['300g'],
                ],
            ],
        ]);

        $this->asUser($token)
            ->putJson("/api/v1/catalog/items/{$itemId}", $payload)
            ->assertOk()
            ->assertJsonPath('data.status', 'inactive')
            ->assertJsonPath('data.attributes_count', 2)
            ->assertJsonPath('data.attributes.0.id', $acabamento['id'])
            ->assertJsonPath('data.attributes.0.name', 'Acabamento')
            ->assertJsonPath('data.attributes.0.is_required', false)
            ->assertJsonCount(2, 'data.attributes.0.options')
            ->assertJsonPath('data.attributes.0.options.0.value', 'fosco')
            ->assertJsonPath('data.attributes.0.options.1.value', 'Verniz')
            ->assertJsonPath('data.attributes.1.name', 'Gramatura')
            ->assertJsonPath('data.attributes.1.is_required', true);

        $this->assertDatabaseMissing('catalog_item_attributes', [
            'id' => $formato['id'],
        ]);

        $this->assertDatabaseMissing('catalog_attribute_options', [
            'catalog_item_attribute_id' => $acabamento['id'],
            'value' => 'Brilho',
        ]);

        $this->assertDatabaseHas('catalog_item_attributes', [
            'catalog_item_id' => $itemId,
            'name' => 'Gramatura',
            'is_required' => true,
        ]);

        $audit = DB::table('audit_log')
            ->where('company_id', $company->id)
            ->where('action', 'catalog_item.updated')
            ->where('entity_id', $itemId)
            ->first();

        $this->assertNotNull($audit, 'A atualização do item deve gerar auditoria.');

        $before = json_decode((string) $audit->before_json, true);
        $after = json_decode((string) $audit->after_json, true);

        $this->assertSame('active', $before['status']);
        $this->assertSame('inactive', $after['status']);
        $this->assertSame(['Acabamento', 'Gramatura'], array_column($after['attributes'], 'name'));
    }

    public function test_catalog_is_isolated_between_companies(): void
    {
        [, $companyA, $tokenA] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Gráfica A');
        [, $companyB, $tokenB] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ], 'Gráfica B');

        $categoryA = $this->createCategory($tokenA, 'Impressos');
        $itemA = $this->createItem($tokenA, $categoryA, ['code' => 'IMP-100']);

        $this->asUser($tokenB)
            ->getJson('/api/v1/catalog/items')
            ->assertOk()
            ->assertJsonPath('meta.total', 0)
            ->assertJsonCount(0, 'data');

        $this->asUser($tokenB)
            ->getJson('/api/v1/catalog/categories')
            ->assertOk()
            ->assertJsonPath('meta.total', 0)
            ->assertJsonCount(0, 'data');

        $this->asUser($tokenB)
            ->getJson("/api/v1/catalog/items/{$itemA}")
            ->assertNotFound();

        $this->asUser($tokenB)
            ->getJson("/api/v1/catalog/categories/{$categoryA}")
            ->assertNotFound();

        $this->asUser($tokenB)
            ->patchJson("/api/v1/catalog/categories/{$categoryA}/status", ['status' => 'inactive'])
            ->assertNotFound();

        $this->assertDatabaseHas('catalog_categories', [
            'id' => $categoryA,
            'company_id' => $companyA->id,
            'status' => 'active',
        ]);
        $this->assertDatabaseHas('catalog_items', [
            'id' => $itemA,
            'company_id' => $companyA->id,
            'status' => 'active',
        ]);
        $this->assertSame(
            0,
            DB::table('catalog_categories')->where('company_id', $companyB->id)->count()
        );
    }

    public function test_item_status_change_keeps_attributes_and_category(): void
    {
        [, $company, $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $categoryId = $this->createCategory($token, 'Cartões');
        $itemId = $this->createItem($token, $categoryId);

        $attributeIds = DB::table('catalog_item_attributes')
            ->where('catalog_item_id', $itemId)
            ->orderBy('id')
            ->pluck('id')
            ->all();

        $this->asUser($token)
            ->patchJson("/api/v1/catalog/items/{$itemId}/status", ['status' => 'inactive'])
            ->assertOk()
            ->assertJsonPath('data.status', 'inactive')
            ->assertJsonPath('data.catalog_category_id', $categoryId)
            ->assertJsonPath('data.attributes_count', 2);

        $this->assertDatabaseHas('catalog_items', [
            'id' => $itemId,
            'company_id' => $company->id,
            'catalog_category_id' => $categoryId,
            'status' => 'inactive',
            'deleted_at' => null,
        ]);

        $this->assertSame(
            $attributeIds,
            DB::table('catalog_item_attributes')
                ->where('catalog_item_id', $itemId)
                ->orderBy('id')
                ->pluck('id')
                ->all(),
            'A inativação do item não pode remover características técnicas.'
        );

        $this->assertDatabaseHas('audit_log', [
            'company_id' => $company->id,
            'action' => 'catalog_item.status_changed',
            'entity' => 'catalog_item',
            'entity_id' => $itemId,
        ]);
    }

    public function test_catalog_endpoints_are_blocked_without_permission(): void
    {
        [$user, $company, $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => false,
            'can_update' => false,
        ]);

        $categoryId = (int) DB::table('catalog_categories')->insertGetId([
            'company_id' => $company->id,
            'name' => 'Impressos',
            'description' => null,
            'status' => 'active',
            'created_by' => $user->id,
            'updated_by' => $user->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->asUser($token)
            ->postJson('/api/v1/catalog/categories', ['name' => 'Panfletos'])
            ->assertForbidden();

        $this->asUser($token)
            ->postJson('/api/v1/catalog/items', $this->itemPayload([
                'catalog_category_id' => $categoryId,
            ]))
            ->assertForbidden();

        $this->asUser($token)
            ->patchJson("/api/v1/catalog/categories/{$categoryId}/status", ['status' => 'inactive'])
            ->assertForbidden();

        $this->assertDatabaseMissing('catalog_categories', ['name' => 'Panfletos']);
        $this->assertDatabaseHas('catalog_categories', [
            'id' => $categoryId,
            'status' => 'active',
        ]);
    }

    public function test_permissions_endpoints_report_catalog_abilities(): void
    {
        [, , $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => false,
        ]);

        $this->asUser($token)
            ->getJson('/api/v1/catalog/items/permissions')
            ->assertOk()
            ->assertJsonPath('data.view', true)
            ->assertJsonPath('data.create', true)
            ->assertJsonPath('data.update', false)
            ->assertJsonPath('data.delete', false);

        $this->asUser($token)
            ->getJson('/api/v1/catalog/categories/permissions')
            ->assertOk()
            ->assertJsonPath('data.view', true)
            ->assertJsonPath('data.create', true)
            ->assertJsonPath('data.update', false)
            ->assertJsonPath('data.delete', false);
    }

    public function test_item_index_applies_filters_search_and_pagination(): void
    {
        [, , $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $cards = $this->createCategory($token, 'Cartões');
        $folders = $this->createCategory($token, 'Pastas');

        $this->createItem($token, $cards, [
            'code' => 'CAR-001',
            'name' => 'Cartão de visita premium',
            'modality' => 'customizable',
        ]);

        $this->createItem($token, $cards, [
            'code' => 'CAR-002',
            'name' => 'Cartão de visita simples',
            'modality' => 'standardized',
            'status' => 'inactive',
        ]);

        $this->createItem($token, $folders, [
            'code' => 'PAS-001',
            'name' => 'Pasta institucional',
            'modality' => 'standardized',
            'unit' => 'unit',
        ]);

        $this->asUser($token)
            ->getJson('/api/v1/catalog/items?search=CAR&modality=standardized&catalog_category_id=' . $cards)
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.code', 'CAR-002')
            ->assertJsonPath('data.0.status', 'inactive');

        $this->asUser($token)
            ->getJson('/api/v1/catalog/items?catalog_category_id=' . $folders)
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.code', 'PAS-001');

        $this->asUser($token)
            ->getJson('/api/v1/catalog/items?per_page=2&sort=code&direction=desc')
            ->assertOk()
            ->assertJsonPath('meta.per_page', 2)
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonPath('data.0.code', 'PAS-001');

        $this->asUser($token)
            ->getJson('/api/v1/catalog/items?status=inactive')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.code', 'CAR-002');

        $this->asUser($token)
            ->getJson('/api/v1/catalog/categories?search=past')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.name', 'Pastas')
            ->assertJsonPath('data.0.items_count', 1);
    }

    public function test_item_rejects_duplicated_attribute_names(): void
    {
        [, , $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $categoryId = $this->createCategory($token, 'Cartões');

        $this->asUser($token)
            ->postJson('/api/v1/catalog/items', $this->itemPayload([
                'catalog_category_id' => $categoryId,
                'attributes' => [
                    ['name' => 'Acabamento', 'is_required' => false, 'options' => ['Fosco']],
                    ['name' => ' acabamento ', 'is_required' => false, 'options' => ['Brilho']],
                ],
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['attributes.1.name']);
    }

    public function test_menu_exposes_catalog_as_only_navigable_commercial_entry(): void
    {
        [, , $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $menu = $this->asUser($token)->getJson('/api/v1/me/modules')->assertOk();

        $commercial = collect((array) $menu->json('data'))->firstWhere('slug', 'commercial');

        $this->assertNotNull($commercial, 'O agrupador Comercial deve estar visível para o perfil do catálogo.');
        $this->assertNull($commercial['route']);

        $children = collect($commercial['children'])->keyBy('slug');

        $this->assertTrue($children->has('commercial.catalog'));
        $this->assertSame('Catálogo', $children['commercial.catalog']['name']);
        $this->assertSame('/catalogo', $children['commercial.catalog']['route']);

        // SPEC GRAF-COM-02.1 §2 — Categorias é aba interna de Catálogo e não
        // item autônomo do menu (rota nula = apenas escopo de permissão).
        $this->assertFalse(
            $children->has('commercial.categories'),
            'Categorias não deve aparecer como item autônomo do menu comercial.'
        );

        $this->assertSame(
            0,
            $children
                ->filter(fn (array $child) => ($child['route'] ?? null) === '/catalogo/categorias')
                ->count(),
            'Nenhum item do menu pode apontar para /catalogo/categorias.'
        );

        // Seleção única do menu: só Catálogo responde por `/catalogo*`.
        $catalogBranch = $children
            ->filter(fn (array $child) => str_starts_with((string) ($child['route'] ?? ''), '/catalogo'))
            ->keys()
            ->values()
            ->all();

        $this->assertSame(['commercial.catalog'], $catalogBranch);
    }

    public function test_core_module_seeder_keeps_categories_permissionable_without_menu_route(): void
    {
        $this->seed(CoreModuleSeeder::class);

        $categories = Module::query()->where('slug', 'commercial.categories')->first();
        $catalog = Module::query()->where('slug', 'commercial.catalog')->first();

        $this->assertNotNull($categories, 'A funcionalidade commercial.categories deve continuar provisionada.');
        $this->assertTrue((bool) $categories->is_active);
        $this->assertTrue(
            (bool) $categories->is_permissionable,
            'Categorias continua sendo escopo de permissão da matriz de perfis.'
        );
        $this->assertNull(
            $categories->route,
            'Categorias não deve ser publicada como item navegável do menu.'
        );

        $this->assertNotNull($catalog);
        $this->assertSame('/catalogo', $catalog->route);
    }

    public function test_store_item_accepts_each_attribute_value_type(): void
    {
        [, , $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $categoryId = $this->createCategory($token, 'Cartões');

        $response = $this->asUser($token)
            ->postJson('/api/v1/catalog/items', $this->itemPayload([
                'catalog_category_id' => $categoryId,
                'attributes' => [
                    ['name' => 'Observação', 'is_required' => false, 'value_type' => 'text', 'options' => []],
                    ['name' => 'Gramatura', 'is_required' => true, 'value_type' => 'number'],
                    [
                        'name' => 'Acabamento',
                        'is_required' => true,
                        'value_type' => 'single_select',
                        'options' => ['Fosco', 'Brilho'],
                    ],
                    ['name' => 'Verniz localizado', 'is_required' => false, 'value_type' => 'boolean'],
                ],
            ]))
            ->assertCreated()
            ->assertJsonPath('data.attributes_count', 4)
            ->assertJsonPath('data.attributes.0.value_type', 'text')
            ->assertJsonPath('data.attributes.0.value_type_label', 'Texto livre')
            ->assertJsonPath('data.attributes.1.value_type', 'number')
            ->assertJsonPath('data.attributes.1.value_type_label', 'Numérico')
            ->assertJsonPath('data.attributes.2.value_type', 'single_select')
            ->assertJsonPath('data.attributes.2.value_type_label', 'Seleção única')
            ->assertJsonPath('data.attributes.3.value_type', 'boolean')
            ->assertJsonPath('data.attributes.3.value_type_label', 'Sim/Não')
            ->assertJsonCount(0, 'data.attributes.0.options')
            ->assertJsonCount(2, 'data.attributes.2.options');

        $itemId = (int) $response->json('data.id');

        $this->assertSame(
            ['text', 'number', 'single_select', 'boolean'],
            DB::table('catalog_item_attributes')
                ->where('catalog_item_id', $itemId)
                ->orderBy('position')
                ->pluck('value_type')
                ->all()
        );

        // Apenas a característica de seleção única gera opções.
        $this->assertSame(2, DB::table('catalog_attribute_options')
            ->whereIn('catalog_item_attribute_id', function ($query) use ($itemId) {
                $query->select('id')
                    ->from('catalog_item_attributes')
                    ->where('catalog_item_id', $itemId);
            })
            ->count());
    }

    public function test_single_select_attribute_requires_at_least_one_option(): void
    {
        [, , $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $categoryId = $this->createCategory($token, 'Cartões');

        $response = $this->asUser($token)
            ->postJson('/api/v1/catalog/items', $this->itemPayload([
                'catalog_category_id' => $categoryId,
                'attributes' => [
                    [
                        'name' => 'Acabamento',
                        'is_required' => true,
                        'value_type' => 'single_select',
                        'options' => ['', '   '],
                    ],
                ],
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['attributes.0.options']);

        $errors = (array) $response->json('errors');

        $this->assertSame(
            'Informe ao menos uma opção para características do tipo seleção única.',
            $errors['attributes.0.options'][0] ?? null
        );

        $this->assertSame(0, DB::table('catalog_items')->count());
    }

    public function test_non_select_attribute_rejects_options(): void
    {
        [, , $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $categoryId = $this->createCategory($token, 'Cartões');

        foreach (['text' => 'Texto livre', 'number' => 'Numérico', 'boolean' => 'Sim/Não'] as $type => $label) {
            $response = $this->asUser($token)
                ->postJson('/api/v1/catalog/items', $this->itemPayload([
                    'catalog_category_id' => $categoryId,
                    'attributes' => [
                        ['name' => 'Característica', 'is_required' => false, 'value_type' => $type, 'options' => ['A']],
                    ],
                ]))
                ->assertStatus(422)
                ->assertJsonValidationErrors(['attributes.0.options']);

            $errors = (array) $response->json('errors');

            $this->assertSame(
                "Características do tipo {$label} não aceitam lista de opções.",
                $errors['attributes.0.options'][0] ?? null
            );
        }

        $this->assertSame(0, DB::table('catalog_items')->count());
    }

    public function test_invalid_attribute_value_type_is_rejected(): void
    {
        [, , $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $categoryId = $this->createCategory($token, 'Cartões');

        $response = $this->asUser($token)
            ->postJson('/api/v1/catalog/items', $this->itemPayload([
                'catalog_category_id' => $categoryId,
                'attributes' => [
                    ['name' => 'Acabamento', 'is_required' => false, 'value_type' => 'multi_select'],
                ],
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['attributes.0.value_type']);

        $errors = (array) $response->json('errors');

        $this->assertSame(
            'O tipo de valor da característica deve ser texto, numérico, seleção única ou sim/não.',
            $errors['attributes.0.value_type'][0] ?? null
        );
    }

    public function test_update_item_can_change_attribute_value_type_and_discards_options(): void
    {
        [, , $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $categoryId = $this->createCategory($token, 'Cartões');
        $itemId = $this->createItem($token, $categoryId);

        $created = $this->asUser($token)
            ->getJson("/api/v1/catalog/items/{$itemId}")
            ->assertOk()
            ->json('data');

        $acabamento = $created['attributes'][0];

        // Payload legado (sem `value_type`) com opções segue como seleção única.
        $this->assertSame('single_select', $acabamento['value_type']);

        $this->asUser($token)
            ->putJson("/api/v1/catalog/items/{$itemId}", $this->itemPayload([
                'catalog_category_id' => $categoryId,
                'attributes' => [
                    [
                        'id' => $acabamento['id'],
                        'name' => 'Acabamento',
                        'is_required' => false,
                        'value_type' => 'number',
                        'options' => [],
                    ],
                ],
            ]))
            ->assertOk()
            ->assertJsonPath('data.attributes.0.id', $acabamento['id'])
            ->assertJsonPath('data.attributes.0.name', 'Acabamento')
            ->assertJsonPath('data.attributes.0.value_type', 'number')
            ->assertJsonPath('data.attributes.0.value_type_label', 'Numérico')
            ->assertJsonCount(0, 'data.attributes.0.options');

        $this->assertDatabaseHas('catalog_item_attributes', [
            'id' => $acabamento['id'],
            'catalog_item_id' => $itemId,
            'value_type' => 'number',
        ]);

        $this->assertSame(
            0,
            DB::table('catalog_attribute_options')
                ->where('catalog_item_attribute_id', $acabamento['id'])
                ->count(),
            'Trocar para um tipo sem opções deve limpar as opções antigas.'
        );
    }

    public function test_legacy_payload_without_value_type_infers_type_from_options(): void
    {
        [, , $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $categoryId = $this->createCategory($token, 'Cartões');

        $itemId = $this->createItem($token, $categoryId, [
            'attributes' => [
                ['name' => 'Acabamento', 'is_required' => true, 'options' => ['Fosco']],
                ['name' => 'Observação', 'is_required' => false],
            ],
        ]);

        $this->asUser($token)
            ->getJson("/api/v1/catalog/items/{$itemId}")
            ->assertOk()
            ->assertJsonPath('data.attributes.0.value_type', 'single_select')
            ->assertJsonPath('data.attributes.0.value_type_label', 'Seleção única')
            ->assertJsonPath('data.attributes.1.value_type', 'text')
            ->assertJsonPath('data.attributes.1.value_type_label', 'Texto livre');
    }

    public function test_null_value_type_falls_back_to_inference(): void
    {
        [, , $token] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ]);

        $categoryId = $this->createCategory($token, 'Cartões');

        $itemId = $this->createItem($token, $categoryId, [
            'attributes' => [
                [
                    'name' => 'Acabamento',
                    'is_required' => true,
                    'value_type' => null,
                    'options' => ['Fosco'],
                ],
                ['name' => 'Observação', 'is_required' => false, 'value_type' => null],
            ],
        ]);

        $this->asUser($token)
            ->getJson("/api/v1/catalog/items/{$itemId}")
            ->assertOk()
            ->assertJsonPath('data.attributes.0.value_type', 'single_select')
            ->assertJsonPath('data.attributes.1.value_type', 'text');
    }

    public function test_attribute_value_type_is_isolated_between_companies(): void
    {
        [, , $tokenA] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Catálogo A');

        [, , $tokenB] = $this->createCatalogUser([
            'can_view' => true,
            'can_create' => true,
        ], 'Catálogo B');

        $categoryA = $this->createCategory($tokenA, 'Cartões A');
        $categoryB = $this->createCategory($tokenB, 'Cartões B');

        $itemA = $this->createItem($tokenA, $categoryA, [
            'attributes' => [['name' => 'Gramatura', 'is_required' => true, 'value_type' => 'number']],
        ]);

        $itemB = $this->createItem($tokenB, $categoryB, [
            'attributes' => [['name' => 'Gramatura', 'is_required' => true, 'value_type' => 'boolean']],
        ]);

        $this->asUser($tokenA)
            ->getJson("/api/v1/catalog/items/{$itemA}")
            ->assertOk()
            ->assertJsonPath('data.attributes.0.value_type', 'number');

        $this->asUser($tokenB)
            ->getJson("/api/v1/catalog/items/{$itemB}")
            ->assertOk()
            ->assertJsonPath('data.attributes.0.value_type', 'boolean');

        $this->asUser($tokenB)
            ->getJson("/api/v1/catalog/items/{$itemA}")
            ->assertNotFound();
    }

    private function createCatalogUser(array $permissionOverrides, string $label = 'Catálogo'): array
    {
        $company = $this->createCompany($label);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Comercial ' . uniqid(),
            'is_active' => true,
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Usuário do Catálogo',
            'email' => 'catalogo-' . uniqid() . '@example.com',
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

        foreach ($this->catalogModules() as $module) {
            GroupModulePermission::create([
                'company_id' => $company->id,
                'group_id' => $group->id,
                'module_id' => $module->id,
                'can_view' => (bool) ($permissionOverrides['can_view'] ?? false),
                'can_create' => (bool) ($permissionOverrides['can_create'] ?? false),
                'can_update' => (bool) ($permissionOverrides['can_update'] ?? false),
                'can_delete' => (bool) ($permissionOverrides['can_delete'] ?? false),
            ]);
        }

        return [$user, $company, $this->login($user, $company)];
    }

    /**
     * Garante o agrupador `commercial` e as funcionalidades do catálogo sem
     * depender do provisionamento completo do núcleo.
     *
     * @return array<int, Module>
     */
    private function catalogModules(): array
    {
        $parent = Module::query()->firstOrCreate(
            ['slug' => 'commercial'],
            ['name' => 'Comercial', 'is_active' => true, 'order' => 2]
        );

        $catalog = Module::query()->firstOrCreate(
            ['slug' => 'commercial.catalog'],
            [
                'name' => 'Catálogo',
                'parent_id' => $parent->id,
                'route' => '/catalogo',
                'is_active' => true,
                'order' => 2,
            ]
        );

        // SPEC GRAF-COM-02.1 §2 — a funcionalidade continua sendo escopo de
        // permissão, mas sem rota própria (não vira item de menu). O helper
        // espelha o estado provisionado para o perfil do catálogo.
        $categories = Module::query()->firstOrCreate(
            ['slug' => 'commercial.categories'],
            [
                'name' => 'Categorias',
                'parent_id' => $parent->id,
                'route' => null,
                'is_active' => true,
                'order' => 3,
            ]
        );

        $categories->forceFill(['route' => null, 'is_active' => true])->save();

        return [$catalog, $categories];
    }

    private function createCategory(string $token, string $name, ?string $description = null): int
    {
        return (int) $this->asUser($token)
            ->postJson('/api/v1/catalog/categories', [
                'name' => $name,
                'description' => $description ?? 'Categoria criada pela suíte do catálogo.',
            ])
            ->assertCreated()
            ->json('data.id');
    }

    private function createItem(string $token, int $categoryId, array $overrides = []): int
    {
        return (int) $this->asUser($token)
            ->postJson('/api/v1/catalog/items', $this->itemPayload(array_merge([
                'catalog_category_id' => $categoryId,
            ], $overrides)))
            ->assertCreated()
            ->json('data.id');
    }

    /**
     * Alterna o usuário autenticado da requisição.
     *
     * O container da aplicação é reaproveitado entre requisições nos testes de
     * feature; sem descartar os guards, o `RequestGuard` do Sanctum devolve o
     * usuário da requisição anterior (o que mascararia o isolamento por
     * empresa). Em produção cada requisição tem um container próprio.
     */
    private function asUser(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($token);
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

    private function login(User $user, Company $company): string
    {
        return (string) $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
            'company_id' => $company->id,
        ])->json('data.token');
    }

    private function itemPayload(array $overrides = []): array
    {
        return array_merge([
            'code' => 'CAR-001',
            'name' => 'Cartão de visita',
            'description' => 'Cartão de visita 300g',
            'modality' => 'customizable',
            'unit' => 'thousand',
            'status' => 'active',
            'notes' => 'Item criado pela suíte de testes.',
            'attributes' => [
                [
                    'name' => 'Acabamento',
                    'is_required' => true,
                    'options' => ['Fosco', 'Brilho'],
                ],
                [
                    'name' => 'Formato',
                    'is_required' => false,
                    'options' => ['A4', ''],
                ],
            ],
        ], $overrides);
    }
}
