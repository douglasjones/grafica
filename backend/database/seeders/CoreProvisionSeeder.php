<?php

namespace Database\Seeders;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Cpanel\Models\Plan;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\GroupTemplate;
use App\Modules\Permissions\Models\Module;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

/**
 * SPEC M3.2 §3 / SPEC GRAF-SAN-EXEC-01 §2 — provisionamento MÍNIMO e idempotente
 * do núcleo SaaS.
 *
 * Cria exclusivamente o necessário para o núcleo operar: planos (reuso de
 * `PlanSeeder`), módulos estruturais (`CoreModuleSeeder`), catálogo de serviços
 * contratáveis (`CoreAvailableServicesSeeder`, hoje vazio), templates de perfil
 * (reuso de `GroupTemplateSeeder`), uma empresa de teste, um grupo
 * administrativo, um usuário administrador de teste e os
 * vínculos/permissões obrigatórios.
 *
 * Não cria nenhum domínio de negócio além do cadastro de clientes do Núcleo
 * Comercial (SPEC GRAF-COM-01): os módulos Contratos/Financeiro/Analytics e a
 * parametrização operacional continuam removidos do produto na
 * SPEC GRAF-SAN-EXEC-01. Também não reutiliza as credenciais fixas do legado
 * (`admin@teste.com.br` / `123456`): a senha é recebida pelo comando
 * `gpros:provision-core`, gerada com aleatoriedade criptográfica e gravada fora
 * do repositório.
 *
 * Idempotente e **insert-only** no catálogo estrutural: todo registro é
 * resolvido por chave natural (slug, CNPJ, e-mail, grupo+módulo, empresa+serviço,
 * usuário+empresa). Rodar duas vezes não duplica e não apaga dados; concessão
 * revogada **não** é ressuscitada (ERR-01 §`C-07` / `DG-03(b)`).
 */
class CoreProvisionSeeder extends Seeder
{
    /** Módulos exclusivos do Cpainel: nunca concedidos ao grupo administrativo. */
    public const CPANEL_SLUGS = ['cpanel', 'manage-companies', 'global-settings'];

    private string $companyName;

    private string $companyCnpj;

    private string $planSlug;

    private string $adminName;

    private string $adminEmail;

    private ?string $adminPassword;

    private string $adminRole;

    private string $groupName;

    private string $groupTemplateSlug;

    /**
     * @param  array<string, mixed>  $config
     */
    public function __construct(array $config = [])
    {
        $this->companyName = (string) ($config['company_name'] ?? 'GPROS Gráfica (Teste)');
        $this->companyCnpj = (string) ($config['company_cnpj'] ?? '11222333000181');
        $this->planSlug = (string) ($config['plan_slug'] ?? 'essencial');
        $this->adminName = (string) ($config['admin_name'] ?? 'Administrador de Teste');
        $this->adminEmail = (string) ($config['admin_email'] ?? 'admin@gpros-grafica.test');
        $this->adminPassword = isset($config['admin_password']) ? (string) $config['admin_password'] : null;
        $this->adminRole = (string) ($config['admin_role'] ?? 'admin');
        $this->groupName = (string) ($config['group_name'] ?? 'Administrador');
        $this->groupTemplateSlug = (string) ($config['group_template_slug'] ?? 'admin');
    }

    public function run(): void
    {
        // 1) Configuração do núcleo — cadeia única do catálogo institucional.
        //
        // G-2 / ERR-01 `DG-01`: `CoreProvisionSeeder` (desenvolvimento) e
        // `gpros:provision-instance` (instância institucional) compartilham
        // `InstanceCatalogSeeder` — mesmas camadas, mesma ordem, mesma semântica
        // insert-only. Não reintroduza chamadas diretas aos seeders de catálogo
        // aqui: a cadeia é única para que as invariantes `I-1`…`I-3` valham nos
        // dois caminhos.
        $this->call(InstanceCatalogSeeder::class);

        $company = $this->provisionCompany();
        $group = $this->provisionGroup($company);
        $user = $this->provisionUser($company, $group);

        $this->provisionUserCompanyAccess($user, $company);
        $this->provisionCompanyServices($company);
        $this->provisionGroupPermissions($company, $group);
    }

    private function provisionCompany(): Company
    {
        $plan = Plan::query()->where('slug', $this->planSlug)->first();

        if (!$plan) {
            throw new RuntimeException(sprintf('Plano "%s" indisponível após o PlanSeeder.', $this->planSlug));
        }

        $attributes = [
            'name' => $this->companyName,
            'cnpj' => $this->companyCnpj,
            'plan_id' => $plan->id,
            'status' => 'active',
        ];

        $company = Company::withTrashed()->where('cnpj', $this->companyCnpj)->first();

        if ($company) {
            $company->fill($attributes)->save();

            if ($company->trashed()) {
                $company->restore();
            }

            return $company;
        }

        return Company::create($attributes + ['settings' => []]);
    }

