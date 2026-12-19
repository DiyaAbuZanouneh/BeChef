<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\AnalyzeFoodRequest;
use App\Models\Lesson;
use App\Services\OllamaFoodAnalyzer;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use RuntimeException;

class FoodAnalysisController extends Controller
{
    public function __invoke(
        AnalyzeFoodRequest $request,
        OllamaFoodAnalyzer $analyzer
    ): JsonResponse {
        $imageContents = $request->file('image')->get();

        try {
            $analysis = $analyzer->analyze($imageContents);
        } catch (ConnectionException|RequestException|RuntimeException $exception) {
            Log::warning('Food analysis failed.', [
                'exception' => $exception::class,
                'status' => $exception instanceof RequestException ? $exception->response->status() : null,
            ]);

            return response()->json([
                'message' => 'Food analysis is temporarily unavailable. Please try again.',
            ], 503);
        }

        $analysis['video'] = $analysis['is_food']
            ? $this->findVideo($analysis['dish_name'], $request->user()->id)
            : null;

        return response()->json(['data' => $analysis]);
    }

    private function findVideo(string $dishName, int $studentId): ?array
    {
        $normalizedName = Str::lower(Str::squish($dishName));
        $title = match ($normalizedName) {
            'mujaddara', 'mujadara with crispy onions', 'lentils and rice with crispy onions', 'مجدرة', 'المجدرة' => 'mujadara',
            'basic white bread', 'white bread loaf', 'خبز أبيض', 'الخبز الأبيض' => 'white bread',
            default => $normalizedName,
        };

        $lesson = Lesson::query()
            ->select(['id', 'course_id', 'title'])
            ->whereRaw('LOWER(title) = ?', [$title])
            ->whereNotNull('youtube_url')
            ->where('youtube_url', '!=', '')
            ->whereHas('course', fn ($course) => $course
                ->where('is_published', true)
                ->whereHas('chef', fn ($chef) => $chef
                    ->where('role', 'chef')
                    ->whereRelation('chefProfile', 'status', 'approved')))
            ->withExists([
                'course as can_watch' => fn ($course) => $course
                    ->whereRelation('enrollments', 'user_id', $studentId),
            ])
            ->orderByDesc('can_watch')
            ->orderBy('id')
            ->first();

        if ($lesson === null) {
            return null;
        }

        return [
            'lesson_id' => $lesson->id,
            'title' => $lesson->title,
            'can_watch' => $lesson->can_watch,
            'url' => $lesson->can_watch
                ? "/courses/{$lesson->course_id}/learn?lesson={$lesson->id}"
                : "/courses/{$lesson->course_id}",
        ];
    }
}
