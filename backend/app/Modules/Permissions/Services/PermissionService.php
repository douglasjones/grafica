<?php

namespace App\Modules\Permissions\Services;

use App\Modules\Auth\Models\User;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\GroupTemplate;
use App\Modules\Permissions\Models\Module;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class PermissionService
{
    private const INTERNAL_GROUP_NAMES = [
        'superadmin',
        'master gpros',
        'gpros master',
        'usuario master gpros',
        'usuário master gpros',
    ];

    public function listGroups(int $companyId): Collection
    {
        return Group::forCompany($companyId)
            ->where('is_active', true)
            ->whereNotIn('name', self::INTERNAL_GROUP_NAMES)
            ->with('template:id,name,slug')
            ->withCount('users')
            ->orderBy('name')
            ->get();
    }

    public function getGroup(int $companyId, int $id): Group
    {
        return $this->findGroup($companyId, $id)
            ->load('template:id,name,slug');
    }

    public function createGroup(int $companyId, array $data, ?int $userId): Group
    {
        return Group::create([
            'company_id' => $companyId,
            'group_template_id' => $data['group_template_id'] ?? null,
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'is_active' => $data['is_active'] ?? true,
            'created_by' => $userId,
            'updated_by' => $userId,
        ]);
    }

    public function updateGroup(int $companyId, int $id, array $data, ?int $userId): Group
    {
        $group = $this->findGroup($companyId, $id);
        $this->guardAdministratorGroup($group);
        $group->fill([
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'is_active' => $data['is_active'] ?? $group->is_active,
            'updated_by' => $userId,
        ])->save();

        return $group;
    }

    public function deleteGroup(int $companyId, int $id): void
    {
        $group = $this->findGroup($companyId, $id);
        $this->guardAdministratorGroup($group);

        if ($group->users()->exists()) {
            abort(422, 'Não é permitido excluir perfil com usuários vinculados.');
        }

        GroupModulePermission::forCompany($companyId)
            ->where('group_id', $group->id)
            ->get()
            ->each
            ->delete();

        User::where('company_id', $companyId)
            ->where('group_id', $group->id)
            ->update(['group_id' => null]);

        $group->delete();
    }

    public function duplicateGroup(int $companyId, int $id, ?int $userId): Group
    {
        $group = $this->findGroup($companyId, $id)->load('permissions');

        return DB::transaction(function () use ($companyId, $group, $userId) {
            $newName = $this->generateDuplicateGroupName($companyId, $group->name);

            $copy = Group::create([
                'company_id' => $companyId,
                'group_template_id' => $group->group_template_id,
                'name' => $newName,
                'description' => $group->description,
                'is_active' => $group->is_active,
                'created_by' => $userId,
                'updated_by' => $userId,
            ]);

            foreach ($group->permissions as $permission) {
                GroupModulePermission::create([
                    'company_id' => $companyId,
                    'group_id' => $copy->id,
                    'module_id' => $permission->module_id,
                    'can_view' => $permission->can_view,
                    'can_create' => $permission->can_create,
                    'can_update' => $permission->can_update,
                    'can_delete' => $permission->can_delete,
                    'created_by' => $userId,
                    'updated_by' => $userId,
                ]);
            }

            return $copy->load('template:id,name,slug');
        });
    }

    public function groupPermissions(int $companyId, int $id): Collection
    {
        $this->findGroup($companyId, $id);

        return GroupModulePermission::forCompany($companyId)
            ->where('group_id', $id)
            ->with('module')
            ->orderBy('module_id')
            ->get();
    }

    public function saveGroupPermissions(int $companyId, int $id, array $permissions, ?int $userId): Collection
    {
        $group = $this->findGroup($companyId, $id);
        DB::transaction(function () use ($companyId, $group, $permissions, $userId) {
            $submittedModuleIds = [];

            foreach ($permissions as $permission) {
                $module = isset($permission['module_id'])
                    ? Module::query()->where('is_active', true)->findOrFail($permission['module_id'])
                    : Module::query()->where('is_active', true)->where('slug', $permission['slug'] ?? '')->firstOrFail();

                $submittedModuleIds[] = (int) $module->id;
                $resolved = $this->normalizePermissionFlags($permission);

                $permission = GroupModulePermission::withTrashed()->updateOrCreate(
                    [
                        'group_id' => $group->id,
                        'module_id' => $module->id,
                    ],
                    [
                        'company_id' => $companyId,
                        'can_view' => $resolved['can_view'],
                        'can_create' => $resolved['can_create'],
                        'can_update' => $resolved['can_update'],
                        'can_delete' => $resolved['can_delete'],
                        'created_by' => $userId,
                        'updated_by' => $userId,
                    ]
                );

                // F3-SC-R06: `deleted_at` não está em `$fillable` (SoftDeletes),
                // então o `updateOrCreate` acima **não** revive uma linha
                // revogada — só os flags. Antes da correção da leitura isso
                // passava despercebido porque a herança do pai devolvia o
                // acesso; agora que a revogação vale, reconceder pela matriz
                // precisa de `restore()` explícito, senão a revogação se
                // tornaria irreversível (contrariando o caminho suportado de
                // reconcessão da tela/API de Perfis).
                if ($permission->trashed()) {
                    $permission->restore();
                }
            }

            GroupModulePermission::forCompany($companyId)
                ->where('group_id', $group->id)
                ->whereNotIn('module_id', $submittedModuleIds)
                ->delete();
        });

        return $this->groupPermissions($companyId, $id);
    }

    public function listModules(): Collection
    {
        return Module::where('is_active', true)
            ->orderBy('order')
            ->orderBy('name')
            ->get();
    }

    public function permissionMatrixModules(?int $companyId = null, bool $onlyActiveCompanyModules = false): Collection
    {
        $modules = Module::query()
            ->where('is_active', true)
            ->where('level', '<=', 3)
            ->orderBy('level')
            ->orderBy('order')
            ->orderBy('name')
            ->get();

        if (!$onlyActiveCompanyModules || $companyId === null) {
            return $modules;
        }

        // O catálogo de serviços contratáveis (`available_services`) é o único
        // mecanismo de entitlement do tenant. Quando ele está VAZIO — decisão de
        // produto da SPEC GRAF-SAN-EXEC-01 — nenhum módulo é gated por
        // entitlement, exatamente como em `MenuService::getUserMenu()`.
        // Sem essa simetria a matriz de permissões escondia todos os módulos de
        // nível 2 (Comercial, Recursos produtivos), tornando impossível conceder
        // pela interface exatamente as permissões que liberam o menu.
        $catalogSlugs = DB::table('available_services')
            ->where('is_active', true)
            ->pluck('slug')
            ->all();

        $activeServiceSlugs = DB::table('company_module_settings')
            ->join('available_services', 'available_services.id', '=', 'company_module_settings.service_id')
            ->where('company_module_settings.company_id', $companyId)
            ->where('company_module_settings.is_enabled', true)
            ->where('available_services.is_active', true)
            ->pluck('available_services.slug')
            ->all();

        return $modules->filter(function (Module $module) use ($activeServiceSlugs, $catalogSlugs) {
            if ($module->level === 1) {
                return true;
            }

            if ($module->level === 2) {
                if (!in_array($module->slug, $catalogSlugs, true)) {
                    return true;
                }

                return in_array($module->slug, $activeServiceSlugs, true) || !$module->is_permissionable;
            }

            $parent = $module->parent;

            if (!$parent) {
                return false;
            }

            if (!in_array($parent->slug, $catalogSlugs, true)) {
                return true;
            }

            return in_array($parent->slug, $activeServiceSlugs, true);
        })->values();
    }

    public function hasPermission(int $companyId, int $groupId, string $moduleSlug, string $action): bool
    {
        $column = $this->permissionColumn($action);
        if ($column === null) {
            return false;
        }

        $module = Module::query()
            ->where('slug', $moduleSlug)
            ->where('is_active', true)
            ->first();

        if (!$module) {
            return false;
        }

        $specific = $this->findPermissionByModuleId($companyId, $groupId, (int) $module->id);
        if ($specific) {
            return (bool) $specific->{$column};
        }

        if ($module->parent_id) {
            // F3-SC-R06: `saveGroupPermissions` revoga por *soft delete* todo
            // módulo omitido do payload, logo a linha *trashed* é o registro do
            // ato administrativo de revogação — não a ausência de concessão.
            // Herdar do pai depois disso transformaria a revogação em no-op;
            // a revogação explícita prevalece sobre a herança (menor
            // privilégio). Escopo que nunca teve linha continua herdando.
            if ($this->hasRevokedPermission($companyId, $groupId, (int) $module->id)) {
                return false;
            }

            $parentPermission = $this->findPermissionByModuleId($companyId, $groupId, (int) $module->parent_id);
            if ($parentPermission) {
                return (bool) $parentPermission->{$column};
            }
        }

        return false;
    }

    public function cloneActiveTemplatesToCompany(int $companyId, ?int $userId): Collection
    {
        $templates = GroupTemplate::query()
            ->where('is_active', true)
            ->with('permissions')
            ->orderBy('name')
            ->get();

        return DB::transaction(function () use ($companyId, $templates, $userId) {
            return $templates->map(function (GroupTemplate $template) use ($companyId, $userId) {
                $group = Group::create([
                    'company_id' => $companyId,
                    'group_template_id' => $template->id,
                    'name' => $template->name,
                    'description' => $template->description,
                    'is_active' => true,
                    'created_by' => $userId,
                    'updated_by' => $userId,
                ]);

                foreach ($template->permissions as $permission) {
                    GroupModulePermission::create([
                        'company_id' => $companyId,
                        'group_id' => $group->id,
                        'module_id' => $permission->module_id,
                        'can_view' => $permission->can_view,
                        'can_create' => $permission->can_create,
                        'can_update' => $permission->can_update,
                        'can_delete' => $permission->can_delete,
                        'created_by' => $userId,
                        'updated_by' => $userId,
                    ]);
                }

                return $group;
            });
        });
    }

    public function permissionMatrixForGroup(int $companyId, int $id, bool $onlyActiveCompanyModules = true): array
    {
        $group = $this->findGroup($companyId, $id)->load('template:id,name,slug');
        $modules = $this->permissionMatrixModules($companyId, $onlyActiveCompanyModules);
        $permissions = GroupModulePermission::forCompany($companyId)
            ->where('group_id', $group->id)
            ->get()
            ->keyBy('module_id');

        return [
            'group' => $group,
            'modules' => $modules->map(function (Module $module) use ($permissions, $companyId, $group) {
                $permission = $permissions->get($module->id);

                return [
                    'id' => $module->id,
                    'name' => $module->name,
                    'slug' => $module->slug,
                    'parent_id' => $module->parent_id,
                    'level' => $module->level,
                    'is_permissionable' => $module->is_permissionable,
                    'permissions' => [
                        'can_view' => $permission ? (bool) $permission->can_view : $this->hasPermission($companyId, $group->id, $module->slug, 'view'),
                        'can_create' => $permission ? (bool) $permission->can_create : $this->hasPermission($companyId, $group->id, $module->slug, 'create'),
                        'can_update' => $permission ? (bool) $permission->can_update : $this->hasPermission($companyId, $group->id, $module->slug, 'update'),
                        'can_delete' => $permission ? (bool) $permission->can_delete : $this->hasPermission($companyId, $group->id, $module->slug, 'delete'),
                    ],
                    'is_overridden' => $permission !== null,
                ];
            })->values(),
        ];
    }

    private function findGroup(int $companyId, int $id): Group
    {
        return Group::forCompany($companyId)
            ->where('is_active', true)
            ->findOrFail($id);
    }

    private function guardAdministratorGroup(Group $group): void
    {
        $templateSlug = $group->template?->slug;
        $groupName = mb_strtolower($group->name);

        if ($templateSlug === 'admin' || in_array($groupName, ['admin', 'administrador'], true)) {
            abort(422, 'O perfil Administrador não pode ser alterado ou removido.');
        }
    }

    private function generateDuplicateGroupName(int $companyId, string $baseName): string
    {
        $candidate = $baseName . ' (Cópia)';
        $suffix = 2;

        while (
            Group::forCompany($companyId)
                ->where('name', $candidate)
                ->exists()
        ) {
            $candidate = $baseName . ' (Cópia ' . $suffix . ')';
            $suffix++;
        }

        return $candidate;
    }

    private function findPermissionByModuleId(int $companyId, int $groupId, int $moduleId): ?GroupModulePermission
    {
        return GroupModulePermission::forCompany($companyId)
            ->where('group_id', $groupId)
            ->where('module_id', $moduleId)
            ->first();
    }

    /**
     * Indica se a concessão do módulo foi **revogada** por administrador
     * (linha *soft-deleted*). `GroupModulePermission` usa `SoftDeletes` e o
     * único caminho de escrita — `saveGroupPermissions` — revoga exatamente
     * assim (`whereNotIn(...)->delete()`), de modo que `deleted_at` preenchido
     * expressa um ato administrativo, e não a falta de concessão (F3-SC-R06).
     */
    private function hasRevokedPermission(int $companyId, int $groupId, int $moduleId): bool
    {
        return GroupModulePermission::forCompany($companyId)
            ->onlyTrashed()
            ->where('group_id', $groupId)
            ->where('module_id', $moduleId)
            ->exists();
    }

    private function permissionColumn(string $action): ?string
    {
        return match ($action) {
            'view' => 'can_view',
            'create' => 'can_create',
            'update' => 'can_update',
            'delete' => 'can_delete',
            default => null,
        };
    }

    private function normalizePermissionFlags(array $permission): array
    {
        $canView = (bool) ($permission['can_view'] ?? false);
        $canCreate = (bool) ($permission['can_create'] ?? false);
        $canUpdate = (bool) ($permission['can_update'] ?? false);
        $canDelete = (bool) ($permission['can_delete'] ?? false);

        if ($canCreate || $canUpdate || $canDelete) {
            $canView = true;
        }

        if (!$canView) {
            $canCreate = false;
            $canUpdate = false;
            $canDelete = false;
        }

        return [
            'can_view' => $canView,
            'can_create' => $canCreate,
            'can_update' => $canUpdate,
            'can_delete' => $canDelete,
        ];
    }

}
