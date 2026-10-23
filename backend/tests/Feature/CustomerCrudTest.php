<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-01 — cadastro de clientes (Núcleo Comercial).
 *
 * Cobre os requisitos da spec de forma isolada do restante da aplicação:
 * §3.1/§3.2 (cliente + endereço + contatos), §3.3 (inativação sem exclusão),
 * §4 (normalização e unicidade de CPF/CNPJ por empresa), §5 (cliente é raiz
 * independente) e §6 (isolamento multiempresa + auditoria).
 */
class CustomerCrudTest extends TestCase
{
    use DatabaseTransactions;

    public function test_store_creates_customer_with_address_contacts_and_audit(): void
    {
        [$user, $company, $token] = $this->createUserWithCustomerPermissions([
            'can_view' => true,
            'can_create' => true,
        ]);

        $response = $this->withToken($token)
            ->postJson('/api/v1/customers', $this->payload());

        $customerId = (int) $response->assertCreated()
            ->assertJsonPath('data.person_type', 'pj')
            ->assertJsonPath('data.document', '11222333000181')
            ->assertJsonPath('data.document_formatted', '11.222.333/0001-81')
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.email', 'contato@exemplo.com.br')
            ->assertJsonPath('data.phone', '11999998888')
            ->assertJsonPath('data.address.state', 'SP')
            ->assertJsonPath('data.address.zip_code', '01310100')
            ->assertJsonPath('data.contacts.0.name', 'Maria Souza')
            ->assertJsonPath('data.contacts.0.phone', '11988887777')
            ->assertJsonPath('data.contacts.0.is_primary', true)
            ->json('data.id');

        $this->assertDatabaseHas('customers', [
            'id' => $customerId,
            'company_id' => $company->id,
            'document' => '11222333000181',
            'created_by' => $user->id,
            'updated_by' => $user->id,
        ]);

        $this->assertDatabaseHas('customer_addresses', [
            'company_id' => $company->id,
            'customer_id' => $customerId,
            'city' => 'São Paulo',
            'is_primary' => 1,
        ]);

        $this->assertDatabaseHas('customer_contacts', [
            'company_id' => $company->id,
            'customer_id' => $customerId,
            'email' => 'maria@exemplo.com',
            'is_primary' => 1,
        ]);

        $audit = DB::table('audit_log')
            ->where('company_id', $company->id)
            ->where('action', 'customer.created')
            ->where('entity', 'customer')
            ->where('entity_id', $customerId)
            ->first();

        $this->assertNotNull($audit, 'A criação do cliente deve gerar auditoria.');
        $this->assertSame($user->id, (int) $audit->user_id);

        $after = json_decode((string) $audit->after_json, true);
        $this->assertSame('11.222.333/0001-81', $after['document']);
        $this->assertSame('Maria Souza', $after['contacts'][0]['name']);
        $this->assertSame('São Paulo', $after['address']['city']);
    }

