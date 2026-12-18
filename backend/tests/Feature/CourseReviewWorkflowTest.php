<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CourseReviewWorkflowTest extends TestCase
{
    use RefreshDatabase;

    private function fixture(bool $final = false): array
    {
        $chef = User::factory()->chef()->create();
        $chef->chefProfile()->create(['status' => 'approved', 'certificate_file' => 'fixture.pdf']);
        $course = $chef->courses()->create([
            'category_id' => Category::create(['name' => 'Cooking'])->id,
            'title' => 'Cooking', 'is_published' => true,
            'final_quiz' => $final ? [['question' => 'Question?', 'options' => ['A', 'B'], 'correct_index' => 0]] : null,
        ]);
        $lesson = $course->lessons()->create([
            'title' => 'Lesson', 'youtube_url' => 'https://youtu.be/abcdefghijk',
            'duration_seconds' => 60, 'sort_order' => 1,
        ]);
        $student = User::factory()->student()->create();
        $course->enrollments()->create(['user_id' => $student->id, 'amount_paid' => 0]);
        return [$course, $lesson, $student];
    }

    public function test_review_follows_verified_completion_and_can_be_maintained(): void
    {
        [$course, $lesson, $student] = $this->fixture(true);
        $this->actingAs($student, 'sanctum');
        $base = "/api/student/courses/{$course->id}";
        $review = "$base/review";
        $this->getJson("/api/courses/{$course->id}")->assertJsonPath('student.can_review', false);
        $this->postJson("$base/lessons/{$lesson->id}/complete")->assertOk()
            ->assertJsonPath('learning.progress.percentage', 50);
        $this->getJson("/api/courses/{$course->id}")->assertJsonPath('student.can_review', false);
        $version = $this->getJson("$base/final-quiz")->assertOk()->json('version');
        $this->postJson("$base/final-quiz", ['version' => $version, 'answers' => [['question_id' => 0, 'option_id' => 0]]])->assertOk();
        $this->getJson("/api/courses/{$course->id}")->assertJsonPath('student.can_review', true);
        $this->putJson($review, ['rating' => 1, 'comment' => str_repeat('a', 1000)])->assertOk();
        $original = $course->reviews()->firstOrFail();
        $this->putJson($review, ['rating' => 5, 'comment' => str_repeat('b', 1001)])->assertUnprocessable();
        $this->putJson($review, ['rating' => 5])->assertOk();
        $this->assertSame($original->id, $course->reviews()->firstOrFail()->id);
        $this->putJson($review, ['rating' => 3, 'comment' => null])->assertOk();
        $this->assertNull($course->reviews()->firstOrFail()->comment);
        $this->deleteJson($review)->assertOk();
        $this->getJson("/api/courses/{$course->id}")->assertJsonPath('course.review_count', 0)
            ->assertJsonPath('course.average_rating', null)->assertJsonPath('student.can_review', true);
        $this->putJson($review, ['rating' => 4])->assertOk();
        $this->assertDatabaseCount('reviews', 1);
    }

    public function test_historical_comment_is_preserved_when_unchanged(): void
    {
        [$course, $lesson, $student] = $this->fixture();
        $student->lessonCompletions()->create(['lesson_id' => $lesson->id]);
        $original = $course->reviews()->create(['user_id' => $student->id, 'rating' => 2, 'comment' => str_repeat('x', 1200)]);
        $this->actingAs($student, 'sanctum');
        $url = "/api/student/courses/{$course->id}/review";
        $this->putJson($url, ['rating' => 4, 'comment' => $original->comment])->assertOk();
        $this->putJson($url, ['rating' => 5])->assertOk();
        $this->assertSame($original->comment, $original->fresh()->comment);
        $this->assertEquals($original->created_at, $original->fresh()->created_at);
        $this->putJson($url, ['rating' => 5, 'comment' => str_repeat('y', 1200)])->assertUnprocessable();
    }

    public function test_course_without_final_allows_rating_only_review_after_completion(): void
    {
        [$course, $lesson, $student] = $this->fixture();
        $this->actingAs($student, 'sanctum');
        $base = "/api/student/courses/{$course->id}";
        $this->getJson("/api/courses/{$course->id}")->assertJsonPath('student.can_review', false);
        $this->postJson("$base/lessons/{$lesson->id}/complete")->assertOk()
            ->assertJsonPath('learning.progress.percentage', 100);
        $this->putJson("$base/review", ['rating' => 5])->assertOk();
        $this->assertNull($course->reviews()->firstOrFail()->comment);
        $this->putJson("$base/review", ['rating' => 5])->assertOk();
        $this->assertDatabaseCount('reviews', 1);
    }

    public function test_list_filters_and_order_do_not_change_overall_statistics(): void
    {
        [$course] = $this->fixture();
        foreach ([1, 5, 5, 5, 5, 5, 5, 5, 3] as $rating) {
            $course->reviews()->create(['user_id' => User::factory()->student()->create()->id, 'rating' => $rating]);
        }
        $url = "/api/courses/{$course->id}/reviews";
        $this->getJson($url)->assertOk()->assertJsonCount(6, 'reviews')->assertJsonPath('pagination.total', 9);
        $first = $this->getJson("$url?rating=5&sort=oldest")->assertOk()->assertJsonPath('pagination.total', 7)->json('reviews.0.id');
        $this->getJson("$url?rating=5&sort=oldest&page=2")->assertOk()->assertJsonCount(1, 'reviews');
        $last = $this->getJson("$url?rating=5&sort=newest")->assertOk()->json('reviews.0.id');
        $this->assertLessThan($last, $first);
        $this->getJson("$url?rating=1&sort=oldest&page=2")->assertOk()->assertJsonCount(0, 'reviews');
        $this->getJson("/api/courses/{$course->id}")->assertOk()->assertJsonPath('course.review_count', 9)
            ->assertJsonPath('course.distribution.0.count', 7);
    }
}
