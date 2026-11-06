<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Permissions\Models\Group;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Mockery;
use Psr\Log\LoggerInterface;
use Tests\TestCase;

/**
 * GRAF-COM-B1 · M-A/M-B — **provisionamento** (C-03).
 *
 * SPEC: `docs/reports/GRAF-COM-B1-F2-08-fechamento-seguranca-b1.md` (R1)
 * §4.5 (matriz de estados S0–S10) e §6.3 (**T-PV-01…T-PV-11**).
 *
 * Cada caso monta **explicitamente** o estado da matriz dentro da transação do
 * teste (`DatabaseTransactions`, convenção do projeto) e executa o `up()` real
 * das migrations — nada é simulado: o que passa aqui é o código que roda em
 * produção.
 *
 * As migrations NÃO são executadas pelo `RefreshDatabase` porque a suíte roda
 * contra o banco de testes já migrado e provisionado
 * (`infrastructure/tests/run-suites.sh`: `migrate` **antes** de
 * `provision-core`, ou seja, o estado natural é **S0** — catálogo vazio no
 * `migrate`, populado depois). É por isso que T-PV-01 é o caso mais importante
 * do pacote (§6.3): se `up()` lançasse exceção na base vazia, a suíte inteira
 * morreria.
 */
class CommercialProvisioningTest extends TestCase
{
    use DatabaseTransactions;

    private const MIGRATION_NAVIGATION = '2026_11_04_120000_provision_commercial_cost_scopes_navigation.php';

    private const MIGRATION_PERMISSIONS = '2026_11_04_120100_provision_commercial_cost_rules_permissions.php';

    private const LOG_EVENT = 'gpros.provision.commercial_navigation';

    private const LOG_ANOMALY_EVENT = 'gpros.provision.commercial_navigation_anomaly';

    /**
     * Instâncias das migrations, resolvidas uma vez por processo: o arquivo é
     * `return new class extends Migration`, portanto `require` devolve a classe
     * anônima pronta para uso e ela é **sem estado**.
     *
     * @var array<string, Migration>
     */
    private static array $migrations = [];

    private function navigationMigration(): Migration
    {
        return self::$migrations[self::MIGRATION_NAVIGATION]
            ??= require base_path('database/migrations-core/' . self::MIGRATION_NAVIGATION);
    }

    private function permissionsMigration(): Migration
    {
        return self::$migrations[self::MIGRATION_PERMISSIONS]
            ??= require base_path('database/migrations-core/' . self::MIGRATION_PERMISSIONS);
    }

    private function runNavigation(): void
    {
        $this->navigationMigration()->up();
    }

    private function runPermissions(): void
    {
        $this->permissionsMigration()->up();
    }

    /**
     * Captura o canal de log: `Log::swap()` recebe um espião da interface PSR-3
     * e toda chamada de `Log::info/warning` é registrada para asserção.
     */
    private function spyLog(): LoggerInterface
    {
        /** @var LoggerInterface $spy */
        $spy = Mockery::spy(LoggerInterface::class);
        Log::swap($spy);

        return $spy;
    }

    /**
     * Garante o catálogo estrutural mínimo (CoreModuleSeeder + GroupTemplateSeeder)
     * sem depender do estado do banco de testes: se o núcleo já está
     * provisionado nada acontece; se a suíte rodar em base recém-migrada, o
     * provisionamento oficial é chamado (idempotente, credenciais em arquivo
     * temporário fora do repositório).
     */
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

    /** S0 — base recém-migrada: catálogo **vazio** (nenhum módulo, nenhuma permissão). */
    private function wipeCatalog(): void
    {
        DB::table('group_template_permissions')->delete();
        DB::table('group_module_permissions')->delete();
        DB::table('modules')->delete();

        $this->assertSame(0, DB::table('modules')->count(), 'fixture S0: catálogo deve estar vazio.');
    }

    private function moduleId(string $slug): int
    {
        $id = DB::table('modules')->where('slug', $slug)->value('id');

        $this->assertNotNull($id, sprintf('fixture: módulo "%s" deve existir.', $slug));

        return (int) $id;
    }

