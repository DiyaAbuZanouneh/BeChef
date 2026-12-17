
<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\Dev\UploadTestController;
use App\Http\Controllers\Admin\ChefApprovalController;
use App\Http\Controllers\Chef\ChefApplicationController;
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

    // Local development only
    if (app()->environment('local', 'testing')) {
        Route::post('/dev/upload-test', [UploadTestController::class, 'store']);
    }
});

/*
|--------------------------------------------------------------------------
| Admin routes
|--------------------------------------------------------------------------
*/

Route::prefix('admin')
    ->middleware(['auth:sanctum', 'role:admin'])
    ->group(function () {

        Route::get('/ping', fn () => response()->json([
            'message' => 'admin ok',
        ]));

        // Chef Approvals
        Route::get('/chefs/pending', [ChefApprovalController::class, 'index']);
        Route::get('/chefs/{chefProfile}', [ChefApprovalController::class, 'show']);
        Route::patch('/chefs/{chefProfile}/approve', [ChefApprovalController::class, 'approve']);
        Route::patch('/chefs/{chefProfile}/reject', [ChefApprovalController::class, 'reject']);
    });

/*
|--------------------------------------------------------------------------
| Student routes
|--------------------------------------------------------------------------
*/

Route::prefix('student')
    ->middleware(['auth:sanctum', 'role:student'])
    ->group(function () {

        Route::get('/ping', fn () => response()->json([
            'message' => 'student ok',
        ]));

        // Submit chef application
        Route::post('/chef-application', [ChefApplicationController::class, 'store']);
    });

/*
|--------------------------------------------------------------------------
| Chef routes
|--------------------------------------------------------------------------
*/

Route::prefix('chef')
    ->middleware(['auth:sanctum', 'role:chef'])
    ->group(function () {

        Route::get('/ping', fn () => response()->json([
            'message' => 'chef ok',
        ]));
    });
