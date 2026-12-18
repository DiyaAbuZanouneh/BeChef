<?php

namespace App\Http\Controllers;

use App\Models\ChefProfile;
use App\Models\Course;
use App\Models\Lesson;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class PublicStatsController extends Controller
{
    /**
     * Counts shown on the public About page. Only public information:
     * published courses and their lessons, approved chefs, and students.
     */
    public function show(): JsonResponse
    {
        return response()->json([
            'stats' => [
                'courses' => Course::where('is_published', true)->count(),
                'lessons' => Lesson::whereIn(
                    'course_id',
                    Course::where('is_published', true)->select('id')
                )->count(),
                'chefs' => ChefProfile::where('status', 'approved')
                    ->whereHas('user', fn ($user) => $user->where('role', 'chef'))
                    ->count(),
                'students' => User::where('role', 'student')->count(),
            ],
        ]);
    }
}
