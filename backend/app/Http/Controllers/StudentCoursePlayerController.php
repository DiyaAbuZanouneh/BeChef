<?php

namespace App\Http\Controllers;

use App\Models\Course;
use App\Services\FileUploader;
use App\Services\CourseQuizProgress;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StudentCoursePlayerController extends Controller
{
    public function show(Request $request, int $id): JsonResponse
    {
        $userId = $request->user()->id;
        $course = CourseQuizProgress::enrolledCourse($id, $userId);

        $learning = CourseQuizProgress::forStudent($course, $userId);
        $recipes = $course->recipes()->orderBy('id')->get(['id', 'title', 'image', 'prep_time_minutes', 'ingredients']);

        return response()->json([
            'course' => [
                'id' => $course->id,
                'title' => $course->title,
                'image_url' => FileUploader::url($course->image),
            ],
            ...$learning,
            'recipes' => $recipes->map(fn ($recipe) => [
                'id' => $recipe->id,
                'title' => $recipe->title,
                'image_url' => FileUploader::url($recipe->image),
                'prep_time_minutes' => $recipe->prep_time_minutes,
                'ingredient_count' => count($this->ingredientLines($recipe->ingredients)),
            ]),
        ])->header('Cache-Control', 'private, no-store');
    }

    public function recipe(Request $request, int $id, int $recipe): JsonResponse
    {
        $course = CourseQuizProgress::enrolledCourse($id, $request->user()->id);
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
