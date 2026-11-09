<?php

namespace Tests\Support;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * SPEC GRAF-COM-B0 §B0.3 — mecanismo reutilizável de prova de isolamento
 * multiempresa.
 *
 * O mecanismo não substitui nem altera o `CompanyContext`: ele cria dados reais
 * (empresa, perfil, usuário, acesso e permissões de módulo), autentica pelo
 * login real e exercita os endpoints do produto exatamente como o cliente faz.
 * A única responsabilidade extra é descartar os guards do container entre
 * requisições — o container é reaproveitado no teste de feature, diferente de
 * produção (mesma razão documentada em `ProductiveResourcesModuleTest`).
 *
 * Invariantes cobertas (§B0.3):
 *  1. a empresa acessa os próprios registros      → `assertOwnRecordIsAccessible`
 *  2. a empresa não acessa registro de outra      → `assertForeignRecordIsNotAccessible`
 *  3. registro de outra empresa responde 404      → `assertForeignRecordIsNotAccessible` (padrão 404)
 *  4. `company_id` do cliente não é autoridade    → `assertClientCompanyIdIsNotAuthoritative`
 *                                                   e `assertStoreIgnoresClientCompanyId`
 *
 * Uso típico (ver `CompanyIsolationHarnessTest`):
 *
 * ```php
 * $a = $this->createIsolationActor('Gráfica A', ['commercial.customers' => ['view' => true]]);
 * $b = $this->createIsolationActor('Gráfica B', ['commercial.customers' => ['view' => true]]);
 * ```
 *
 * O teste que usa o trait continua responsável por `DatabaseTransactions` e por
 * criar os registros de cada empresa pelos endpoints reais do módulo.
 */
trait VerifiesCompanyIsolation
{
    /**
     * Cria uma empresa ativa com plano válido (mesmo fixture dos testes de módulo).
     */
    protected function createIsolationCompany(string $label): Company
    {
        return Company::create([
            'name' => $label . ' ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);
    }

    /**
     * Cria empresa + perfil + usuário + acesso + permissões de módulo e devolve
     * um token obtido por login real (nunca token sintético).
     *
     * `$moduleAbilities` usa o vocabulário do gate (`view`, `create`, `update`,
     * `delete`), que é o mesmo aceito por `module.permission:{slug},{ability}`.
     *
     * @param array<string, array{view?: bool, create?: bool, update?: bool, delete?: bool}> $moduleAbilities
     * @return array{user: User, company: Company, group: Group, token: string}
     */
    protected function createIsolationActor(string $label, array $moduleAbilities = []): array
    {
        $company = $this->createIsolationCompany($label);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Perfil ' . $label . ' ' . uniqid(),
            'is_active' => true,
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Usuário ' . $label,
            'email' => 'isolamento-' . uniqid() . '@example.com',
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

        foreach ($moduleAbilities as $moduleSlug => $abilities) {
            GroupModulePermission::create([
                'company_id' => $company->id,
                'group_id' => $group->id,
                'module_id' => $this->ensureIsolationModule($moduleSlug)->id,
                'can_view' => (bool) ($abilities['view'] ?? false),
                'can_create' => (bool) ($abilities['create'] ?? false),
                'can_update' => (bool) ($abilities['update'] ?? false),
                'can_delete' => (bool) ($abilities['delete'] ?? false),
            ]);
        }

        $token = (string) $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
            'company_id' => $company->id,
        ])->assertOk()->json('data.token');

        return [
            'user' => $user,
            'company' => $company,
            'group' => $group,
            'token' => $token,
        ];
    }

    /**
     * Garante o agrupador e a funcionalidade exigidos pelo gate sem depender do
     * provisionamento completo do núcleo (mesmo padrão dos testes de módulo).
     */
    private function ensureIsolationModule(string $slug): Module
    {
        $existing = Module::query()->where('slug', $slug)->first();

        if ($existing) {
            return $existing;
        }

        $parentId = null;
        $separator = strrpos($slug, '.');

        if ($separator !== false) {
            $parentSlug = substr($slug, 0, $separator);
            $parent = Module::query()->firstOrCreate(
                ['slug' => $parentSlug],
                ['name' => ucfirst(str_replace('.', ' ', $parentSlug)), 'is_active' => true]
            );
            $parentId = $parent->id;
        }

        return Module::query()->firstOrCreate(
            ['slug' => $slug],
            [
                'name' => ucfirst(str_replace('.', ' ', $separator === false ? $slug : substr($slug, $separator + 1))),
                'parent_id' => $parentId,
                'is_active' => true,
            ]
        );
    }

