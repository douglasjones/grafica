<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class EnsureAdmin
{
    public function handle(Request $request, Closure $next)
    {
        $user = $request->user();

        if (!$user || !in_array($user->role, ['admin', 'superadmin'], true)) {
            return response()->json([
                'message' => 'Acesso negado.'
            ], 403);
        }

        return $next($request);
    }
}
