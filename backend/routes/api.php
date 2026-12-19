<?php

use App\Http\Controllers\Account\ProfileController as AccountProfileController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\Dev\UploadTestController;

use App\Http\Controllers\Admin\AdminStatsController;
use App\Http\Controllers\Admin\BadgeController;
use App\Http\Controllers\Admin\CategoryController;
use App\Http\Controllers\Admin\ChefApprovalController;
use App\Http\Controllers\Admin\ContactInboxController;
use App\Http\Controllers\Admin\CourseController;
use App\Http\Controllers\Admin\ReviewModerationController;
use App\Http\Controllers\Admin\UserManagementController;

use App\Http\Controllers\Chef\ChefApplicationController;
use App\Http\Controllers\Chef\CourseController as ChefCourseController;
use App\Http\Controllers\Chef\DashboardController as ChefDashboardController;
use App\Http\Controllers\Chef\LessonController;
use App\Http\Controllers\Chef\LessonQuizController;
use App\Http\Controllers\Chef\ProfileController as ChefProfileController;
use App\Http\Controllers\Chef\RecipeController;
use App\Http\Controllers\ContactMessageController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PasswordResetController;
use App\Http\Controllers\Student\MyLearningController;
use App\Http\Controllers\PublicCategoryController;
use App\Http\Controllers\FeaturedCourseController;
use App\Http\Controllers\FeaturedChefController;
use App\Http\Controllers\PublicChefController;
use App\Http\Controllers\PublicChefProfileController;
use App\Http\Controllers\Chef\CoverImageController;
use App\Http\Controllers\PublicCourseController;
use App\Http\Controllers\PublicCourseDetailsController;
use App\Http\Controllers\StripeCheckoutController;
use App\Http\Controllers\StudentCoursePlayerController;
use App\Http\Controllers\StudentQuizController;
use App\Http\Controllers\PublicStatsController;
use App\Http\Controllers\Student\ProfileController as StudentProfileController;

use App\Http\Controllers\Student\FoodAnalysisController;

use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public Routes
|--------------------------------------------------------------------------
*/

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);
Route::get('/categories', [PublicCategoryController::class, 'index']);
Route::get('/stats', [PublicStatsController::class, 'show']);
Route::get('/courses/featured', [FeaturedCourseController::class, 'index']);
Route::get('/courses', [PublicCourseController::class, 'index']);
Route::get('/courses/chefs', [PublicCourseController::class, 'chefs']);
Route::get('/courses/{id}', [PublicCourseDetailsController::class, 'show'])->whereNumber('id');
Route::get('/courses/{id}/reviews', [PublicCourseDetailsController::class, 'reviews'])->whereNumber('id');
Route::post('/stripe/webhook', [StripeCheckoutController::class, 'webhook']);
Route::get('/chefs/featured', [FeaturedChefController::class, 'index']);
Route::get('/chefs', [PublicChefController::class, 'index']);
Route::get('/chefs/{id}', [PublicChefProfileController::class, 'show'])->whereNumber('id');
Route::get('/chefs/{id}/courses', [PublicChefProfileController::class, 'courses'])->whereNumber('id');
Route::get('/chefs/{id}/reviews', [PublicChefProfileController::class, 'reviews'])->whereNumber('id');
Route::post('/admin/login', [AuthController::class, 'adminLogin']);
Route::post('/forgot-password', [PasswordResetController::class, 'forgot'])->middleware('throttle:password-reset-request');
Route::post('/forgot-password/verify', [PasswordResetController::class, 'verify'])->middleware('throttle:password-reset');
Route::post('/reset-password', [PasswordResetController::class, 'reset'])->middleware('throttle:password-reset');
Route::post('/contact', [ContactMessageController::class, 'store'])->middleware('throttle:contact');

/*
|--------------------------------------------------------------------------
| Authenticated Routes (Any Role)
|--------------------------------------------------------------------------
*/

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);

    // The signed-in user's own notifications (any role).
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllAsRead']);
    Route::patch('/notifications/{id}/read', [NotificationController::class, 'markAsRead']);
    // Own name and avatar for every role. Files need a multipart POST, so the client sends _method=PUT.
    Route::put('/me/profile', [AccountProfileController::class, 'update']);

    if (app()->environment('local', 'testing')) {
        Route::post('/dev/upload-test', [UploadTestController::class, 'store']);
    }
});

