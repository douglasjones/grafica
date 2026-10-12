<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ForceHttps
{
    public function handle(Request $request, Closure $next): Response
    {
        if (config('security.force_https') && !$request->secure()) {
            return response()->json([
                'message' => 'HTTPS obrigatório',
            ], 403);
        }

        return $next($request);
    }
}
