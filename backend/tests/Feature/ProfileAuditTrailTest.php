<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use App\Modules\Permissions\Services\PermissionService;
use App\Services\Audit\AuditLogService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;
use Tests\TestCase;

/**
 * GRAF-COM-B1-F3-SC-R14 — rastreabilidade transacional de Perfis e Permissões.
 *
 * Prova, pelo **caminho de produto** (login real + HTTP + banco de testes
 * isolado), que toda operação bem-sucedida de Perfis grava exatamente um evento
 * em `audit_log` pela infraestrutura existente (`AuditLogService::log`), com:
 *
 * - **ator** e **empresa** corretos (nunca vindos do payload);
 * - **entidade** + **identificador** do perfil;
 * - **estado anterior e posterior** de domínio, em formato determinístico;
 * - **atomicidade** nas duas direções: falha da auditoria desfaz o negócio e
 *   falha do negócio não deixa evento.
 *
 * `AuditLogService`, migrations e schema não são alterados pela R14 — os testes
 * abaixo só observam o que já existe (`audit_log.before_json`/`after_json`).
 */
class ProfileAuditTrailTest extends TestCase
{
    use DatabaseTransactions;

    /**
     * T-AU-01 — criação de perfil (só metadados) gera **um** evento
     * `group.created` com ator, empresa, entidade e estado posterior exatos.
     */
    public function test_au_01_creation_audits_actor_company_and_state(): void
    {
        [$company, , $token, $actor] = $this->companyWithActor();
        $name = 'Perfil auditado ' . uniqid();

        $created = $this->asActor($token)->postJson('/api/v1/groups', [
            'name' => $name,
            'description' => 'criado com auditoria',
            'is_active' => true,
        ])->assertCreated();

        $groupId = (int) $created->json('data.id');

        $rows = $this->groupAuditRows($company->id);

        $this->assertCount(1, $rows, 'Criação precisa gerar exatamente um evento.');
        $row = $rows[0];

        $this->assertSame('group.created', $row->action);
        $this->assertSame('group', $row->entity);
        $this->assertSame($groupId, (int) $row->entity_id);
        $this->assertSame($company->id, (int) $row->company_id, 'A empresa do evento é a do contexto autorizado.');
        $this->assertSame((int) $actor->id, (int) $row->user_id, 'O ator do evento é o usuário autenticado.');
        $this->assertNull($row->before_json, 'Criação não tem estado anterior.');
        $this->assertSnapshot(
            [
                'name' => $name,
                'description' => 'criado com auditoria',
                'is_active' => true,
                'group_template_id' => null,
            ],
            $row->after_json,
            'O estado posterior precisa ser o perfil criado, em formato fixo.'
        );
        $this->assertSame('api', $row->origin, 'R14 não altera a origem padrão da auditoria.');
    }

    /**
     * T-AU-02 — criação com matriz (R13 B1) gera os **dois** eventos, na ordem
     * da operação: perfil e depois matriz, ambos com o mesmo ator/empresa.
     */
    public function test_au_02_creation_with_matrix_audits_profile_and_matrix(): void
    {
        [$company, , $token, $actor] = $this->companyWithActor();
        $usersId = $this->moduleId('users');
        $name = 'Perfil com matriz ' . uniqid();

        $created = $this->asActor($token)->postJson('/api/v1/groups', [
            'name' => $name,
            'is_active' => true,
            'permissions' => [
                ['module_id' => $usersId] + $this->flags(true),
            ],
        ])->assertCreated();

        $groupId = (int) $created->json('data.id');
        $rows = $this->groupAuditRows($company->id);

        $this->assertCount(2, $rows);
        $this->assertSame(['group.created', 'group_permissions.updated'], $this->actionsOf($rows));

        foreach ($rows as $row) {
            $this->assertSame($company->id, (int) $row->company_id);
            $this->assertSame((int) $actor->id, (int) $row->user_id);
            $this->assertSame($groupId, (int) $row->entity_id);
        }

        $matrix = $rows[1];

        $this->assertSame('group_permissions', $matrix->entity);
        $this->assertSame(['modules' => []], $this->snapshot($matrix->before_json), 'Antes da criação a matriz está vazia.');
        $this->assertSnapshot(
            [
                'modules' => [
                    [
                        'module_id' => $usersId,
                        'module_slug' => 'users',
                        'can_view' => true,
                        'can_create' => true,
                        'can_update' => true,
                        'can_delete' => true,
                        'revoked' => false,
                    ],
                ],
            ],
            $matrix->after_json
        );
    }