    private function moduleRow(string $slug): object
    {
        $row = DB::table('modules')->where('slug', $slug)->first();

        $this->assertNotNull($row, sprintf('módulo "%s" deve existir após o provisionamento.', $slug));

        return $row;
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

    private function group(Company $company, string $name, ?int $templateId, ?string $deletedAt = null): Group
    {
        $group = Group::create([
            'company_id' => $company->id,
            'group_template_id' => $templateId,
            'name' => $name,
            'is_active' => true,
        ]);

        if ($deletedAt !== null) {
            DB::table('groups')->where('id', $group->id)->update(['deleted_at' => $deletedAt]);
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
     * Remove do caminho todos os gestores que não sejam `$keep`: os contadores
     * de M-B são globais (§4.4) e a base de testes é compartilhada, então cada
     * asserção de contador precisa de um universo fechado. Soft delete é o
     * mecanismo do produto e é revertido pela transação do teste.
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

    /** S2 — base instalada só por `migrate`: nenhum template de perfil. */
    private function removeAdminTemplate(): void
    {
        $templateId = DB::table('group_templates')->where('slug', 'admin')->value('id');

        if ($templateId === null) {
            return;
        }

        DB::table('groups')->where('group_template_id', $templateId)->update(['group_template_id' => null]);
        DB::table('group_template_permissions')->where('group_template_id', $templateId)->delete();
        DB::table('group_templates')->where('id', $templateId)->delete();

        $this->assertNull(
            DB::table('group_templates')->where('slug', 'admin')->value('id'),
            'fixture S2: template "admin" deve estar ausente.'
        );
    }

    /**
     * Remove um módulo e sua descendência, apagando antes as FKs dependentes
     * (`group_template_permissions`/`group_module_permissions` restringem o
     * DELETE em `modules`).
     */
    private function removeModuleSubtree(string $slug): void
    {
        $rootId = (int) DB::table('modules')->where('slug', $slug)->value('id');
        $ids = [$rootId];

        for ($depth = 0; $depth < 3; $depth++) {
            $children = DB::table('modules')->whereIn('parent_id', $ids)->pluck('id')->all();

            if ($children === []) {
                break;
            }

            $ids = array_values(array_unique(array_merge($ids, $children)));
        }

        DB::table('group_template_permissions')->whereIn('module_id', $ids)->delete();
        DB::table('group_module_permissions')->whereIn('module_id', $ids)->delete();
        DB::table('modules')->whereIn('id', $ids)->orderByDesc('level')->delete();

        $this->assertSame(0, DB::table('modules')->where('slug', $slug)->count());
    }

    /** @return array<int, int> */
    private function scopeIds(): array
    {
        return DB::table('modules')
            ->whereIn('slug', ['commercial.configurations', 'commercial.cost_rules'])
            ->orderBy('id')
            ->pluck('id')
            ->map(fn ($id): int => (int) $id)
            ->all();
    }

    /**
     * Neutraliza o efeito **persistido** de M-A/M-B no banco da suíte.
     *
     * O banco oficial de testes recebe `php artisan migrate` (modo `migrate` do
     * `run-suites.sh`) **antes** das suítes, então os dois escopos e as
     * concessões que M-B criou já estão gravados quando este arquivo roda.
     * Para exercitar `up()` como provisionamento real, cada teste precisa
     * partir do catálogo **anterior** à migration — exatamente o estado de uma
     * instalação que ainda não aplicou o GRAF-COM-B1.
     *
     * A limpeza é DML dentro da transação de `DatabaseTransactions`, portanto
     * desfeita no teardown e invisível para as outras classes da suíte.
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

    /**
     * T-PV-01 — **S0**: base recém-migrada (`modules` vazia).
     *
     * §4.2/P2 e §6.3: `up()` retorna em silêncio e **sem log** nas duas
     * migrations. É o estado natural da suíte (`migrate` antes de
     * `provision-core`): uma exceção aqui derrubaria todo provisionamento.
     */
    public function test_t_pv_01_em_base_recem_migrada_nao_falha_e_nao_registra_log(): void
    {
        $spy = $this->spyLog();
        $this->wipeCatalog();

        $this->runNavigation();
        $this->runPermissions();

        $this->assertSame(0, DB::table('modules')->count(), 'S0: nenhum módulo pode ser criado.');
        $this->assertSame(0, DB::table('group_template_permissions')->count());
        $this->assertSame(0, DB::table('group_module_permissions')->count());

        // Silêncio obrigatório (§4.4): nada é logado quando não há catálogo.
        $spy->shouldNotHaveReceived('info');
        $spy->shouldNotHaveReceived('warning');
    }

    /**
     * T-PV-02 — **S1**: catálogo completo + template `admin` + gestor com
     * concessão no agrupador `commercial`.
     *
     * Caminho feliz: 2 módulos de nível 3 com `route` nula (§4.2/P2), 2 linhas
     * de template (camada 2) e 1 linha por escopo para o gestor (camada 3),
     * com as flags herdadas do pai.
     */
    public function test_t_pv_02_base_completa_registra_modulos_template_e_gestor(): void
    {
        $this->ensureCatalog();

        $spy = $this->spyLog();
        $company = $this->company('S1');
        $templateId = $this->adminTemplateId();
        $manager = $this->group($company, 'Administrador', $templateId);
        $this->grantParent($manager);
        $this->isolateManagers($manager);

        $this->runNavigation();
        $this->runPermissions();

        $parent = $this->moduleRow('commercial');
        $configurations = $this->moduleRow('commercial.configurations');
        $costRules = $this->moduleRow('commercial.cost_rules');

        foreach ([$configurations, $costRules] as $scope) {
            $this->assertSame((int) $parent->id, (int) $scope->parent_id, 'o escopo nasce sob `commercial`.');
            $this->assertSame(3, (int) $scope->level);
            $this->assertNull($scope->route, 'rota nula: o menu lateral não muda (§4.2/P2).');
            $this->assertSame(1, (int) $scope->is_active);
        }

        $this->assertSame(4, (int) $configurations->order);
        $this->assertSame(5, (int) $costRules->order);

        foreach ([$configurations, $costRules] as $scope) {
            $this->assertDatabaseHas('group_template_permissions', [
                'group_template_id' => $templateId,
                'module_id' => (int) $scope->id,
                'can_view' => true,
                'can_create' => true,
                'can_update' => true,
                'can_delete' => true,
            ]);

            $this->assertDatabaseHas('group_module_permissions', [
                'company_id' => $company->id,
                'group_id' => $manager->id,
                'module_id' => (int) $scope->id,
                'can_view' => true,
                'can_create' => true,
                'can_update' => true,
                'can_delete' => false,
            ]);
        }

        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-A'
                && $context['modules_created'] === 2
                && $context['modules_updated'] === 0
                && $context['modules_reactivated'] === 0
        ));

        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-B'
                && $context['template_rows'] === 2
                && $context['managers_total'] === 1
                && $context['managers_granted'] === 2
                && $context['managers_skipped_no_parent'] === 0
                && $context['managers_skipped_foreign_template'] === 0
        ));

