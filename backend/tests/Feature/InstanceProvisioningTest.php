<?php

namespace Tests\Feature;

use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use App\Services\Audit\AuditLogService;
use App\Support\Provisioning\InstanceProvisioningReport;
use Database\Seeders\CoreAvailableServicesSeeder;
use Database\Seeders\CoreModuleSeeder;
use Database\Seeders\CoreProvisionSeeder;
use Database\Seeders\GroupTemplateSeeder;
use Database\Seeders\PlanSeeder;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\VerifiesCompanyIsolation;
use Tests\TestCase;
use Throwable;

/**
 * G-2 — provisionamento **institucional** da instância (ERR-01 `DG-01`,
 * `gpros:provision-instance`).
 *
 * O comando é o degrau 2 da receita de instalação
 * (`migrate --force` → `gpros:provision-instance --force` →
 * `gpros:create-superadmin --email=… --force`) e precisa ser seguro em banco
 * recém-migrado, seguro na segunda execução e incapaz de tocar dado de tenant.
 *
 * Cada caso **executa o comando real** (`Artisan::call`) dentro da transação do
 * teste (`DatabaseTransactions`, convenção do projeto) e mede o efeito no banco.
 * As expectativas numéricas vêm do contrato, não do código sob teste:
 *
 * - 22 slugs de catálogo (9 módulos + 13 funcionalidades) — `C-05`;
 * - 18 slugs concedidos ao template administrativo (20 permissionáveis menos os
 *   2 exclusivos do Cpainel que existem no catálogo) — `DG-05`;
 * - 2 planos e 2 templates de perfil;
 * - `audit_log` com **uma** linha de `origin = 'system'` por execução real
 *   (`DG-09`).
 *
 * Cobertura: `T-PI-01`…`T-PI-09`, `T-PI-04b`, `T-NI-02`, `T-NI-03` e os
 * controles negativos `NC-1` (nada é reativado), `NC-2` (concessão revogada não
 * ressuscita, nem pelo `provision-core`), `NC-3` (`--dry-run` não escreve),
 * `NC-5`/`NC-6` (nenhuma escrita em tenant, nenhuma concessão nova a empresa
 * instalada) e `NC-7` (`--prune`/`--revive-revoked` não existem).
 */
class InstanceProvisioningTest extends TestCase
{
    use DatabaseTransactions;
    use VerifiesCompanyIsolation;

    private const COMMAND = 'gpros:provision-instance';

    private const CORE_COMMAND = 'gpros:provision-core';

    /** Contagens que **nunca** podem mudar em uma execução de catálogo (`I-4`). */
    private const TENANT_KEYS = ['companies', 'users', 'groups', 'grants_live', 'grants_revoked'];

    /** Sufixo usado para simular ausência de catálogo sem violar FKs. */
    private const PRE_G2_SUFFIX = '-pre-g2';

    // ----------------------------------------------------------------- helpers

    /** @param array<string, mixed> $options */
    private function provision(array $options = []): int
    {
        return Artisan::call(self::COMMAND, $options);
    }

    private function coreProvision(string $credentialsFile): int
    {
        return Artisan::call(self::CORE_COMMAND, ['--credentials-file' => $credentialsFile]);
    }

    /**
     * Retrato **independente** do banco: o teste não reutiliza o `snapshot()` do
     * provisioner para provar que ele não escreveu nada.
     *
     * @return array<string, int>
     */
    private function snapshot(): array
    {
        return [
            'plans' => DB::table('plans')->count(),
            'modules' => DB::table('modules')->count(),
            'templates' => DB::table('group_templates')->count(),
            'template_permissions' => DB::table('group_template_permissions')->count(),
            'services' => DB::table('available_services')->count(),
            'companies' => DB::table('companies')->count(),
            'users' => DB::table('users')->count(),
            'groups' => DB::table('groups')->count(),
            'grants_live' => DB::table('group_module_permissions')->whereNull('deleted_at')->count(),
            'grants_revoked' => DB::table('group_module_permissions')->whereNotNull('deleted_at')->count(),
            'audit_total' => DB::table('audit_log')->count(),
            'audit_system' => DB::table('audit_log')->where('origin', AuditLogService::ORIGIN_SYSTEM)->count(),
        ];
    }

