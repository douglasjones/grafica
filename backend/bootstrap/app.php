<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        apiPrefix: 'api',
        then: function () {
            $moduleRouteFiles = glob(base_path('app/Modules/*/Routes/api.php')) ?: [];
            sort($moduleRouteFiles, SORT_STRING);
            $modulesRoot = realpath(base_path('app/Modules'));

            foreach ($moduleRouteFiles as $moduleRouteFile) {
                $resolvedRouteFile = realpath($moduleRouteFile);

                if (
                    $modulesRoot === false
                    || $resolvedRouteFile === false
                    || basename($resolvedRouteFile) !== 'api.php'
                    || basename(dirname($resolvedRouteFile)) !== 'Routes'
                    || dirname(dirname(dirname($resolvedRouteFile))) !== $modulesRoot
                ) {
                    continue;
                }

                Route::middleware('api')->group($resolvedRouteFile);
            }
        },
    )
    ->withCommands([
        // SPEC M3.2 §1 — `database/migrations-core` é o caminho operacional padrão
        // do GPROS Gráfica; o caminho legado (`database/migrations`) é recusado.
        \App\Console\Commands\Migrations\CoreMigrateCommand::class,
        \App\Console\Commands\Migrations\CoreResetCommand::class,
        \App\Console\Commands\Migrations\CoreRollbackCommand::class,
        \App\Console\Commands\Migrations\CoreStatusCommand::class,
        \App\Console\Commands\Migrations\CoreMakeMigrationCommand::class,
    ])
    ->withMiddleware(function ($middleware) {
        $middleware->redirectGuestsTo(function (Request $request) {
            return $request->is('api/*') ? null : route('login');
        });

        $middleware->alias([
            'admin' => \App\Http\Middleware\EnsureAdmin::class,
            'superadmin' => \App\Http\Middleware\EnsureSuperAdmin::class,
            'company.context' => \App\Modules\Auth\Middleware\CompanyContext::class,
            'company.admin' => \App\Http\Middleware\EnsureCompanyAdmin::class,
            'password.changed' => \App\Http\Middleware\EnsurePasswordChanged::class,
            'force.https' => \App\Http\Middleware\ForceHttps::class,
            'security.headers' => \App\Http\Middleware\SecurityHeaders::class,
            'token.expiration' => \App\Http\Middleware\EnsureTokenNotExpired::class,
            'module.permission' => \App\Http\Middleware\EnsureModulePermission::class,
        ]);

        $middleware->append(\App\Http\Middleware\ForceHttps::class);
        $middleware->append(\App\Http\Middleware\EnsureTokenNotExpired::class);
        $middleware->append(\App\Http\Middleware\SecurityHeaders::class);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        $exceptions->shouldRenderJsonWhen(function (Request $request) {
            return $request->is('api/*') || $request->expectsJson();
        });

        $exceptions->render(function (AuthenticationException $exception, Request $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                $bearerToken = $request->bearerToken();
                $expiration = (int) (config('sanctum.expiration') ?? 0);

                if ($bearerToken && $expiration > 0) {
                    $token = PersonalAccessToken::findToken($bearerToken);

                    if ($token?->created_at && now()->diffInMinutes($token->created_at) >= $expiration) {
                        $token->delete();

                        return response()->json([
                            'message' => 'Token expirado.',
                        ], 401);
                    }
                }

                return response()->json([
                    'message' => 'Não autenticado.',
                ], 401);
            }
        });

        $exceptions->render(function (AuthorizationException|AccessDeniedHttpException $exception, Request $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'message' => $exception->getMessage() !== '' ? $exception->getMessage() : 'Forbidden',
                ], 403);
            }
        });
    })->create();
