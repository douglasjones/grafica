<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\GroupTemplate;
use App\Modules\Permissions\Models\Module;
use App\Modules\Permissions\Services\PermissionService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * GRAF-COM-B1-F3-SC-R13 — Perfis: gravação atômica e ciclo de vida.
 *
 * Cobre os dois defeitos reproduzidos na Etapa A
 * (`evidence/.../r13-etapaA-reproducao.log`):
 *
 * - **B1 atomicidade**: a tela salvava metadados (`PUT /groups/{id}`) e matriz
 *   (`PUT /groups/{id}/permissions`) em duas requisições; se a segunda falhasse,
 *   os metadados ficavam gravados. Agora `PUT /groups/{id}/profile` grava os
 *   dois em **uma** transação, e `POST /groups` aceita a matriz na criação.
 * - **B2 ciclo de vida**: `findGroup()` filtrava `is_active = true`, então um
 *   perfil desativado respondia 404 para `GET`, `GET /permissions` e `PUT` — não
 *   havia caminho de reativação. Consulta/atualização passaram a alcançar
 *   inativos; a escrita da matriz pelo contrato dedicado, a exclusão e a
 *   duplicação continuam exigindo perfil ativo.
 *
 * Todos os testes passam pelo caminho de produto (login real + HTTP), com
 * empresa real criada no banco de testes e `DatabaseTransactions`.
 */
class ProfileCompositeSaveTest extends TestCase
{
    use DatabaseTransactions;

    /**
     * T-R13-01 (B1) — criação atômica: perfil + matriz em um único `POST`.
     */
    public function test_r13_01_create_group_with_permissions_persists_both_atomically(): void
    {
        [$company, , $token] = $this->companyWithActor();
        $usersId = $this->moduleId('users');
        $name = 'Perfil criado R13 ' . uniqid();

        $response = $this->asActor($token)->postJson('/api/v1/groups', [
            'name' => $name,
            'description' => 'criado em uma requisição',
            'is_active' => true,
            'permissions' => [
                ['module_id' => $usersId] + $this->flags(true),
            ],
        ])->assertCreated();

        $response->assertJsonPath('data.name', $name);

        $groupId = (int) $response->json('data.id');

        $this->assertSame(1, $this->liveRows($groupId), 'A matriz precisa ter sido gravada junto com o perfil.');

        $row = $this->row($groupId, $usersId);
        $this->assertNotNull($row);
        $this->assertTrue((bool) $row->can_view);
        $this->assertTrue((bool) $row->can_delete);
        $this->assertSame($company->id, (int) $row->company_id);
    }

    /**
     * T-R13-02 (B1) — falha na matriz **desfaz** a criação do perfil.
     */
    public function test_r13_02_create_group_rolls_back_when_permission_payload_fails(): void
    {
        [$company, , $token] = $this->companyWithActor();
        $name = 'Perfil rollback R13 ' . uniqid();

        // Módulo desativado: o serviço resolve o módulo com
        // `Module::where('is_active', true)->findOrFail()`, ou seja, a falha
        // acontece **depois** do INSERT do perfil.
        $inactiveId = $this->moduleId('users.cadastro');
        Module::whereKey($inactiveId)->update(['is_active' => false]);

        $this->asActor($token)->postJson('/api/v1/groups', [
            'name' => $name,
            'is_active' => true,
            'permissions' => [
                ['module_id' => $inactiveId] + $this->flags(true),
            ],
        ])->assertNotFound();

        Module::whereKey($inactiveId)->update(['is_active' => true]);

        $this->assertSame(
            0,
            Group::where('company_id', $company->id)->where('name', $name)->count(),
            'A transação precisa desfazer o INSERT do perfil quando a matriz falha.'
        );
    }

