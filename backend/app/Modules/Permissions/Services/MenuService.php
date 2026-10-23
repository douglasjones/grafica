<?php

namespace App\Modules\Permissions\Services;

use App\Modules\Permissions\Models\Module;
use Illuminate\Support\Facades\DB;

class MenuService
{
    public function __construct(
        private readonly PermissionService $permissionService
    ) {
    }

    public function getUserMenu($user)
    {
        // REGRA 1: usuário sem grupo NÃO tem acesso
        if (!$user->group_id) {
            return [];
        }

        $companyId = app()->bound('company_id')
            ? (int) app('company_id')
            : (int) ($user->company_id ?? 0);

        // Módulos elegíveis para a navegação:
        // - níveis 1 e 2: estrutura (grupos e telas de topo);
        // - nível 3: funcionalidade navegável, somente quando possui rota
        //   própria (ex.: `commercial.customers` → `/clientes`).
        // Funcionalidades de nível 3 usadas apenas como escopo de permissão
        // (ex.: `users.cadastro`, `settings.cnpjs`) continuam fora do menu e
        // seguem disponíveis na matriz de permissões.
        $modules = Module::where('is_active', true)
            ->where(function ($query) {
                $query->where('level', '<=', 2)
                    ->orWhere(function ($query) {
                        $query->where('level', 3)->whereNotNull('route');
                    });
            })
            ->with('children')
            ->orderBy('order')
            ->get();

        $activeServices = $this->activeServices();
        $modules = $modules->filter(function ($module) use ($activeServices, $user, $companyId) {
            if (!$this->userCanAccessRole($user, $module->role_required)) {
                return false;
            }

            if ($module->level === 2 && in_array($module->slug, $this->serviceSlugs(), true) && !in_array($module->slug, $activeServices, true)) {
                return false;
            }

            if ($module->level === 1) {
                return $module->children->contains(function (Module $child) use ($activeServices, $user, $companyId) {
                    if (!$this->userCanAccessRole($user, $child->role_required)) {
                        return false;
                    }

                    if (in_array($child->slug, $this->serviceSlugs(), true) && !in_array($child->slug, $activeServices, true)) {
                        return false;
                    }

                    return $this->canSeeModule($companyId, (int) $user->group_id, $child);
                });
            }

            return $this->canSeeModule($companyId, (int) $user->group_id, $module);
        });

        // Montar árvore
        return $this->buildTree($modules);
    }

    private function activeServices(): array
    {
        $companyId = app()->bound('company_id')
            ? (int) app('company_id')
            : 0;

        if ($companyId <= 0) {
            return $this->serviceSlugs();
        }

        return DB::table('company_module_settings')
            ->join('available_services', 'available_services.id', '=', 'company_module_settings.service_id')
            ->where('company_module_settings.company_id', $companyId)
            ->where('company_module_settings.is_enabled', true)
            ->where('available_services.is_active', true)
            ->pluck('available_services.slug')
            ->toArray();
    }

    private function userCanAccessRole($user, ?string $requiredRole): bool
    {
        if (!$requiredRole) {
            return true;
        }

        $tokenRole = $user->currentAccessToken()?->abilities['role'] ?? null;
        $userRole = $tokenRole ?: $user->role;

        if ($userRole === $requiredRole) {
            return true;
        }

        return match ($userRole) {
            'superadmin' => in_array($requiredRole, ['admin', 'superadmin'], true),
            default => false,
        };
    }

    private function serviceSlugs(): array
    {
        static $slugs;

        if ($slugs !== null) {
            return $slugs;
        }

        $slugs = DB::table('available_services')
            ->pluck('id', 'slug')
            ->keys()
            ->all();

        return $slugs;
    }

    private function buildTree($modules)
    {
        $grouped = $modules->groupBy('parent_id');

        return $this->buildBranch($grouped, null);
    }

    private function buildBranch($grouped, $parentId)
    {
        if (!isset($grouped[$parentId])) {
            return [];
        }

        return $grouped[$parentId]
            ->sortBy('order')
            ->map(function ($module) use ($grouped) {
                return [
                    'id' => $module->id,
                    'name' => $module->name,
                    'slug' => $module->slug,
                    'route' => $module->route,
                    'icon' => $module->icon,
                    'children' => $this->buildBranch($grouped, $module->id),
                ];
            })
            ->values()
            ->toArray();
    }

    private function canSeeModule(int $companyId, int $groupId, Module $module): bool
    {
        if ($this->permissionService->hasPermission($companyId, $groupId, $module->slug, 'view')) {
            return true;
        }

        $children = Module::query()
            ->where('parent_id', $module->id)
            ->where('is_active', true)
            ->get();

        foreach ($children as $child) {
            if ($this->permissionService->hasPermission($companyId, $groupId, $child->slug, 'view')) {
                return true;
            }
        }

        return false;
    }
}
