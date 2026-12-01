<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Services\MenuService;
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

    private const MIGRATION_PRICING_POLICIES = '2026_11_11_120100_provision_commercial_pricing_policies_permission.php';

    /** GRAF-COM-B2-ORC-01 — escopo `commercial.quotes` (orçamento em rascunho). */
    private const MIGRATION_QUOTES = '2026_11_25_120100_provision_commercial_quotes_permission.php';

    /** GRAF-COM-B2-ORC-FIX-02 — publica o escopo no menu (`route = /orcamentos`). */
    private const MIGRATION_QUOTES_NAVIGATION = '2026_11_25_120200_publish_commercial_quotes_navigation.php';

    private const LOG_EVENT = 'gpros.provision.commercial_navigation';

    private const LOG_ANOMALY_EVENT = 'gpros.provision.commercial_navigation_anomaly';

    /**
     * S11 (H2-P02/A1) — tamanho do **catálogo inicial**, medido em banco vazio
     * após `php artisan migrate`: a árvore `productive` criada pelas migrations
     * (`productive` + 6 funcionalidades) e mais nada. `commercial` e os três
     * escopos comerciais ainda **não** existem; `dashboard`, `adm` e `cpanel`
     * dependem do `CoreModuleSeeder`.
     */
    private const INITIAL_CATALOG_SIZE = 7;

    /**
     * **Testemunhas de provisionamento** (H2-P02/A1) — módulos criados
     * exclusivamente pelo `CoreModuleSeeder`. Se alguma existe, o catálogo foi
     * provisionado e a ausência de `commercial` é inconsistência, não instalação
     * nova.
     *
     * @var array<int, string>
     */
    private const PROVISIONING_WITNESSES = ['dashboard', 'adm', 'cpanel'];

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

    private function pricingPoliciesMigration(): Migration
    {
        return self::$migrations[self::MIGRATION_PRICING_POLICIES]
            ??= require base_path('database/migrations-core/' . self::MIGRATION_PRICING_POLICIES);
    }

    private function runPricingPolicies(): void
    {
        $this->pricingPoliciesMigration()->up();
    }

    private function quotesMigration(): Migration
    {
        return self::$migrations[self::MIGRATION_QUOTES]
            ??= require base_path('database/migrations-core/' . self::MIGRATION_QUOTES);
    }

    private function runQuotes(): void
    {
        $this->quotesMigration()->up();
    }

    private function quotesNavigationMigration(): Migration
    {
        return self::$migrations[self::MIGRATION_QUOTES_NAVIGATION]
            ??= require base_path('database/migrations-core/' . self::MIGRATION_QUOTES_NAVIGATION);
    }

    private function runQuotesNavigation(): void
    {
        $this->quotesNavigationMigration()->up();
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

    /**
     * S11 (H2-P02/A1) — **catálogo inicial**, o estado exato de um `migrate`
     * sobre banco vazio: existem apenas os módulos criados pelas **migrations**
     * (a árvore `productive`) e **nenhuma** testemunha de provisionamento —
     * `dashboard`, `adm` e `cpanel` dependem do `CoreModuleSeeder`. A raiz
     * `commercial` também não existe, e é justamente esse o caso que fazia
     * `migrate` abortar antes do FIX-01.
     *
     * As FKs restringem o DELETE em `modules`, então as duas tabelas de
     * permissão são limpas antes. A limpeza é DML dentro da transação de
     * `DatabaseTransactions` e é desfeita no teardown.
     */
    private function reduceToInitialCatalog(): void
    {
        $keep = $this->productiveTreeIds();

        $this->assertCount(
            self::INITIAL_CATALOG_SIZE,
            $keep,
            'fixture S11: a árvore criada pelas migrations tem exatamente '
            . self::INITIAL_CATALOG_SIZE . ' módulos.'
        );

        DB::table('group_template_permissions')->whereNotIn('module_id', $keep)->delete();
        DB::table('group_module_permissions')->whereNotIn('module_id', $keep)->delete();
        DB::table('modules')->whereNotIn('id', $keep)->delete();

        $this->assertSame(
            self::INITIAL_CATALOG_SIZE,
            DB::table('modules')->count(),
            'fixture S11: só a árvore `productive` permanece no catálogo.'
        );
        $this->assertSame(
            0,
            DB::table('modules')->where('slug', 'commercial')->count(),
            'fixture S11: a raiz `commercial` deve estar ausente.'
        );

        foreach (self::PROVISIONING_WITNESSES as $witness) {
            $this->assertSame(
                0,
                DB::table('modules')->where('slug', $witness)->count(),
                sprintf('fixture S11: a testemunha "%s" não pode existir no catálogo inicial.', $witness)
            );
        }
    }

    /** @return array<int, int> `productive` + descendência (o catálogo que as migrations criam). */
    private function productiveTreeIds(): array
    {
        $rootId = (int) DB::table('modules')->where('slug', 'productive')->value('id');

        $this->assertGreaterThan(0, $rootId, 'fixture S11: a árvore `productive` é criada pelas migrations.');

        $ids = [$rootId];

        for ($depth = 0; $depth < 3; $depth++) {
            $children = DB::table('modules')->whereIn('parent_id', $ids)->pluck('id')->all();

            if ($children === []) {
                break;
            }

            $ids = array_values(array_unique(array_merge($ids, array_map('intval', $children))));
        }

        return $ids;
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
     * T-PV-12 — **S11**: catálogo **inicial**, o estado de `migrate` sobre banco
     * vazio (H2-P02/A1).
     *
     * Antes do FIX-01 este era o defeito A-1: a árvore `productive` já existe
     * (migrations anteriores) e `commercial` só nasceria no `CoreModuleSeeder`,
     * então P3 disparava e `php artisan migrate` abortava. Com A1 a raiz é
     * criada aqui, canônica (nome/ícone/ordem do seeder), **sem rota** e ativa,
     * e a criação fica registrada como `parent_module_bootstrapped` +
     * `parent_module_created = 1` — observável no deploy.
     */
    public function test_t_pv_12_catalogo_inicial_cria_raiz_commercial_e_escopos(): void
    {
        $this->ensureCatalog();
        $this->reduceToInitialCatalog();
        $this->isolateManagers(null);

        $spy = $this->spyLog();

        $this->runNavigation();
        $this->runPermissions();

        $parent = $this->moduleRow('commercial');
        $parentId = (int) $parent->id;

        $this->assertSame(1, DB::table('modules')->where('slug', 'commercial')->count(), 'a raiz criada não pode duplicar o slug.');
        $this->assertNull($parent->parent_id, 'a raiz `commercial` é de nível 2.');
        $this->assertSame(2, (int) $parent->level);
        $this->assertSame('Comercial', $parent->name);
        $this->assertSame('commercial', $parent->icon);
        $this->assertSame(2, (int) $parent->order);
        $this->assertSame(1, (int) $parent->is_permissionable);
        $this->assertNull($parent->route, 'a raiz não tem rota: o menu não muda (P-B1-23).');
        $this->assertSame(1, (int) $parent->is_active);

        foreach (['commercial.configurations' => 4, 'commercial.cost_rules' => 5] as $slug => $order) {
            $scope = $this->moduleRow($slug);

            $this->assertSame($parentId, (int) $scope->parent_id, sprintf('%s deve pender da raiz criada.', $slug));
            $this->assertSame(3, (int) $scope->level);
            $this->assertSame($order, (int) $scope->order);
            $this->assertNull($scope->route);
            $this->assertSame(1, (int) $scope->is_active);
        }

        $this->assertSame(
            self::INITIAL_CATALOG_SIZE + 3,
            DB::table('modules')->count(),
            'S11: o bootstrap acrescenta exatamente a raiz e os dois escopos.'
        );

        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-A'
                && $context['modules_created'] === 2
                && $context['modules_updated'] === 0
                && $context['modules_reactivated'] === 0
                && $context['parent_module_created'] === 1
        ));

        $spy->shouldHaveReceived('warning')->with(self::LOG_ANOMALY_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-A'
                && $context['anomalies'] === ['parent_module_bootstrapped']
                && $context['parent_module_created'] === 1
        ));

        // M-B roda sobre a raiz criada e provisiona a camada 2 (template `admin`),
        // mas **não** inventa gestor: sem grupo gestor não há concessão.
        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-B'
                && $context['template_rows'] === 2
                && $context['managers_total'] === 0
                && $context['managers_granted'] === 0
        ));

        $this->assertCount(2, $this->scopeIds());
        $this->assertSame(
            0,
            DB::table('group_module_permissions')->whereIn('module_id', $this->scopeIds())->count(),
            'camada 3: sem gestor na base, nenhuma concessão é criada.'
        );
    }


    /**
     * T-PV-13 — **S11 reaplicado**: o bootstrap é idempotente (H2-P02/A1).
     *
     * Na segunda execução a raiz já existe, portanto `parent_module_created = 0`
     * e nada é criado nem duplicado — em particular o slug `commercial`, que é
     * único global, e as linhas de `group_template_permissions` do escopo.
     */
    public function test_t_pv_13_bootstrap_nao_duplica_raiz_nem_escopos(): void
    {
        $this->ensureCatalog();
        $this->reduceToInitialCatalog();
        $this->isolateManagers(null);

        $this->runNavigation();
        $this->runPermissions();

        $parentId = (int) $this->moduleRow('commercial')->id;
        $scopeIds = $this->scopeIds();
        $modulesAfterFirstRun = DB::table('modules')->count();
        $templateRowsAfterFirstRun = DB::table('group_template_permissions')
            ->whereIn('module_id', $scopeIds)
            ->count();

        $this->assertSame(self::INITIAL_CATALOG_SIZE + 3, $modulesAfterFirstRun);
        $this->assertSame(2, $templateRowsAfterFirstRun);

        $spy = $this->spyLog();

        $this->runNavigation();
        $this->runPermissions();

        $root = $this->moduleRow('commercial');

        $this->assertSame($modulesAfterFirstRun, DB::table('modules')->count(), 'reaplicar não cria módulo.');
        $this->assertSame(1, DB::table('modules')->where('slug', 'commercial')->count());
        $this->assertSame($parentId, (int) $root->id, 'a raiz existente não é recriada.');
        $this->assertSame(2, (int) $root->level, 'a raiz existente não é reescrita.');
        $this->assertSame(1, (int) $root->is_active, 'R6: `is_active` não é escrito em linha existente.');
        $this->assertSame($scopeIds, $this->scopeIds(), 'os escopos são os mesmos, sem duplicata.');
        $this->assertSame(
            $templateRowsAfterFirstRun,
            DB::table('group_template_permissions')->whereIn('module_id', $scopeIds)->count(),
            'reaplicar não duplica a camada 2.'
        );

        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-A'
                && $context['modules_created'] === 0
                && $context['modules_updated'] === 2
                && $context['parent_module_created'] === 0
        ));

        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-B'
                && $context['template_rows'] === 0
                && $context['managers_total'] === 0
                && $context['managers_granted'] === 0
        ));
    }

    /**
     * T-PV-14 — **S11 → M-C**: `commercial.pricing_policies` nasce sobre a raiz
     * criada no bootstrap (H2-P02/A1).
     *
     * É a terceira migration comercial no caminho de `migrate` sobre banco
     * vazio: sem a raiz ela também abortava. Aqui se prova que, na ordem real
     * (M-A cria a raiz; depois existem grupos), a camada 2 e a camada 3 (G-4R)
     * são provisionadas com `can_delete = 0` — §5.7 não tem `DELETE` de
     * política — e que a reaplicação não duplica nada.
     */
    public function test_t_pv_14_catalogo_inicial_provisiona_politicas_de_precificacao(): void
    {
        $this->ensureCatalog();
        $this->reduceToInitialCatalog();

        // `migrate` aplica M-A antes de M-C: a raiz vem do bootstrap.
        $this->runNavigation();

        $company = $this->company('S11-MC');
        $manager = $this->group($company, 'Administrador', $this->adminTemplateId());
        $this->grantParent($manager);
        $this->isolateManagers($manager);

        $spy = $this->spyLog();

        $this->runPricingPolicies();

        $parentId = (int) $this->moduleRow('commercial')->id;
        $scope = $this->moduleRow('commercial.pricing_policies');
        $scopeId = (int) $scope->id;

        $this->assertSame($parentId, (int) $scope->parent_id);
        $this->assertSame(3, (int) $scope->level);
        $this->assertSame(6, (int) $scope->order, 'os três escopos comerciais ficam juntos (4, 5, 6).');
        $this->assertNull($scope->route, 'sem item de menu antes do B2 (P-B1-23).');
        $this->assertSame(1, (int) $scope->is_active);
        $this->assertSame(
            self::INITIAL_CATALOG_SIZE + 4,
            DB::table('modules')->count(),
            'S11 + M-C: raiz, dois escopos de custo e o escopo de políticas.'
        );

        $templateRow = DB::table('group_template_permissions')
            ->where('group_template_id', $this->adminTemplateId())
            ->where('module_id', $scopeId)
            ->first();

        $this->assertNotNull($templateRow, 'camada 2: o template `admin` recebe o escopo.');
        $this->assertSame(1, (int) $templateRow->can_view);
        $this->assertSame(0, (int) $templateRow->can_delete, '§5.7: não existe DELETE de política.');

        $grant = DB::table('group_module_permissions')
            ->where('group_id', $manager->id)
            ->where('module_id', $scopeId)
            ->first();

        $this->assertNotNull($grant, 'camada 3: o gestor existente herda o escopo.');
        $this->assertSame(1, (int) $grant->can_view);
        $this->assertSame(0, (int) $grant->can_delete);

        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'M-C'
                && $context['modules_created'] === 1
                && $context['modules_updated'] === 0
                && $context['template_rows'] === 1
                && $context['managers_granted'] === 1
        ));

        $this->runPricingPolicies();

        $this->assertSame(
            1,
            DB::table('modules')->where('slug', 'commercial.pricing_policies')->count(),
            'reaplicar M-C não duplica o escopo.'
        );
        $this->assertSame($scopeId, (int) $this->moduleRow('commercial.pricing_policies')->id);
        $this->assertSame(
            1,
            DB::table('group_module_permissions')->where('group_id', $manager->id)->where('module_id', $scopeId)->count(),
            'reaplicar M-C não duplica a concessão.'
        );
        $this->assertSame(self::INITIAL_CATALOG_SIZE + 4, DB::table('modules')->count());
    }

    /**
     * T-PV-15 — **S3 em M-B/M-C**: raiz ausente **não** é absorvida em silêncio.
     *
     * Extensão do diagnóstico H2-P02 exigida pela correção: antes, M-B e M-C
     * registravam `parent_module_absent` e **retornavam** — a migration ficava
     * gravada como aplicada com o escopo obrigatório ausente. Depois de A1 esse
     * estado só existe em catálogo provisionado que perdeu `commercial`, e o
     * desfecho é o mesmo de M-A: `RuntimeException` dentro da transação, nada
     * escrito e migration não registrada.
     */
    public function test_t_pv_15_m_b_e_m_c_falham_alto_sem_a_raiz_commercial(): void
    {
        $this->ensureCatalog();
        $this->removeModuleSubtree('commercial');

        $modulesBefore = DB::table('modules')->count();

        $this->assertSame([], $this->scopeIds(), 'pré-condição: escopos ausentes (setUp).');

        $permissionsFailure = null;

        try {
            $this->runPermissions();
        } catch (\RuntimeException $exception) {
            $permissionsFailure = $exception;
        }

        $this->assertInstanceOf(\RuntimeException::class, $permissionsFailure, 'M-B sem a raiz deve falhar alto.');
        $this->assertStringContainsString('não contém "commercial"', $permissionsFailure->getMessage());
        $this->assertStringContainsString('M-A', $permissionsFailure->getMessage());

        $pricingFailure = null;

        try {
            $this->runPricingPolicies();
        } catch (\RuntimeException $exception) {
            $pricingFailure = $exception;
        }

        $this->assertInstanceOf(\RuntimeException::class, $pricingFailure, 'M-C sem a raiz deve falhar alto.');
        $this->assertStringContainsString('não contém "commercial"', $pricingFailure->getMessage());

        $this->assertSame($modulesBefore, DB::table('modules')->count(), 'nada pode ser escrito pelas duas migrations.');
        $this->assertDatabaseMissing('modules', ['slug' => 'commercial.pricing_policies']);
        $this->assertSame([], $this->scopeIds());
    }

    /**
     * T-PV-16 — **S11 → ORC-01**: `commercial.quotes` nasce sobre a raiz do
     * bootstrap, com as flags da §9.6 e sem `DELETE`.
     *
     * O escopo do orçamento em rascunho é o quarto da árvore comercial e segue
     * o mesmo mecanismo dos anteriores (R-1: escopo por migration, nunca por
     * seeder). `can_create` cobre abrir o orçamento **e** adicionar item (os
     * dois criam registro); `can_update` é provisionada e **reservada** para as
     * fases seguintes; `can_delete` é sempre falso porque não existe `DELETE` de
     * orçamento nesta fase.
     */
    public function test_t_pv_16_catalogo_inicial_provisiona_orcamentos(): void
    {
        $this->ensureCatalog();
        $this->reduceToInitialCatalog();

        // `migrate` aplica M-A antes de ORC-01: a raiz vem do bootstrap.
        $this->runNavigation();

        $company = $this->company('S11-ORC');
        $manager = $this->group($company, 'Administrador', $this->adminTemplateId());
        $this->grantParent($manager);
        $this->isolateManagers($manager);

        $spy = $this->spyLog();

        $this->runQuotes();

        $parentId = (int) $this->moduleRow('commercial')->id;
        $scope = $this->moduleRow('commercial.quotes');
        $scopeId = (int) $scope->id;

        $this->assertSame($parentId, (int) $scope->parent_id);
        $this->assertSame(3, (int) $scope->level);
        $this->assertSame(8, (int) $scope->order, 'a sequência comercial continua (6 = políticas, 7 = preço).');
        $this->assertNull($scope->route, 'sem item de menu: a superfície desta fase é HTTP.');
        $this->assertSame(1, (int) $scope->is_active);
        $this->assertSame(
            self::INITIAL_CATALOG_SIZE + 4,
            DB::table('modules')->count(),
            'S11 + M-A + ORC-01: raiz, dois escopos de custo e o escopo de orçamentos.'
        );

        $templateRow = DB::table('group_template_permissions')
            ->where('group_template_id', $this->adminTemplateId())
            ->where('module_id', $scopeId)
            ->first();

        $this->assertNotNull($templateRow, 'camada 2: o template `admin` recebe o escopo.');
        $this->assertSame(1, (int) $templateRow->can_view);
        $this->assertSame(1, (int) $templateRow->can_create);
        $this->assertSame(0, (int) $templateRow->can_delete, 'não existe DELETE de orçamento nesta fase.');

        $grant = DB::table('group_module_permissions')
            ->where('group_id', $manager->id)
            ->where('module_id', $scopeId)
            ->first();

        $this->assertNotNull($grant, 'camada 3: o gestor existente herda o escopo.');
        $this->assertSame(1, (int) $grant->can_view);
        $this->assertSame(1, (int) $grant->can_create);
        $this->assertSame(0, (int) $grant->can_delete);

        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'ORC-01'
                && $context['modules_created'] === 1
                && $context['modules_updated'] === 0
                && $context['modules_reactivated'] === 0
                && $context['template_rows'] === 1
                && $context['managers_granted'] === 1
        ));

        $this->runQuotes();

        $this->assertSame(
            1,
            DB::table('modules')->where('slug', 'commercial.quotes')->count(),
            'reaplicar ORC-01 não duplica o escopo.'
        );
        $this->assertSame($scopeId, (int) $this->moduleRow('commercial.quotes')->id);
        $this->assertSame(
            1,
            DB::table('group_module_permissions')->where('group_id', $manager->id)->where('module_id', $scopeId)->count(),
            'reaplicar ORC-01 não duplica a concessão.'
        );
        $this->assertSame(self::INITIAL_CATALOG_SIZE + 4, DB::table('modules')->count());
    }

    /**
     * T-PV-17 — **ORC-FIX-02**: `commercial.quotes` ganha rota própria e passa a
     * ser publicado por `GET /api/v1/me/modules`, **sem** tocar permissões,
     * hierarquia ou qualquer outro módulo.
     *
     * O `MenuService` publica nível 3 apenas com `route` não nula; por isso a
     * FIX-02 é uma migration de navegação (UPDATE de `route`). O caso também
     * prova idempotência e reversão segura (`down()` devolve `route = NULL`).
     */
    public function test_t_pv_17_publica_orcamentos_no_menu_sem_tocar_permissoes(): void
    {
        $this->ensureCatalog();
        $this->runNavigation();

        $company = $this->company('S11-FIX02');
        $manager = $this->group($company, 'Administrador', $this->adminTemplateId());
        $this->grantParent($manager);
        $this->isolateManagers($manager);

        // ORC-01 cria o escopo com rota nula — o estado de partida da FIX-02.
        $this->runQuotes();

        $scopeBefore = $this->moduleRow('commercial.quotes');
        $parentBefore = $this->moduleRow('commercial');
        $otherModulesBefore = DB::table('modules')->where('slug', '<>', 'commercial.quotes')->orderBy('id')->get()->toJson();
        $grantsBefore = DB::table('group_module_permissions')->orderBy('id')->get()->toJson();
        $templateBefore = DB::table('group_template_permissions')->orderBy('id')->get()->toJson();

        $this->assertNull($scopeBefore->route, 'ORC-01 nasce sem item de menu.');

        $spy = $this->spyLog();

        $this->runQuotesNavigation();

        $scope = $this->moduleRow('commercial.quotes');

        $this->assertSame('/orcamentos', $scope->route, 'a API publica Orçamentos com a rota da tela.');
        $this->assertSame((int) $scopeBefore->id, (int) $scope->id, 'a migration não recria o escopo.');
        $this->assertSame((int) $scopeBefore->parent_id, (int) $scope->parent_id, 'hierarquia preservada.');
        $this->assertSame((int) $scopeBefore->level, (int) $scope->level, 'nível preservado.');
        $this->assertSame((int) $scopeBefore->order, (int) $scope->order, 'ordem preservada.');
        $this->assertSame((int) $scopeBefore->is_active, (int) $scope->is_active, 'is_active não é reescrito.');
        $this->assertSame($scopeBefore->name, $scope->name, 'nome preservado.');

        $this->assertSame($otherModulesBefore, DB::table('modules')->where('slug', '<>', 'commercial.quotes')->orderBy('id')->get()->toJson(), 'nenhum outro módulo é alterado.');
        $this->assertSame($grantsBefore, DB::table('group_module_permissions')->orderBy('id')->get()->toJson(), 'nenhuma concessão muda de valor ou de dono.');
        $this->assertSame($templateBefore, DB::table('group_template_permissions')->orderBy('id')->get()->toJson(), 'nenhuma linha de template é tocada.');
        $this->assertSame((int) $parentBefore->order, (int) $this->moduleRow('commercial')->order);

        $spy->shouldHaveReceived('info')->with(self::LOG_EVENT, Mockery::on(
            fn (array $context): bool => $context['migration'] === 'ORC-FIX-02'
                && $context['route'] === '/orcamentos'
                && $context['modules_updated'] === 1
                && $context['modules_reactivated'] === 0
        ));

        // Idempotência: reaplicar não muda o estado nem duplica o escopo.
        $this->runQuotesNavigation();

        $this->assertSame('/orcamentos', $this->moduleRow('commercial.quotes')->route);
        $this->assertSame(1, DB::table('modules')->where('slug', 'commercial.quotes')->count());
        $this->assertSame($grantsBefore, DB::table('group_module_permissions')->orderBy('id')->get()->toJson());

        // O efeito observável no contrato: `GET /api/v1/me/modules` publica o
        // item no Comercial. `getUserMenu` é a mesma fonte da API, e a concessão
        // é a única que existe (a migration não criou nenhuma).
        app()->instance('company_id', (int) $company->id);

        $viewer = new User([
            'company_id' => $company->id,
            'group_id' => $manager->id,
            'role' => 'admin',
        ]);

        $menu = app(MenuService::class)->getUserMenu($viewer);
        $commercialMenu = collect($menu)->firstWhere('slug', 'commercial');
        $quoteItem = collect($commercialMenu['children'] ?? [])->firstWhere('slug', 'commercial.quotes');

        $this->assertNotNull($commercialMenu, 'o Comercial continua no menu do gestor.');
        $this->assertNotNull($quoteItem, 'Orçamentos é publicado como item de menu.');
        $this->assertSame('Orçamentos', $quoteItem['name']);
        $this->assertSame('/orcamentos', $quoteItem['route']);
        $this->assertSame([], $quoteItem['children'], 'item de nível 3 não fabrica submenu.');


        // Reversão segura: devolve a rota nula sem excluir linha alguma.
        $this->quotesNavigationMigration()->down();

        $this->assertNull($this->moduleRow('commercial.quotes')->route);
        $this->assertSame($grantsBefore, DB::table('group_module_permissions')->orderBy('id')->get()->toJson());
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

