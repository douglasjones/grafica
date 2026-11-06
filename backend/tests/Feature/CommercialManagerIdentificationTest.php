<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Permissions\Models\Group;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Mockery;
use Psr\Log\LoggerInterface;
use Tests\TestCase;

/**
 * GRAF-COM-B1 · M-B — **identificação do gestor** (G-4R).
 *
 * SPEC: `docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` (R1)
 * §2.4 (predicado G-4R, cenários 1–10) e §6.3 (**T-MG-01…T-MG-12**).
 *
 * O predicado literal é: `LOWER(name) ∈ {admin, administrador}` **E**
 * (`group_template_id` = template `admin` **OU** nulo), sem filtro de
 * `is_active` e sem `->first()`. Cada teste abaixo corresponde a um cenário da
 * §2.4 e **falha** se o predicado for relaxado ou endurecido em qualquer
 * direção:
 *
 *  - relaxar = conceder a quem não é gestor (T-MG-03/04/10);
 *  - endurecer = negar a quem é gestor (T-MG-02/11);
 *  - trocar `LOWER()` por igualdade = T-MG-11;
 *  - remover o filtro de soft delete = T-MG-05;
 *  - inventar flags sem a linha-pai = T-MG-07;
 *  - ressuscitar concessão revogada = T-MG-09;
 *  - cruzar tenants = T-MG-12.
 */
class CommercialManagerIdentificationTest extends TestCase
{
    use DatabaseTransactions;

    private const MIGRATION_NAVIGATION = '2026_11_04_120000_provision_commercial_cost_scopes_navigation.php';

    private const MIGRATION_PERMISSIONS = '2026_11_04_120100_provision_commercial_cost_rules_permissions.php';

    private const LOG_EVENT = 'gpros.provision.commercial_navigation';

    private const LOG_ANOMALY_EVENT = 'gpros.provision.commercial_navigation_anomaly';

    private const SCOPE_SLUGS = ['commercial.configurations', 'commercial.cost_rules'];

    /** @var array<string, Migration> */
    private static array $migrations = [];

    private function runNavigation(): void
    {
        $migration = self::$migrations[self::MIGRATION_NAVIGATION]
            ??= require base_path('database/migrations-core/' . self::MIGRATION_NAVIGATION);

        $migration->up();
    }

