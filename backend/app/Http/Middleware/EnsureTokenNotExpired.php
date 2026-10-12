<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

class EnsureTokenNotExpired
{
    public function handle(Request $request, Closure $next): Response
    {
        $bearerToken = $request->bearerToken();
        $expiration = (int) (config('sanctum.expiration') ?? 0);

        if (!$bearerToken || $expiration <= 0) {
            return $next($request);
        }

        $token = PersonalAccessToken::findToken($bearerToken);

        if (!$token) {
            return $next($request);
        }

        $createdAt = $token->created_at;

        if ($createdAt && now()->diffInMinutes($createdAt) >= $expiration) {
            $token->delete();

            return response()->json([
                'message' => 'Token expirado.',
            ], 401);
        }

        return $next($request);
    }
}
