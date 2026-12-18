<?php

namespace App\Services;

use App\Models\Enrollment;
use App\Models\Review;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class ChefDashboardAnalytics
{
    public function build(Collection $courses, int $days): array
    {
        $ids = $courses->pluck('id');
        $now = now()->toImmutable();
        $completion = $this->courseCompletion($courses);
        $ratings = $this->ratings($ids);
        $enrollments = Enrollment::whereIn('course_id', $ids);
        $published = $courses->where('is_published', true)->count();
        $eligible = $completion->sum('eligible');
        $completed = $completion->sum('completed');

        return [
            'stats' => [
                'published_courses' => $published,
                'draft_courses' => $courses->count() - $published,
                'unique_students' => (clone $enrollments)->distinct()->count('user_id'),
                'total_enrollments' => $courses->sum('enrollments_count'),
                'eligible_enrollments' => $eligible,
                'completed_enrollments' => $completed,
                'completion_rate' => $eligible > 0 ? (int) round($completed * 100 / $eligible) : null,
                'average_rating' => $ratings['average'],
                'review_count' => $ratings['count'],
            ],
            'enrollment_trend' => $this->enrollmentTrend($ids, $now),
            'learning_activity' => $this->learningActivity($ids, $now, $days),
            'course_completion' => $completion,
            'rating_distribution' => $ratings['distribution'],
            'recent_reviews' => Review::whereIn('course_id', $ids)->with(['user:id,name', 'course:id,title'])
                ->latest()->orderByDesc('id')->limit(3)->get()->map(fn (Review $review) => [
                    'id' => $review->id,
                    'student_name' => $review->user->name,
                    'course_title' => $review->course->title,
                    'rating' => $review->rating,
                    'comment' => $review->comment,
                    'created_at' => $review->created_at,
                ]),
        ];
    }

    private function enrollmentTrend(Collection $ids, CarbonImmutable $now): array
    {
        $start = $now->startOfMonth()->subMonths(5);
        $daily = Enrollment::whereIn('course_id', $ids)->whereBetween('created_at', [$start, $now])
            ->selectRaw('DATE(created_at) as day, COUNT(*) as total')
            ->groupByRaw('DATE(created_at)')->pluck('total', 'day');

        $months = [];
        foreach ($daily as $day => $total) {
            $month = substr($day, 0, 7);
            $months[$month] = ($months[$month] ?? 0) + (int) $total;
        }

        return collect(range(0, 5))->map(function (int $offset) use ($start, $months) {
            $month = $start->addMonths($offset)->format('Y-m');

            return ['month' => $month, 'count' => $months[$month] ?? 0];
        })->all();
    }

    private function learningActivity(Collection $ids, CarbonImmutable $now, int $days): array
    {
        $start = $now->subDays($days - 1)->startOfDay();
        $daily = DB::table('lesson_completions')
            ->join('lessons', 'lessons.id', '=', 'lesson_completions.lesson_id')
            ->join('enrollments', function ($join) {
                $join->on('enrollments.course_id', '=', 'lessons.course_id')
                    ->on('enrollments.user_id', '=', 'lesson_completions.user_id');
            })
            ->whereIn('lessons.course_id', $ids)
            ->whereBetween('lesson_completions.created_at', [$start, $now])
            ->selectRaw('DATE(lesson_completions.created_at) as day, COUNT(*) as total')
            ->groupByRaw('DATE(lesson_completions.created_at)')->pluck('total', 'day');

        return collect(range(0, $days - 1))->map(function (int $offset) use ($start, $daily) {
            $date = $start->addDays($offset)->toDateString();

            return ['date' => $date, 'count' => (int) ($daily[$date] ?? 0)];
        })->all();
    }

    private function courseCompletion(Collection $courses): Collection
    {
        // Each enrollment is complete only when its student has finished every current lesson.
        $progress = DB::table('enrollments')
            ->join('lessons', 'lessons.course_id', '=', 'enrollments.course_id')
            ->leftJoin('lesson_completions', function ($join) {
                $join->on('lesson_completions.lesson_id', '=', 'lessons.id')
                    ->on('lesson_completions.user_id', '=', 'enrollments.user_id');
            })
            ->whereIn('enrollments.course_id', $courses->pluck('id'))
            ->groupBy('enrollments.course_id', 'enrollments.user_id')
            ->selectRaw('enrollments.course_id, COUNT(lessons.id) as lessons, COUNT(lesson_completions.id) as completed');

        $counts = DB::query()->fromSub($progress, 'progress')
            ->whereColumn('lessons', 'completed')->groupBy('course_id')
            ->selectRaw('course_id, COUNT(*) as total')->pluck('total', 'course_id');

        return $courses->map(function ($course) use ($counts) {
            // Courses with no lessons do not yet have a meaningful completion rate.
            $eligible = $course->lessons_count > 0 ? $course->enrollments_count : 0;
            $completed = (int) ($counts[$course->id] ?? 0);

            return [
                'id' => $course->id,
                'title' => $course->title,
                'eligible' => $eligible,
                'completed' => $completed,
                'enrollments' => $course->enrollments_count,
                'rate' => $eligible > 0 ? (int) round($completed * 100 / $eligible) : null,
            ];
        })->values();
    }

    private function ratings(Collection $ids): array
    {
        $counts = Review::whereIn('course_id', $ids)
            ->whereBetween('rating', [1, 5])
            ->selectRaw('rating, COUNT(*) as total')->groupBy('rating')->pluck('total', 'rating');
        $distribution = collect(range(5, 1))->map(fn (int $rating) => [
            'rating' => $rating,
            'count' => (int) ($counts[$rating] ?? 0),
        ]);
        $total = $distribution->sum('count');

        return [
            'count' => $total,
            'average' => $total > 0 ? round($distribution->sum(fn ($row) => $row['rating'] * $row['count']) / $total, 1) : null,
            'distribution' => $distribution,
        ];
    }
}
