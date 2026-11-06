<?php

/**
 * GPROS Grafica — FIXTURES do ambiente descartável GRAF-COM-B1-F3-SC-R15.
 *
 * Arquivo TEMPORÁRIO, fora do repositório (/tmp/gpros-r15, montado como /r15:ro
 * no container). Não é código de produto, não é seeder versionado e é removido
 * no encerramento da R15.
 *
 * Cria apenas o que a homologação integrada precisa e que o provisionamento
 * oficial (gpros:provision-core) não cobre:
 *   - Empresa B (segundo tenant), com grupo administrativo, usuário admin e
 *     permissões — necessário ao cenário de isolamento multiempresa (R15-08).
 *   - Usuário limitado da empresa A — necessário para provar o efeito real de
 *     uma permissão revogada/concedida (R15-05/R15-06); o perfil atribuído a
 *     ele é o criado PELA TELA durante a execução.
 *
 * Idempotente: resolve tudo por chave natural (CNPJ, e-mail, empresa+nome).
 * A senha vem do ambiente (R15_PASSWORD), nunca de literal no arquivo.
 */

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Cpanel\Models\Plan;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\GroupTemplate;
use App\Modules\Permissions\Models\Module;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\Hash;

require '/var/www/html/vendor/autoload.php';

/** @var \Illuminate\Foundation\Application $app */
$app = require '/var/www/html/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

$password = (string) (getenv('R15_PASSWORD') ?: '');

if (mb_strlen($password) < 12) {
    fwrite(STDERR, "R15_PASSWORD ausente ou curta (minimo 12).\n");
    exit(2);
}

const CPANEL_SLUGS = ['cpanel', 'manage-companies', 'global-settings'];

/**
 * @param  array<string, mixed>  $attributes
 */
function resolveCompany(string $cnpj, array $attributes): Company
{
    $company = Company::withTrashed()->where('cnpj', $cnpj)->first();

    if ($company) {
        $company->fill($attributes)->save();

        if ($company->trashed()) {
            $company->restore();
        }

        return $company;
    }

    return Company::create($attributes + ['settings' => []]);
}

function resolveGroup(Company $company, string $name, string $description): Group
{
    $attributes = [
        'company_id' => $company->id,
        'group_template_id' => GroupTemplate::query()->where('slug', 'admin')->value('id'),
        'name' => $name,
        'description' => $description,
        'is_active' => true,
    ];

    $group = Group::withTrashed()
        ->where('company_id', $company->id)
        ->where('name', $name)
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

function grantAllPermissionableModules(Company $company, Group $group): int
{
    $modules = Module::query()
        ->where('is_active', true)
        ->where('is_permissionable', true)
        ->whereNotIn('slug', CPANEL_SLUGS)
        ->get();

    foreach ($modules as $module) {
        GroupModulePermission::withTrashed()->updateOrCreate(
            ['group_id' => $group->id, 'module_id' => $module->id],
            [
                'company_id' => $company->id,
                'can_view' => true,
                'can_create' => true,
                'can_update' => true,
                'can_delete' => true,
                'deleted_at' => null,
            ]
        );
    }

    return $modules->count();
}

function resolveUser(
    Company $company,
    Group $group,
    string $name,
    string $email,
    string $password,
    string $role = 'admin'
): User {
    $attributes = [
        'company_id' => $company->id,
        'group_id' => $group->id,
        'name' => $name,
        'role' => $role,
        'status' => 'active',
        'must_change_password' => false,
    ];

    $user = User::query()->where('email', $email)->first();

    if ($user) {
        $user->fill($attributes);
        $user->password = Hash::make($password);
        $user->save();

        return $user;
    }

    return User::create($attributes + [
        'email' => $email,
        'password' => Hash::make($password),
    ]);
}

function resolveAccess(User $user, Company $company, string $role = 'admin'): void
{
    UserCompanyAccess::query()->updateOrCreate(
        ['user_id' => $user->id, 'company_id' => $company->id],
        ['role' => $role, 'is_active' => true, 'is_default' => true]
    );

    UserCompanyAccess::query()
        ->where('user_id', $user->id)
        ->where('company_id', '!=', $company->id)
        ->update(['is_default' => false, 'updated_at' => now()]);
}

// ---------------------------------------------------------------------------
// Empresa A — a provisionada por `gpros:provision-core` (não é criada aqui).
// ---------------------------------------------------------------------------
$companyA = Company::query()->where('cnpj', '11222333000181')->firstOrFail();
$groupA = Group::query()
    ->where('company_id', $companyA->id)
    ->where('name', 'Administrador')
    ->firstOrFail();

// ---------------------------------------------------------------------------
// Empresa B — segundo tenant, para o cenário de isolamento (R15-08).
// CNPJ 11.444.777/0001-61 (dígitos verificadores válidos).
// ---------------------------------------------------------------------------
$plan = Plan::query()->where('slug', 'essencial')->firstOrFail();

$companyB = resolveCompany('11444777000161', [
    'name' => 'GPROS Grafica R15 Empresa B',
    'cnpj' => '11444777000161',
    'plan_id' => $plan->id,
    'status' => 'active',
]);

$groupB = resolveGroup($companyB, 'Administrador', 'Grupo administrativo do tenant B da R15.');
$permissionsB = grantAllPermissionableModules($companyB, $groupB);
$adminB = resolveUser($companyB, $groupB, 'Administrador R15 B', 'r15.admin.b@gpros-grafica.test', $password);
resolveAccess($adminB, $companyB);

// ---------------------------------------------------------------------------
// Usuário limitado da empresa A — recebe, durante a execução, o perfil criado
// pela tela (R15-05/R15-06). Nasce no grupo Administrador para que login e
// troca de perfil sejam provados no mesmo ator.
// ---------------------------------------------------------------------------
$limitedA = resolveUser($companyA, $groupA, 'Usuario Limitado R15 A', 'r15.limitado.a@gpros-grafica.test', $password, 'user');
resolveAccess($limitedA, $companyA, 'user');

echo json_encode([
    'company_a' => ['id' => $companyA->id, 'name' => $companyA->name, 'cnpj' => $companyA->cnpj],
    'company_b' => [
        'id' => $companyB->id,
        'name' => $companyB->name,
        'cnpj' => $companyB->cnpj,
        'group_id' => $groupB->id,
        'permissions' => $permissionsB,
        'admin_user_id' => $adminB->id,
        'admin_email' => $adminB->email,
    ],
    'limited_user_a' => [
        'id' => $limitedA->id,
        'email' => $limitedA->email,
        'group_id' => $limitedA->group_id,
    ],
    'modules_permissionable' => Module::query()->where('is_active', true)->where('is_permissionable', true)->count(),
], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), PHP_EOL;