/*
|--------------------------------------------------------------------------
| Admin Routes
|--------------------------------------------------------------------------
*/

Route::prefix('admin')
    ->middleware(['auth:sanctum', 'role:admin'])
    ->group(function () {

        // Admin Dashboard
        Route::get('/ping', fn () => response()->json([
            'message' => 'admin ok',
        ]));

        // Admin Statistics
        Route::get('/stats', [AdminStatsController::class, 'show']);

        Route::get('/contact-messages', [ContactInboxController::class, 'index']);
        Route::patch('/contact-messages/{contactMessage}/read', [ContactInboxController::class, 'markAsRead']);
        Route::delete('/contact-messages/{contactMessage}', [ContactInboxController::class, 'destroy']);

        Route::get('/reviews', [ReviewModerationController::class, 'index']);
        Route::delete('/reviews/{review}', [ReviewModerationController::class, 'destroy']);

        // User Management
        Route::get('/users', [UserManagementController::class, 'index']);
        Route::get('/users/{user}', [UserManagementController::class, 'show']);
        Route::patch('/users/{user}/role', [UserManagementController::class, 'updateRole']);
        Route::delete('/users/{user}', [UserManagementController::class, 'destroy']);

        // Chef Approval Management
        Route::get('/chefs/pending', [ChefApprovalController::class, 'index']);
        Route::get('/chefs/{chefProfile}', [ChefApprovalController::class, 'show']);
        Route::patch('/chefs/{chefProfile}/approve', [ChefApprovalController::class, 'approve']);
        Route::patch('/chefs/{chefProfile}/reject', [ChefApprovalController::class, 'reject']);

        // Category Management
        Route::get('/categories', [CategoryController::class, 'index']);
        Route::post('/categories', [CategoryController::class, 'store']);
        Route::get('/categories/{category}', [CategoryController::class, 'show']);
        Route::put('/categories/{category}', [CategoryController::class, 'update']);
        Route::patch('/categories/{category}', [CategoryController::class, 'update']);
        Route::delete('/categories/{category}', [CategoryController::class, 'destroy']);

        // Badge Management
        Route::get('/badges', [BadgeController::class, 'index']);
        Route::post('/badges', [BadgeController::class, 'store']);
        Route::get('/badges/{badge}', [BadgeController::class, 'show']);
        Route::put('/badges/{badge}', [BadgeController::class, 'update']);
        Route::patch('/badges/{badge}', [BadgeController::class, 'update']);
        Route::delete('/badges/{badge}', [BadgeController::class, 'destroy']);

        // Course Management
        Route::get('/courses', [CourseController::class, 'index']);
        Route::post('/courses', [CourseController::class, 'store']);
        Route::get('/courses/{course}', [CourseController::class, 'show']);
        Route::put('/courses/{course}', [CourseController::class, 'update']);
        Route::patch('/courses/{course}', [CourseController::class, 'update']);
        Route::patch('/courses/{course}/toggle-publish', [CourseController::class, 'togglePublish']);
        Route::delete('/courses/{course}', [CourseController::class, 'destroy']);
    });

/*
|--------------------------------------------------------------------------
| Student Routes
|--------------------------------------------------------------------------
*/

