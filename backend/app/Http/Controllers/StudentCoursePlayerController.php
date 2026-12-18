<?php

namespace App\Http\Controllers;

use App\Models\Course;
use App\Services\FileUploader;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StudentCoursePlayerController extends Controller
{
    public function show(Request $request, int $id): JsonResponse
    {
        $userId = $request->user()->id;
        $course = $this->enrolledCourse($id, $userId);

        $lessons = $course->lessons()->orderBy('id')
            ->withExists([
                'completions as recorded_completion' => fn (Builder $query) => $query->where('user_id', $userId),
                'quizAttempts as quiz_attempted' => fn (Builder $query) => $query->where('user_id', $userId),
                'quizAttempts as quiz_passed' => fn (Builder $query) => $query->where('user_id', $userId)->where('score', '>=', 60),
            ])->get()->map(function ($lesson) {
                $hasQuiz = ! empty($lesson->quiz);

                return [
                    'id' => $lesson->id,
                    'title' => $lesson->title,
                    'youtube_url' => $lesson->youtube_url,
                    'duration_seconds' => $lesson->duration_seconds,
                    'has_quiz' => $hasQuiz,
                    'question_count' => count($lesson->quiz ?? []),
                    'quiz_attempted' => $hasQuiz && $lesson->quiz_attempted,
                    'quiz_passed' => $hasQuiz && $lesson->quiz_passed,
                    'completed' => $lesson->recorded_completion && (! $hasQuiz || $lesson->quiz_passed),
                ];
            });

        $completed = $lessons->where('completed', true)->count();
        $total = $lessons->count();
        $recipes = $course->recipes()->orderBy('id')->get(['id', 'title', 'image', 'prep_time_minutes', 'ingredients']);

        return response()->json([
            'course' => [
                'id' => $course->id,
                'title' => $course->title,
                'image_url' => FileUploader::url($course->image),
            ],
            'lessons' => $lessons,
            'recipes' => $recipes->map(fn ($recipe) => [
                'id' => $recipe->id,
                'title' => $recipe->title,
                'image_url' => FileUploader::url($recipe->image),
                'prep_time_minutes' => $recipe->prep_time_minutes,
                'ingredient_count' => count($this->ingredientLines($recipe->ingredients)),
            ]),
            'progress' => [
                'completed_lessons' => $completed,
                'total_lessons' => $total,
                'percentage' => $total ? (int) floor($completed * 100 / $total) : 0,
                'completed' => $total > 0 && $completed === $total,
                'passed_quizzes' => $lessons->where('quiz_passed', true)->count(),
                'total_quizzes' => $lessons->where('has_quiz', true)->count(),
            ],
        ])->header('Cache-Control', 'private, no-store');
    }

    public function recipe(Request $request, int $id, int $recipe): JsonResponse
    {
        $course = $this->enrolledCourse($id, $request->user()->id);
        $item = $course->recipes()->findOrFail($recipe);

        return response()->json([
            'recipe' => [
                'id' => $item->id,
                'title' => $item->title,
                'description' => $item->description,
                'image_url' => FileUploader::url($item->image),
                'prep_time_minutes' => $item->prep_time_minutes,
                'ingredients' => $this->ingredientLines($item->ingredients),
                'steps' => array_values(array_filter($item->steps ?? [], fn ($step) => is_string($step) && trim($step) !== '')),
            ],
        ])->header('Cache-Control', 'private, no-store');
    }

    private function enrolledCourse(int $id, int $userId): Course
    {
        $course = Course::query()->where('is_published', true)
            ->whereHas('chef', fn (Builder $chef) => $chef->where('role', 'chef')
                ->whereHas('chefProfile', fn (Builder $profile) => $profile->where('status', 'approved')))
            ->findOrFail($id);

        abort_unless($course->enrollments()->where('user_id', $userId)->exists(), 403);

        return $course;
    }

    private function ingredientLines(?array $ingredients): array
    {
        $lines = [];
        foreach ($ingredients ?? [] as $ingredient) {
            // Chef-created recipes use strings; older seeded recipes use name/quantity objects.
            if (is_string($ingredient)) {
                $line = trim($ingredient);
            } elseif (is_array($ingredient) && is_string($ingredient['name'] ?? null)) {
                $quantity = $ingredient['quantity'] ?? '';
                $line = trim((is_string($quantity) || is_numeric($quantity) ? $quantity : '').' '.$ingredient['name']);
            } else {
                continue;
            }

            if ($line !== '') {
                $lines[] = $line;
            }
        }

        return $lines;
    }
}