    /**
     * T-AU-03 — edição de metadados gera `group.updated` com antes/depois
     * distintos, inclusive na desativação (`is_active` faz parte do estado).
     */
    public function test_au_03_update_audits_before_and_after_metadata(): void
    {
        [$company, , $token, $actor] = $this->companyWithActor();
        $group = $this->group($company, 'Perfil edicao R14');

        $this->asActor($token)->putJson('/api/v1/groups/' . $group->id, [
            'name' => $group->name . ' editado',
            'description' => 'nova descricao R14',
            'is_active' => false,
        ])->assertOk();

        $rows = $this->groupAuditRows($company->id);

        $this->assertCount(1, $rows);
        $this->assertSame('group.updated', $rows[0]->action);
        $this->assertSame('group', $rows[0]->entity);
        $this->assertSame((int) $group->id, (int) $rows[0]->entity_id);
        $this->assertSame((int) $actor->id, (int) $rows[0]->user_id);

        $this->assertSnapshot(
            [
                'name' => $group->name,
                'description' => null,
                'is_active' => true,
                'group_template_id' => null,
            ],
            $rows[0]->before_json
        );
        $this->assertSnapshot(
            [
                'name' => $group->name . ' editado',
                'description' => 'nova descricao R14',
                'is_active' => false,
                'group_template_id' => null,
            ],
            $rows[0]->after_json
        );
    }

    /**
     * T-AU-04 — `PUT` sem mudança real **não** gera evento: a auditoria registra
     * mudança, não tráfego. Sem isso o log vira duplicata do access log e
     * esconde o que de fato mudou.
     */
    public function test_au_04_unchanged_update_writes_no_event(): void
    {
        [$company, , $token] = $this->companyWithActor();
        $group = $this->group($company, 'Perfil sem mudanca R14');

        $payload = [
            'name' => $group->name,
            'description' => null,
            'is_active' => true,
        ];

        $this->asActor($token)->putJson('/api/v1/groups/' . $group->id, $payload)->assertOk();
        $this->asActor($token)->putJson('/api/v1/groups/' . $group->id, $payload)->assertOk();

        $this->assertSame([], $this->groupAuditRows($company->id), 'Requisição idêntica ao estado atual não é alteração.');
    }

    /**
     * T-AU-05 — exclusão grava `group.deleted` com o estado anterior preservado
     * (o perfil já não existe para ser lido depois) e sem estado posterior.
     */
    public function test_au_05_deletion_keeps_the_previous_state_in_the_event(): void
    {
        [$company, , $token, $actor] = $this->companyWithActor();
        $group = $this->group($company, 'Perfil excluido R14');
        $group->forceFill(['description' => 'sera excluido'])->save();

        $this->asActor($token)->deleteJson('/api/v1/groups/' . $group->id)->assertOk();

        $rows = $this->groupAuditRows($company->id);

        $this->assertCount(1, $rows);
        $this->assertSame('group.deleted', $rows[0]->action);
        $this->assertSame((int) $group->id, (int) $rows[0]->entity_id);
        $this->assertSame((int) $actor->id, (int) $rows[0]->user_id);
        $this->assertSame($company->id, (int) $rows[0]->company_id);
        $this->assertSnapshot(
            [
                'name' => $group->name,
                'description' => 'sera excluido',
                'is_active' => true,
                'group_template_id' => null,
            ],
            $rows[0]->before_json
        );
        $this->assertNull($rows[0]->after_json, 'Exclusão não tem estado posterior.');

        $this->assertSame(0, Group::forCompany($company->id)->whereKey($group->id)->count());
    }

