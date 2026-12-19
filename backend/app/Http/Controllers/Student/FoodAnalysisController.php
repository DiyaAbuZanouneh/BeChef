<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\AnalyzeFoodRequest;
use App\Models\FoodAnalysis;
use App\Models\Lesson;
use App\Services\FoodAnalysisPdf;
use App\Services\OllamaFoodAnalyzer;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use JsonException;
use RuntimeException;

class FoodAnalysisController extends Controller
{
    private const REPORT_TOKEN_PURPOSE = 'food-analysis-report';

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

        $analysis['video'] = null;
        $analysis['save_token'] = null;
        $analysis['recipe_reference'] = null;
        if ($analysis['is_food']) {
            $studentId = $request->user()->id;
            $hint = $request->validated('dish_hint');
            $dishName = Str::squish($hint ?? $analysis['dish_name']);
            $analysis['dish_name'] = match (Str::lower($dishName)) {
                'makmoura', 'makmoora', 'makmura', 'makmorah', 'مكمورة', 'المكمورة', 'مكمورة أردنية', 'المكمورة الأردنية' => 'Jordanian Makmoura',
                default => $dishName,
            };
            if ($hint !== null) {
                $analysis['dish_name_source'] = 'student';
            }
            $analysis['video'] = $this->findVideo($analysis['dish_name'], $studentId);
            $analysis['recipe_reference'] = $this->recipeReference($analysis['dish_name']);
            if ($analysis['recipe_reference'] === null) {
                $analysis['ingredients'] = $analyzer->estimateServing($analysis['dish_name'], $hint === null ? $analysis['ingredients'] : []);
            }
            $analysis['save_token'] = Crypt::encryptString(json_encode([
                'purpose' => self::REPORT_TOKEN_PURPOSE,
                'source_uuid' => (string) Str::uuid(),
                'student_id' => $studentId,
                'dish_name' => $analysis['dish_name'],
                'ingredients' => $analysis['ingredients'],
            ], JSON_THROW_ON_ERROR));
        }

        return response()->json(['data' => $analysis])->header('Cache-Control', 'private, no-store');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate(['save_token' => ['required', 'string', 'max:16000']]);
        try {
            $snapshot = json_decode(Crypt::decryptString($validated['save_token']), true, 512, JSON_THROW_ON_ERROR);
        } catch (DecryptException|JsonException) {
            throw ValidationException::withMessages(['save_token' => 'This analysis could not be saved. Analyze the photo again.']);
        }

        $student = $request->user();
        abort_unless(
            ($snapshot['purpose'] ?? null) === self::REPORT_TOKEN_PURPOSE
                && ($snapshot['student_id'] ?? null) === $student->id,
            403,
        );

        $report = $student->foodAnalyses()->firstOrCreate(
            ['source_uuid' => $snapshot['source_uuid']],
            ['dish_name' => $snapshot['dish_name'], 'ingredients' => $snapshot['ingredients'], 'steps' => []],
        );

        return response()->json(['data' => ['id' => $report->id]], $report->wasRecentlyCreated ? 201 : 200);
    }

    public function index(Request $request): JsonResponse
    {
        $reports = $request->user()->foodAnalyses()
            ->latest()
            ->orderByDesc('id')
            ->simplePaginate(12, ['id', 'dish_name', 'created_at']);

        return response()->json([
            'data' => $reports->items(),
            'current_page' => $reports->currentPage(),
            'has_more_pages' => $reports->hasMorePages(),
        ])->header('Cache-Control', 'private, no-store');
    }

    public function show(Request $request, int $report): JsonResponse
    {
        /** @var FoodAnalysis $analysis */
        $analysis = $request->user()->foodAnalyses()->findOrFail($report);

        return response()->json(['data' => [
            'id' => $analysis->id,
            'is_food' => true,
            'dish_name' => $analysis->dish_name,
            'ingredients' => $analysis->ingredients,
            'created_at' => $analysis->created_at,
            'video' => $this->findVideo($analysis->dish_name, $request->user()->id),
            'recipe_reference' => $this->recipeReference($analysis->dish_name),
        ]])->header('Cache-Control', 'private, no-store');
    }

    public function downloadPdf(Request $request, int $report, FoodAnalysisPdf $pdf): Response
    {
        $student = $request->user();
        $analysis = $student->foodAnalyses()->findOrFail($report);
        $video = $this->findVideo($analysis->dish_name, $student->id);

        return response($pdf->render($analysis, $video, $this->recipeReference($analysis->dish_name)), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "attachment; filename=\"bechef-analysis-{$analysis->id}.pdf\"",
            'Cache-Control' => 'private, no-store',
        ]);
    }

    private function recipeReference(string $dishName): ?array
    {
        return match (Str::lower(Str::squish($dishName))) {
            'mansaf', 'jordanian mansaf', 'lamb mansaf', 'منسف', 'المنسف', 'منسف أردني', 'المنسف الأردني' => config('food_recipes.mansaf'),
            'jordanian makmoura' => config('food_recipes.makmoura'),
            default => null,
        };
    }

    private function findVideo(string $dishName, int $studentId): ?array
    {
        $normalizedName = Str::lower(Str::squish($dishName));
        $title = match ($normalizedName) {
            'mujaddara', 'mujadara with crispy onions', 'lentils and rice with crispy onions', 'مجدرة', 'المجدرة' => 'mujadara',
            'basic white bread', 'white bread loaf', 'خبز أبيض', 'الخبز الأبيض' => 'white bread',
            'spaghetti', 'tomato spaghetti', 'pasta with tomato sauce', 'italian tomato pasta', 'سباغيتي بصلصة الطماطم', 'معكرونة بصلصة الطماطم' => 'spaghetti with tomato sauce',
            'chicken rice bowl', 'grilled chicken bowl', 'grilled chicken and rice bowl', 'grilled chicken and rice', 'أرز بالدجاج المشوي', 'دجاج مشوي مع الأرز' => 'grilled chicken rice bowl',
            'berry pancake', 'berry pancakes', 'blueberry pancake', 'pancake with berries', 'pancakes with berries', 'pancakes with blueberries', 'بان كيك بالتوت', 'بان كيك بالتوت الأزرق' => 'blueberry pancakes',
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