    private function provisionGroup(Company $company): Group
    {
        $template = GroupTemplate::query()->where('slug', $this->groupTemplateSlug)->first();

        $attributes = [
            'company_id' => $company->id,
            'group_template_id' => $template?->id,
            'name' => $this->groupName,
            'description' => 'Grupo administrativo provisionado para o ambiente de desenvolvimento.',
            'is_active' => true,
        ];

        $group = Group::withTrashed()
            ->where('company_id', $company->id)
            ->where('name', $this->groupName)
            ->first();

        if ($group) {
            $group->fill($attributes)->save();

            if ($group->trashed()) {
                $group->restore();
            }

            return $group;
        }

        return Group::create($attributes);
    }

    private function provisionUser(Company $company, Group $group): User
    {
        $user = User::query()->where('email', $this->adminEmail)->first();

        if ($user) {
            $user->fill([
                'company_id' => $company->id,
                'group_id' => $group->id,
                'name' => $this->adminName,
                'role' => $this->adminRole,
                'status' => 'active',
                'must_change_password' => false,
            ]);

            // Sem senha informada a senha atual é preservada (idempotência).
            if ($this->adminPassword !== null) {
                $user->password = Hash::make($this->adminPassword);
            }

            $user->save();

            return $user;
        }

        if ($this->adminPassword === null) {
            throw new RuntimeException('Senha obrigatória para criar o usuário administrador de teste.');
        }

        return User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => $this->adminName,
            'email' => $this->adminEmail,
            'password' => Hash::make($this->adminPassword),
            'role' => $this->adminRole,
            'status' => 'active',
            'must_change_password' => false,
        ]);
    }

    private function provisionUserCompanyAccess(User $user, Company $company): void
    {
        UserCompanyAccess::query()->updateOrCreate(
            ['user_id' => $user->id, 'company_id' => $company->id],
            [
                'role' => $this->adminRole,
                'is_active' => true,
                'is_default' => true,
            ]
        );

        UserCompanyAccess::query()
            ->where('user_id', $user->id)
            ->where('company_id', '!=', $company->id)
            ->update(['is_default' => false, 'updated_at' => now()]);
    }

    private function provisionCompanyServices(Company $company): void
    {
        $serviceIds = DB::table('available_services')->where('is_active', true)->pluck('id');

        foreach ($serviceIds as $serviceId) {
            DB::table('company_module_settings')->updateOrInsert(
                ['company_id' => $company->id, 'service_id' => $serviceId],
                ['is_enabled' => true, 'created_at' => now(), 'updated_at' => now()]
            );
        }
    }

    private function provisionGroupPermissions(Company $company, Group $group): void
    {
        // O Cpainel é exclusivo do papel superadmin (regra do GroupModulePermissionSeeder legado).
        $cpanelModuleIds = Module::query()->whereIn('slug', self::CPANEL_SLUGS)->pluck('id');

        if ($cpanelModuleIds->isNotEmpty()) {
            GroupModulePermission::query()
                ->where('group_id', $group->id)
                ->whereIn('module_id', $cpanelModuleIds)
                ->forceDelete();
        }

        $modules = Module::query()
            ->where('is_active', true)
            ->where('is_permissionable', true)
            ->whereNotIn('slug', self::CPANEL_SLUGS)
            ->get();

        foreach ($modules as $module) {
            // ERR-01 §C-07 / `DG-03(b)` / `I-3`: provisionamento **nunca**
            // ressuscita concessão revogada nem reescreve concessão existente.
            // A consulta inclui as linhas *trashed* de propósito: a chave única
            // `uq_group_module_permissions_group_module` é (grupo, módulo) — sem
            // esse filtro, a inserção de um par revogado colidiria com a linha
            // revogada. Antes desta correção o caminho era
            // `withTrashed()->updateOrCreate(['deleted_at' => null])`, que
            // revertia toda revogação feita em Perfis/API.
            $existing = GroupModulePermission::withTrashed()
                ->where('group_id', $group->id)
                ->where('module_id', $module->id)
                ->first();

            if ($existing !== null) {
                continue;
            }

            GroupModulePermission::create([
                'company_id' => $company->id,
                'group_id' => $group->id,
                'module_id' => $module->id,
                'can_view' => true,
                'can_create' => true,
                'can_update' => true,
                'can_delete' => true,
            ]);
        }
    }
}