    /**
     * T-R13-03 (B1) — `PUT /groups/{id}/profile` grava metadados + matriz e
     * devolve o envelope canônico da matriz.
     */
    public function test_r13_03_composite_update_saves_metadata_and_matrix_together(): void
    {
        [$company, , $token] = $this->companyWithActor();
        $group = $this->group($company, 'Perfil composto R13');

        $usersId = $this->moduleId('users');
        $perfisId = $this->moduleId('users.perfis');

        $response = $this->asActor($token)
            ->putJson('/api/v1/groups/' . $group->id . '/profile', [
                'name' => 'Perfil composto R13 editado',
                'description' => 'descricao R13-03',
                'is_active' => true,
                'permissions' => [
                    ['module_id' => $usersId] + $this->flags(true),
                    ['module_id' => $perfisId] + $this->flags(false),
                ],
            ])
            ->assertOk();

        $response->assertJsonPath('data.group.name', 'Perfil composto R13 editado');
        $response->assertJsonPath('data.group.description', 'descricao R13-03');
        $response->assertJsonPath('data.group.is_active', true);

        $modules = collect($response->json('data.modules'));

        $usersRow = $modules->firstWhere('id', $usersId);
        $this->assertNotNull($usersRow, 'O envelope precisa listar os módulos da matriz.');
        $this->assertTrue($usersRow['permissions']['can_view']);
        $this->assertTrue($usersRow['is_overridden']);

        $perfisRow = $modules->firstWhere('id', $perfisId);
        $this->assertNotNull($perfisRow);
        $this->assertFalse($perfisRow['permissions']['can_view'], 'Flags em 0 precisam ser gravadas como linha viva.');
        $this->assertTrue($perfisRow['is_overridden']);

        $this->assertSame(2, $this->liveRows($group->id));
    }

