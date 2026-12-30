<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Server-side role authorization (Phase 6). The frontend hides nav per
 * role, but the API enforces independently — a signed-in user must never
 * exceed their role by calling endpoints directly. Reads stay open to any
 * authenticated user; mutations are role-gated via `role:a,b,c` middleware.
 */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user || ! in_array($user->role, $roles, true)) {
            return response()->json(['message' => 'This action is unauthorized.'], 403);
        }

        return $next($request);
    }
}