    /**
     * T-AU-06 — duplicação grava `group.duplicated` com o estado da **origem**
     * em `before` e o da **cópia** em `after`; o `entity_id` é o id novo.
     */
    public function test_au_06_duplication_audits_origin_state_and_copy_state(): void
    {
        [$company, , $token, $actor] = $this->companyWithActor();
        $group = $this->group($company, 'Perfil origem R14');
        $usersId = $this->moduleId('users');

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $usersId,
        ] + $this->flags(true));

        $copy = $this->asActor($token)
            ->postJson('/api/v1/groups/' . $group->id . '/duplicate')
            ->assertCreated();

        $copyId = (int) $copy->json('data.id');
        $rows = $this->groupAuditRows($company->id);

        $this->assertCount(1, $rows, 'Duplicação é um único ato — não vira created + matrix.');
        $this->assertSame('group.duplicated', $rows[0]->action);
        $this->assertSame($copyId, (int) $rows[0]->entity_id, 'O evento aponta para o perfil criado.');
        $this->assertSame((int) $actor->id, (int) $rows[0]->user_id);
        $this->assertSame($company->id, (int) $rows[0]->company_id);

        $before = $this->decode($rows[0]->before_json);
        $after = $this->decode($rows[0]->after_json);

        $this->assertSame($group->name, $before['name'], '`before` identifica a origem pelo nome (único na empresa).');
        $this->assertSame($group->name . ' (Cópia)', $after['name']);
        $this->assertNotSame($before, $after);
        $this->assertSame(1, GroupModulePermission::where('group_id', $copyId)->count(), 'A matriz é copiada.');
    }

    /**
     * T-AU-07 — ciclo da matriz: concessão, revogação (soft delete) e
     * reconcessão geram **três** eventos, e o par antes/depois distingue
     * revogação explícita (`revoked = true`) de negação pela tela
     * (`revoked = false` com os quatro flags em `false`).
     */
    public function test_au_07_matrix_events_distinguish_revocation_from_explicit_denial(): void
    {
        [$company, , $token, $actor] = $this->companyWithActor();
        $group = $this->group($company, 'Perfil matriz R14');
        $usersId = $this->moduleId('users');
        $perfisId = $this->moduleId('users.perfis');

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $usersId,
        ] + $this->flags(true));

        $url = '/api/v1/groups/' . $group->id . '/permissions';

        // 1) concessão de `users.perfis`
        $this->asActor($token)->putJson($url, [
            'permissions' => [
                ['module_id' => $usersId] + $this->flags(true),
                ['module_id' => $perfisId] + $this->flags(true),
            ],
        ])->assertOk();

        // 2) revogação explícita: `users.perfis` sai do payload (soft delete)
        $this->asActor($token)->putJson($url, [
            'permissions' => [
                ['module_id' => $usersId] + $this->flags(true),
            ],
        ])->assertOk();

        // 3) tela Perfis reenviando a matriz completa com flags em 0
        $this->asActor($token)->putJson($url, [
            'permissions' => [
                ['module_id' => $usersId] + $this->flags(true),
                ['module_id' => $perfisId] + $this->flags(false),
            ],
        ])->assertOk();

        $rows = $this->groupAuditRows($company->id);

        $this->assertCount(3, $rows);
        $this->assertSame(array_fill(0, 3, 'group_permissions.updated'), $this->actionsOf($rows));

        foreach ($rows as $row) {
            $this->assertSame('group_permissions', $row->entity);
            $this->assertSame((int) $group->id, (int) $row->entity_id);
            $this->assertSame((int) $actor->id, (int) $row->user_id);
            $this->assertSame($company->id, (int) $row->company_id);
        }

        $grant = $this->modulesById($rows[0]->after_json);
        $this->assertFalse($grant[$perfisId]['revoked']);
        $this->assertTrue($grant[$perfisId]['can_update']);
        $this->assertArrayNotHasKey($perfisId, $this->modulesById($rows[0]->before_json), 'Antes da concessão não havia linha.');

        $revocation = $this->modulesById($rows[1]->after_json);
        $this->assertArrayHasKey($perfisId, $revocation, 'A linha revogada continua no retrato (é o ato administrativo).');
        $this->assertTrue($revocation[$perfisId]['revoked'], 'Revogação por soft delete.');
        $this->assertTrue($revocation[$perfisId]['can_view'], 'Os flags anteriores são preservados na revogação.');

        $denial = $this->modulesById($rows[2]->after_json);
        $this->assertFalse($denial[$perfisId]['revoked'], 'Negação pela tela é linha viva.');
        $this->assertFalse($denial[$perfisId]['can_view']);
        $this->assertFalse($denial[$perfisId]['can_update']);
        $this->assertTrue($this->modulesById($rows[2]->before_json)[$perfisId]['revoked'], 'O antes registra a revogação anterior.');

        foreach ($rows as $row) {
            $ids = array_keys($this->modulesById($row->after_json));
            $sorted = $ids;
            sort($sorted);

            $this->assertSame($sorted, $ids, 'A ordem do retrato é determinística (module_id crescente).');
        }
    }

    /**
     * T-AU-08 — gravação composta (R13 B1) gera os dois eventos da operação, na
     * ordem metadados → matriz, com ator, empresa e perfil idênticos.
     */
    public function test_au_08_composite_save_audits_metadata_then_matrix(): void
    {
        [$company, , $token, $actor] = $this->companyWithActor();
        $group = $this->group($company, 'Perfil composto R14');
        $usersId = $this->moduleId('users');
        $perfisId = $this->moduleId('users.perfis');

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $usersId,
        ] + $this->flags(true));

        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $group->id . '/profile', [
                'name' => 'Perfil composto R14 editado',
                'description' => 'descricao composta',
                'is_active' => true,
                'permissions' => [
                    ['module_id' => $usersId] + $this->flags(true),
                    ['module_id' => $perfisId] + $this->flags(true),
                ],
            ])
            ->assertOk();

        $rows = $this->groupAuditRows($company->id);

        $this->assertCount(2, $rows, 'Uma requisição composta gera dois eventos distintos.');
        $this->assertSame(['group.updated', 'group_permissions.updated'], $this->actionsOf($rows));

        foreach ($rows as $row) {
            $this->assertSame((int) $group->id, (int) $row->entity_id);
            $this->assertSame((int) $actor->id, (int) $row->user_id);
            $this->assertSame($company->id, (int) $row->company_id);
        }

        $this->assertSame('Perfil composto R14 editado', $this->decode($rows[0]->after_json)['name']);
        $this->assertSame($group->name, $this->decode($rows[0]->before_json)['name']);
        $this->assertArrayHasKey($perfisId, $this->modulesById($rows[1]->after_json));
        $this->assertArrayNotHasKey($perfisId, $this->modulesById($rows[1]->before_json));
    }

    /**
     * T-AU-09 — reenviar a **mesma** matriz não gera evento: a tela reenvia a
     * matriz completa a cada salvamento e o log não pode inflar com no-ops.
     */
    public function test_au_09_repeated_identical_matrix_writes_one_event(): void
    {
        [$company, , $token] = $this->companyWithActor();
        $group = $this->group($company, 'Perfil reenvio R14');
        $usersId = $this->moduleId('users');

        $payload = [
            'permissions' => [
                ['module_id' => $usersId] + $this->flags(true),
            ],
        ];

        $url = '/api/v1/groups/' . $group->id . '/permissions';

        $this->asActor($token)->putJson($url, $payload)->assertOk();
        $this->asActor($token)->putJson($url, $payload)->assertOk();
        $this->asActor($token)->putJson($url, $payload)->assertOk();

        $this->assertCount(1, $this->groupAuditRows($company->id));
    }

    /**
     * T-AU-10 — autorização negada ou registro inexistente **não** gera evento:
     * evento em `audit_log` significa alteração persistida, não tentativa.
     */
    public function test_au_10_denied_or_missing_operations_write_no_event(): void
    {
        [$company, $actorGroup, $token] = $this->companyWithActor();
        $usersId = $this->moduleId('users');

        // Ator só com `view` em Perfis: `PUT` e `POST` são barrados pelo middleware.
        [$limitedGroup, $limitedToken] = $this->actorWith(
            $company,
            ['users' => $this->flags(true), 'users.perfis' => ['can_view' => true]]
        );

        $target = $this->group($company, 'Perfil alvo R14');

        $this->asActor($limitedToken)
            ->putJson('/api/v1/groups/' . $target->id, ['name' => 'Nome barrado R14', 'is_active' => true])
            ->assertForbidden();

        $this->asActor($limitedToken)
            ->putJson('/api/v1/groups/' . $target->id . '/permissions', [
                'permissions' => [['module_id' => $usersId] + $this->flags(true)],
            ])
            ->assertForbidden();

        $this->asActor($limitedToken)
            ->deleteJson('/api/v1/groups/' . $target->id)
            ->assertForbidden();

        $this->assertSame([], $this->groupAuditRows($company->id), 'Requisição barrada não pode gerar evento.');

        // Perfil inexistente: 404 sem evento.
        $this->asActor($token)
            ->putJson('/api/v1/groups/999999999', ['name' => 'Fantasma R14', 'is_active' => true])
            ->assertNotFound();

        $this->asActor($token)
            ->putJson('/api/v1/groups/999999999/profile', [
                'name' => 'Fantasma R14',
                'is_active' => true,
                'permissions' => [['module_id' => $usersId] + $this->flags(true)],
            ])
            ->assertNotFound();

        $this->assertSame([], $this->groupAuditRows($company->id));
        $this->assertNotSame($actorGroup->id, $limitedGroup->id);
    }

    /**
     * T-AU-11 — **atomicidade na direção 1**: se a auditoria falhar, a alteração
     * de negócio não persiste. O perfil criado não pode existir sem o evento que
     * o registra (é o requisito central da R14).
     */
    public function test_au_11_audit_failure_rolls_back_the_created_profile(): void
    {
        [$company, , $token] = $this->companyWithActor();
        $name = 'Perfil sem auditoria ' . uniqid();

        $this->mock(AuditLogService::class, function ($mock) {
            $mock->shouldReceive('log')->andThrow(new RuntimeException('auditoria indisponível'));
        });

        $this->asActor($token)
            ->postJson('/api/v1/groups', ['name' => $name, 'is_active' => true])
            ->assertStatus(500);

        $this->assertSame(
            0,
            Group::where('company_id', $company->id)->where('name', $name)->count(),
            'Perfil não pode sobreviver à falha da auditoria.'
        );
        $this->assertSame([], $this->groupAuditRows($company->id));
    }

    /**
     * T-AU-12 — **atomicidade na direção 1** no meio da operação composta: o
     * evento dos metadados chega a ser escrito e a falha do evento da matriz
     * desfaz **os dois** (metadados, matriz e o evento já escrito).
     */
    public function test_au_12_matrix_audit_failure_rolls_back_metadata_and_previous_event(): void
    {
        [$company, , $token] = $this->companyWithActor();
        $group = $this->group($company, 'Perfil atomicidade R14');
        $usersId = $this->moduleId('users');
        $perfisId = $this->moduleId('users.perfis');

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $usersId,
        ] + $this->flags(true));

        // Primeira chamada real (evento dos metadados é gravado de verdade),
        // segunda chamada lança — a matriz é auditada depois dos metadados.
        $real = app(AuditLogService::class);
        $calls = 0;

        $this->mock(AuditLogService::class, function ($mock) use (&$calls, $real) {
            $mock->shouldReceive('log')->andReturnUsing(function (...$args) use (&$calls, $real) {
                $calls++;

                if ($calls === 2) {
                    throw new RuntimeException('auditoria indisponível');
                }

                $real->log(...$args);
            });
        });

        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $group->id . '/profile', [
                'name' => 'Nome que nao pode persistir R14',
                'description' => 'descricao atomicidade',
                'is_active' => false,
                'permissions' => [
                    ['module_id' => $usersId] + $this->flags(true),
                    ['module_id' => $perfisId] + $this->flags(true),
                ],
            ])
            ->assertStatus(500);

        $this->assertSame(2, $calls, 'Os dois eventos passam pela infraestrutura de auditoria.');

        $fresh = Group::forCompany($company->id)->findOrFail($group->id);

        $this->assertSame($group->name, $fresh->name, 'Metadados não podem sobreviver à falha da auditoria da matriz.');
        $this->assertNull($fresh->description);
        $this->assertTrue((bool) $fresh->is_active);
        $this->assertSame(1, GroupModulePermission::where('group_id', $group->id)->count(), 'A matriz anterior fica intacta.');
        $this->assertSame(
            [],
            $this->groupAuditRows($company->id),
            'O evento já gravado dos metadados volta atrás junto com a transação.'
        );
    }

    /**
     * T-AU-13 — **atomicidade na direção 2**: falha de negócio não deixa evento
     * órfão. A matriz falha depois do INSERT do perfil (módulo desativado) e
     * nada — nem o perfil, nem o evento — fica gravado.
     */
    public function test_au_13_business_failure_writes_no_event(): void
    {
        [$company, , $token] = $this->companyWithActor();
        $name = 'Perfil rollback R14 ' . uniqid();
        $inactiveId = $this->moduleId('users.cadastro');

        Module::whereKey($inactiveId)->update(['is_active' => false]);

        try {
            $this->asActor($token)->postJson('/api/v1/groups', [
                'name' => $name,
                'is_active' => true,
                'permissions' => [['module_id' => $inactiveId] + $this->flags(true)],
            ])->assertNotFound();
        } finally {
            Module::whereKey($inactiveId)->update(['is_active' => true]);
        }

        $this->assertSame(0, Group::where('company_id', $company->id)->where('name', $name)->count());
        $this->assertSame([], $this->groupAuditRows($company->id), 'Falha de negócio não pode deixar evento.');

        // Mesma prova no contrato composto: metadados e matriz intactos.
        $group = $this->group($company, 'Perfil rollback composto R14');

        Module::whereKey($inactiveId)->update(['is_active' => false]);

        try {
            $this->asActor($token)
                ->putJson('/api/v1/groups/' . $group->id . '/profile', [
                    'name' => 'Nome que nao pode persistir R14',
                    'is_active' => true,
                    'permissions' => [['module_id' => $inactiveId] + $this->flags(true)],
                ])
                ->assertNotFound();
        } finally {
            Module::whereKey($inactiveId)->update(['is_active' => true]);
        }

        $this->assertSame($group->name, Group::forCompany($company->id)->findOrFail($group->id)->name);
        $this->assertSame([], $this->groupAuditRows($company->id));
    }

    /**
     * T-AU-14 — isolamento multiempresa: o evento carrega **a empresa do
     * contexto autorizado** e uma empresa nunca vê nem gera evento da outra;
     * tentativa de operar perfil alheio termina em 404 sem evento.
     */
    public function test_au_14_events_stay_inside_the_actor_company(): void
    {
        [$companyA, , $tokenA, $actorA] = $this->companyWithActor();
        [$companyB, , $tokenB, $actorB] = $this->companyWithActor();

        $groupA = $this->group($companyA, 'Perfil A R14');
        $groupB = $this->group($companyB, 'Perfil B R14');
        $usersId = $this->moduleId('users');

        // A altera o próprio perfil.
        $this->asActor($tokenA)
            ->putJson('/api/v1/groups/' . $groupA->id, ['name' => $groupA->name . ' editado', 'is_active' => true])
            ->assertOk();

        // A tenta operar o perfil de B por todos os contratos de escrita.
        $this->asActor($tokenA)
            ->putJson('/api/v1/groups/' . $groupB->id, ['name' => 'Invasao R14', 'is_active' => true])
            ->assertNotFound();

        $this->asActor($tokenA)
            ->putJson('/api/v1/groups/' . $groupB->id . '/profile', [
                'name' => 'Invasao R14',
                'is_active' => true,
                'permissions' => [['module_id' => $usersId] + $this->flags(true)],
            ])
            ->assertNotFound();

        $this->asActor($tokenA)->postJson('/api/v1/groups/' . $groupB->id . '/duplicate')->assertNotFound();
        $this->asActor($tokenA)->deleteJson('/api/v1/groups/' . $groupB->id)->assertNotFound();

        // B altera o próprio perfil.
        $this->asActor($tokenB)
            ->putJson('/api/v1/groups/' . $groupB->id, ['name' => $groupB->name . ' editado', 'is_active' => true])
            ->assertOk();

        $rowsA = $this->groupAuditRows($companyA->id);
        $rowsB = $this->groupAuditRows($companyB->id);

        $this->assertCount(1, $rowsA, 'Tentativa cross-company não pode gerar evento.');
        $this->assertCount(1, $rowsB);

        $this->assertSame((int) $groupA->id, (int) $rowsA[0]->entity_id);
        $this->assertSame((int) $actorA->id, (int) $rowsA[0]->user_id);
        $this->assertSame($companyA->id, (int) $rowsA[0]->company_id);

        $this->assertSame((int) $groupB->id, (int) $rowsB[0]->entity_id);
        $this->assertSame((int) $actorB->id, (int) $rowsB[0]->user_id);
        $this->assertSame($companyB->id, (int) $rowsB[0]->company_id);

        $this->assertNotSame($actorA->id, $actorB->id);
        $this->assertSame((int) $groupB->id, (int) Group::forCompany($companyB->id)->findOrFail($groupB->id)->id, 'O perfil de B segue intacto.');
    }

    /**
     * T-AU-15 — leitura não é evento, escrita é; e o evento da escrita carrega
     * os metadados de rastreabilidade da requisição real (`origin`, `ip`,
     * `created_at`) pela infraestrutura existente.
     */
    public function test_au_15_reads_write_no_event_and_writes_capture_request_metadata(): void
    {
        [$company, , $token] = $this->companyWithActor();
        $group = $this->group($company, 'Perfil metadados R14');

        $this->asActor($token)->getJson('/api/v1/groups')->assertOk();
        $this->asActor($token)->getJson('/api/v1/groups/' . $group->id)->assertOk();
        $this->asActor($token)->getJson('/api/v1/groups/' . $group->id . '/permissions')->assertOk();

        $this->assertSame([], $this->groupAuditRows($company->id), 'Leitura não gera evento de auditoria.');

        $this->asActor($token)
            ->putJson('/api/v1/groups/' . $group->id, ['name' => $group->name . ' meta', 'is_active' => true])
            ->assertOk();

        $rows = $this->groupAuditRows($company->id);

        $this->assertCount(1, $rows);
        $this->assertSame('api', $rows[0]->origin);
        $this->assertNotSame('', (string) $rows[0]->ip, 'O evento preserva o IP da requisição original.');
        $this->assertNotNull($rows[0]->created_at);
    }

    /**
     * T-AU-16 — o contrato de serviço continua utilizável **fora de HTTP**
     * (console/testes): `$request` é opcional e, sem ele, o evento ainda é
     * gravado com ator, empresa e estado — nunca com dados inventados.
     */
    public function test_au_16_service_callers_without_request_still_audit(): void
    {
        [$company, , , $actor] = $this->companyWithActor();
        $group = $this->group($company, 'Perfil console R14');

        app(PermissionService::class)->updateGroup(
            $company->id,
            $group->id,
            ['name' => $group->name . ' console', 'is_active' => true],
            (int) $actor->id,
            null
        );

        $rows = $this->groupAuditRows($company->id);

        $this->assertCount(1, $rows);
        $this->assertSame('group.updated', $rows[0]->action);
        $this->assertSame((int) $actor->id, (int) $rows[0]->user_id);
        $this->assertSame($company->id, (int) $rows[0]->company_id);
        $this->assertSame('api', $rows[0]->origin, 'Chamador sem request usa a origem padrão da infraestrutura.');
        $this->assertSame($group->name . ' console', $this->decode($rows[0]->after_json)['name']);
    }

    // ---------------------------------------------------------------------
    // Infraestrutura de teste
    // ---------------------------------------------------------------------

    /**
     * Empresa nova + perfil administrador (matriz completa de `users` e
     * `users.perfis`) + token de **login real** do ator.
     *
     * @return array{0: Company, 1: Group, 2: string, 3: User}
     */
    private function companyWithActor(): array
    {
        $company = Company::create([
            'name' => 'R14 ' . uniqid('', true),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId(),
            'status' => 'active',
            'settings' => [],
        ]);

        [$group, $token, $user] = $this->actorWith($company, [
            'users' => $this->flags(true),
            'users.perfis' => $this->flags(true),
        ]);

        return [$company, $group, $token, $user];
    }

    /**
     * Cria um perfil com a matriz informada e devolve perfil, token do login
     * real daquele ator e o usuário criado.
     *
     * @param  array<string, array<string, bool>>  $matrix  slug => flags
     * @return array{0: Group, 1: string, 2: User}
     */
    private function actorWith(Company $company, array $matrix): array
    {
        $group = $this->group($company, 'Perfil ator R14');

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

        $user = User::create([
            'company_id' => $company->id,
            'name' => 'R14 Usuario',
            'email' => 'r14-' . uniqid('', true) . '@example.com',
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

        return [$group, $token, $user];
    }

    private function group(Company $company, string $label, bool $active = true): Group
    {
        return Group::create([
            'company_id' => $company->id,
            'name' => $label . ' ' . uniqid(),
            'is_active' => $active,
        ]);
    }

    private function moduleId(string $slug): int
    {
        return (int) Module::where('slug', $slug)->firstOrFail()->id;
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

    /**
     * Troca o ator da requisição.
     *
     * `Auth::forgetGuards()` é obrigatório: o `RequestGuard` guarda o usuário já
     * resolvido e, sem isso, a segunda troca de ator continua autenticada como o
     * primeiro — o que mascararia o isolamento (falso verde no T-AU-14).
     */
    private function asActor(string $token): static
    {
        Auth::forgetGuards();

        return $this->withToken($token);
    }

    /**
     * Eventos de Perfis gravados para a empresa, do mais antigo para o mais
     * novo. `auth.login` fica de fora: o recorte é a entidade, não a empresa.
     *
     * @return array<int, object>
     */
    private function groupAuditRows(int $companyId): array
    {
        return DB::table('audit_log')
            ->where('company_id', $companyId)
            ->whereIn('entity', ['group', 'group_permissions'])
            ->orderBy('id')
            ->get()
            ->all();
    }

    /**
     * @param  array<int, object>  $rows
     * @return array<int, string>
     */
    private function actionsOf(array $rows): array
    {
        return array_map(fn ($row) => (string) $row->action, $rows);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function decode(?string $json): ?array
    {
        if ($json === null) {
            return null;
        }

        $decoded = json_decode($json, true);

        return is_array($decoded) ? $decoded : null;
    }

    /**
     * Compara o estado gravado com o esperado **sem depender** da ordem das
     * chaves devolvida pelo MySQL (ver `snapshot()`). A comparação continua
     * estrita: tipos e valores precisam bater exatamente.
     *
     * @param  array<string, mixed>  $expected
     */
    private function assertSnapshot(array $expected, ?string $json, string $message = ''): void
    {
        $this->assertSame($this->normalize($expected), $this->snapshot($json), $message);
    }

    /**
     * Estado decodificado com as chaves normalizadas.
     *
     * O MySQL armazena coluna `JSON` em formato binário e **devolve as chaves em
     * ordem própria**, não na ordem em que o `json_encode` as escreveu. Comparar
     * os arrays crus tornaria o teste dependente do servidor; normalizar a ordem
     * mantém a comparação estrita (`assertSame`) sem depender disso.
     *
     * @return array<string, mixed>
     */
    private function snapshot(?string $json): array
    {
        $decoded = $this->decode($json);

        return is_array($decoded) ? $this->normalize($decoded) : [];
    }

    /**
     * Ordena as chaves de arrays associativos recursivamente, preservando a
     * ordem das listas (`modules` continua na ordem em que foi gravada).
     */
    private function normalize(mixed $value): mixed
    {
        if (!is_array($value)) {
            return $value;
        }

        $isList = array_is_list($value);
        $normalized = array_map(fn ($item) => $this->normalize($item), $value);

        if (!$isList) {
            ksort($normalized);
        }

        return $normalized;
    }

    /**
     * Retrato da matriz indexado por `module_id`, para comparar estados sem
     * depender da ordem de iteração do JSON.
     *
     * @return array<int, array<string, mixed>>
     */
    private function modulesById(?string $json): array
    {
        $decoded = $this->decode($json);
        $modules = [];

        foreach ($decoded['modules'] ?? [] as $module) {
            $modules[(int) $module['module_id']] = $module;
        }

        return $modules;
    }
}
