<?php

namespace App\Console\Commands;

use App\Models\Badge;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\LessonCompletion;
use App\Models\QuizAttempt;
use App\Models\User;
use App\Models\UserBadge;
use App\Services\LearningProgress;
use Illuminate\Console\Command;

class SeedStudentDemo extends Command
{
    protected $signature = 'demo:student {email : Email of an existing student account} {--reset : First delete this student\'s enrollments, progress and badges}';

    protected $description = 'Fill a student account with demo learning data (local development only)';

    public function handle(): int
    {
        if (app()->isProduction()) {
            $this->error('This command is for local development only.');

            return self::FAILURE;
        }

        $student = User::where('email', $this->argument('email'))->first();
        if (! $student || $student->role !== 'student') {
            $this->error('No student account with that email.');

            return self::FAILURE;
        }

        if ($this->option('reset')) {
            if (! $this->confirm("Delete ALL enrollments, progress, quiz attempts and badges of {$student->email}?")) {
                return self::SUCCESS;
            }
            UserBadge::where('user_id', $student->id)->delete();
            QuizAttempt::where('user_id', $student->id)->delete();
            LessonCompletion::where('user_id', $student->id)->delete();
            Enrollment::where('user_id', $student->id)->delete();
        }

        $courses = Course::where('is_published', true)->with('lessons')->orderBy('id')->limit(3)->get();
        if ($courses->isEmpty()) {
            $this->error('There are no published courses. Run the seeders first.');

            return self::FAILURE;
        }

        foreach ($courses as $index => $course) {
            // Demo data: no "new student" notifications for the course chefs.
            Enrollment::withoutEvents(fn () => Enrollment::firstOrCreate(
                ['user_id' => $student->id, 'course_id' => $course->id],
                ['amount_paid' => $course->price ?? 0],
            ));

            // First two courses: finished (enough lessons for a badge). Third: started with one lesson.
            $lessons = match ($index) {
                0, 1 => $course->lessons,
                default => $course->lessons->take(1),
            };

            foreach ($lessons as $lesson) {
                LessonCompletion::firstOrCreate(['user_id' => $student->id, 'lesson_id' => $lesson->id]);

                if (! empty($lesson->quiz)) {
                    QuizAttempt::firstOrCreate(
                        ['user_id' => $student->id, 'lesson_id' => $lesson->id],
                        ['answers' => array_map(fn ($question) => $question['correct_index'] ?? 0, $lesson->quiz), 'score' => 100],
                    );
                }
            }
        }

        // Award the badges these numbers really earn (UserBadge::create sends the notification).
        $courseProgress = app(LearningProgress::class)->forStudent($student);
        $current = [
            'lessons_count' => (int) $courseProgress->sum('completed_lessons'),
            'watch_minutes' => intdiv((int) $courseProgress->sum('watch_seconds'), 60),
        ];
        $awarded = 0;
        foreach (Badge::all() as $badge) {
            if (($current[$badge->type] ?? 0) >= $badge->threshold
                && ! UserBadge::where('user_id', $student->id)->where('badge_id', $badge->id)->exists()) {
                UserBadge::create(['user_id' => $student->id, 'badge_id' => $badge->id]);
                $awarded++;
            }
        }

        $this->info("Done for {$student->email}: {$courses->count()} courses, {$current['lessons_count']} lessons completed, {$current['watch_minutes']} minutes learned, {$awarded} new badge(s).");

        return self::SUCCESS;
    }
}
