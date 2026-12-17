<?php

use App\Http\Middleware\EnsureUserHasRole;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\MethodNotAllowedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'role' => EnsureUserHasRole::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // API requests always get JSON (e.g. 401 instead of a redirect to a login page).
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request, Throwable $e) => $request->is('api/*') || $request->expectsJson()
        );

        /*
         * ONE ERROR SHAPE for the whole API:  { "message": "...", "errors": { field: ["..."] } }
         * "errors" is only filled for validation (422); it is an empty object otherwise.
         */
        $error = fn (string $message, int $status, array $errors = []) => response()->json([
            'message' => $message,
            'errors' => (object) $errors,
        ], $status);

        $exceptions->render(function (ValidationException $e, Request $request) use ($error) {
            if ($request->is('api/*')) {
                return $error($e->getMessage(), 422, $e->errors());
            }
        });

        $exceptions->render(function (AuthenticationException $e, Request $request) use ($error) {
            if ($request->is('api/*')) {
                return $error('Unauthenticated.', 401);
            }
        });

        // Gate/Policy denials arrive as AuthorizationException or AccessDeniedHttpException.
        $exceptions->render(function (AuthorizationException|AccessDeniedHttpException $e, Request $request) use ($error) {
            if ($request->is('api/*')) {
                return $error($e->getMessage() ?: 'You do not have permission to do this.', 403);
            }
        });

        // Route-model binding failures (ModelNotFoundException) are turned into NotFoundHttpException by Laravel.
        $exceptions->render(function (NotFoundHttpException|ModelNotFoundException $e, Request $request) use ($error) {
            if ($request->is('api/*')) {
                return $error('Resource not found.', 404);
            }
        });

        $exceptions->render(function (MethodNotAllowedHttpException $e, Request $request) use ($error) {
            if ($request->is('api/*')) {
                return $error('Method not allowed.', 405);
            }
        });

        $exceptions->render(function (TooManyRequestsHttpException $e, Request $request) use ($error) {
            if ($request->is('api/*')) {
                return $error('Too many requests. Please try again later.', 429)->withHeaders($e->getHeaders());
            }
        });

        // Any other HTTP error (409, 422 thrown manually, ...) keeps its status and message.
        $exceptions->render(function (HttpExceptionInterface $e, Request $request) use ($error) {
            if ($request->is('api/*')) {
                return $error($e->getMessage() ?: 'Request failed.', $e->getStatusCode());
            }
        });
    })->create();
