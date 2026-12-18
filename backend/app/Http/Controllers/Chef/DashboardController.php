<?php

namespace App\Http\Controllers\Chef;

use App\Http\Controllers\Controller;
use App\Models\Enrollment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    // Numbers for the chef's own courses only.
    public function show(Request $request): JsonResponse
    {
        $chef = $request->user();
        abort_unless($chef->chefProfile?->status === 'approved', 403, 'Your chef application is not approved.');

        $courses = $chef->courses()
            ->withCount(['lessons', 'recipes', 'enrollments'])
            ->latest('updated_at')
            ->get(['id', 'title', 'is_published', 'updated_at']);

        // A student enrolled in several courses is counted once.
        $uniqueStudents = Enrollment::whereIn('course_id', $courses->pluck('id'))->distinct()->count('user_id');

        return response()->json(['data' => [
            'unique_students' => $uniqueStudents,
            'courses' => $courses->map(fn ($course) => [
                'id' => $course->id,
                'title' => $course->title,
                'is_published' => (bool) $course->is_published,
                'updated_at' => $course->updated_at,
                'lessons_count' => $course->lessons_count,
                'recipes_count' => $course->recipes_count,
                'students_count' => $course->enrollments_count,
            ]),
        ]]);
    }
}
