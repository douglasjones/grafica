<?php

namespace App\Http\Middleware;

use App\Modules\Auth\Models\UserCompanyAccess;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * SPEC GRAF-COR-R3-B — autorização administrativa por empresa.
 *
 * Exige vínculo administrativo ATIVO do usuário autenticado com a empresa
 * corrente. A empresa e o usuário NUNCA vêm do cliente: a empresa é a
 * estabelecida por `company.context` (derivada do token) e o usuário é o
 * autenticado por `auth:sanctum`.
 *
 * O papel é lido do banco a cada requisição (`user_company_access.role`),
 * ignorando `users.role` global e `token.abilities['role']` (instantâneo do
 * login). Não há bypass para `superadmin`.
 */
class EnsureCompanyAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        $companyId = (int) $request->attributes->get('company_id');

        if (!$user || $companyId <= 0) {
            return $this->deny();
        }

        $isCompanyAdmin = UserCompanyAccess::query()
            ->where('user_id', $user->id)
            ->where('company_id', $companyId)
            ->where('is_active', true)
            ->whereNull('deleted_at')
            ->where('role', 'admin')
            ->exists();

        if (!$isCompanyAdmin) {
            return $this->deny();
        }

        return $next($request);
    }

    private function deny(): Response
    {
        return response()->json([
            'message' => 'Acesso negado.',
        ], 403);
    }
}
