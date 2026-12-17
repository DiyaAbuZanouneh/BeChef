<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\Dev\UploadTestController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public routes
|--------------------------------------------------------------------------
*/
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

/*
|--------------------------------------------------------------------------
| Authenticated routes (any role)
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);

    // Local development only: try the upload helper. Not registered in production.
    if (app()->environment('local', 'testing')) {
        Route::post('/dev/upload-test', [UploadTestController::class, 'store']);
    }
});

/*
|--------------------------------------------------------------------------
| Role routes. Later phases add their endpoints inside these groups.
|--------------------------------------------------------------------------
*/
Route::prefix('admin')->middleware(['auth:sanctum', 'role:admin'])->group(function () {
    Route::get('/ping', fn () => response()->json(['message' => 'admin ok']));
});

Route::prefix('chef')->middleware(['auth:sanctum', 'role:chef'])->group(function () {
    Route::get('/ping', fn () => response()->json(['message' => 'chef ok']));
});

Route::prefix('student')->middleware(['auth:sanctum', 'role:student'])->group(function () {
    Route::get('/ping', fn () => response()->json(['message' => 'student ok']));
});
