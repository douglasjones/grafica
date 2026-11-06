<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Services\PermissionService;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Mockery;
use Psr\Log\LoggerInterface;
use Tests\TestCase;

/**
 * GRAF-COM-B1 · M-A/M-B — **rollback e ciclo B1→B2**.
 *
 * SPEC: `docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` (R1)
 * §3.3 (reversão não destrutiva), §3.4 (duas operações independentes) e §6.3
 * (**T-RB-01…T-RB-06**).
 *
 * O que estes testes congelam:
 *
 *  - **R1** — `down()` de M-A e M-B são **inertes**: nenhum `delete()`, nenhum
 *    `is_active` escrito, nenhum `deleted_at` reescrito. Apagar os módulos
 *    destruiria, por FK, concessões que o `up()` não sabe reconstituir.
 *  - **R6** — reaplicar M-A depois de `is_active = 0` (reversão funcional,
 *    §3.4/A2) **não** reativa os módulos: `is_active` nunca é escrito em linha
 *    existente.
 *  - **R3** — reaplicar M-B **não** ressuscita concessão revogada.
 *  - **escopo de escrita** — o ciclo `down()` + `up()` só toca o gestor: a
 *    concessão de outro grupo mantém flags e `created_by`.
 *
 * Os testes chamam as migrations **instanciadas** (`require` do arquivo, `up()`
 * e `down()`), que é exatamente o que `migrate`/`migrate:rollback` executam.
 * `DatabaseTransactions` segue válida porque as duas migrations são **DML puro**
 * — nenhum DDL, nenhum `ALTER`.
 */
class CommercialRollbackTest extends TestCase
{
    use DatabaseTransactions;

    private const MIGRATION_NAVIGATION = '2026_11_04_120000_provision_commercial_cost_scopes_navigation.php';

    private const MIGRATION_PERMISSIONS = '2026_11_04_120100_provision_commercial_cost_rules_permissions.php';

    private const LOG_EVENT = 'gpros.provision.commercial_navigation';

    private const SCOPE_SLUGS = ['commercial.configurations', 'commercial.cost_rules'];

    /** @var array<string, Migration> */
    private static array $migrations = [];

    private function navigation(): Migration
    {
        return self::$migrations[self::MIGRATION_NAVIGATION]
            ??= require base_path('database/migrations-core/' . self::MIGRATION_NAVIGATION);
    }

    private function permissions(): Migration
    {
        return self::$migrations[self::MIGRATION_PERMISSIONS]
            ??= require base_path('database/migrations-core/' . self::MIGRATION_PERMISSIONS);
    }

    private function runNavigation(): void
    {
        $this->navigation()->up();
    }

    private function runPermissions(): void
    {
        $this->permissions()->up();
    }

    private function spyLog(): LoggerInterface
    {
        /** @var LoggerInterface $spy */
        $spy = Mockery::spy(LoggerInterface::class);
        Log::swap($spy);

        return $spy;
    }

    private function ensureCatalog(): void
    {
        if (DB::table('modules')->where('slug', 'commercial')->exists()
            && DB::table('group_templates')->where('slug', 'admin')->exists()) {
            return;
        }

        $credentials = tempnam(sys_get_temp_dir(), 'gpros-com-b1-');

        try {
            $exit = Artisan::call('gpros:provision-core', ['--credentials-file' => $credentials]);
        } finally {
            if (is_string($credentials) && file_exists($credentials)) {
                unlink($credentials);
            }
        }

        $this->assertSame(0, $exit, 'provision-core deve concluir para o fixture do catálogo.');
    }

    private function moduleId(string $slug): int
    {
        $id = DB::table('modules')->where('slug', $slug)->value('id');

        $this->assertNotNull($id, sprintf('fixture: módulo "%s" deve existir.', $slug));

        return (int) $id;
    }

    private function company(string $label): Company
    {
        return Company::create([
            'name' => 'COM B1 ' . $label . ' ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId(),
            'status' => 'active',
            'settings' => [],
        ]);
    }

    private function group(Company $company, string $name, ?int $templateId = null): Group
    {
        return Group::create([
            'company_id' => $company->id,
            'group_template_id' => $templateId,
            'name' => $name,
            'is_active' => true,
        ]);
    }

    private function adminTemplateId(): int
    {
        $id = DB::table('group_templates')->where('slug', 'admin')->value('id');

        $this->assertNotNull($id, 'fixture: template "admin" deve existir.');

        return (int) $id;
    }

