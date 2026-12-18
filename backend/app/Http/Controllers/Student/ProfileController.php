<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\LessonCompletion;
use App\Services\FileUploader;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProfileController extends Controller
{
    // The signed-in student's learning statistics and enrolled courses with progress.
    public function show(Request $request): JsonResponse
    {
        $student = $request->user();

        $courses = $student->enrolledCourses()
            ->with('chef:id,name')
            ->withCount('lessons')
            ->orderByPivot('created_at', 'desc')
            ->get();

        // Lessons this student finished, counted per course.
        $completed = LessonCompletion::where('lesson_completions.user_id', $student->id)
            ->join('lessons', 'lessons.id', '=', 'lesson_completions.lesson_id')
            ->groupBy('lessons.course_id')
            ->selectRaw('lessons.course_id, COUNT(*) as total')
            ->pluck('total', 'course_id');

        $items = $courses->map(fn ($course) => [
            'id' => $course->id,
            'title' => $course->title,
            'image_url' => FileUploader::url($course->image),
            'chef_name' => $course->chef->name,
            'lessons_count' => $course->lessons_count,
            'completed_lessons' => min((int) ($completed[$course->id] ?? 0), $course->lessons_count),
        ]);

        return response()->json(['data' => [
            'stats' => [
                'enrolled' => $items->count(),
                'lessons_completed' => $items->sum('completed_lessons'),
                // A course with no lessons yet cannot be completed.
                'courses_completed' => $items->filter(fn ($item) => $item['lessons_count'] > 0 && $item['completed_lessons'] === $item['lessons_count'])->count(),
            ],
            'courses' => $items->values(),
        ]]);
    }
}