    /**
     * T-R13-04 (B1) — a prova de atomicidade: metadados e matriz falham juntos.
     *
     * É exatamente o caso que a tela produzia (metadados gravados, matriz não),
     * agora desfeito pela transação única.
     */
    public function test_r13_04_composite_update_rolls_back_metadata_when_matrix_fails(): void
    {
        [$company, , $token] = $this->companyWithActor();
        $group = $this->group($company, 'Perfil atomicidade R13');
        $usersId = $this->moduleId('users');

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $usersId,
        ] + $this->flags(true));

        $inactiveId = $this->moduleId('users.cadastro');
        Module::whereKey($inactiveId)->update(['is_active' => false]);

        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $group->id . '/profile', [
                'name' => 'Nome que nao pode persistir',
                'description' => 'descricao R13-04',
                'is_active' => false,
                'permissions' => [
                    ['module_id' => $inactiveId] + $this->flags(true),
                ],
            ])
            ->assertNotFound();

        Module::whereKey($inactiveId)->update(['is_active' => true]);

        $fresh = Group::forCompany($company->id)->findOrFail($group->id);

        $this->assertNotSame('Nome que nao pode persistir', $fresh->name, 'O nome não pode sobreviver à falha da matriz.');
        $this->assertNotSame('descricao R13-04', $fresh->description);
        $this->assertTrue((bool) $fresh->is_active, 'A desativação também precisa ter sido desfeita.');

        $this->assertSame(1, $this->liveRows($group->id), 'A matriz anterior precisa ficar intacta.');
        $this->assertTrue((bool) $this->row($group->id, $usersId)->can_view);
    }

    /**
     * T-R13-05 (B2) — desativar grava o status, preserva a matriz e mantém o
     * perfil **legível** (antes: 404 no `GET /permissions`).
     */
    public function test_r13_05_deactivated_profile_stays_readable_with_matrix_preserved(): void
    {
        [$company, , $token] = $this->companyWithActor();
        $group = $this->group($company, 'Perfil desativado R13');
        $usersId = $this->moduleId('users');

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $usersId,
        ] + $this->flags(true));

        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $group->id . '/profile', [
                'name' => $group->name,
                'is_active' => false,
                'permissions' => [
                    ['module_id' => $usersId] + $this->flags(true),
                ],
            ])
            ->assertOk()
            ->assertJsonPath('data.group.is_active', false);

        $this->assertFalse((bool) Group::forCompany($company->id)->findOrFail($group->id)->is_active);
        $this->assertSame(1, $this->liveRows($group->id), 'Desativar não pode apagar a matriz.');

        $this->asActor($token)
            ->getJson('/api/v1/groups/' . $group->id . '/permissions')
            ->assertOk()
            ->assertJsonPath('data.group.is_active', false);

        $this->asActor($token)
            ->getJson('/api/v1/groups/' . $group->id)
            ->assertOk()
            ->assertJsonPath('data.is_active', false);
    }

    /**
     * T-R13-06 (B2) — reativação pelos dois contratos de atualização.
     */
    public function test_r13_06_inactive_profile_can_be_reactivated(): void
    {
        [$company, , $token] = $this->companyWithActor();
        $group = $this->group($company, 'Perfil reativado R13', false);
        $usersId = $this->moduleId('users');

        // Contrato composto.
        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $group->id . '/profile', [
                'name' => 'Perfil reativado R13',
                'is_active' => true,
                'permissions' => [
                    ['module_id' => $usersId] + $this->flags(true),
                ],
            ])
            ->assertOk()
            ->assertJsonPath('data.group.is_active', true);

        $this->assertTrue((bool) Group::forCompany($company->id)->findOrFail($group->id)->is_active);

        // Contrato legado (`PUT /groups/{id}`) — também alcança o inativo.
        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $group->id, [
                'name' => 'Perfil reativado R13',
                'is_active' => false,
            ])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $group->id, [
                'name' => 'Perfil reativado R13',
                'description' => 'volta a ativa',
                'is_active' => true,
            ])
            ->assertOk()
            ->assertJsonPath('data.is_active', true);

        $this->assertTrue((bool) Group::forCompany($company->id)->findOrFail($group->id)->is_active);
        $this->assertSame(1, $this->liveRows($group->id), 'A matriz precisa sobreviver ao ciclo desativa/reativa.');
    }

    /**
     * T-R13-07 (B1) — a semântica da F3-SC-R06 (revogação explícita e
     * reconcessão) continua valendo no contrato composto.
     */
    public function test_r13_07_composite_keeps_explicit_revocation_and_regrant(): void
    {
        [$company, , $token] = $this->companyWithActor();
        $group = $this->group($company, 'Perfil revogacao R13');
        $usersId = $this->moduleId('users');
        $perfisId = $this->moduleId('users.perfis');

        foreach ([$usersId, $perfisId] as $moduleId) {
            GroupModulePermission::create([
                'company_id' => $company->id,
                'group_id' => $group->id,
                'module_id' => $moduleId,
            ] + $this->flags(true));
        }

        $service = app(PermissionService::class);
        $this->assertTrue($service->hasPermission($company->id, $group->id, 'users.perfis', 'view'));

        // Revogação explícita: `users.perfis` sai da lista enviada.
        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $group->id . '/profile', [
                'name' => $group->name,
                'is_active' => true,
                'permissions' => [
                    ['module_id' => $usersId] + $this->flags(true),
                ],
            ])
            ->assertOk();

        $this->assertSame(1, $this->liveRows($group->id));
        $this->assertSame(2, $this->allRows($group->id), 'A revogação é *soft delete* (histórico preservado).');
        $this->assertTrue(
            GroupModulePermission::withTrashed()
                ->where('group_id', $group->id)
                ->where('module_id', $perfisId)
                ->firstOrFail()
                ->trashed()
        );
        $this->assertFalse(
            $service->hasPermission($company->id, $group->id, 'users.perfis', 'view'),
            'A herança do módulo-pai não pode ressuscitar a revogação explícita.'
        );

        // Reconcessão pela mesma porta: `restore()` explícito.
        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $group->id . '/profile', [
                'name' => $group->name,
                'is_active' => true,
                'permissions' => [
                    ['module_id' => $usersId] + $this->flags(true),
                    ['module_id' => $perfisId] + $this->flags(true),
                ],
            ])
            ->assertOk();

        $this->assertSame(2, $this->liveRows($group->id));
        $this->assertTrue(
            $service->hasPermission($company->id, $group->id, 'users.perfis', 'view'),
            'Reconceder precisa devolver o acesso.'
        );
    }

    /**
     * T-R13-08 (B2) — isolamento multiempresa preservado: a R13 passou a
     * alcançar perfis inativos, mas **só** dentro da própria empresa.
     */
    public function test_r13_08_composite_respects_company_isolation(): void
    {
        [$companyA, , $tokenA] = $this->companyWithActor();
        [$companyB, , $tokenB] = $this->companyWithActor();

        $groupB = $this->group($companyB, 'Perfil empresa B R13', false);
        $usersId = $this->moduleId('users');

        $payload = [
            'name' => 'Invasao R13',
            'is_active' => true,
            'permissions' => [
                ['module_id' => $usersId] + $this->flags(true),
            ],
        ];

        $this->asActor($tokenA)
            ->putJson('/api/v1/groups/' . $groupB->id . '/profile', $payload)
            ->assertNotFound();

        $this->asActor($tokenA)
            ->getJson('/api/v1/groups/' . $groupB->id . '/permissions')
            ->assertNotFound();

        $this->asActor($tokenA)
            ->putJson('/api/v1/groups/' . $groupB->id, ['name' => 'Invasao R13'])
            ->assertNotFound();

        $fresh = Group::findOrFail($groupB->id);
        $this->assertSame($groupB->name, $fresh->name);
        $this->assertFalse((bool) $fresh->is_active);
        $this->assertSame(0, $this->allRows($groupB->id), 'A empresa A não pode ter escrito nada na matriz da B.');

        // A dona continua podendo salvar o próprio perfil inativo.
        $this->asActor($tokenB)
            ->putJson('/api/v1/groups/' . $groupB->id . '/profile', $payload)
            ->assertOk()
            ->assertJsonPath('data.group.is_active', true);

        $this->assertSame(1, $this->liveRows($groupB->id));
        $this->assertSame(
            0,
            GroupModulePermission::where('company_id', $companyA->id)->where('group_id', $groupB->id)->count(),
            'A empresa A não pode ter linhas de matriz apontando para o perfil da B.'
        );
    }

    /**
     * T-R13-09 (B1/B2) — os contratos legados não mudam de comportamento.
     */
    public function test_r13_09_legacy_endpoints_keep_their_contract(): void
    {
        [$company, , $token] = $this->companyWithActor();
        $usersId = $this->moduleId('users');
        $name = 'Perfil legado R13 ' . uniqid();

        // POST sem `permissions`: cria perfil sem matriz (payload antigo).
        $created = $this->asActor($token)
            ->postJson('/api/v1/groups', ['name' => $name, 'is_active' => true])
            ->assertCreated();

        $id = (int) $created->json('data.id');
        $this->assertSame(0, $this->allRows($id));

        // PUT de metadados.
        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $id, [
                'name' => $name,
                'description' => 'descricao legado',
                'is_active' => true,
            ])
            ->assertOk()
            ->assertJsonPath('data.description', 'descricao legado');

        // PUT/POST da matriz (contrato dedicado) e GET.
        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $id . '/permissions', [
                'permissions' => [
                    ['module_id' => $usersId] + $this->flags(true),
                ],
            ])
            ->assertOk()
            ->assertJsonPath('data.0.module_id', $usersId);

        $this->asActor($token)
            ->getJson('/api/v1/groups/' . $id . '/permissions')
            ->assertOk()
            ->assertJsonStructure(['data' => ['group', 'modules']]);

        $this->assertSame(1, $this->liveRows($id));
        $this->assertSame($company->id, (int) Group::findOrFail($id)->company_id);

        // Perfil inativo: a escrita da matriz pelo contrato dedicado continua
        // exigindo perfil ativo (só consulta/atualização alcançam inativos).
        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $id, ['name' => $name, 'is_active' => false])
            ->assertOk();

        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $id . '/permissions', [
                'permissions' => [
                    ['module_id' => $usersId] + $this->flags(false),
                ],
            ])
            ->assertNotFound();

        $this->assertTrue((bool) $this->row($id, $usersId)->can_view, 'A matriz não pode ter sido tocada pelo 404.');
    }

    /**
     * T-R13-10 — o perfil Administrador continua protegido pelo contrato
     * composto (mesma guarda do `PUT` de metadados).
     */
    public function test_r13_10_administrator_profile_is_protected_on_composite_save(): void
    {
        [$company, , $token] = $this->companyWithActor();
        $usersId = $this->moduleId('users');

        $template = GroupTemplate::where('slug', 'admin')->firstOrFail();
        $admin = Group::create([
            'company_id' => $company->id,
            'group_template_id' => $template->id,
            'name' => 'Administrador R13',
            'is_active' => true,
        ]);

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $admin->id,
            'module_id' => $usersId,
        ] + $this->flags(true));

        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $admin->id . '/profile', [
                'name' => 'Administrador R13 alterado',
                'is_active' => false,
                'permissions' => [
                    ['module_id' => $usersId] + $this->flags(false),
                ],
            ])
            ->assertStatus(422);

        $fresh = Group::forCompany($company->id)->findOrFail($admin->id);
        $this->assertSame('Administrador R13', $fresh->name);
        $this->assertTrue((bool) $fresh->is_active);

        $this->assertSame(1, $this->liveRows($admin->id));
        $this->assertTrue((bool) $this->row($admin->id, $usersId)->can_view);

        // Nem a reativação/leitura é bloqueada: só a escrita.
        $this->asActor($token)
            ->getJson('/api/v1/groups/' . $admin->id . '/permissions')
            ->assertOk();
    }

    /**
     * T-R13-11 — a matriz só é aceita na criação por quem pode **atualizar**
     * perfis; sem essa permissão o `POST` continua criando perfil vazio.
     */
    public function test_r13_11_creating_with_permissions_requires_update_permission(): void
    {
        [$company, , $adminToken] = $this->companyWithActor();

        [, $limitedToken] = $this->actorWith($company, [
            'users' => ['can_view' => true],
            'users.perfis' => ['can_view' => true, 'can_create' => true],
        ]);

        $usersId = $this->moduleId('users');
        $name = 'Sem update R13 ' . uniqid();

        $this->asActor($limitedToken)
            ->postJson('/api/v1/groups', [
                'name' => $name,
                'is_active' => true,
                'permissions' => [
                    ['module_id' => $usersId] + $this->flags(true),
                ],
            ])
            ->assertForbidden();

        $this->assertSame(
            0,
            Group::where('company_id', $company->id)->where('name', $name)->count(),
            'A requisição barrada não pode ter criado o perfil.'
        );

        // Mesmo ator, payload antigo: criação continua funcionando.
        $created = $this->asActor($limitedToken)
            ->postJson('/api/v1/groups', ['name' => $name, 'is_active' => true])
            ->assertCreated();

        $this->assertSame(0, $this->allRows((int) $created->json('data.id')));

        // E o contrato composto segue exigindo `users.perfis,update`.
        $this->asActor($limitedToken)
            ->putJson('/api/v1/groups/' . $created->json('data.id') . '/profile', [
                'name' => $name,
                'is_active' => true,
                'permissions' => [
                    ['module_id' => $usersId] + $this->flags(true),
                ],
            ])
            ->assertForbidden();

        // O administrador da empresa continua podendo.
        $this->asActor($adminToken)
            ->putJson('/api/v1/groups/' . $created->json('data.id') . '/profile', [
                'name' => $name,
                'is_active' => true,
                'permissions' => [
                    ['module_id' => $usersId] + $this->flags(true),
                ],
            ])
            ->assertOk();

        $this->assertSame(1, $this->liveRows((int) $created->json('data.id')));
    }

    /**
     * T-R13-12 — validação do contrato composto antes de qualquer escrita.
     */
    public function test_r13_12_composite_payload_is_validated(): void
    {
        [$company, , $token] = $this->companyWithActor();
        $group = $this->group($company, 'Validacao R13');
        $usersId = $this->moduleId('users');

        // `permissions` é obrigatório no contrato composto.
        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $group->id . '/profile', [
                'name' => $group->name,
                'is_active' => true,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['permissions']);

        // Item sem identificação de módulo.
        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $group->id . '/profile', [
                'name' => $group->name,
                'is_active' => true,
                'permissions' => [
                    ['can_view' => true],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['permissions.0.module_id']);

        // Módulo inexistente.
        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $group->id . '/profile', [
                'name' => $group->name,
                'is_active' => true,
                'permissions' => [
                    ['module_id' => 999999999] + $this->flags(true),
                ],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['permissions.0.module_id']);

        // Nome duplicado na empresa.
        $other = $this->group($company, 'Duplicado R13');
        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $group->id . '/profile', [
                'name' => $other->name,
                'is_active' => true,
                'permissions' => [
                    ['module_id' => $usersId] + $this->flags(true),
                ],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name']);

        $this->assertSame(0, $this->allRows($group->id), 'Nenhuma validação pode ter escrito matriz.');
        $this->assertTrue((bool) Group::forCompany($company->id)->findOrFail($group->id)->is_active);

        // Grupo inexistente.
        $this->asActor($token)
            ->putJson('/api/v1/groups/999999999/profile', [
                'name' => 'Fantasma R13',
                'is_active' => true,
                'permissions' => [
                    ['module_id' => $usersId] + $this->flags(true),
                ],
            ])
            ->assertNotFound();
    }

    /**
     * T-R13-13 (B2) — lista de perfis: **ativo apenas** por padrão (é o que
     * alimenta a atribuição de perfil no cadastro de usuário) e com inativos sob
     * `?include_inactive=1`, que é o que a tela de Perfis usa para permitir
     * abrir e reativar. Em nenhum dos dois modos vaza perfil de outra empresa.
     */
    public function test_r13_13_profile_list_can_include_inactive_on_demand(): void
    {
        [$company, , $token] = $this->companyWithActor();
        [$otherCompany] = $this->companyWithActor();

        $active = $this->group($company, 'Lista ativo R13');
        $inactive = $this->group($company, 'Lista inativo R13', false);
        $foreign = $this->group($otherCompany, 'Lista externa R13');

        $default = collect(
            $this->asActor($token)->getJson('/api/v1/groups')->assertOk()->json('data')
        )->pluck('name');

        $this->assertTrue($default->contains($active->name));
        $this->assertFalse($default->contains($inactive->name), 'Sem o parâmetro, o inativo não aparece.');
        $this->assertFalse($default->contains($foreign->name), 'A lista não pode atravessar empresas.');

        $full = collect(
            $this->asActor($token)->getJson('/api/v1/groups?include_inactive=1')->assertOk()->json('data')
        )->keyBy('name');

        $this->assertTrue($full->has($active->name));
        $this->assertTrue($full->has($inactive->name), 'Com o parâmetro, o inativo aparece para reativação.');
        $this->assertTrue((bool) $full->get($active->name)['is_active']);
        $this->assertFalse((bool) $full->get($inactive->name)['is_active']);
        $this->assertFalse($full->has($foreign->name), 'A lista não pode atravessar empresas.');
    }

    /**
     * T-R13-14 (B2) — o perfil inativo pode ser **excluído** (é assim que o
     * administrador se livra dele), mas continua não sendo **duplicável**: o
     * botão da lista fica desabilitado e o contrato legado segue ativo-apenas.
     */
    public function test_r13_14_inactive_profile_can_be_deleted_but_not_duplicated(): void
    {
        [$company, , $token] = $this->companyWithActor();
        $inactive = $this->group($company, 'Excluir inativo R13', false);
        $usersId = $this->moduleId('users');

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $inactive->id,
            'module_id' => $usersId,
        ] + $this->flags(true));

        $this->asActor($token)
            ->deleteJson('/api/v1/groups/' . $inactive->id)
            ->assertOk();

        $this->assertSame(
            0,
            Group::forCompany($company->id)->whereKey($inactive->id)->count(),
            'O perfil inativo precisa sair da lista após a exclusão.'
        );
        $this->assertSame(0, $this->liveRows($inactive->id), 'A matriz do perfil excluído também sai.');

        $another = $this->group($company, 'Duplicar inativo R13', false);

        $this->asActor($token)
            ->postJson('/api/v1/groups/' . $another->id . '/duplicate')
            ->assertNotFound();
    }

    /**
     * @return array{0: Company, 1: Group, 2: string}
     */
    private function companyWithActor(): array
    {
        $company = Company::create([
            'name' => 'R13 ' . uniqid('', true),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId(),
            'status' => 'active',
            'settings' => [],
        ]);

        [$group, $token] = $this->actorWith($company, [
            'users' => $this->flags(true),
            'users.perfis' => $this->flags(true),
        ]);

        return [$company, $group, $token];
    }

    /**
     * Cria um perfil com a matriz informada e devolve perfil + token de login
     * real daquele ator.
     *
     * @param  array<string, array<string, bool>>  $matrix  slug => flags
     * @return array{0: Group, 1: string}
     */
    private function actorWith(Company $company, array $matrix): array
    {
        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Perfil R13 ' . uniqid(),
            'is_active' => true,
        ]);

        foreach ($matrix as $slug => $enabled) {
            GroupModulePermission::create([
                'company_id' => $company->id,
                'group_id' => $group->id,
                'module_id' => $this->moduleId((string) $slug),
                'can_view' => (bool) ($enabled['can_view'] ?? false),
                'can_create' => (bool) ($enabled['can_create'] ?? false),
                'can_update' => (bool) ($enabled['can_update'] ?? false),
                'can_delete' => (bool) ($enabled['can_delete'] ?? false),
            ]);
        }

        return [$group, $this->actorToken($company, $group)];
    }

    private function group(Company $company, string $label, bool $active = true): Group
    {
        return Group::create([
            'company_id' => $company->id,
            'name' => $label . ' ' . uniqid(),
            'is_active' => $active,
        ]);
    }

    private function actorToken(Company $company, Group $group): string
    {
        $user = User::create([
            'company_id' => $company->id,
            'name' => 'R13 Usuario',
            'email' => 'r13-' . uniqid('', true) . '@example.com',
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

        $user->forceFill(['group_id' => $group->id])->save();

        $token = (string) $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
            'company_id' => $company->id,
        ])->json('data.token');

        $this->assertNotSame('', $token, 'Login de teste deve devolver token.');

        return $token;
    }

    /**
     * Troca o ator da requisição.
     *
     * `Auth::forgetGuards()` é obrigatório: o `RequestGuard` guarda o usuário já
     * resolvido e, sem isso, a segunda troca de ator continua autenticada como o
     * primeiro — o que mascararia o isolamento multiempresa.
     */
    private function asActor(string $token): static
    {
        Auth::forgetGuards();

        return $this->withToken($token);
    }

    private function moduleId(string $slug): int
    {
        return (int) Module::where('slug', $slug)->firstOrFail()->id;
    }

    private function liveRows(int $groupId): int
    {
        return GroupModulePermission::where('group_id', $groupId)->count();
    }

    private function allRows(int $groupId): int
    {
        return GroupModulePermission::withTrashed()->where('group_id', $groupId)->count();
    }

    private function row(int $groupId, int $moduleId): ?GroupModulePermission
    {
        return GroupModulePermission::where('group_id', $groupId)
            ->where('module_id', $moduleId)
            ->first();
    }

    /**
     * @return array{can_view: bool, can_create: bool, can_update: bool, can_delete: bool}
     */
    private function flags(bool $value): array
    {
        return [
            'can_view' => $value,
            'can_create' => $value,
            'can_update' => $value,
            'can_delete' => $value,
        ];
    }
}
