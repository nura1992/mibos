<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Cookie-session SPA auth for the API (MANAB-IBO Phase 2/3):
        // start the session and verify CSRF on API requests — the same
        // pattern Laravel Sanctum uses for stateful frontend requests,
        // without requiring the Sanctum package. The frontend sends the
        // session cookie plus the X-CSRF-TOKEN header (see /api/csrf-token).
        // Provider webhooks are signature-verified instead of CSRF-protected.
        $middleware->validateCsrfTokens(except: [
            'api/payments/webhook/*',
        ]);

        $middleware->alias([
            'role' => \App\Http\Middleware\EnsureRole::class,
        ]);

        $middleware->api(prepend: [
            \Illuminate\Session\Middleware\StartSession::class,
            \Illuminate\Foundation\Http\Middleware\VerifyCsrfToken::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        // Parity with the reference backend (Phase 11): model-binding misses
        // on API routes answer "<Model> not found." (e.g. "Product not
        // found.") instead of Laravel's default "No query results..." text.
        $exceptions->render(function (\Illuminate\Database\Eloquent\ModelNotFoundException $e, Request $request) {
            if (! $request->is('api/*') && ! $request->expectsJson()) {
                return null;
            }
            $model = class_basename($e->getModel() ?: 'Record');

            return response()->json(['message' => $model . ' not found.'], 404);
        });
    })->create();
