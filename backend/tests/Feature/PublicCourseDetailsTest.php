<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicCourseDetailsTest extends TestCase
{
    use RefreshDatabase;

    public function test_related_courses_prioritize_category_then_rank_and_fill(): void
    {
        $chef = User::factory()->chef()->create();
        $chef->chefProfile()->create(['status' => 'approved', 'certificate_file' => 'private.pdf']);
        $pending = User::factory()->chef()->create();
        $pending->chefProfile()->create(['status' => 'pending', 'certificate_file' => 'private.pdf']);
        $category = Category::create(['name' => 'Cooking']);
        $other = Category::create(['name' => 'Baking']);
        $student = User::factory()->student()->create();
        $secondStudent = User::factory()->student()->create();
        $make = fn ($owner, $group, $title, $published = true) => $owner->courses()->create([
            'category_id' => $group->id, 'title' => $title, 'is_published' => $published,
        ]);
        $course = $make($chef, $category, 'Current');
        $same = $make($chef, $category, 'Same category');
        $sameRated = $make($chef, $category, 'Same rated');
        $sameRated->reviews()->create(['user_id' => $student->id, 'rating' => 3]);
        $make($chef, $category, 'Draft', false);
        $make($pending, $category, 'Pending chef');
        $fallback = $make($chef, $other, 'Fallback');
        $fallback->reviews()->create(['user_id' => $student->id, 'rating' => 5]);
        $popular = $make($chef, $other, 'Popular fallback');
        $popular->reviews()->create(['user_id' => $student->id, 'rating' => 5]);
        $popular->reviews()->create(['user_id' => $secondStudent->id, 'rating' => 5]);
        $make($chef, $other, 'Unrated fallback');

        $response = $this->getJson("/api/courses/{$course->id}")->assertOk()->assertJsonCount(4, 'related');
        $this->assertSame([$sameRated->id, $same->id, $popular->id, $fallback->id], array_column($response->json('related'), 'id'));
        $newer = $make($chef, $other, 'Newer fallback');
        $newer->reviews()->create(['user_id' => $student->id, 'rating' => 5]);
        $response = $this->getJson("/api/courses/{$course->id}")->assertOk();
        $this->assertSame([$sameRated->id, $same->id, $popular->id, $newer->id], array_column($response->json('related'), 'id'));
    }

    public function test_public_metadata_and_review_authorization(): void
    {
        $chef = User::factory()->chef()->create();
        $chef->chefProfile()->create(['status' => 'approved', 'certificate_file' => 'private.pdf']);
        $category = Category::create(['name' => 'Cooking']);
        $course = $chef->courses()->create(['category_id' => $category->id, 'title' => 'Course', 'is_published' => true]);
        $draft = $chef->courses()->create(['category_id' => $category->id, 'title' => 'Draft']);
        $related = $chef->courses()->create(['category_id' => $category->id, 'title' => 'Related', 'is_published' => true]);
        $lesson = $course->lessons()->create(['title' => 'First', 'youtube_url' => 'https://youtu.be/private', 'duration_seconds' => 120, 'sort_order' => 1, 'quiz' => [['correct_index' => 1]]]);
        $course->recipes()->create(['title' => 'Recipe', 'ingredients' => ['secret'], 'steps' => ['secret'], 'prep_time_minutes' => 10]);
        $student = User::factory()->student()->create();
        $other = User::factory()->student()->create();
        $course->enrollments()->create(['user_id' => $other->id, 'amount_paid' => 0]);
        $course->reviews()->create(['user_id' => $other->id, 'rating' => 4]);
        $url = "/api/courses/{$course->id}";
        $reviewUrl = "/api/student/courses/{$course->id}/review";

        $this->getJson($url)->assertOk()
            ->assertJsonPath('course.lessons.0.has_quiz', true)
            ->assertJsonPath('course.duration_seconds', 120)
            ->assertJsonPath('course.recipe_count', 1)
            ->assertJsonPath('course.instructor.students_count', 1)
            ->assertJsonPath('course.average_rating', 4)
            ->assertJsonPath('student.enrolled', false)
            ->assertJsonPath('related.0.id', $related->id)
            ->assertJsonMissingPath('course.lessons.0.youtube_url')
            ->assertJsonMissingPath('course.lessons.0.quiz')
            ->assertJsonMissingPath('course.recipes.0.ingredients')
            ->assertJsonMissingPath('course.recipes.0.steps')
            ->assertJsonMissingPath('course.instructor.certificate_file');
        $this->getJson("/api/courses/{$draft->id}")->assertNotFound();
        $this->putJson($reviewUrl, ['rating' => 5])->assertUnauthorized();
        $this->actingAs($student, 'sanctum');
        $this->putJson($reviewUrl, ['rating' => 5])->assertForbidden();
        $course->enrollments()->create(['user_id' => $student->id, 'amount_paid' => 0]);
        $this->putJson($reviewUrl, ['rating' => 5])->assertForbidden();
        $student->lessonCompletions()->create(['lesson_id' => $lesson->id]);
        $this->getJson($url)->assertOk()->assertJsonPath('student.can_review', false);
        $this->putJson($reviewUrl, ['rating' => 5])->assertForbidden();
        $student->quizAttempts()->create(['lesson_id' => $lesson->id, 'answers' => [1], 'score' => 100]);
        $this->getJson($url)->assertOk()->assertJsonPath('student.can_review', true);
        $this->putJson($reviewUrl, ['rating' => 6])->assertUnprocessable();
        $this->putJson($reviewUrl, ['rating' => 5, 'comment' => 'Great'])->assertOk();
        $this->putJson($reviewUrl, ['rating' => 3])->assertOk();
        $this->assertDatabaseCount('reviews', 2);
        $this->assertDatabaseHas('reviews', ['user_id' => $other->id, 'rating' => 4]);
        $this->getJson("{$url}/reviews")->assertOk()->assertJsonPath('pagination.total', 2)
            ->assertJsonMissingPath('reviews.0.user.email');

        $related->enrollments()->create(['user_id' => $student->id, 'amount_paid' => 0]);
        $this->putJson("/api/student/courses/{$related->id}/review", ['rating' => 5])->assertForbidden();
        for ($index = 0; $index < 5; $index++) {
            $reviewer = User::factory()->student()->create();
            $course->reviews()->create(['user_id' => $reviewer->id, 'rating' => 5]);
        }
        $this->getJson("{$url}/reviews")->assertOk()->assertJsonCount(6, 'reviews')
            ->assertJsonPath('pagination.total', 7)->assertJsonPath('pagination.last_page', 2);
        $this->getJson("{$url}/reviews?page=2")->assertOk()->assertJsonCount(1, 'reviews');
        $this->getJson("{$url}/reviews?page=0")->assertUnprocessable();
        $this->getJson($url)->assertOk()->assertJsonPath('course.distribution.0.count', 5);
        $this->actingAs($chef, 'sanctum')->putJson($reviewUrl, ['rating' => 5])->assertForbidden();
        $chef->chefProfile()->update(['status' => 'pending']);
        $this->getJson($url)->assertNotFound();
        $this->getJson("{$url}/reviews")->assertNotFound();
    }
}