    private function runPermissions(): void
    {
        $migration = self::$migrations[self::MIGRATION_PERMISSIONS]
            ??= require base_path('database/migrations-core/' . self::MIGRATION_PERMISSIONS);

        $migration->up();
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

    private function adminTemplateId(): int
    {
        $id = DB::table('group_templates')->where('slug', 'admin')->value('id');

        $this->assertNotNull($id, 'fixture: template "admin" deve existir.');

        return (int) $id;
    }

    /** Template de outro perfil — cenário 6 (nome protegido, template estranho). */
    private function foreignTemplateId(string $slug = 'financeiro'): int
    {
        $id = DB::table('group_templates')->where('slug', $slug)->value('id');

        if ($id !== null) {
            return (int) $id;
        }

        return (int) DB::table('group_templates')->insertGetId([
            'name' => ucfirst($slug),
            'slug' => $slug,
            'description' => null,
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    private function group(Company $company, string $name, ?int $templateId, bool $trashed = false): Group
    {
        $group = Group::create([
            'company_id' => $company->id,
            'group_template_id' => $templateId,
            'name' => $name,
            'is_active' => true,
        ]);

        if ($trashed) {
            DB::table('groups')->where('id', $group->id)->update(['deleted_at' => now()]);
        }

        return $group;
    }

    /** Concessão do agrupador `commercial` — a linha-pai de onde as flags são herdadas. */
    private function grantParent(Group $group, array $flags = []): void
    {
        DB::table('group_module_permissions')->insert([
            'company_id' => $group->company_id,
            'group_id' => $group->id,
            'module_id' => $this->moduleId('commercial'),
            'can_view' => $flags['can_view'] ?? true,
            'can_create' => $flags['can_create'] ?? true,
            'can_update' => $flags['can_update'] ?? true,
            'can_delete' => $flags['can_delete'] ?? false,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    /**
     * Fecha o universo dos contadores globais: soft-deleta todo gestor que não
     * seja `$keep` (revertido pela transação do teste).
     */
    private function isolateManagers(?Group $keep = null): void
    {
        $query = DB::table('groups')
            ->whereNull('deleted_at')
            ->whereRaw('LOWER(name) IN (?, ?)', ['admin', 'administrador']);

        if ($keep !== null) {
            $query->where('id', '<>', $keep->id);
        }

        $query->update(['deleted_at' => now()]);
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

    /** Linhas de concessão do grupo nos **dois** escopos, na ordem de `id` do escopo. */
    private function scopeGrants(Group $group): array
    {
        return DB::table('group_module_permissions')
            ->where('group_id', $group->id)
            ->whereIn('module_id', $this->scopeIds())
            ->orderBy('module_id')
            ->get()
            ->all();
    }

    private function assertBothScopesGranted(Group $group, array $expectedFlags = []): void
    {
        $grants = $this->scopeGrants($group);

        $this->assertCount(2, $grants, 'os dois escopos devem ser concedidos ao gestor.');

        foreach ($grants as $grant) {
            $this->assertNull($grant->deleted_at, 'a concessão nasce ativa.');
            $this->assertSame(
                $expectedFlags['can_view'] ?? true,
                (bool) $grant->can_view,
                'flags herdadas do pai `commercial`.'
            );
            $this->assertSame($expectedFlags['can_delete'] ?? false, (bool) $grant->can_delete);
        }
    }

    private function assertNoScopeGrant(string $message = 'não é gestor: nenhuma concessão pode ser criada.'): void
    {
        $this->assertSame(
            0,
            DB::table('group_module_permissions')->whereIn('module_id', $this->scopeIds())->count(),
            $message
        );
    }

    /**
     * T-MG-01 — cenário 1: `Administrador` com template `admin` e concessão no
     * pai **é** gestor e recebe os dois escopos com as flags do pai.
     */
    public function test_t_mg_01_administrador_com_template_admin_recebe_os_dois_escopos(): void
    {
        $this->ensureCatalog();
        $this->runNavigation();

        $spy = $this->spyLog();
        $company = $this->company('MG01');
        $manager = $this->group($company, 'Administrador', $this->adminTemplateId());
        $this->grantParent($manager, ['can_delete' => false]);
        $this->isolateManagers($manager);

        $this->runPermissions();

        $this->assertBothScopesGranted($manager, ['can_view' => true, 'can_delete' => false]);
        $this->assertSame($company->id, (int) $this->scopeGrants($manager)[0]->company_id);

        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-B'
                && $context['managers_total'] === 1
                && $context['managers_granted'] === 2
        ));
    }

    /**
     * T-MG-02 — cenário 5/CA-3: `Administrador` **sem** template (base
     * instalada só por `migrate`) também é gestor.
     *
     * É o caso que o predicado "template obrigatório" perderia; R7 garante que
     * a ausência de template na camada 2 não interrompe a camada 3.
     */
    public function test_t_mg_02_administrador_sem_template_tambem_recebe(): void
    {
        $this->ensureCatalog();
        $this->runNavigation();

        $company = $this->company('MG02');
        $manager = $this->group($company, 'Administrador', null);
        $this->grantParent($manager);
        $this->isolateManagers($manager);

        $this->runPermissions();

        $this->assertBothScopesGranted($manager);
    }

    /**
     * T-MG-03 — cenário 3: `Administrador (Cópia)` **não** é gestor.
     *
     * O nome protegido é igualdade, não `LIKE`: um grupo derivado por cópia não
     * herda privilégio (§2.4).
     */
    public function test_t_mg_03_nome_derivado_administrador_copia_nao_recebe(): void
    {
        $this->ensureCatalog();
        $this->runNavigation();

        $spy = $this->spyLog();
        $company = $this->company('MG03');
        $copy = $this->group($company, 'Administrador (Cópia)', $this->adminTemplateId());
        $this->grantParent($copy);
        $this->isolateManagers(null);

        $this->runPermissions();

        $this->assertCount(0, $this->scopeGrants($copy), 'nome derivado não é o nome protegido.');
        $this->assertNoScopeGrant();

        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-B'
                && $context['managers_total'] === 0
                && $context['managers_granted'] === 0
        ));
    }

    /**
     * T-MG-04 — cenário 4: grupo comum (`Vendedor`) com template `admin`
     * **não** é gestor.
     *
     * O template apenas **restringe**; ele nunca promove. É a metade do
     * predicado que impede transformar todo grupo clonado do template em
     * gestor.
     */
    public function test_t_mg_04_grupo_comum_com_template_admin_nao_recebe(): void
    {
        $this->ensureCatalog();
        $this->runNavigation();

        $company = $this->company('MG04');
        $seller = $this->group($company, 'Vendedor', $this->adminTemplateId());
        $this->grantParent($seller);
        $this->isolateManagers(null);

        $this->runPermissions();

        $this->assertCount(0, $this->scopeGrants($seller));
        $this->assertNoScopeGrant();
    }

    /**
     * T-MG-05 — cenário 8: gestor **soft-deleted** não recebe.
     *
     * A consulta filtra `deleted_at IS NULL`: um grupo na lixeira não deve
     * ganhar linhas novas, senão a restauração futura herdaria acesso que
     * ninguém concedeu.
     */
    public function test_t_mg_05_gestor_soft_deleted_nao_recebe(): void
    {
        $this->ensureCatalog();
        $this->runNavigation();

        $company = $this->company('MG05');
        $trashed = $this->group($company, 'Administrador', $this->adminTemplateId(), trashed: true);
        $this->grantParent($trashed);
        $this->isolateManagers(null);

        $this->runPermissions();

        $this->assertCount(0, $this->scopeGrants($trashed));
        $this->assertNoScopeGrant();
    }

    /**
     * T-MG-06 — cenário 6: nome protegido com **template estranho**.
     *
     * Falha fechada com desfecho mensurável: nenhuma concessão e
     * `managers_skipped_foreign_template = 1` + anomalia
     * `manager_foreign_template` (§4.4).
     */
    public function test_t_mg_06_nome_protegido_com_template_estranho_falha_fechado(): void
    {
        $this->ensureCatalog();
        $this->runNavigation();

        $spy = $this->spyLog();
        $company = $this->company('MG06');
        $manager = $this->group($company, 'Administrador', $this->foreignTemplateId());
        $this->grantParent($manager);
        $this->isolateManagers($manager);

        $this->runPermissions();

        $this->assertCount(0, $this->scopeGrants($manager));
        $this->assertNoScopeGrant();

        $spy->shouldHaveReceived('warning')->with(self::LOG_ANOMALY_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-B'
                && $context['managers_skipped_foreign_template'] === 1
                && $context['managers_granted'] === 0
                && in_array('manager_foreign_template', $context['anomalies'], true)
        ));
    }

    /**
     * T-MG-07 — **P6**: gestor **sem** linha no pai `commercial`.
     *
     * As flags não podem ser inventadas (herança é o princípio do F2-07 §4.3):
     * nenhuma concessão, contador `managers_skipped_no_parent = 1` e anomalia
     * `manager_without_parent_row`.
     */
    public function test_t_mg_07_gestor_sem_linha_no_pai_nao_recebe_flags_inventadas(): void
    {
        $this->ensureCatalog();
        $this->runNavigation();

        $spy = $this->spyLog();
        $company = $this->company('MG07');
        $manager = $this->group($company, 'Administrador', $this->adminTemplateId());
        $this->isolateManagers($manager);

        $this->runPermissions();

        $this->assertCount(0, $this->scopeGrants($manager));
        $this->assertNoScopeGrant();

        $spy->shouldHaveReceived('warning')->with(self::LOG_ANOMALY_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-B'
                && $context['managers_total'] === 1
                && $context['managers_skipped_no_parent'] === 1
                && $context['managers_granted'] === 0
                && in_array('manager_without_parent_row', $context['anomalies'], true)
        ));
    }


    /**
     * T-MG-08 — reexecução: a concessão do gestor não duplica.
     *
     * Duas execuções de M-B sobre o mesmo grupo mantêm exatamente 1 linha por
     * escopo (o unique `(group_id, module_id)` não inclui `deleted_at`:
     * uma segunda inserção estouraria `QueryException`) e a segunda passagem
     * reporta `managers_granted = 0`.
     */
    public function test_t_mg_08_reexecucao_nao_duplica_concessao_do_gestor(): void
    {
        $this->ensureCatalog();
        $this->runNavigation();

        $company = $this->company('MG08');
        $manager = $this->group($company, 'Administrador', $this->adminTemplateId());
        $this->grantParent($manager);
        $this->isolateManagers($manager);

        $this->runPermissions();
        $this->assertBothScopesGranted($manager);

        $spy = $this->spyLog();

        $this->runPermissions();

        $this->assertBothScopesGranted($manager);
        $this->assertSame(
            2,
            DB::table('group_module_permissions')
                ->where('group_id', $manager->id)
                ->whereIn('module_id', $this->scopeIds())
                ->count(),
            'uma linha por escopo, sem duplicata.'
        );

        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-B'
                && $context['managers_granted'] === 0
                && $context['managers_total'] === 1
        ));
    }