    public function test_store_rejects_invalid_cpf_for_pessoa_fisica(): void
    {
        [, , $token] = $this->createUserWithCustomerPermissions([
            'can_view' => true,
            'can_create' => true,
        ]);

        $this->withToken($token)
            ->postJson('/api/v1/customers', $this->payload([
                'person_type' => 'pf',
                'document' => '111.111.111-11',
                'trade_name' => null,
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['document']);

        $this->assertDatabaseMissing('customers', ['document' => '11111111111']);
    }

    public function test_store_rejects_duplicate_document_within_same_company(): void
    {
        [, $company, $token] = $this->createUserWithCustomerPermissions([
            'can_view' => true,
            'can_create' => true,
        ]);

        $this->withToken($token)
            ->postJson('/api/v1/customers', $this->payload())
            ->assertCreated();

        $this->withToken($token)
            ->postJson('/api/v1/customers', $this->payload(['name' => 'Outra Gráfica LTDA']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['document']);

        $this->assertSame(
            1,
            DB::table('customers')->where('company_id', $company->id)->count(),
            'O documento deve ser único dentro da empresa.'
        );
    }

    public function test_other_company_can_use_the_same_document(): void
    {
        [, $company, $token] = $this->createUserWithCustomerPermissions([
            'can_view' => true,
            'can_create' => true,
        ]);

        $otherCompany = $this->createCompany('Outra Empresa');
        $this->insertCustomer($otherCompany->id, '11222333000181', 'Cliente da Outra Empresa');

        $this->withToken($token)
            ->postJson('/api/v1/customers', $this->payload())
            ->assertCreated();

        $this->assertSame(
            1,
            DB::table('customers')->where('company_id', $company->id)->where('document', '11222333000181')->count()
        );
        $this->assertSame(
            1,
            DB::table('customers')->where('company_id', $otherCompany->id)->where('document', '11222333000181')->count()
        );
    }

    public function test_index_and_show_are_scoped_to_authenticated_company(): void
    {
        [, $company, $token] = $this->createUserWithCustomerPermissions([
            'can_view' => true,
            'can_create' => true,
        ]);

        $otherCompany = $this->createCompany('Empresa Alheia');
        $foreignId = $this->insertCustomer($otherCompany->id, '19131243000197', 'Cliente Alheio');

        $this->withToken($token)
            ->postJson('/api/v1/customers', $this->payload())
            ->assertCreated();

        $this->withToken($token)
            ->getJson('/api/v1/customers')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.name', 'Gráfica Exemplo LTDA');

        $this->withToken($token)
            ->getJson('/api/v1/customers/' . $foreignId)
            ->assertNotFound();

        $this->assertSame(
            1,
            DB::table('customers')->where('company_id', $otherCompany->id)->count()
        );
        $this->assertSame(
            1,
            DB::table('customers')->where('company_id', $company->id)->count()
        );
    }

    public function test_index_filters_by_search_status_and_person_type(): void
    {
        [, , $token] = $this->createUserWithCustomerPermissions([
            'can_view' => true,
            'can_create' => true,
        ]);

        $this->withToken($token)->postJson('/api/v1/customers', $this->payload())->assertCreated();

        $this->withToken($token)->postJson('/api/v1/customers', $this->payload([
            'person_type' => 'pf',
            'name' => 'João da Silva',
            'trade_name' => null,
            'document' => '529.982.247-25',
            'email' => 'joao@exemplo.com',
            'status' => 'inactive',
            'address' => null,
            'contacts' => [],
        ]))->assertCreated();

        $this->withToken($token)
            ->getJson('/api/v1/customers?search=52998224725')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'João da Silva');

        $this->withToken($token)
            ->getJson('/api/v1/customers?person_type=pj&status=active')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Gráfica Exemplo LTDA');

        $this->withToken($token)
            ->getJson('/api/v1/customers?status=inactive')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.status', 'inactive');

        $this->withToken($token)
            ->getJson('/api/v1/customers?sort=legacy_column')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['sort']);
    }

    public function test_update_syncs_address_and_contacts_keeping_history(): void
    {
        [, $company, $token] = $this->createUserWithCustomerPermissions([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $created = $this->withToken($token)
            ->postJson('/api/v1/customers', $this->payload())
            ->assertCreated()
            ->json('data');

        $contactId = (int) $created['contacts'][0]['id'];

        $response = $this->withToken($token)->putJson('/api/v1/customers/' . $created['id'], $this->payload([
            'name' => 'Gráfica Exemplo Renomeada LTDA',
            'address' => [
                'zip_code' => '04538-133',
                'street' => 'Avenida Brigadeiro Faria Lima',
                'number' => '3477',
                'complement' => null,
                'district' => 'Itaim Bibi',
                'city' => 'São Paulo',
                'state' => 'SP',
            ],
            'contacts' => [
                [
                    'id' => $contactId,
                    'name' => 'Maria Souza Lima',
                    'role' => 'Financeiro',
                    'email' => 'maria.lima@exemplo.com',
                    'phone' => '11977776666',
                    'is_primary' => true,
                ],
                [
                    'name' => 'Carlos Pereira',
                    'role' => 'Produção',
                    'email' => 'carlos@exemplo.com',
                    'phone' => '11966665555',
                    'is_primary' => false,
                ],
            ],
        ]));

        $response->assertOk()
            ->assertJsonPath('data.name', 'Gráfica Exemplo Renomeada LTDA')
            ->assertJsonPath('data.address.street', 'Avenida Brigadeiro Faria Lima')
            ->assertJsonPath('data.contacts_count', 2);

        $this->assertSame(
            1,
            DB::table('customer_addresses')
                ->where('customer_id', $created['id'])
                ->whereNull('deleted_at')
                ->count(),
            'O endereço principal deve ser atualizado, nunca duplicado.'
        );

        $this->assertDatabaseHas('customer_addresses', [
            'customer_id' => $created['id'],
            'street' => 'Avenida Brigadeiro Faria Lima',
        ]);

        $this->assertDatabaseHas('customer_contacts', [
            'id' => $contactId,
            'name' => 'Maria Souza Lima',
            'role' => 'Financeiro',
        ]);

        $audit = DB::table('audit_log')
            ->where('company_id', $company->id)
            ->where('action', 'customer.updated')
            ->where('entity_id', $created['id'])
            ->first();

        $this->assertNotNull($audit, 'A atualização do cliente deve gerar auditoria.');

        $before = json_decode((string) $audit->before_json, true);
        $after = json_decode((string) $audit->after_json, true);

        $this->assertSame('Gráfica Exemplo LTDA', $before['name']);
        $this->assertSame('Gráfica Exemplo Renomeada LTDA', $after['name']);
    }

    public function test_update_removes_contacts_absent_from_payload_using_soft_delete(): void
    {
        [, , $token] = $this->createUserWithCustomerPermissions([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $created = $this->withToken($token)
            ->postJson('/api/v1/customers', $this->payload())
            ->assertCreated()
            ->json('data');

        $this->withToken($token)
            ->putJson('/api/v1/customers/' . $created['id'], $this->payload(['contacts' => []]))
            ->assertOk()
            ->assertJsonPath('data.contacts_count', 0);

        $this->assertSame(
            0,
            DB::table('customer_contacts')
                ->where('customer_id', $created['id'])
                ->whereNull('deleted_at')
                ->count()
        );
        $this->assertSame(
            1,
            DB::table('customer_contacts')->where('customer_id', $created['id'])->count(),
            'O contato removido deve ser apenas inativado (soft delete).'
        );
    }

    public function test_update_rejects_more_than_one_primary_contact(): void
    {
        [, , $token] = $this->createUserWithCustomerPermissions([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $created = $this->withToken($token)
            ->postJson('/api/v1/customers', $this->payload())
            ->assertCreated()
            ->json('data');

        $this->withToken($token)
            ->putJson('/api/v1/customers/' . $created['id'], $this->payload([
                'contacts' => [
                    ['name' => 'Contato A', 'email' => 'a@exemplo.com', 'phone' => '11999990000', 'is_primary' => true],
                    ['name' => 'Contato B', 'email' => 'b@exemplo.com', 'phone' => '11999991111', 'is_primary' => true],
                ],
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['contacts']);

        $this->assertSame(
            1,
            DB::table('customer_contacts')
                ->where('customer_id', $created['id'])
                ->whereNull('deleted_at')
                ->count(),
            'A transação deve ser revertida quando houver dois contatos principais.'
        );
    }

    public function test_status_can_be_toggled_without_deleting_the_customer(): void
    {
        [, $company, $token] = $this->createUserWithCustomerPermissions([
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
        ]);

        $created = $this->withToken($token)
            ->postJson('/api/v1/customers', $this->payload())
            ->assertCreated()
            ->json('data');

        $this->withToken($token)
            ->patchJson('/api/v1/customers/' . $created['id'] . '/status', ['status' => 'INACTIVE'])
            ->assertOk()
            ->assertJsonPath('data.status', 'inactive')
            ->assertJsonPath('message', 'Cliente inativado com sucesso.');

        $this->assertDatabaseHas('customers', [
            'id' => $created['id'],
            'status' => 'inactive',
            'deleted_at' => null,
        ]);

        $this->assertSame(
            1,
            DB::table('audit_log')
                ->where('company_id', $company->id)
                ->where('action', 'customer.status_changed')
                ->where('entity_id', $created['id'])
                ->count()
        );

        $this->withToken($token)
            ->patchJson('/api/v1/customers/' . $created['id'] . '/status', ['status' => 'active'])
            ->assertOk()
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('message', 'Cliente ativado com sucesso.');

        // Repetir o mesmo status não gera auditoria duplicada.
        $this->withToken($token)
            ->patchJson('/api/v1/customers/' . $created['id'] . '/status', ['status' => 'active'])
            ->assertOk();

        $this->assertSame(
            1,
            DB::table('audit_log')
                ->where('action', 'customer.status_changed')
                ->where('entity_id', $created['id'])
                ->where('after_json', 'like', '%"active"%')
                ->count()
        );

        $this->withToken($token)
            ->patchJson('/api/v1/customers/' . $created['id'] . '/status', ['status' => 'removed'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['status']);
    }

    public function test_user_without_module_permission_receives_forbidden(): void
    {
        [, , $token] = $this->createUserWithCustomerPermissions([
            'can_view' => false,
            'can_create' => false,
        ]);

        $this->withToken($token)
            ->getJson('/api/v1/customers')
            ->assertForbidden();

        $this->withToken($token)
            ->postJson('/api/v1/customers', $this->payload())
            ->assertForbidden();
    }

    public function test_permissions_endpoint_reports_module_abilities(): void
    {
        [, , $token] = $this->createUserWithCustomerPermissions([
            'can_view' => true,
            'can_create' => true,
            'can_update' => false,
            'can_delete' => false,
        ]);

        $this->withToken($token)
            ->getJson('/api/v1/customers/permissions')
            ->assertOk()
            ->assertJsonPath('data.view', true)
            ->assertJsonPath('data.create', true)
            ->assertJsonPath('data.update', false)
            ->assertJsonPath('data.delete', false);
    }

    /**
     * SPEC GRAF-COM-01.1 §3 — "Comercial" é um agrupador retrátil do menu e
     * "Clientes" é o item navegável (`/clientes`), sem rota duplicada no pai.
     */
    public function test_menu_exposes_commercial_group_with_customers_entry_point(): void
    {
        [, , $token] = $this->createUserWithCustomerPermissions([
            'can_view' => true,
            'can_create' => true,
        ]);

        $menu = $this->withToken($token)->getJson('/api/v1/me/modules')->assertOk();

        $commercial = collect((array) $menu->json('data'))->firstWhere('slug', 'commercial');

        $this->assertNotNull($commercial, 'O agrupador Comercial deve estar visível para o perfil com acesso a clientes.');
        $this->assertNull($commercial['route'], 'O agrupador Comercial não pode ter rota própria.');

        $children = collect($commercial['children']);

        $this->assertSame(
            ['commercial.customers'],
            $children->pluck('slug')->all(),
            'Somente a funcionalidade Clientes deve aparecer como filha do agrupador Comercial.'
        );
        $this->assertSame('Clientes', $children->first()['name']);
        $this->assertSame('/clientes', $children->first()['route']);
    }

    private function createUserWithCustomerPermissions(array $permissionOverrides): array
    {
        $company = $this->createCompany('Clientes');

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Comercial ' . uniqid(),
            'is_active' => true,
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Usuário Comercial',
            'email' => 'comercial-' . uniqid() . '@example.com',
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

        $module = $this->customerModule();

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $module->id,
            'can_view' => $permissionOverrides['can_view'] ?? false,
            'can_create' => $permissionOverrides['can_create'] ?? false,
            'can_update' => $permissionOverrides['can_update'] ?? false,
            'can_delete' => $permissionOverrides['can_delete'] ?? false,
        ]);

        return [$user, $company, $this->login($user, $company)];
    }

    /**
     * Garante o módulo `commercial.customers` sem depender do provisionamento
     * completo do núcleo — mantém a suíte isolada.
     */
    private function customerModule(): Module
    {
        $parent = Module::query()->firstOrCreate(
            ['slug' => 'commercial'],
            ['name' => 'Comercial', 'is_active' => true, 'order' => 2]
        );

        return Module::query()->firstOrCreate(
            ['slug' => 'commercial.customers'],
            [
                'name' => 'Clientes',
                'parent_id' => $parent->id,
                'is_active' => true,
                'order' => 1,
            ]
        );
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

    private function insertCustomer(int $companyId, string $document, string $name): int
    {
        return (int) DB::table('customers')->insertGetId([
            'company_id' => $companyId,
            'person_type' => 'pj',
            'name' => $name,
            'document' => $document,
            'email' => 'cliente-' . uniqid() . '@example.com',
            'phone' => '11999990000',
            'status' => 'active',
            'created_at' => now(),
            'updated_at' => now(),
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

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'person_type' => 'pj',
            'name' => 'Gráfica Exemplo LTDA',
            'trade_name' => 'Gráfica Exemplo',
            'document' => '11.222.333/0001-81',
            'email' => 'Contato@Exemplo.com.br',
            'phone' => '(11) 99999-8888',
            'status' => 'active',
            'notes' => 'Cliente criado pela suíte de testes.',
            'address' => [
                'zip_code' => '01310-100',
                'street' => 'Avenida Paulista',
                'number' => '1000',
                'complement' => 'Conjunto 101',
                'district' => 'Bela Vista',
                'city' => 'São Paulo',
                'state' => 'sp',
            ],
            'contacts' => [
                [
                    'name' => 'Maria Souza',
                    'role' => 'Compras',
                    'email' => 'Maria@Exemplo.com',
                    'phone' => '(11) 98888-7777',
                    'is_primary' => true,
                ],
            ],
        ], $overrides);
    }
}
