<?php

namespace App\Http\Controllers\Chef;

use App\Http\Controllers\Controller;
use App\Models\Enrollment;
use App\Services\ChefDashboardAnalytics;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    // Numbers for the chef's own courses only.
    public function show(Request $request, ChefDashboardAnalytics $analytics): JsonResponse
    {
        $chef = $request->user();
        abort_unless($chef->chefProfile?->status === 'approved', 403, 'Your chef application is not approved.');

        $filters = $request->validate([
            'course_id' => ['nullable', 'integer', 'min:1'],
            'days' => ['nullable', 'integer', 'in:7,30,90'],
        ]);

        $courses = $chef->courses()
            ->withCount(['lessons', 'recipes', 'enrollments'])
            ->latest('updated_at')
            ->get(['id', 'title', 'is_published', 'updated_at']);

        // A student enrolled in several courses is counted once.
        $uniqueStudents = Enrollment::whereIn('course_id', $courses->pluck('id'))->distinct()->count('user_id');
        $selected = $courses;
        if (isset($filters['course_id'])) {
            $selected = $courses->where('id', (int) $filters['course_id'])->values();
            abort_if($selected->isEmpty(), 404, 'Course not found.');
        }

        return response()->json(['data' => [
            'unique_students' => $uniqueStudents,
            'analytics' => $analytics->build($selected, (int) ($filters['days'] ?? 7)),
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
