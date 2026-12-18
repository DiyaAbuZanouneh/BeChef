<?php

namespace App\Services;

use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\LessonCompletion;
use App\Models\QuizAttempt;
use App\Models\User;
use Illuminate\Support\Collection;

/**
 * A student's progress in every course they are enrolled in.
 *
 * A lesson counts as completed when it was marked complete AND, if it has a quiz,
 * the quiz was passed. This is the same rule the course player uses.
 */
class LearningProgress
{
    public const PASS_SCORE = 60;

    /**
     * One entry per enrolled course, newest enrollment first.
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function forStudent(User $student): Collection
    {
        $enrollments = Enrollment::query()
            ->where('user_id', $student->id)
            ->with(['course' => fn ($query) => $query->with('chef:id,name')])
            ->latest()
            ->latest('id')
            ->get()
            ->filter(fn (Enrollment $enrollment) => $enrollment->course !== null);

        $courseIds = $enrollments->pluck('course_id');

        $lessons = Lesson::query()
            ->whereIn('course_id', $courseIds)
            ->orderBy('sort_order')->orderBy('id')
            ->get(['id', 'course_id', 'sort_order', 'duration_seconds', 'quiz'])
            ->groupBy('course_id');

        $completions = LessonCompletion::where('user_id', $student->id)->get(['lesson_id', 'created_at'])->keyBy('lesson_id');
        $allAttempts = QuizAttempt::where('user_id', $student->id)->get(['lesson_id', 'course_id', 'score', 'created_at']);
        $attempts = $allAttempts->whereNotNull('lesson_id')->groupBy('lesson_id');
        $finalAttempts = $allAttempts->whereNotNull('course_id')->keyBy('course_id');

        return $enrollments->map(function (Enrollment $enrollment) use ($lessons, $completions, $attempts, $finalAttempts) {
            $course = $enrollment->course;
            $courseLessons = $lessons->get($course->id, collect());

            $done = $courseLessons->filter(function (Lesson $lesson) use ($completions, $attempts) {
                if (! $completions->has($lesson->id)) {
                    return false;
                }

                return empty($lesson->quiz)
                    || $attempts->get($lesson->id, collect())->contains(fn ($attempt) => $attempt->score >= self::PASS_SCORE);
            });

            $total = $courseLessons->count();
            $doneCount = $done->count();
            $finalAttempt = $finalAttempts->get($course->id);
            $progress = CourseQuizProgress::calculate($total, $doneCount, CourseQuizProgress::hasFinalAssessment($course->final_quiz),
                $finalAttempt !== null && $finalAttempt->score >= CourseQuizProgress::FINAL_PASS);

            // The newest thing the student did in this course.
            $lastActivity = $courseLessons
                ->flatMap(fn (Lesson $lesson) => collect([$completions->get($lesson->id)])
                    ->merge($attempts->get($lesson->id, collect()))
                    ->filter()
                    ->pluck('created_at'))
                ->push($enrollment->created_at)
                ->push($finalAttempt?->created_at)
                ->max();

            return [
                'course_id' => $course->id,
                'title' => $course->title,
                'image' => $course->image,
                'chef_name' => $course->chef?->name,
                'available' => (bool) $course->is_published,
                'lessons_count' => $total,
                'completed_lessons' => $doneCount,
                'percentage' => $progress['percentage'],
                'status' => match (true) {
                    $progress['completed'] => 'completed',
                    $doneCount > 0 => 'in_progress',
                    default => 'not_started',
                },
                'watch_seconds' => (int) $done->sum('duration_seconds'),
                'next_lesson_id' => $courseLessons->first(fn (Lesson $lesson) => ! $done->contains('id', $lesson->id))?->id,
                'enrolled_at' => $enrollment->created_at,
                'last_activity_at' => $lastActivity,
            ];
        })->values();
    }
}
