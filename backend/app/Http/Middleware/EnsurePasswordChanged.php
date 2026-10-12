<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePasswordChanged
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (!$user || !$user->must_change_password) {
            return $next($request);
        }

        return response()->json([
            'message' => 'Troca de senha obrigatória.',
            'needsPasswordChange' => true,
            'redirect_to' => '/change-password',
        ], 423);
    }
}
