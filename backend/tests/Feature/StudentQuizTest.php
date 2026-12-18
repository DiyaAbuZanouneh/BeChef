<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Course;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StudentQuizTest extends TestCase
{
    use RefreshDatabase;

    private function questions(int $count): array
    {
        return array_map(fn ($i) => [
            'question' => "Question {$i}", 'options' => ['One', 'Two', 'Three', 'Four'],
            'correct_index' => $i % 4,
        ], range(0, $count - 1));
    }

    private function course(?array $final = null): Course
    {
        $chef = User::factory()->chef()->create();
        $chef->chefProfile()->create(['status' => 'approved', 'certificate_file' => 'private.pdf']);
        return $chef->courses()->create([
            'category_id' => Category::firstOrCreate(['name' => 'Cooking'])->id,
            'title' => 'Cooking', 'price' => 0, 'is_published' => true, 'final_quiz' => $final,
        ]);
    }

    private function lesson(Course $course, ?array $quiz = null)
    {
        return $course->lessons()->create([
            'title' => 'Lesson', 'youtube_url' => 'https://youtu.be/abcdefghijk',
            'duration_seconds' => 60, 'sort_order' => $course->lessons()->count() + 1, 'quiz' => $quiz,
        ]);
    }

    private function enrolled(Course $course): User
    {
        $student = User::factory()->student()->create();
        $course->enrollments()->create(['user_id' => $student->id, 'amount_paid' => 0]);
        $this->actingAs($student, 'sanctum');
        return $student;
    }

    private function answers(int $correct): array
    {
        return array_map(fn ($i) => ['question_id' => $i, 'option_id' => $i % 4], range(0, $correct - 1));
    }

    public function test_lesson_quiz_grading_best_attempt_and_protected_answers(): void
    {
        $course = $this->course();
        $lesson = $this->lesson($course, $this->questions(5));
        $student = $this->enrolled($course);
        $url = "/api/student/courses/{$course->id}/lessons/{$lesson->id}/quiz";
        $taking = $this->getJson($url)->assertOk()->assertJsonCount(5, 'questions');
        $version = $taking->json('version');
        foreach ($taking->json('questions') as $question) {
            $this->assertArrayNotHasKey('correct_index', $question);
            $this->assertArrayNotHasKey('correct_id', $question);
            $this->assertEqualsCanonicalizing([0, 1, 2, 3], array_column($question['options'], 'id'));
        }
        $this->postJson($url, ['version' => $version, 'answers' => $this->answers(2)])
            ->assertOk()->assertJsonPath('result.score', 40)->assertJsonPath('result.passed', false)
            ->assertJsonPath('result.incorrect_count', 3)->assertJsonPath('result.review.2.status', 'unanswered')
            ->assertJsonMissingPath('result.review.2.correct_id')->assertJsonPath('learning.progress.percentage', 0);
        $this->getJson("$url/best")->assertOk()->assertJsonMissingPath('result.review.0.correct_id');
        $this->postJson($url, ['version' => $version, 'answers' => $this->answers(3)])
            ->assertOk()->assertJsonPath('result.score', 60)->assertJsonPath('result.passed', true)
            ->assertJsonPath('result.review.4.correct_id', 0)->assertJsonPath('became_complete', true)
            ->assertJsonPath('learning.progress.percentage', 100);
        $this->assertDatabaseHas('lesson_completions', ['user_id' => $student->id, 'lesson_id' => $lesson->id]);
        $this->postJson($url, ['version' => $version, 'answers' => []])
            ->assertOk()->assertJsonPath('result.score', 0)->assertJsonPath('result.best_score', 60)
            ->assertJsonPath('became_complete', false)->assertJsonPath('learning.progress.completed', true)
            ->assertJsonMissingPath('result.review.0.correct_id');
        $this->postJson($url, ['version' => $version, 'answers' => $this->answers(3)])->assertOk()->assertJsonPath('became_complete', false);
        $this->assertDatabaseCount('quiz_attempts', 1);
        $this->assertDatabaseCount('lesson_completions', 1);
        $this->getJson("$url/best")->assertOk()->assertJsonPath('result.score', 60)->assertJsonPath('result.review.4.correct_id', 0);
    }

    public function test_final_quiz_prerequisites_progress_review_eligibility_and_retry(): void
    {
        $course = $this->course($this->questions(10));
        $manual = $this->lesson($course);
        $quiz = $this->lesson($course, $this->questions(5));
        $this->enrolled($course);
        $base = "/api/student/courses/{$course->id}";
        $final = "$base/final-quiz";
        $this->getJson($final)->assertForbidden();
        $this->postJson("$base/lessons/{$quiz->id}/complete")->assertUnprocessable();
        $this->postJson("$base/lessons/{$manual->id}/complete")->assertOk()
            ->assertJsonPath('learning.progress.percentage', 33)->assertJsonPath('became_complete', false);
        $this->postJson("$base/lessons/{$manual->id}/complete")->assertOk()->assertJsonPath('learning.progress.completed_lessons', 1);
        $lessonUrl = "$base/lessons/{$quiz->id}/quiz";
        $version = $this->getJson($lessonUrl)->assertOk()->json('version');
        $this->postJson($lessonUrl, ['version' => $version, 'answers' => $this->answers(3)])
            ->assertOk()->assertJsonPath('learning.progress.percentage', 66)->assertJsonPath('learning.final_assessment.unlocked', true);
        $this->getJson("/api/courses/{$course->id}")->assertOk()->assertJsonPath('student.can_review', false)
            ->assertJsonMissingPath('course.final_quiz');
        $this->putJson("$base/review", ['rating' => 5])->assertForbidden();
        $version = $this->getJson($final)->assertOk()->assertJsonPath('passing_score', 70)->json('version');
        $this->postJson($final, ['version' => $version, 'answers' => $this->answers(6)])
            ->assertOk()->assertJsonPath('result.passed', false)->assertJsonPath('learning.progress.percentage', 66);
        $this->postJson($final, ['version' => $version, 'answers' => $this->answers(7)])
            ->assertOk()->assertJsonPath('result.passed', true)->assertJsonPath('result.score', 70)
            ->assertJsonPath('learning.progress.total_lessons', 2)->assertJsonPath('learning.progress.percentage', 100)
            ->assertJsonPath('became_complete', true);
        $this->postJson($final, ['version' => $version, 'answers' => []])
            ->assertOk()->assertJsonPath('result.best_score', 70)->assertJsonPath('became_complete', false);
        $this->getJson("/api/courses/{$course->id}")->assertOk()->assertJsonPath('student.can_review', true);
        $this->assertDatabaseHas('quiz_attempts', ['course_id' => $course->id, 'lesson_id' => null, 'score' => 70]);
        $this->assertDatabaseCount('quiz_attempts', 2);
    }

    public function test_invalid_changed_quizzes_and_authorization(): void
    {
        $course = $this->course();
        $lesson = $this->lesson($course, $this->questions(3));
        $other = $this->course($this->questions(10));
        $otherLesson = $this->lesson($other, $this->questions(3));
        $url = "/api/student/courses/{$course->id}/lessons/{$lesson->id}/quiz";
        $this->getJson($url)->assertUnauthorized();
        $this->actingAs(User::factory()->chef()->create(), 'sanctum')->getJson($url)->assertForbidden();
        $this->actingAs(User::factory()->student()->create(), 'sanctum')->getJson($url)->assertForbidden();
        $this->enrolled($course);
        $this->getJson("/api/student/courses/{$course->id}/lessons/{$otherLesson->id}/quiz")->assertNotFound();
        $this->getJson("/api/student/courses/{$other->id}/final-quiz")->assertForbidden();
        $version = $this->getJson($url)->assertOk()->json('version');
        $this->postJson($url, ['version' => $version, 'answers' => [['question_id' => 99, 'option_id' => 1]]])->assertUnprocessable();
        $this->postJson($url, ['version' => $version, 'answers' => [['question_id' => 0, 'option_id' => 9]]])->assertUnprocessable();
        $this->postJson($url, ['version' => $version, 'answers' => [['question_id' => 0, 'option_id' => 0], ['question_id' => 0, 'option_id' => 1]]])->assertUnprocessable();
        $lesson->update(['quiz' => $this->questions(4)]);
        $this->postJson($url, ['version' => $version, 'answers' => []])->assertConflict();
        $lesson->update(['quiz' => []]);
        $this->getJson($url)->assertUnprocessable();
        $empty = $this->course($this->questions(10));
        $this->enrolled($empty);
        $this->getJson("/api/student/courses/{$empty->id}/final-quiz")->assertForbidden();
        $this->assertDatabaseCount('quiz_attempts', 0);
    }

    public function test_score_is_floored_and_never_rounded_into_a_pass(): void
    {
        $course = $this->course();
        $lesson = $this->lesson($course, $this->questions(101));
        $this->enrolled($course);
        $url = "/api/student/courses/{$course->id}/lessons/{$lesson->id}/quiz";
        $version = $this->getJson($url)->assertOk()->json('version');
        $this->postJson($url, ['version' => $version, 'answers' => $this->answers(60)])
            ->assertOk()->assertJsonPath('result.score', 59)->assertJsonPath('result.passed', false);
        $this->assertDatabaseHas('quiz_attempts', ['lesson_id' => $lesson->id, 'score' => 59]);
        $this->assertDatabaseCount('lesson_completions', 0);
    }

    public function test_final_threshold_and_more_precise_best_attempt_comparison(): void
    {
        $course = $this->course($this->questions(201));
        $manual = $this->lesson($course);
        $student = $this->enrolled($course);
        $base = "/api/student/courses/{$course->id}";
        $this->postJson("$base/lessons/{$manual->id}/complete")->assertOk();
        $url = "$base/final-quiz";
        $version = $this->getJson($url)->assertOk()->json('version');
        // 139/201 and 140/201 both display 69%, but the second attempt is better.
        $this->postJson($url, ['version' => $version, 'answers' => $this->answers(139)])
            ->assertOk()->assertJsonPath('result.score', 69)->assertJsonPath('result.passed', false);
        $this->postJson($url, ['version' => $version, 'answers' => $this->answers(140)])
            ->assertOk()->assertJsonPath('result.score', 69)->assertJsonPath('result.passed', false);
        $this->assertSame(140, $student->quizAttempts()->first()->answers['correct_count']);
        $this->postJson($url, ['version' => $version, 'answers' => $this->answers(139)])->assertOk();
        $this->assertSame(140, $student->quizAttempts()->first()->answers['correct_count']);
        $this->postJson($url, ['version' => $version, 'answers' => $this->answers(141)])
            ->assertOk()->assertJsonPath('result.score', 70)->assertJsonPath('result.passed', true);
        $this->assertDatabaseCount('quiz_attempts', 1);
    }
}