    /**
     * Reproduz `migrate` **sem** provisionamento (o degrau anterior ao `G-2`)
     * dentro da transação do teste.
     *
     * Concessões de grupo caem antes dos módulos apenas por causa da FK
     * (`RESTRICT`). Templates e planos são **renomeados**, não apagados, porque
     * `groups.group_template_id` e `companies.plan_id` são FKs — e preservar as
     * empresas é justamente a base do `I-4`.
     */
    private function clearCatalog(): void
    {
        DB::table('group_module_permissions')->delete();
        DB::table('group_template_permissions')->delete();
        DB::table('modules')->delete();

        // `company_module_settings.service_id` é `cascadeOnDelete`: as linhas de
        // tenant caem por consequência, mas nenhuma contagem de tenant usada nas
        // asserções depende delas.
        DB::table('available_services')->delete();

        DB::table('group_templates')->update(['slug' => DB::raw("CONCAT(slug, '" . self::PRE_G2_SUFFIX . "')")]);
        DB::table('plans')->update(['slug' => DB::raw("CONCAT(slug, '" . self::PRE_G2_SUFFIX . "')")]);
    }

    /**
     * Slugs que o template administrativo **tem** de conceder — do contrato para
     * o catálogo, sem passar pelo provisioner.
     *
     * @return array<int, string>
     */
    private function requiredTemplatePermissionSlugs(): array
    {
        return array_values(array_diff(
            CoreModuleSeeder::permissionableSlugs(),
            CoreProvisionSeeder::CPANEL_SLUGS
        ));
    }

    /**
     * Slugs efetivamente concedidos ao template `admin` no banco.
     *
     * @return array<int, string>
     */
    private function adminTemplateGrantedSlugs(): array
    {
        $templateId = DB::table('group_templates')->where('slug', 'admin')->value('id');

        if ($templateId === null) {
            return [];
        }

        return DB::table('group_template_permissions')
            ->join('modules', 'modules.id', '=', 'group_template_permissions.module_id')
            ->where('group_template_permissions.group_template_id', $templateId)
            ->pluck('modules.slug')
            ->map('strval')
            ->all();
    }