    /**
     * Alterna o usuário autenticado da requisição.
     *
     * Descarta os guards para que o `RequestGuard` do Sanctum não devolva o
     * usuário da requisição anterior — sem isso o isolamento seria mascarado.
     */
    protected function asIsolationActor(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($token);
    }

    /**
     * Invariante 1 — a empresa enxerga o próprio registro.
     */
    protected function assertOwnRecordIsAccessible(string $token, string $itemPath, int $recordId): void
    {
        $response = $this->asIsolationActor($token)->getJson($itemPath)->assertOk();

        $this->assertSame(
            $recordId,
            (int) $response->json('data.id'),
            'A empresa deve conseguir ler o registro criado por ela mesma.'
        );
    }

    /**
     * Invariantes 2 e 3 — registro de outra empresa não é acessível.
     *
     * O padrão é **404**, que é o contrato vigente dos módulos (§2.7: “404,
     * nunca 403, para registro de outra empresa”). Um módulo cujo contrato
     * aprovado exija outro status deve informá-lo explicitamente.
     */
    protected function assertForeignRecordIsNotAccessible(
        string $token,
        string $foreignItemPath,
        int $expectedStatus = 404
    ): void {
        $this->asIsolationActor($token)
            ->getJson($foreignItemPath)
            ->assertStatus($expectedStatus);
    }

    /**
     * Invariante 2 — a listagem devolve apenas registros da empresa do token.
     *
     * Depende do contrato padrão de listagem paginada usado pelos módulos
     * (`data[]` + `meta.total`).
     *
     * @param array<int, int> $foreignIds identificadores da outra empresa que não podem aparecer
     */
    protected function assertIndexIsScopedToOwnCompany(
        string $token,
        string $indexPath,
        int $expectedTotal,
        array $foreignIds = []
    ): void {
        $response = $this->asIsolationActor($token)->getJson($indexPath)->assertOk();

        $this->assertSame(
            $expectedTotal,
            (int) $response->json('meta.total'),
            'O total da listagem deve contar apenas registros da empresa do token.'
        );

        $ids = array_map('intval', array_column((array) $response->json('data'), 'id'));

        $this->assertCount($expectedTotal, $ids, 'A listagem deve devolver apenas registros da empresa do token.');

        foreach ($foreignIds as $foreignId) {
            $this->assertNotContains(
                (int) $foreignId,
                $ids,
                'A listagem não pode devolver registro de outra empresa.'
            );
        }
    }

    /**
     * Invariante 4 (leitura) — `company_id` enviado pelo cliente não amplia o
     * escopo: a listagem continua limitada ao token e o registro da outra
     * empresa continua invisível.
     */
    protected function assertClientCompanyIdIsNotAuthoritative(
        string $token,
        string $indexPath,
        string $foreignItemPath,
        int $clientCompanyId,
        int $expectedTotal
    ): void {
        $indexResponse = $this->asIsolationActor($token)
            ->getJson($this->withIsolationQuery($indexPath, ['company_id' => $clientCompanyId]))
            ->assertOk();

        $this->assertSame(
            $expectedTotal,
            (int) $indexResponse->json('meta.total'),
            'O `company_id` enviado pelo cliente não pode alterar o escopo da listagem.'
        );

        $this->asIsolationActor($token)
            ->getJson($this->withIsolationQuery($foreignItemPath, ['company_id' => $clientCompanyId]))
            ->assertNotFound();
    }

    /**
     * Invariante 4 (escrita) — `company_id` alheio no payload/query não é
     * aceito como fonte de autoridade: o registro é gravado na empresa do token.
     *
     * @return int identificador do registro criado
     */
    protected function assertStoreIgnoresClientCompanyId(
        string $token,
        string $storePath,
        array $payload,
        string $table,
        int $expectedCompanyId,
        int $clientCompanyId
    ): int {
        $response = $this->asIsolationActor($token)
            ->postJson(
                $this->withIsolationQuery($storePath, ['company_id' => $clientCompanyId]),
                array_merge($payload, ['company_id' => $clientCompanyId])
            )
            ->assertCreated();

        $createdId = (int) $response->json('data.id');

        $this->assertSame(
            $expectedCompanyId,
            (int) DB::table($table)->where('id', $createdId)->value('company_id'),
            'O `company_id` do cliente não pode definir a empresa do registro criado.'
        );

        return $createdId;
    }

    /**
     * @param array<string, int|string> $query
     */
    private function withIsolationQuery(string $path, array $query): string
    {
        return $path . (str_contains($path, '?') ? '&' : '?') . http_build_query($query);
    }
}
