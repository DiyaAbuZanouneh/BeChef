<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Badge;
use App\Models\UserBadge;
use App\Services\FileUploader;
use App\Services\LearningProgress;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MyLearningController extends Controller
{
    public function __construct(private LearningProgress $progress)
    {
    }

    /** The signed-in student's enrolled courses with progress. Optional ?status=in_progress|completed|not_started. */
    public function courses(Request $request): JsonResponse
    {
        $status = $request->query('status');

        $courses = $this->progress->forStudent($request->user())
            ->when(in_array($status, ['in_progress', 'completed', 'not_started'], true), fn ($items) => $items->where('status', $status))
            ->map(fn (array $item) => $this->present($item))
            ->values();

        return response()->json(['data' => $courses])->header('Cache-Control', 'private, no-store');
    }

    /** Numbers and shortcuts for the student dashboard home. */
    public function dashboard(Request $request): JsonResponse
    {
        $student = $request->user();
        $courses = $this->progress->forStudent($student);

        // Pick up where the student stopped: an unfinished, still available course with the latest activity.
        $continue = $courses
            ->filter(fn (array $item) => $item['available'] && $item['status'] !== 'completed'
                && ($item['next_lesson_id'] || $item['status'] === 'in_progress'))
            ->sortByDesc('last_activity_at')
            ->first();

        $recentBadges = UserBadge::query()
            ->where('user_id', $student->id)
            ->with('badge:id,name,description,icon')
            ->latest()
            ->latest('id')
            ->limit(3)
            ->get()
            ->filter(fn (UserBadge $earned) => $earned->badge !== null)
            ->map(fn (UserBadge $earned) => [
                'id' => $earned->badge->id,
                'name' => $earned->badge->name,
                'description' => $earned->badge->description,
                'icon' => $earned->badge->icon,
                'earned_at' => $earned->created_at,
            ])->values();

        return response()->json(['data' => [
            'stats' => [
                'enrolled' => $courses->count(),
                'in_progress' => $courses->where('status', 'in_progress')->count(),
                'completed_courses' => $courses->where('status', 'completed')->count(),
                'lessons_completed' => $courses->sum('completed_lessons'),
                'watch_minutes' => intdiv($courses->sum('watch_seconds'), 60),
                'badges' => UserBadge::where('user_id', $student->id)->count(),
            ],
            'continue' => $continue ? $this->present($continue) : null,
            'recent_badges' => $recentBadges,
        ]])->header('Cache-Control', 'private, no-store');
    }

    /**
     * Every badge with whether the student earned it and how close they are to it.
     * Progress uses the same numbers as the dashboard (lessons completed, minutes learned).
     */
    public function badges(Request $request): JsonResponse
    {
        $student = $request->user();
        $courses = $this->progress->forStudent($student);
        $current = [
            'lessons_count' => (int) $courses->sum('completed_lessons'),
            'watch_minutes' => intdiv((int) $courses->sum('watch_seconds'), 60),
        ];

        $earnedAt = UserBadge::where('user_id', $student->id)->get(['badge_id', 'created_at'])
            ->mapWithKeys(fn (UserBadge $earned) => [$earned->badge_id => $earned->created_at]);

        $badges = Badge::query()->orderBy('threshold')->orderBy('id')->get()->map(function (Badge $badge) use ($current, $earnedAt) {
            $earned = $earnedAt->has($badge->id);
            $value = min($current[$badge->type] ?? 0, $badge->threshold);

            return [
                'id' => $badge->id,
                'name' => $badge->name,
                'description' => $badge->description,
                'icon' => $badge->icon,
                'type' => $badge->type,
                'threshold' => $badge->threshold,
                'earned' => $earned,
                'earned_at' => $earned ? $earnedAt[$badge->id] : null,
                'progress' => $earned ? $badge->threshold : $value,
                'percentage' => $earned || $badge->threshold <= 0 ? 100 : (int) floor($value * 100 / $badge->threshold),
            ];
        });

        return response()->json(['data' => [
            'earned_count' => $badges->where('earned', true)->count(),
            'total' => $badges->count(),
            // Earned first (newest on top), then the closest to being earned.
            'badges' => $badges->sort(fn ($a, $b) => [$b['earned'], $b['earned'] ? $b['earned_at'] : null, $b['percentage']]
                <=> [$a['earned'], $a['earned'] ? $a['earned_at'] : null, $a['percentage']])->values(),
        ]])->header('Cache-Control', 'private, no-store');
    }

    private function present(array $item): array
    {
        return [
            'id' => $item['course_id'],
            'title' => $item['title'],
            'image_url' => FileUploader::url($item['image']),
            'chef_name' => $item['chef_name'],
            'available' => $item['available'],
            'lessons_count' => $item['lessons_count'],
            'completed_lessons' => $item['completed_lessons'],
            'percentage' => $item['percentage'],
            'status' => $item['status'],
            'next_lesson_id' => $item['next_lesson_id'],
            'enrolled_at' => $item['enrolled_at'],
            'last_activity_at' => $item['last_activity_at'],
        ];
    }
}
