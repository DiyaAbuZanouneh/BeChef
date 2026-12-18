<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Course;
use App\Models\User;
use App\Services\CourseQuizProgress;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LearningProgressConsistencyTest extends TestCase
{
    use RefreshDatabase;

    private function questions(int $count): array
    {
        return array_map(fn ($i) => [
            'question' => "Cooking question {$i}",
            'options' => ['A', 'B', 'C', 'D'],
            'correct_index' => 0,
        ], range(1, $count));
    }

    private function course(?array $final = null): Course
    {
        $chef = User::factory()->chef()->create();
        $chef->chefProfile()->create(['status' => 'approved', 'certificate_file' => 'fixture.pdf']);

        return $chef->courses()->create([
            'category_id' => Category::firstOrCreate(['name' => 'Cooking'])->id,
            'title' => 'Cooking', 'price' => 0, 'is_published' => true, 'final_quiz' => $final,
        ]);
    }

    private function lesson(Course $course, int $order, ?array $quiz = null)
    {
        return $course->lessons()->create([
            'title' => "Lesson {$order}", 'youtube_url' => 'https://youtu.be/abcdefghijk',
            'duration_seconds' => 60, 'sort_order' => $order, 'quiz' => $quiz,
        ]);
    }

    private function enroll(Course $course): void
    {
        $student = User::factory()->student()->create();
        $course->enrollments()->create(['user_id' => $student->id, 'amount_paid' => 0]);
        $this->actingAs($student, 'sanctum');
    }

    private function answers(int $correct): array
    {
        return array_map(fn ($i) => ['question_id' => $i, 'option_id' => 0], range(0, $correct - 1));
    }

    public function test_final_assessment_and_course_lists_follow_the_same_progress(): void
    {
        $course = $this->course($this->questions(10));
        $first = $this->lesson($course, 1);
        $second = $this->lesson($course, 2, $this->questions(5));
        $third = $this->lesson($course, 3);
        $this->enroll($course);
        $base = "/api/student/courses/{$course->id}";

        $this->getJson("$base/learn")->assertOk()->assertJsonPath('progress.percentage', 0);
        $this->postJson("$base/lessons/{$first->id}/complete")->assertOk()
            ->assertJsonPath('learning.progress.percentage', 25)->assertJsonPath('became_complete', false);
        $this->postJson("$base/lessons/{$first->id}/complete")->assertOk()
            ->assertJsonPath('learning.progress.completed_lessons', 1);
        $lessonUrl = "$base/lessons/{$second->id}/quiz";
        $version = $this->getJson($lessonUrl)->assertOk()->json('version');
        $this->postJson($lessonUrl, ['version' => $version, 'answers' => $this->answers(2)])
            ->assertOk()->assertJsonPath('learning.progress.percentage', 25);
        $this->postJson($lessonUrl, ['version' => $version, 'answers' => $this->answers(3)])
            ->assertOk()->assertJsonPath('learning.progress.percentage', 50);
        $this->postJson($lessonUrl, ['version' => $version, 'answers' => []])
            ->assertOk()->assertJsonPath('result.best_score', 60)->assertJsonPath('learning.progress.percentage', 50);
        $this->postJson("$base/lessons/{$third->id}/complete")->assertOk()
            ->assertJsonPath('learning.progress.percentage', 75)->assertJsonPath('learning.final_assessment.unlocked', true)
            ->assertJsonPath('became_complete', false);
        $this->getJson('/api/student/dashboard')->assertOk()->assertJsonPath('data.continue.id', $course->id)
            ->assertJsonPath('data.continue.percentage', 75);
        $finalUrl = "$base/final-quiz";
        $version = $this->getJson($finalUrl)->assertOk()->json('version');
        $this->postJson($finalUrl, ['version' => $version, 'answers' => $this->answers(6)])
            ->assertOk()->assertJsonPath('learning.progress.percentage', 75)->assertJsonPath('became_complete', false);
        $this->postJson($finalUrl, ['version' => $version, 'answers' => $this->answers(7)])
            ->assertOk()->assertJsonPath('learning.progress.percentage', 100)->assertJsonPath('became_complete', true);
        $this->postJson($finalUrl, ['version' => $version, 'answers' => []])
            ->assertOk()->assertJsonPath('result.best_score', 70)->assertJsonPath('became_complete', false)
            ->assertJsonPath('learning.progress.completed', true);
        $this->postJson($finalUrl, ['version' => $version, 'answers' => $this->answers(7)])
            ->assertOk()->assertJsonPath('became_complete', false);
        $this->getJson("$base/learn")->assertOk()->assertJsonPath('progress.percentage', 100);
        $this->getJson('/api/student/courses?status=completed')->assertOk()
            ->assertJsonPath('data.0.percentage', 100)->assertJsonPath('data.0.status', 'completed');
        $this->getJson('/api/student/dashboard')->assertOk()->assertJsonPath('data.continue', null)
            ->assertJsonPath('data.stats.completed_courses', 1);
        $this->assertDatabaseCount('lesson_completions', 3);
        $this->assertDatabaseCount('quiz_attempts', 2);
    }

    public function test_course_without_final_completes_on_the_last_lesson_in_display_order(): void
    {
        $course = $this->course();
        $last = $this->lesson($course, 3);
        $first = $this->lesson($course, 1);
        $second = $this->lesson($course, 2);
        $this->enroll($course);
        $base = "/api/student/courses/{$course->id}";

        $this->getJson('/api/student/courses')->assertOk()->assertJsonPath('data.0.next_lesson_id', $first->id);
        $this->postJson("$base/lessons/{$first->id}/complete")->assertOk()->assertJsonPath('learning.progress.percentage', 33);
        $this->postJson("$base/lessons/{$second->id}/complete")->assertOk()->assertJsonPath('learning.progress.percentage', 66);
        $this->postJson("$base/lessons/{$last->id}/complete")->assertOk()
            ->assertJsonPath('learning.progress.percentage', 100)->assertJsonPath('became_complete', true);
        $this->postJson("$base/lessons/{$last->id}/complete")->assertOk()->assertJsonPath('became_complete', false);
        $this->getJson("$base/learn")->assertOk()->assertJsonPath('final_assessment', null)
            ->assertJsonPath('progress.completed', true);
        $this->assertDatabaseCount('lesson_completions', 3);
    }

    public function test_calculation_handles_incomplete_final_and_invalid_counts(): void
    {
        $this->assertSame(25, CourseQuizProgress::calculate(3, 1, true, true)['percentage']);
        $this->assertSame(75, CourseQuizProgress::calculate(3, 3, true, false)['percentage']);
        $this->assertSame(100, CourseQuizProgress::calculate(3, 9, true, true)['percentage']);
        $this->assertSame(0, CourseQuizProgress::calculate(0, 0, true, true)['percentage']);
        $this->assertFalse(CourseQuizProgress::calculate(0, 0, false, false)['completed']);
        $this->assertFalse(CourseQuizProgress::hasFinalAssessment([]));
        $this->assertFalse(CourseQuizProgress::hasFinalAssessment([['question' => 'Incomplete']]));
    }
}