    private function grantParent(Group $group): void
    {
        DB::table('group_module_permissions')->insert([
            'company_id' => $group->company_id,
            'group_id' => $group->id,
            'module_id' => $this->moduleId('commercial'),
            'can_view' => true,
            'can_create' => true,
            'can_update' => true,
            'can_delete' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    /** @return array<int, int> */
    private function scopeIds(): array
    {
        return DB::table('modules')
            ->whereIn('slug', self::SCOPE_SLUGS)
            ->orderBy('id')
            ->pluck('id')
            ->map(fn ($id): int => (int) $id)
            ->all();
    }

    /**
     * Neutraliza o efeito **persistido** de M-A/M-B no banco da suíte.
     *
     * O banco oficial de testes é migrado (`run-suites.sh migrate`) **antes**
     * das suítes, então os dois escopos e as concessões criadas por M-B já
     * estão gravados. Cada teste precisa partir do catálogo **anterior** à
     * migration para que `up()` seja exercitado como provisionamento real.
     *
     * A limpeza é DML dentro da transação de `DatabaseTransactions`, desfeita
     * no teardown e invisível para as outras classes da suíte.
     */
    private function forgetProvisionedScopes(): void
    {
        $ids = $this->scopeIds();

        if ($ids === []) {
            return;
        }

        // As FKs restringem o DELETE em `modules`: dependentes primeiro.
        DB::table('group_template_permissions')->whereIn('module_id', $ids)->delete();
        DB::table('group_module_permissions')->whereIn('module_id', $ids)->delete();
        DB::table('modules')->whereIn('id', $ids)->delete();

        $this->assertSame([], $this->scopeIds(), 'fixture pré-migration: escopos devem estar ausentes.');
    }

    protected function setUp(): void
    {
        parent::setUp();

        $this->forgetProvisionedScopes();
    }

    /** Fotografia dos dois módulos: id, nome, pai, nível, ordem, rota e `is_active`. */
    private function moduleSnapshot(): array
    {
        return DB::table('modules')
            ->whereIn('slug', self::SCOPE_SLUGS)
            ->orderBy('id')
            ->get(['id', 'name', 'slug', 'parent_id', 'level', 'order', 'route', 'icon', 'is_active', 'created_at'])
            ->map(fn (object $row): array => (array) $row)
            ->all();
    }

    private function deactivateScopes(): void
    {
        DB::table('modules')
            ->whereIn('slug', self::SCOPE_SLUGS)
            ->update(['is_active' => false, 'updated_at' => now()]);

        foreach (self::SCOPE_SLUGS as $slug) {
            $this->assertDatabaseHas('modules', ['slug' => $slug, 'is_active' => false]);
        }
    }

    /**
     * T-RB-01 — **`down()` de M-A é inerte**.
     *
     * Os dois módulos continuam existindo, byte a byte iguais (inclusive
     * `id` e `created_at`), e `group_module_permissions` não perde nem ganha
     * linha: a reversão de M-A nunca destrói concessão administrativa.
     */
    public function test_t_rb_01_down_de_ma_nao_remove_modulos_nem_concessoes(): void
    {
        $this->ensureCatalog();

        $this->runNavigation();

        $company = $this->company('RB01');
        $group = $this->group($company, 'Vendedor');
        $this->grantParent($group);
        $this->runPermissions();

        $modulesBefore = $this->moduleSnapshot();
        $grantsBefore = DB::table('group_module_permissions')->count();
        $templateRowsBefore = DB::table('group_template_permissions')->count();

        $this->navigation()->down();

        $this->assertCount(2, $modulesBefore, 'os dois escopos existem antes do down().');
        $this->assertSame($modulesBefore, $this->moduleSnapshot(), 'down() de M-A não altera nenhum atributo dos módulos.');

        $this->assertSame($grantsBefore, DB::table('group_module_permissions')->count(), 'nenhuma concessão é removida.');
        $this->assertSame($templateRowsBefore, DB::table('group_template_permissions')->count());

        foreach (self::SCOPE_SLUGS as $slug) {
            $this->assertDatabaseHas('modules', ['slug' => $slug]);
        }
    }

    /**
     * T-RB-02 — **`down()` de M-B é inerte**.
     *
     * `group_module_permissions` e `group_template_permissions` mantêm a
     * contagem exata de antes, e as linhas do template `admin` continuam com as
     * mesmas flags.
     */
    public function test_t_rb_02_down_de_mb_nao_altera_concessoes(): void
    {
        $this->ensureCatalog();

        $this->runNavigation();

        $company = $this->company('RB02');
        $manager = $this->group($company, 'Administrador', $this->adminTemplateId());
        $this->grantParent($manager);

        $this->runPermissions();

        $grantsBefore = DB::table('group_module_permissions')->count();
        $templateRowsBefore = DB::table('group_template_permissions')
            ->where('group_template_id', $this->adminTemplateId())
            ->whereIn('module_id', $this->scopeIds())
            ->orderBy('module_id')
            ->get(['module_id', 'can_view', 'can_create', 'can_update', 'can_delete'])
            ->map(fn (object $row): array => (array) $row)
            ->all();

        $this->assertCount(2, $templateRowsBefore, 'as duas linhas do template `admin` existem antes do down().');

        $this->permissions()->down();

        $this->assertSame($grantsBefore, DB::table('group_module_permissions')->count(), 'contagem de concessões inalterada.');

        $this->assertSame(
            $templateRowsBefore,
            DB::table('group_template_permissions')
                ->where('group_template_id', $this->adminTemplateId())
                ->whereIn('module_id', $this->scopeIds())
                ->orderBy('module_id')
                ->get(['module_id', 'can_view', 'can_create', 'can_update', 'can_delete'])
                ->map(fn (object $row): array => (array) $row)
                ->all(),
            'as flags do template `admin` sobrevivem ao down().'
        );
    }


    /**
     * T-RB-03 — **ciclo B1→B2**: `down()` + `up()` volta a provisionar o gestor.
     *
     * Entre o rollback e a reaplicação o grupo pode ter sido criado (ou perdido
     * a concessão): o `up()` de M-B é o que garante o estado final, e ele só
     * escreve onde falta linha. A concessão de outro grupo — feita por ato
     * administrativo — permanece intocada.
     */
    public function test_t_rb_03_ciclo_down_up_reconstitui_concessao_do_gestor(): void
    {
        $this->ensureCatalog();

        $this->runNavigation();

        $company = $this->company('RB03');

        $manager = $this->group($company, 'Administrador', $this->adminTemplateId());
        $this->grantParent($manager);

        $ordinary = $this->group($company, 'Vendedor');
        $this->grantParent($ordinary);

        // Concessão administrativa do outro grupo (a matriz de Perfis é quem a
        // grava em produção): o ciclo não pode tocar nesta linha.
        DB::table('group_module_permissions')->insert([
            'company_id' => $company->id,
            'group_id' => $ordinary->id,
            'module_id' => $this->moduleId('commercial.cost_rules'),
            'can_view' => true,
            'can_create' => false,
            'can_update' => false,
            'can_delete' => false,
            'created_by' => 988003,
            'updated_by' => 988003,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->runPermissions();

        $this->assertCount(2, $this->scopeGrantsOf($manager), 'pré-condição: gestor provisionado.');

        // Estado após a reversão: reverter e reaplicar só prova algo se as
        // linhas do gestor realmente faltarem ao `up()` — é isso que se cria
        // aqui, apagando-as antes do ciclo.
        DB::table('group_module_permissions')
            ->where('group_id', $manager->id)
            ->whereIn('module_id', $this->scopeIds())
            ->delete();

        $ordinaryBefore = $this->scopeGrantsOf($ordinary);
        $this->assertCount(1, $ordinaryBefore, 'pré-condição: uma concessão administrativa no outro grupo.');

        $this->permissions()->down();
        $this->runPermissions();

        $managerAfter = $this->scopeGrantsOf($manager);
        $this->assertCount(2, $managerAfter, 'o ciclo recria as duas concessões do gestor.');

        $this->assertSame(
            array_map(fn (object $row): array => (array) $row, $ordinaryBefore),
            array_map(fn (object $row): array => (array) $row, $this->scopeGrantsOf($ordinary)),
            'a concessão do outro grupo é preservada sem alteração.'
        );
    }


    /**
     * T-RB-04 — **o `up()` só toca gestores**.
     *
     * As flags e o `created_by` de um grupo comum gravados pela matriz de
     * Perfis (`PermissionService::saveGroupPermissions`) continuam exatamente
     * iguais depois de `down()` + `up()`, mesmo com o gestor ao lado. Se M-B
     * passasse a atualizar linhas existentes, estes valores mudariam.
     */
    public function test_t_rb_04_ciclo_preserva_created_by_e_flags_de_outro_grupo(): void
    {
        $this->ensureCatalog();

        $this->runNavigation();

        $company = $this->company('RB04');
        $actorId = 988001;

        $ordinary = $this->group($company, 'Vendedor');
        $manager = $this->group($company, 'Administrador', $this->adminTemplateId());
        $this->grantParent($manager);

        /** @var PermissionService $service */
        $service = app(PermissionService::class);

        $service->saveGroupPermissions($company->id, $ordinary->id, [
            [
                'module_id' => $this->moduleId('commercial.cost_rules'),
                'can_view' => true,
                'can_create' => false,
                'can_update' => false,
                'can_delete' => false,
            ],
        ], $actorId);

        $ordinaryRow = DB::table('group_module_permissions')
            ->where('group_id', $ordinary->id)
            ->where('module_id', $this->moduleId('commercial.cost_rules'))
            ->first();

        $this->assertNotNull($ordinaryRow, 'pré-condição: a matriz de Perfis gravou a concessão.');
        $this->assertSame($actorId, (int) $ordinaryRow->created_by);
        $this->assertFalse((bool) $ordinaryRow->can_create, 'pré-condição: flag restritiva gravada.');

        $this->runPermissions();
        $this->permissions()->down();
        $this->runPermissions();

        $ordinaryAfter = DB::table('group_module_permissions')
            ->where('group_id', $ordinary->id)
            ->where('module_id', $this->moduleId('commercial.cost_rules'))
            ->first();

        $this->assertNotNull($ordinaryAfter);
        $this->assertSame($actorId, (int) $ordinaryAfter->created_by, 'created_by do outro grupo é intocado.');
        $this->assertSame($actorId, (int) $ordinaryAfter->updated_by);
        $this->assertSame(
            (string) $ordinaryRow->created_at,
            (string) $ordinaryAfter->created_at,
            'a linha do outro grupo não é reescrita.'
        );
        $this->assertTrue((bool) $ordinaryAfter->can_view);
        $this->assertFalse((bool) $ordinaryAfter->can_create, 'flags do outro grupo são intocadas.');
        $this->assertFalse((bool) $ordinaryAfter->can_update);
        $this->assertFalse((bool) $ordinaryAfter->can_delete);

        $this->assertCount(2, $this->scopeGrantsOf($manager), 'o gestor continua provisionado após o ciclo.');
    }


    /**
     * T-RB-05 — **R6/RK-14**: reversão funcional sobrevive ao ciclo B1→B2.
     *
     * `is_active = 0` nos dois módulos (§3.4/A2) e depois `down()` + `up()`:
     * os módulos **continuam desativados**. Copiar o padrão do produto
     * (`updateOrCreate(..., ['is_active' => true])`) reativaria o módulo em
     * silêncio — este teste é o que a R0 não tinha.
     */
    public function test_t_rb_05_reativacao_involuntaria_impedida_no_ciclo(): void
    {
        $this->ensureCatalog();

        $this->runNavigation();
        $this->deactivateScopes();

        $spy = $this->spyLog();

        $this->navigation()->down();
        $this->runNavigation();

        foreach (self::SCOPE_SLUGS as $slug) {
            $this->assertDatabaseHas('modules', ['slug' => $slug, 'is_active' => false]);
        }

        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-A'
                && $context['modules_created'] === 0
                && $context['modules_updated'] === 2
                && $context['modules_reactivated'] === 0
        ));
    }

    /**
     * T-RB-06 — **duas reversões independentes** sobrevivem juntas.
     *
     * Módulos desativados (§3.4/A2) **e** concessão do gestor revogada
     * (*trashed*): depois de M-A e M-B `down()` + `up()`, o `is_active`
     * continua `false` e a linha continua revogada — nem a reversão funcional
     * nem a decisão humana são desfeitas pelo deploy.
     */
    public function test_t_rb_06_ciclo_preserva_modulo_desativado_e_concessao_revogada(): void
    {
        $this->ensureCatalog();

        $this->runNavigation();

        $company = $this->company('RB06');
        $manager = $this->group($company, 'Administrador', $this->adminTemplateId());
        $this->grantParent($manager);

        $this->runPermissions();

        $revokedModuleId = $this->moduleId('commercial.cost_rules');
        $keptModuleId = $this->moduleId('commercial.configurations');

        DB::table('group_module_permissions')
            ->where('group_id', $manager->id)
            ->where('module_id', $revokedModuleId)
            ->update(['deleted_at' => now(), 'updated_at' => now()]);

        $this->deactivateScopes();

        $this->navigation()->down();
        $this->runNavigation();
        $this->permissions()->down();
        $this->runPermissions();

        foreach (self::SCOPE_SLUGS as $slug) {
            $this->assertDatabaseHas('modules', ['slug' => $slug, 'is_active' => false]);
        }

        $revoked = DB::table('group_module_permissions')
            ->where('group_id', $manager->id)
            ->where('module_id', $revokedModuleId)
            ->get();

        $this->assertCount(1, $revoked, 'a concessão revogada não é duplicada.');
        $this->assertNotNull($revoked[0]->deleted_at, 'a revogação humana sobrevive ao ciclo.');

        $kept = DB::table('group_module_permissions')
            ->where('group_id', $manager->id)
            ->where('module_id', $keptModuleId)
            ->get();

        $this->assertCount(1, $kept, 'o outro escopo continua com uma única linha.');
        $this->assertNull($kept[0]->deleted_at, 'o escopo não revogado segue ativo.');
    }

    /** @return array<int, object> */
    private function scopeGrantsOf(Group $group): array
    {
        return DB::table('group_module_permissions')
            ->where('group_id', $group->id)
            ->whereIn('module_id', $this->scopeIds())
            ->orderBy('module_id')
            ->get()
            ->all();
    }
}

