<?php

namespace App\Services;

use App\Models\Course;
use App\Models\QuizAttempt;
use Illuminate\Database\Eloquent\Builder;

class CourseQuizProgress
{
    public const LESSON_PASS = 60;
    public const FINAL_PASS = 70;

    public static function enrolledCourse(int $id, int $userId, bool $lock = false): Course
    {
        $query = Course::query()->where('is_published', true)
            ->whereHas('chef', fn (Builder $chef) => $chef->where('role', 'chef')
                ->whereHas('chefProfile', fn (Builder $profile) => $profile->where('status', 'approved')));
        $course = ($lock ? $query->lockForUpdate() : $query)->findOrFail($id);
        abort_unless($course->enrollments()->where('user_id', $userId)->exists(), 403);
        return $course;
    }

    public static function forStudent(Course $course, int $userId): array
    {
        $lessons = $course->lessons()->orderBy('id')
            ->withExists(['completions as recorded_completion' => fn (Builder $query) => $query->where('user_id', $userId)])
            ->get();
        $attempts = QuizAttempt::where('user_id', $userId)->whereIn('lesson_id', $lessons->pluck('id'))
            ->pluck('score', 'lesson_id');
        $lessons = $lessons->map(function ($lesson) use ($attempts) {
            $hasQuiz = ! empty($lesson->quiz);
            $score = $attempts->get($lesson->id);
            $passed = $hasQuiz && $score !== null && $score >= self::LESSON_PASS;
            return [
                'id' => $lesson->id,
                'title' => $lesson->title,
                'youtube_url' => $lesson->youtube_url,
                'duration_seconds' => $lesson->duration_seconds,
                'has_quiz' => $hasQuiz,
                'question_count' => is_array($lesson->quiz) ? count($lesson->quiz) : 0,
                'quiz_attempted' => $hasQuiz && $score !== null,
                'quiz_passed' => $passed,
                'quiz_best_score' => $hasQuiz ? $score : null,
                'completed' => $lesson->recorded_completion && (! $hasQuiz || $passed),
            ];
        });
        $total = $lessons->count();
        $completed = $lessons->where('completed', true)->count();
        $hasFinal = self::hasFinalAssessment($course->final_quiz);
        $finalScore = $hasFinal ? QuizAttempt::where('user_id', $userId)->where('course_id', $course->id)->value('score') : null;
        $unlocked = $total > 0 && $completed === $total;
        $finalPassed = $unlocked && $hasFinal && $finalScore !== null && $finalScore >= self::FINAL_PASS;
        $progress = self::calculate($total, $completed, $hasFinal, $finalPassed);

        return [
            'lessons' => $lessons,
            'final_assessment' => $hasFinal ? [
                'question_count' => is_array($course->final_quiz) ? count($course->final_quiz) : 0,
                'passing_score' => self::FINAL_PASS,
                'unlocked' => $unlocked,
                'passed' => $finalPassed,
                'best_score' => $finalScore,
            ] : null,
            'progress' => [
                ...$progress,
                'passed_quizzes' => $lessons->where('quiz_passed', true)->count() + (int) $finalPassed,
                'total_quizzes' => $lessons->where('has_quiz', true)->count() + (int) $hasFinal,
            ],
        ];
    }

    public static function hasFinalAssessment(mixed $questions): bool
    {
        if (! is_array($questions) || ! $questions || ! array_is_list($questions)) {
            return false;
        }

        foreach ($questions as $question) {
            if (! is_array($question) || ! is_string($question['question'] ?? null)
                || trim($question['question']) === '' || ! is_array($question['options'] ?? null)
                || ! array_is_list($question['options']) || count($question['options']) < 2
                || ! is_int($question['correct_index'] ?? null) || ! isset($question['options'][$question['correct_index']])) {
                return false;
            }
            foreach ($question['options'] as $option) {
                if (! is_string($option) || trim($option) === '') {
                    return false;
                }
            }
        }

        return true;
    }

    public static function calculate(int $total, int $completed, bool $hasFinal, bool $finalPassed): array
    {
        $total = max(0, $total);
        $completed = min($total, max(0, $completed));
        $finalPassed = $hasFinal && $finalPassed && $total > 0 && $completed === $total;
        $units = $total + (int) $hasFinal;
        $done = $completed + (int) $finalPassed;
        return [
            'completed_lessons' => $completed,
            'total_lessons' => $total,
            'percentage' => $total > 0 ? intdiv($done * 100, $units) : 0,
            'completed' => $total > 0 && $completed === $total && (! $hasFinal || $finalPassed),
        ];
    }
}