Route::prefix('student')
    ->middleware(['auth:sanctum', 'role:student'])
    ->group(function () {
        Route::get('/ping', fn () => response()->json([
            'message' => 'student ok',
        ]));

        Route::get('/profile', [StudentProfileController::class, 'show']);
        Route::get('/dashboard', [MyLearningController::class, 'dashboard']);
        Route::get('/courses', [MyLearningController::class, 'courses']);
        Route::get('/badges', [MyLearningController::class, 'badges']);
        Route::post('/chef-application', [ChefApplicationController::class, 'store']);
        Route::put('/courses/{id}/review', [PublicCourseDetailsController::class, 'saveReview'])->whereNumber('id');
        Route::delete('/courses/{id}/review', [PublicCourseDetailsController::class, 'deleteReview'])->whereNumber('id');
        Route::get('/courses/{id}/learn', [StudentCoursePlayerController::class, 'show'])->whereNumber('id');
        Route::get('/courses/{id}/lessons/{lesson}/quiz', [StudentQuizController::class, 'show'])->whereNumber(['id', 'lesson']);
        Route::post('/courses/{id}/lessons/{lesson}/quiz', [StudentQuizController::class, 'submit'])->whereNumber(['id', 'lesson']);
        Route::get('/courses/{id}/lessons/{lesson}/quiz/best', [StudentQuizController::class, 'best'])->whereNumber(['id', 'lesson']);
        Route::post('/courses/{id}/lessons/{lesson}/complete', [StudentQuizController::class, 'completeLesson'])->whereNumber(['id', 'lesson']);
        Route::get('/courses/{id}/final-quiz', [StudentQuizController::class, 'show'])->whereNumber('id');
        Route::post('/courses/{id}/final-quiz', [StudentQuizController::class, 'submit'])->whereNumber('id');
        Route::get('/courses/{id}/final-quiz/best', [StudentQuizController::class, 'best'])->whereNumber('id');
        Route::get('/courses/{id}/recipes/{recipe}', [StudentCoursePlayerController::class, 'recipe'])->whereNumber(['id', 'recipe']);
        Route::post('/courses/{id}/enroll', [PublicCourseDetailsController::class, 'enroll'])->whereNumber('id');
        Route::post('/courses/{id}/checkout', [StripeCheckoutController::class, 'checkout'])->whereNumber('id');
        Route::get('/checkout/{sessionId}', [StripeCheckoutController::class, 'status']);
       
        Route::post('/ai/analyze', FoodAnalysisController::class)
        ->middleware('throttle:3,1');
        Route::get('/ai/reports', [FoodAnalysisController::class, 'index']);
        Route::post('/ai/reports', [FoodAnalysisController::class, 'store']);
        Route::get('/ai/reports/{report}', [FoodAnalysisController::class, 'show'])->whereNumber('report');
        Route::get('/ai/reports/{report}/pdf', [FoodAnalysisController::class, 'downloadPdf'])->whereNumber('report');
    });

/*
|--------------------------------------------------------------------------
| Chef Routes
|--------------------------------------------------------------------------
*/

Route::prefix('chef')
    ->middleware(['auth:sanctum', 'role:chef'])
    ->group(function () {
        Route::get('/ping', fn () => response()->json([
            'message' => 'chef ok',
        ]));
        Route::post('/profile/cover', [CoverImageController::class, 'store']);
        Route::delete('/profile/cover', [CoverImageController::class, 'destroy']);

        Route::get('/dashboard', [ChefDashboardController::class, 'show']);

        Route::get('/profile', [ChefProfileController::class, 'show']);
        Route::put('/profile', [ChefProfileController::class, 'update']);
        Route::get('/profile/certificate', [ChefProfileController::class, 'certificate']);

        Route::prefix('courses/{course}/lessons')->controller(LessonController::class)->group(function () {
            Route::get('/', 'index');
            Route::post('/', 'save');
            Route::put('/{lesson}', 'save')->whereNumber('lesson');
            Route::patch('/reorder', 'reorder');
            Route::delete('/{lesson}', 'destroy')->whereNumber('lesson');
        });
        Route::prefix('courses/{course}/lessons/{lesson}/quiz')->controller(LessonQuizController::class)->group(function () {
            Route::get('/', 'show')->whereNumber('lesson');
            Route::post('/generate', 'generate')->whereNumber('lesson')->middleware('throttle:3,1');
            Route::put('/', 'save')->whereNumber('lesson');
        });
        Route::prefix('courses/{course}/recipes')->controller(RecipeController::class)->group(function () {
            Route::get('/', 'index');
            Route::post('/', 'store');
            Route::put('/{recipe}', 'update')->whereNumber('recipe');
            Route::delete('/{recipe}', 'destroy')->whereNumber('recipe');
        });
        Route::get('/courses', [ChefCourseController::class, 'index']);
        Route::get('/courses/{course}', [ChefCourseController::class, 'show'])->whereNumber('course');
        Route::patch('/courses/{course}/publication', [ChefCourseController::class, 'setPublication'])->whereNumber('course');
        Route::put('/courses/{course}', [ChefCourseController::class, 'update'])->whereNumber('course');
        Route::delete('/courses/{course}', [ChefCourseController::class, 'destroy'])->whereNumber('course');
        Route::get('/categories', [ChefCourseController::class, 'categories']);
        Route::post('/courses', [ChefCourseController::class, 'store']);
    });