    /**
     * Fixture de tenant: empresa + perfil + uma concessão de módulo (viva ou
     * revogada). A empresa é criada pelo helper de isolamento (plano válido).
     *
     * @return array{0: Group, 1: Module, 2: GroupModulePermission}
     */
    private function tenantWithGrant(string $slug, bool $revoked = false): array
    {
        $company = $this->createIsolationCompany('G2 ' . $slug);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Perfil G2 ' . uniqid(),
            'is_active' => true,
        ]);

        $module = Module::query()->where('slug', $slug)->firstOrFail();

        $grant = GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $module->id,
            'can_view' => true,
            'can_create' => false,
            'can_update' => false,
            'can_delete' => false,
        ]);

        if ($revoked) {
            $grant->delete();
        }

        return [$group, $module, $grant];
    }

    // ------------------------------------------------------------------ T-PI-01

    /**
     * `T-PI-01` — banco migrado **sem** provisionamento anterior recebe o
     * catálogo completo, e nada de tenant é criado.
     */
    public function test_t_pi_01_provisions_the_whole_catalog_on_a_database_without_catalog(): void
    {
        $this->clearCatalog();

        $before = $this->snapshot();

        $this->assertSame(0, $this->provision(), 'O provisionamento deve concluir em base sem catálogo.');
        $this->assertStringContainsString('Provisionamento de instância concluído', Artisan::output());

        $catalogSlugs = CoreModuleSeeder::moduleSlugs();
        $this->assertCount(22, $catalogSlugs, 'Catálogo do núcleo: 9 módulos + 13 funcionalidades (C-05).');

        $this->assertEqualsCanonicalizing(
            $catalogSlugs,
            DB::table('modules')->whereIn('slug', $catalogSlugs)->pluck('slug')->all(),
            'Todos os slugs do catálogo devem existir depois da execução.'
        );

        foreach (PlanSeeder::catalog() as $plan) {
            $this->assertDatabaseHas('plans', ['slug' => $plan['slug']]);
        }

        foreach (GroupTemplateSeeder::catalog() as $template) {
            $this->assertDatabaseHas('group_templates', ['slug' => $template['slug'], 'is_active' => true]);
        }

        $this->assertEqualsCanonicalizing(
            array_map('strval', array_column(CoreAvailableServicesSeeder::catalog(), 'slug')),
            DB::table('available_services')->whereIn(
                'slug',
                array_map('strval', array_column(CoreAvailableServicesSeeder::catalog(), 'slug'))
            )->pluck('slug')->map('strval')->all(),
            'Os serviços disponíveis do catálogo devem ser recriados.'
        );

        $required = $this->requiredTemplatePermissionSlugs();
        $this->assertCount(
            18,
            $required,
            'Template administrativo: 20 slugs permissionáveis menos os 2 exclusivos do Cpainel presentes no catálogo.'
        );

        $granted = $this->adminTemplateGrantedSlugs();
        $this->assertEqualsCanonicalizing($required, $granted);

        $this->assertEmpty(
            array_intersect($granted, CoreProvisionSeeder::CPANEL_SLUGS),
            'O Cpainel é exclusivo do superadmin e nunca é concedido por template de perfil.'
        );

        $after = $this->snapshot();

        $this->assertSame(0, $after['grants_live'], 'Catálogo não concede nada a tenant (I-4).');
        $this->assertSame(0, $after['grants_revoked'], 'Catálogo não cria concessão revogada (I-3).');
        $this->assertSame($before['companies'], $after['companies'], 'Nenhuma empresa pode ser criada.');
        $this->assertSame($before['users'], $after['users'], 'Nenhum usuário pode ser criado.');
        $this->assertSame($before['groups'], $after['groups'], 'Nenhum grupo pode ser criado.');
        $this->assertSame(
            $before['audit_system'] + 1,
            $after['audit_system'],
            'Uma linha de auditoria por execução (DG-09).'
        );
    }

    // ------------------------------------------------------------------ T-PI-02

    /**
     * `T-PI-02` — idempotência: a segunda execução cria zero registro, preserva
     * o catálogo e grava a sua própria linha de auditoria.
     */
    public function test_t_pi_02_second_execution_creates_nothing_and_preserves_the_catalog(): void
    {
        $before = $this->snapshot();

        $this->assertSame(0, $this->provision(), 'Primeira execução deve concluir.');
        $this->assertSame(0, $this->provision(), 'Segunda execução deve concluir.');

        $this->assertStringContainsString(
            'concluído: 0 registro(s) criado(s)',
            Artisan::output(),
            'A segunda execução não pode criar registro nenhum.'
        );

        $after = $this->snapshot();

        foreach (['plans', 'modules', 'templates', 'template_permissions', 'services'] as $key) {
            $this->assertSame($before[$key], $after[$key], sprintf('A camada "%s" deve ficar idêntica.', $key));
        }

        $this->assertSame($before['audit_system'] + 2, $after['audit_system'], 'Uma linha por execução real.');
    }

    // ------------------------------------------------------------------ T-PI-03

    /**
     * `T-PI-03` / `NC-1` — `is_active = 0` em plano, módulo e template é
     * **preservado**: provisionar não reativa nada (`I-2`).
     */
    public function test_t_pi_03_never_reactivates_inactive_plan_module_or_template(): void
    {
        $this->assertSame(0, $this->provision(), 'O catálogo deve estar completo antes do controle negativo.');

        $granted = $this->adminTemplateGrantedSlugs();
        $slug = $granted[0] ?? null;

        $this->assertNotNull($slug, 'fixture: o template administrativo precisa ter ao menos uma permissão.');

        DB::table('modules')->where('slug', $slug)->update(['is_active' => false]);
        DB::table('group_templates')->where('slug', 'colaborador')->update(['is_active' => false]);
        DB::table('plans')->where('slug', 'essencial')->update(['is_active' => false]);

        $this->assertSame(0, $this->provision(), 'A execução deve concluir com registros inativos.');

        $this->assertFalse(
            (bool) DB::table('modules')->where('slug', $slug)->value('is_active'),
            'Módulo inativo não pode ser reativado pelo provisionamento.'
        );
        $this->assertFalse(
            (bool) DB::table('group_templates')->where('slug', 'colaborador')->value('is_active'),
            'Template inativo não pode ser reativado pelo provisionamento.'
        );
        $this->assertFalse(
            (bool) DB::table('plans')->where('slug', 'essencial')->value('is_active'),
            'Plano inativo não pode ser reativado pelo provisionamento.'
        );
    }

    // ------------------------------------------------------------------ T-PI-04

    /**
     * `T-PI-04` / `NC-2` — concessão revogada de tenant continua revogada: o
     * provisionamento de catálogo não ressuscita `deleted_at` (`I-3`).
     */
    public function test_t_pi_04_never_revives_a_revoked_tenant_grant(): void
    {
        [$group, $module, $grant] = $this->tenantWithGrant('dashboard', revoked: true);

        $before = $this->snapshot();

        $this->assertSame(0, $this->provision(), 'A execução deve concluir com concessão revogada na base.');

        $this->assertSoftDeleted('group_module_permissions', ['id' => $grant->id]);

        $after = $this->snapshot();

        $this->assertSame($before['grants_live'], $after['grants_live'], 'Nenhuma concessão viva pode ser criada em tenant.');
        $this->assertSame($before['grants_revoked'], $after['grants_revoked'], 'Nenhuma concessão revogada pode desaparecer.');
        $this->assertSame(
            0,
            DB::table('group_module_permissions')->where('group_id', $group->id)->whereNull('deleted_at')->count(),
            'O grupo do tenant não pode receber concessão do provisionamento.'
        );
        $this->assertSame(
            (int) $module->id,
            (int) DB::table('group_module_permissions')->where('id', $grant->id)->value('module_id')
        );
    }

    // ------------------------------------------------------------------ T-PI-05

    /**
     * `T-PI-05` — `I-1`: nada existente é reescrito. Dado de negócio de tenant
     * (empresa) e dado de catálogo (nome/ordem do módulo) permanecem intactos.
     */
    public function test_t_pi_05_never_overwrites_existing_values(): void
    {
        $company = $this->createIsolationCompany('I-1');
        $company->update(['name' => 'Empresa com ajuste de operação', 'status' => 'suspended']);

        DB::table('modules')->where('slug', 'dashboard')->update([
            'name' => 'Dashboard ajustado na operação',
            'order' => 99,
        ]);

        $this->assertSame(0, $this->provision(), 'A execução deve concluir com valores ajustados.');

        $company->refresh();

        $this->assertSame('Empresa com ajuste de operação', $company->name, 'Nome da empresa não pode ser reescrito.');
        $this->assertSame('suspended', $company->status, 'Situação da empresa não pode ser reescrita.');
        $this->assertSame($this->planId('basic'), (int) $company->plan_id, 'Plano da empresa não pode ser reescrito.');

        $module = DB::table('modules')->where('slug', 'dashboard')->first();

        $this->assertNotNull($module, 'Módulo existente deve continuar existindo.');
        $this->assertSame('Dashboard ajustado na operação', $module->name, 'Nome do módulo não pode ser reescrito.');
        $this->assertSame(99, (int) $module->order, 'Ordem do módulo não pode ser reescrita.');
    }

    // ------------------------------------------------------------------ T-PI-06

    /**
     * `T-PI-06` — `--dry-run` mostra o que falta e **não escreve nada**, nem
     * catálogo, nem auditoria (`I-6`). Controle local `NC-9`.
     */
    public function test_t_pi_06_dry_run_reports_the_diff_and_writes_nothing(): void
    {
        // Cria pendência real: o slug sai do catálogo (a linha e as concessões
        // continuam existindo por id, logo nenhuma FK é violada).
        DB::table('modules')->where('slug', 'productive.resources')->update([
            'slug' => 'productive.resources' . self::PRE_G2_SUFFIX,
        ]);

        $before = $this->snapshot();

        $this->assertSame(0, $this->provision(['--dry-run' => true]), 'A simulação deve concluir.');

        $output = Artisan::output();

        $this->assertStringContainsString('Simulação', $output);
        $this->assertStringContainsString('productive.resources', $output, 'A simulação deve listar o slug ausente.');

        $this->assertSame($before, $this->snapshot(), 'A simulação não pode escrever nada, inclusive auditoria.');

        // A execução real a partir do mesmo estado cria o que faltava — prova que
        // o diff da simulação era real, e não um relatório vazio.
        $this->assertSame(0, $this->provision(), 'A execução real deve concluir.');

        $this->assertDatabaseHas('modules', ['slug' => 'productive.resources']);
        $this->assertSame($before['modules'] + 1, $this->snapshot()['modules']);
    }

    // ------------------------------------------------------------------ T-PI-07

    /**
     * `T-PI-07` / `NC-7` — não existe opção destrutiva: `--prune` e
     * `--revive-revoked` são recusados e não escrevem nada.
     */
    public function test_t_pi_07_destructive_options_are_not_supported(): void
    {
        foreach (['--prune', '--revive-revoked'] as $option) {
            $before = $this->snapshot();

            $exit = null;

            try {
                $exit = Artisan::call(self::COMMAND, [$option => true]);
            } catch (Throwable $exception) {
                $this->assertStringContainsString($option, $exception->getMessage());
            }

            if ($exit !== null) {
                $this->assertNotSame(0, $exit, sprintf('A opção %s não pode ser aceita.', $option));
            }

            $this->assertSame($before, $this->snapshot(), sprintf('A opção %s não pode escrever nada.', $option));
        }
    }

    // ------------------------------------------------------------------ T-PI-08

    /**
     * `T-PI-08` / `NC-6` — módulo novo entra no catálogo e **não** é concedido a
     * empresa já instalada: entregar módulo a tenant é ato de operação (G-4).
     */
    public function test_t_pi_08_new_catalog_module_is_not_granted_to_existing_tenant(): void
    {
        [$group] = $this->tenantWithGrant('dashboard');

        $oldId = (int) DB::table('modules')->where('slug', 'productive.resources')->value('id');

        $this->assertGreaterThan(0, $oldId, 'fixture: o módulo deve existir no catálogo do banco de testes.');

        DB::table('modules')->where('id', $oldId)->update(['slug' => 'productive.resources' . self::PRE_G2_SUFFIX]);

        $before = $this->snapshot();

        $this->assertSame(0, $this->provision(), 'A execução deve concluir com módulo recriado.');

        $newId = (int) DB::table('modules')->where('slug', 'productive.resources')->value('id');

        $this->assertNotSame($oldId, $newId, 'O módulo ausente deve ser recriado com um novo identificador.');

        $this->assertDatabaseMissing('group_module_permissions', [
            'group_id' => $group->id,
            'module_id' => $newId,
        ]);

        $this->assertSame(
            1,
            DB::table('group_module_permissions')->where('group_id', $group->id)->count(),
            'O tenant não pode receber concessão nova.'
        );

        $this->assertTrue(
            DB::table('group_template_permissions')->where('module_id', $newId)->exists(),
            'O catálogo (template administrativo) deve receber a permissão do módulo novo.'
        );

        $after = $this->snapshot();

        $this->assertSame($before['grants_live'], $after['grants_live'], 'Nenhuma concessão viva de tenant pode ser criada.');
        $this->assertSame($before['grants_revoked'], $after['grants_revoked'], 'Nenhuma concessão revogada pode ser criada.');
        $this->assertSame($before['groups'], $after['groups'], 'Nenhum grupo pode ser criado.');
    }

    // ------------------------------------------------------------------ T-PI-09

    /**
     * `T-PI-09` — cada execução real grava **uma** linha em `audit_log` com
     * `origin = 'system'` e **somente contadores** no `after_json` (`DG-09`).
     */
    public function test_t_pi_09_each_execution_writes_one_system_audit_row_with_counters_only(): void
    {
        // Normaliza o catálogo: este caso mede a execução seguinte, que não pode
        // criar nada (a base de testes já chega provisionada).
        $this->assertSame(0, $this->provision());

        $before = $this->snapshot();

        $this->assertSame(0, $this->provision());

        $after = $this->snapshot();

        $this->assertSame($before['audit_system'] + 1, $after['audit_system']);
        $this->assertSame($before['audit_total'] + 1, $after['audit_total'], 'Uma linha por execução — nem mais, nem menos.');

        $row = DB::table('audit_log')->where('action', 'provision.instance')->orderByDesc('id')->first();

        $this->assertNotNull($row, 'A execução deve gravar a linha de auditoria do provisionamento.');
        $this->assertSame(AuditLogService::ORIGIN_SYSTEM, (string) $row->origin);
        $this->assertSame('instance_catalog', (string) $row->entity);
        $this->assertNull($row->entity_id);
        $this->assertNull($row->company_id, 'Auditoria de instância não pertence a tenant.');
        $this->assertNull($row->tenant_cnpj, 'Auditoria de instância não carrega CNPJ de tenant.');
        $this->assertSame(0, (int) $row->user_id, 'Execução de console não tem usuário.');
        $this->assertNull($row->before_json, 'Provisionamento não tem estado anterior a comparar.');

        $payload = json_decode((string) $row->after_json, true, 512, JSON_THROW_ON_ERROR);

        $this->assertSame(app()->environment(), $payload['environment']);
        $this->assertSame(0, (int) $payload['created_total'], 'Base já provisionada: nada criado.');
        // O MySQL normaliza a ordem das chaves de um objeto JSON (comprimento e
        // depois ordem alfabética), então a comparação é por conjunto.
        $this->assertEqualsCanonicalizing(
            array_keys(InstanceProvisioningReport::LAYERS),
            array_keys($payload['layers']),
            'As cinco camadas do catálogo precisam aparecer no payload.'
        );
        $this->assertEqualsCanonicalizing(
            array_keys(InstanceProvisioningReport::TENANT_KEYS),
            array_keys($payload['tenants'])
        );

        foreach (self::TENANT_KEYS as $key) {
            $this->assertSame(
                (int) $payload['tenants'][$key]['before'],
                (int) $payload['tenants'][$key]['after'],
                sprintf('A contagem de tenant "%s" não pode mudar (I-4).', $key)
            );
        }

        $this->assertStringNotContainsString('@', (string) $row->after_json, 'Payload de auditoria não pode conter e-mail.');
    }

    // --------------------------------------------------------- T-PI-04b (core)

    /**
     * `T-PI-04b` / `NC-2` no caminho de **desenvolvimento** — a correção do
     * `CoreProvisionSeeder` também vale para `gpros:provision-core`: concessão
     * revogada na operação não volta na execução seguinte.
     */
    public function test_t_pi_04b_provision_core_does_not_revive_a_revoked_grant(): void
    {
        $credentials = (string) tempnam(sys_get_temp_dir(), 'gpros-g2-');

        try {
            $this->assertSame(0, $this->coreProvision($credentials), 'provision-core deve concluir para o fixture.');

            $grantId = (int) DB::table('group_module_permissions')->whereNull('deleted_at')->orderBy('id')->value('id');

            $this->assertGreaterThan(0, $grantId, 'fixture: provision-core deve criar concessões.');

            DB::table('group_module_permissions')->where('id', $grantId)->update(['deleted_at' => now()]);

            $this->assertSame(0, $this->coreProvision($credentials), 'A segunda execução deve concluir.');

            $this->assertNotNull(
                DB::table('group_module_permissions')->where('id', $grantId)->value('deleted_at'),
                'Concessão revogada não pode ser ressuscitada por provision-core.'
            );
        } finally {
            if (is_file($credentials)) {
                unlink($credentials);
            }
        }
    }

    // ------------------------------------------------------------------ T-NI-02

    /**
     * `T-NI-02` / `NC-3` — em produção (fora de `local`/`development`/`testing`)
     * a execução real exige `--force`; a simulação passa sem ele (`I-5`/`I-6`).
     */
    public function test_t_ni_02_production_requires_force_and_allows_dry_run_without_it(): void
    {
        $environment = (string) app()->environment();
        $before = $this->snapshot();

        try {
            $this->useEnvironment('production');

            $this->assertSame(
                1,
                $this->provision(),
                'Sem --force a execução real precisa ser recusada em produção.'
            );
            $this->assertStringContainsString('sem --force', Artisan::output());
            $this->assertSame($before, $this->snapshot(), 'O bloqueio não pode escrever nada.');

            $this->assertSame(
                0,
                $this->provision(['--dry-run' => true]),
                '--dry-run dispensa --force porque não escreve.'
            );
            $this->assertSame($before, $this->snapshot(), 'A simulação não escreve nem em produção.');

            $this->assertSame(
                0,
                $this->provision(['--force' => true]),
                '--force é a intenção explícita que libera a execução em produção.'
            );
            $this->assertSame(
                $before['audit_system'] + 1,
                $this->snapshot()['audit_system'],
                'A execução com --force grava a linha de auditoria.'
            );
        } finally {
            $this->useEnvironment($environment);
        }
    }

    // ------------------------------------------------------------------ T-NI-03

    /**
     * `T-NI-03` — o gate de `gpros:provision-core` **não** foi alterado: ele
     * continua bloqueado em produção e não grava arquivo de credenciais.
     */
    public function test_t_ni_03_provision_core_stays_blocked_in_production(): void
    {
        $credentials = (string) tempnam(sys_get_temp_dir(), 'gpros-g2-prod-');

        // O arquivo só pode existir se o comando gravar: o bloqueio não escreve.
        @unlink($credentials);

        $environment = (string) app()->environment();
        $before = $this->snapshot();

        try {
            $this->useEnvironment('production');

            $this->assertSame(
                1,
                $this->coreProvision($credentials),
                'gpros:provision-core continua restrito a local/development/testing.'
            );
            $this->assertStringContainsString('bloqueado', Artisan::output());
            $this->assertFileDoesNotExist($credentials, 'O bloqueio não pode gravar credenciais.');
        } finally {
            $this->useEnvironment($environment);

            if (is_file($credentials)) {
                unlink($credentials);
            }
        }

        $this->assertSame($before, $this->snapshot(), 'O bloqueio não pode escrever nada.');
    }

    // ------------------------------------------------------------------ T-PI-10

    /**
     * `T-PI-10` — ajuste feito na operação em permissão de template é
     * **preservado**: o provisionamento não reescreve flags nem apaga linhas.
     * Controle local `NC-8`.
     *
     * Guarda a correção do `GroupTemplateSeeder`, que antes apagava todas as
     * permissões do template e recriava com acesso total.
     */
    public function test_t_pi_10_preserves_operational_adjustments_in_template_permissions(): void
    {
        $this->assertSame(0, $this->provision());

        $adminId = (int) DB::table('group_templates')->where('slug', 'admin')->value('id');
        $customersId = (int) DB::table('modules')->where('slug', 'commercial.customers')->value('id');

        // Ajuste de operação: o perfil administrativo deixa de excluir clientes.
        DB::table('group_template_permissions')
            ->where('group_template_id', $adminId)
            ->where('module_id', $customersId)
            ->update(['can_delete' => false]);

        // Linha que não pertence ao catálogo do template `colaborador`
        // (`permissions = []`): a execução não pode apagá-la.
        $collaboratorId = (int) DB::table('group_templates')->where('slug', 'colaborador')->value('id');
        $settingsId = (int) DB::table('modules')->where('slug', 'settings.empresa')->value('id');

        DB::table('group_template_permissions')->insert([
            'group_template_id' => $collaboratorId,
            'module_id' => $settingsId,
            'can_view' => true,
            'can_create' => false,
            'can_update' => false,
            'can_delete' => false,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $before = $this->snapshot();

        $this->assertSame(0, $this->provision());

        $this->assertSame(
            $before['template_permissions'],
            $this->snapshot()['template_permissions'],
            'Nenhuma permissão de template pode ser criada ou apagada numa base já provisionada.'
        );

        $this->assertFalse(
            (bool) DB::table('group_template_permissions')
                ->where('group_template_id', $adminId)
                ->where('module_id', $customersId)
                ->value('can_delete'),
            'Ajuste de operação não pode ser sobrescrito pelo provisionamento.'
        );

        $this->assertDatabaseHas('group_template_permissions', [
            'group_template_id' => $collaboratorId,
            'module_id' => $settingsId,
        ]);
    }

    // --------------------------------------------------------------- ambiente

    /**
     * Troca o ambiente lido por `app()->environment()` e confirma a troca — o
     * gate dos dois comandos depende exclusivamente desse valor.
     */
    private function useEnvironment(string $environment): void
    {
        $this->app['env'] = $environment;

        $this->assertSame($environment, (string) app()->environment());
    }
}
