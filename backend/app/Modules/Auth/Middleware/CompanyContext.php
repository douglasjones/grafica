<?php

namespace App\Modules\Auth\Middleware;

use App\Modules\Auth\Models\UserCompanyAccess;
use Illuminate\Support\Facades\DB;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CompanyContext
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (!$user) {
            return $next($request);
        }

        $token = $user->currentAccessToken();
        $companyId = (int) ($token?->company_id ?? 0);

        if (!$token || $companyId <= 0) {
            return response()->json([
                'message' => 'Empresa não definida no token.',
            ], 403);
        }

        $hasAccess = UserCompanyAccess::where('user_id', $user->id)
            ->where('company_id', $companyId)
            ->where('is_active', true)
            ->exists();

        if (!$hasAccess) {
            return response()->json(['message' => 'Acesso negado'], 403);
        }

        $isCompanyActive = DB::table('companies')
            ->where('id', $companyId)
            ->whereNull('deleted_at')
            ->where('status', 'active')
            ->exists();

        if (!$isCompanyActive) {
            return response()->json([
                'message' => 'Empresa suspensa ou cancelada.',
            ], 403);
        }

        app()->instance('company_id', $companyId);
        $request->attributes->set('company_id', $companyId);

        return $next($request);
    }
}