        $spy->shouldNotHaveReceived('warning');
    }

    /**
     * T-PV-03 — **S2**: catálogo presente, **nenhum template** e gestor com
     * `group_template_id` nulo.
     *
     * Duas garantias em uma: (a) a camada 2 é pulada sem escrever nada em
     * `group_template_permissions`; (b) **R7** — a ausência do template não
     * interrompe a camada 3, que ainda concede ao gestor (base instalada só por
     * `migrate`, cenário 5/CA-3).
     */
    public function test_t_pv_03_sem_template_pula_camada_2_e_ainda_concede_ao_gestor(): void
    {
        $this->ensureCatalog();

        $spy = $this->spyLog();
        $company = $this->company('S2');
        $this->removeAdminTemplate();
        $manager = $this->group($company, 'Administrador', null);
        $this->grantParent($manager);
        $this->isolateManagers($manager);

        $this->runNavigation();
        $this->runPermissions();

        $scopeIds = $this->scopeIds();
        $this->assertCount(2, $scopeIds, 'os dois escopos devem existir antes de M-B.');

        $this->assertSame(
            0,
            DB::table('group_template_permissions')->whereIn('module_id', $scopeIds)->count(),
            'S2: sem template `admin`, a camada 2 não escreve nada.'
        );

        foreach ($scopeIds as $moduleId) {
            $this->assertDatabaseHas('group_module_permissions', [
                'company_id' => $company->id,
                'group_id' => $manager->id,
                'module_id' => $moduleId,
                'can_view' => true,
            ]);
        }

        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-B'
                && $context['template_rows'] === 0
                && $context['managers_total'] === 1
                && $context['managers_granted'] === 2
        ));
    }

    /**
     * T-PV-04 — **S3**: catálogo populado **sem** o agrupador `commercial`.
     *
     * P3/§4.3: falha alta com instrução acionável e, por causa da transação,
     * **nada** é escrito (§3.3/R1 — não pode sobrar metade do provisionamento
     * com a migration não registrada).
     */
    public function test_t_pv_04_catalogo_sem_commercial_falha_alto_e_nao_escreve_nada(): void
    {
        $this->ensureCatalog();
        $this->removeModuleSubtree('commercial');

        $this->assertSame(0, DB::table('modules')->where('slug', 'commercial')->count());

        $thrown = null;

        try {
            $this->runNavigation();
        } catch (\RuntimeException $exception) {
            $thrown = $exception;
        }

        $this->assertInstanceOf(\RuntimeException::class, $thrown, 'P3: catálogo inconsistente deve falhar alto.');
        $this->assertStringContainsString('não contém "commercial"', $thrown->getMessage());
        $this->assertStringContainsString('Provisione o catálogo comercial', $thrown->getMessage());

        $this->assertDatabaseMissing('modules', ['slug' => 'commercial.configurations']);
        $this->assertDatabaseMissing('modules', ['slug' => 'commercial.cost_rules']);
    }

    /**
     * T-PV-05 — **S4**: `commercial` com `level` inesperado (catálogo mexido à
     * mão).
     *
     * P4/§4.4: registra `parent_level_anomalous` e **segue** — bloquear o
     * deploy seria desproporcional, mas o rastro é obrigatório.
     */
    public function test_t_pv_05_nivel_anomalo_do_pai_registra_anomalia_e_provisiona(): void
    {
        $this->ensureCatalog();

        $spy = $this->spyLog();
        $company = $this->company('S4');
        $templateId = $this->adminTemplateId();
        $manager = $this->group($company, 'Administrador', $templateId);
        $this->grantParent($manager);
        $this->isolateManagers($manager);

        DB::table('modules')->where('slug', 'commercial')->update(['level' => 3]);

        $this->runNavigation();
        $this->runPermissions();

        $this->assertCount(2, $this->scopeIds(), 'a anomalia não impede o provisionamento.');

        $spy->shouldHaveReceived('warning')->with(self::LOG_ANOMALY_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-A'
                && in_array('parent_level_anomalous', $context['anomalies'], true)
        ));
    }

    /**
     * T-PV-06 — **S5/S6**: nenhum gestor na base.
     *
     * P7/§4.4: `managers_total = 0` **não** bloqueia o deploy (pode ser
     * legítimo), mas é registrado como `no_manager_group` — e, como não existe
     * gestor, nenhuma concessão é criada para os escopos.
     */
    public function test_t_pv_06_sem_gestor_nao_concede_e_registra_anomalia(): void
    {
        $this->ensureCatalog();

        $spy = $this->spyLog();
        $this->runNavigation();

        $company = $this->company('S5');
        $seller = $this->group($company, 'Vendedor', $this->adminTemplateId());
        $this->grantParent($seller);
        $this->isolateManagers(null);

        $this->runPermissions();

        $scopeIds = $this->scopeIds();

        $this->assertSame(
            2,
            DB::table('group_template_permissions')->whereIn('module_id', $scopeIds)->count(),
            'a camada 2 não depende de gestor: o template continua provisionado.'
        );

        $this->assertSame(
            0,
            DB::table('group_module_permissions')->whereIn('module_id', $scopeIds)->count(),
            'S5: nenhuma linha de gestor é criada sem gestor.'
        );

        $spy->shouldHaveReceived('warning')->with(self::LOG_ANOMALY_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-B'
                && $context['managers_total'] === 0
                && in_array('no_manager_group', $context['anomalies'], true)
        ));
    }


    /**
     * T-PV-07 — **S7**: reexecução completa.
     *
     * P5a + R3: `modules_created = 0`, `modules_updated = 2`,
     * `template_rows = 0`, `managers_granted = 0`; nenhuma duplicata (os
     * únicos `(group_id, module_id)` e `(group_template_id, module_id)` do
     * catálogo seguem com 1 linha) e nenhum aviso.
     */
    public function test_t_pv_07_reexecucao_e_idempotente_e_nao_duplica(): void
    {
        $this->ensureCatalog();

        $company = $this->company('S7');
        $templateId = $this->adminTemplateId();
        $manager = $this->group($company, 'Administrador', $templateId);
        $this->grantParent($manager);
        $this->isolateManagers($manager);

        $this->runNavigation();
        $this->runPermissions();

        $modulesBefore = DB::table('modules')->orderBy('id')->pluck('id')->all();
        $grantsBefore = DB::table('group_module_permissions')
            ->where('group_id', $manager->id)
            ->whereIn('module_id', $this->scopeIds())
            ->count();
        $templateRowsBefore = DB::table('group_template_permissions')
            ->where('group_template_id', $templateId)
            ->whereIn('module_id', $this->scopeIds())
            ->count();

        $this->assertSame(2, $grantsBefore);
        $this->assertSame(2, $templateRowsBefore);

        $spy = $this->spyLog();

        $this->runNavigation();
        $this->runPermissions();

        $this->assertSame($modulesBefore, DB::table('modules')->orderBy('id')->pluck('id')->all(), 'catálogo não duplica.');
        $this->assertSame(
            $grantsBefore,
            DB::table('group_module_permissions')
                ->where('group_id', $manager->id)
                ->whereIn('module_id', $this->scopeIds())
                ->count(),
            'concessões do gestor não duplicam.'
        );
        $this->assertSame(
            $templateRowsBefore,
            DB::table('group_template_permissions')
                ->where('group_template_id', $templateId)
                ->whereIn('module_id', $this->scopeIds())
                ->count(),
            'linhas de template não duplicam.'
        );

        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-A'
                && $context['modules_created'] === 0
                && $context['modules_updated'] === 2
                && $context['modules_reactivated'] === 0
        ));

        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-B'
                && $context['template_rows'] === 0
                && $context['managers_granted'] === 0
                && $context['managers_total'] === 1
        ));

        $spy->shouldNotHaveReceived('warning');
    }

    /**
     * T-PV-08 — **S6**: M-B executada **antes** de M-A.
     *
     * §4.2/P6: sem os dois escopos no catálogo, nenhuma concessão órfã é
     * criada (`module_id` sempre existe) e a anomalia `scope_modules_absent` é
     * registrada. Reexecutar M-A depois não "conserta" a concessão: M-B
     * simplesmente ainda não rodou de novo.
     */
    public function test_t_pv_08_permissions_antes_de_navigation_nao_cria_concessao_orfa(): void
    {
        $this->ensureCatalog();

        $spy = $this->spyLog();
        $company = $this->company('S6');
        $templateId = $this->adminTemplateId();
        $manager = $this->group($company, 'Administrador', $templateId);
        $this->grantParent($manager);
        $this->isolateManagers($manager);

        $this->assertSame(0, DB::table('modules')->whereIn('slug', ['commercial.configurations', 'commercial.cost_rules'])->count());

        $this->runPermissions();

        $this->assertSame(0, DB::table('modules')->whereIn('slug', ['commercial.configurations', 'commercial.cost_rules'])->count(), 'M-B não cria módulos.');
        $this->assertSame(
            0,
            DB::table('group_module_permissions')
                ->whereNotIn('module_id', DB::table('modules')->select('id'))
                ->count(),
            'nenhuma concessão pode apontar para módulo inexistente.'
        );
        $this->assertSame(
            0,
            DB::table('group_template_permissions')
                ->whereNotIn('module_id', DB::table('modules')->select('id'))
                ->count(),
            'nenhuma linha de template pode apontar para módulo inexistente.'
        );

        $spy->shouldHaveReceived('warning')->with(self::LOG_ANOMALY_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-B'
                && in_array('scope_modules_absent', $context['anomalies'], true)
                && $context['managers_granted'] === 0
                && $context['template_rows'] === 0
        ));

        // M-A depois: os escopos passam a existir, mas M-B não é reexecutada.
        $this->runNavigation();
        $this->assertSame(0, DB::table('group_module_permissions')->where('group_id', $manager->id)->whereIn('module_id', $this->scopeIds())->count());
    }


    /**
     * T-PV-09 — **S8**: `commercial.cost_rules` já existe apontando para
     * **outro** pai.
     *
     * P5b/§4.2: `modules.slug` é único global (`2026_04_22_160004:18`); seguir em
     * silêncio sobre uma hierarquia alheia arriscaria perda de módulos de outro
     * produto (`parent_id` é `cascadeOnDelete`). Falha dentro da transação e
     * **nada** é escrito — nem o outro escopo.
     */
    public function test_t_pv_09_slug_ocupado_por_outro_pai_falha_sem_escrever_o_outro_escopo(): void
    {
        $this->ensureCatalog();

        $otherParent = DB::table('modules')->insertGetId([
            'name' => 'Módulo de outro produto',
            'slug' => 'commercial-test-suite-foreign',
            'parent_id' => null,
            'level' => 2,
            'is_permissionable' => true,
            'route' => null,
            'icon' => null,
            'order' => 99,
            'role_required' => null,
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('modules')->insert([
            'name' => 'Regras de custo (conflito)',
            'slug' => 'commercial.cost_rules',
            'parent_id' => $otherParent,
            'level' => 3,
            'is_permissionable' => true,
            'route' => null,
            'icon' => null,
            'order' => 1,
            'role_required' => null,
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $thrown = null;

        try {
            $this->runNavigation();
        } catch (\RuntimeException $exception) {
            $thrown = $exception;
        }

        $this->assertInstanceOf(\RuntimeException::class, $thrown, 'P5b: colisão de slug deve falhar alto.');
        $this->assertStringContainsString('vinculado a outro módulo-pai', $thrown->getMessage());
        $this->assertStringContainsString('parent_id=' . $otherParent, $thrown->getMessage());

        // Nem o slug em conflito foi reescrito, nem o outro escopo foi criado.
        $this->assertDatabaseHas('modules', [
            'slug' => 'commercial.cost_rules',
            'parent_id' => $otherParent,
        ]);
        $this->assertDatabaseMissing('modules', ['slug' => 'commercial.configurations']);
    }

    /**
     * T-PV-10 — **S9**: os dois módulos existem com `is_active = 0`
     * (reversão funcional §3.4/A2) e a migration é reaplicada.
     *
     * **R6** — `is_active` **nunca** é escrito em linha existente:
     * `modules_reactivated` permanece 0 e os dois módulos continuam
     * desativados mesmo com a atualização não estrutural acontecendo.
     */
    public function test_t_pv_10_reaplicacao_nao_reativa_modulos_desativados(): void
    {
        $this->ensureCatalog();
        $this->runNavigation();

        DB::table('modules')
            ->whereIn('slug', ['commercial.configurations', 'commercial.cost_rules'])
            ->update(['is_active' => false]);

        $spy = $this->spyLog();

        $this->runNavigation();

        $this->assertSame(
            0,
            DB::table('modules')->whereIn('slug', ['commercial.configurations', 'commercial.cost_rules'])->where('is_active', true)->count(),
            'R6: reaplicar a migration não pode reativar o módulo.'
        );

        $configurations = $this->moduleRow('commercial.configurations');
        $this->assertSame(0, (int) $configurations->is_active);
        $this->assertSame(4, (int) $configurations->order, 'a atualização não estrutural continua acontecendo.');

        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-A'
                && $context['modules_created'] === 0
                && $context['modules_updated'] === 2
                && $context['modules_reactivated'] === 0
        ));
    }

    /**
     * T-PV-11 — **S10**: `modules` **não tem** `deleted_at` (R1-05/R8).
     *
     * A migration roda sobre a base íntegra (provando que nenhum SQL inválido
     * é emitido) e a checagem estática confirma que o arquivo não toca
     * `deleted_at` — a regressão que produziria `Unknown column 'deleted_at'`
     * em toda base instalada.
     */
    public function test_t_pv_11_migration_nao_depende_de_deleted_at_em_modules(): void
    {
        $this->ensureCatalog();

        $this->assertFalse(Schema::hasColumn('modules', 'deleted_at'), 'R1-05: `modules` não possui soft delete.');

        $company = $this->company('S10');
        $manager = $this->group($company, 'Administrador', $this->adminTemplateId());
        $this->grantParent($manager);
        $this->isolateManagers($manager);

        $this->runNavigation();
        $this->runPermissions();

        $this->assertCount(2, $this->scopeIds());

        $navigation = $this->phpCodeWithoutComments(
            base_path('database/migrations-core/' . self::MIGRATION_NAVIGATION)
        );

        $this->assertStringNotContainsString('deleted_at', $navigation, 'M-A não pode referenciar `deleted_at`.');
    }

    /**
     * Código executável de um arquivo PHP **sem comentários**: a checagem
     * estática de R8 precisa olhar o SQL emitido, não a documentação que cita a
     * regra.
     */
    private function phpCodeWithoutComments(string $path): string
    {
        $code = (string) file_get_contents($path);
        $stripped = '';

        foreach (token_get_all($code) as $token) {
            if (is_array($token)) {
                if ($token[0] === T_COMMENT || $token[0] === T_DOC_COMMENT) {
                    continue;
                }

                $stripped .= $token[1];

                continue;
            }

            $stripped .= $token;
        }

        return $stripped;
    }
}

