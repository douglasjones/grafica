<?php

namespace App\Http\Middleware;

use App\Modules\Permissions\Models\Module;
use App\Modules\Permissions\Services\PermissionService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureModulePermission
{
    public function __construct(
        private readonly PermissionService $permissionService
    ) {
    }

    public function handle(Request $request, Closure $next, string $moduleSlug, string $ability): Response
    {
        $user = $request->user();
        $companyId = (int) $request->attributes->get('company_id');

        if (!$user || !$user->group_id || $companyId <= 0) {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        $module = Module::query()
            ->where('slug', $moduleSlug)
            ->where('is_active', true)
            ->first();

        if (!$module || !$this->userCanAccessRole($user, $module->role_required)) {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        $hasPermission = $this->permissionService->hasPermission(
            $companyId,
            (int) $user->group_id,
            $moduleSlug,
            $ability
        );

        if (!$hasPermission) {
            return response()->json(['message' => 'Você não possui permissão para acessar esta funcionalidade.'], 403);
        }

        return $next($request);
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
}