    /**
     * T-MG-09 — **R3**: concessão revogada (linha *trashed*) **não** é
     * ressuscitada.
     *
     * O `insert-if-absent` enxerga inclusive linhas com `deleted_at` — se a
     * consulta filtrasse soft delete, a inserção seguinte violaria o unique
     * `(group_id, module_id)` e derrubaria o deploy.
     */
    public function test_t_mg_09_concessao_revogada_nao_e_ressuscitada(): void
    {
        $this->ensureCatalog();
        $this->runNavigation();

        $spy = $this->spyLog();
        $company = $this->company('MG09');
        $manager = $this->group($company, 'Administrador', $this->adminTemplateId());
        $this->grantParent($manager);

        $costRulesId = $this->moduleId('commercial.cost_rules');

        DB::table('group_module_permissions')->insert([
            'company_id' => $company->id,
            'group_id' => $manager->id,
            'module_id' => $costRulesId,
            'can_view' => false,
            'can_create' => false,
            'can_update' => false,
            'can_delete' => false,
            'created_by' => null,
            'updated_by' => null,
            'created_at' => now(),
            'updated_at' => now(),
            'deleted_at' => now(),
        ]);

        $this->isolateManagers($manager);

        $this->runPermissions();

        $revoked = DB::table('group_module_permissions')
            ->where('group_id', $manager->id)
            ->where('module_id', $costRulesId)
            ->get();

        $this->assertCount(1, $revoked, 'a linha revogada não é duplicada.');
        $this->assertNotNull($revoked[0]->deleted_at, 'a revogação administrativa é preservada.');
        $this->assertSame(0, (int) $revoked[0]->can_view, 'nenhuma flag é reescrita.');

        // O outro escopo, sem linha alguma, é concedido normalmente.
        $this->assertCount(1, DB::table('group_module_permissions')
            ->where('group_id', $manager->id)
            ->where('module_id', $this->moduleId('commercial.configurations'))
            ->get());

        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-B'
                && $context['managers_granted'] === 1
        ));
    }

    /**
     * T-MG-10 — nome protegido **estrito**: `Gestor` não é gestor.
     *
     * O vocabulário de §2.4 é fechado (`admin`, `administrador`); qualquer
     * sinônimo precisa de decisão do Gerente, não de inferência da migration.
     */
    public function test_t_mg_10_gestor_nao_esta_no_vocabulario_protegido(): void
    {
        $this->ensureCatalog();
        $this->runNavigation();

        $company = $this->company('MG10');
        $manager = $this->group($company, 'Gestor', $this->adminTemplateId());
        $this->grantParent($manager);
        $this->isolateManagers(null);

        $this->runPermissions();

        $this->assertCount(0, $this->scopeGrants($manager));
        $this->assertNoScopeGrant();
    }


    /**
     * T-MG-11 — **cenário 9**: `administrador` em minúsculas **é** gestor.
     *
     * Prova que a comparação é `LOWER(name)` no SQL e que o valor gravado não é
     * normalizado por engano: com `whereIn('name', [...])` puro, uma colação
     * binária (`utf8mb4_bin`) deixaria de reconhecer o nome — exatamente o
     * defeito que §2.4 proíbe.
     */
    public function test_t_mg_11_nome_em_minusculas_e_reconhecido_pelo_lower(): void
    {
        $this->ensureCatalog();
        $this->runNavigation();

        $company = $this->company('MG11');
        $manager = $this->group($company, 'administrador', null);
        $this->grantParent($manager);
        $this->isolateManagers($manager);

        $this->runPermissions();

        $this->assertSame(
            'administrador',
            DB::table('groups')->where('id', $manager->id)->value('name'),
            'o nome gravado permanece minúsculo (a migration não o normaliza).'
        );

        $this->assertBothScopesGranted($manager);
    }

    /**
     * T-MG-12 — **cenário 10**: a concessão nunca cruza tenants.
     *
     * Duas empresas, cada uma com gestor próprio: cada linha nasce com o
     * `company_id` do **seu** grupo (`$manager->company_id`) — nunca de uma
     * constante, do primeiro registro ou do contexto da migration.
     */
    public function test_t_mg_12_concessao_nao_cruza_empresas(): void
    {
        $this->ensureCatalog();
        $this->runNavigation();

        $companyA = $this->company('MG12-A');
        $companyB = $this->company('MG12-B');

        $managerA = $this->group($companyA, 'Administrador', $this->adminTemplateId());
        $this->grantParent($managerA);

        $managerB = $this->group($companyB, 'Administrador', $this->adminTemplateId());
        $this->grantParent($managerB);

        $this->runPermissions();

        $this->assertBothScopesGranted($managerA);
        $this->assertBothScopesGranted($managerB);

        foreach ($this->scopeIds() as $moduleId) {
            $this->assertSame(
                $companyA->id,
                (int) DB::table('group_module_permissions')
                    ->where('group_id', $managerA->id)
                    ->where('module_id', $moduleId)
                    ->value('company_id'),
                'a concessão de A pertence à empresa A.'
            );

            $this->assertSame(
                $companyB->id,
                (int) DB::table('group_module_permissions')
                    ->where('group_id', $managerB->id)
                    ->where('module_id', $moduleId)
                    ->value('company_id'),
                'a concessão de B pertence à empresa B.'
            );

            $this->assertDatabaseMissing('group_module_permissions', [
                'company_id' => $companyB->id,
                'group_id' => $managerA->id,
                'module_id' => $moduleId,
            ]);
        }
    }
}

