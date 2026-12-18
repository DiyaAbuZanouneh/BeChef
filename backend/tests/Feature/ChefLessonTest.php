<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Course;
use App\Models\Lesson;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ChefLessonTest extends TestCase
{
    use RefreshDatabase;

    private const VIDEO = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

    private function createChef(string $status = 'approved'): User
    {
        $chef = User::factory()->chef()->create();
        $chef->chefProfile()->create(['certificate_file' => 'certificates/test.pdf', 'status' => $status]);

        return $chef;
    }

    private function createCourseFor(User $chef): Course
    {
        $category = Category::firstOrCreate(['name' => 'Baking']);

        return $chef->courses()->create(['title' => 'Bread', 'category_id' => $category->id]);
    }

    private function createLesson(Course $course, string $title = 'Dough', int $order = 1): Lesson
    {
        return $course->lessons()->create([
            'title' => $title,
            'youtube_url' => self::VIDEO,
            'duration_seconds' => 60,
            'sort_order' => $order,
        ]);
    }

    public function test_chef_adds_a_lesson_and_it_goes_last(): void
    {
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);
        $this->createLesson($course);

        Sanctum::actingAs($chef);
        $this->postJson("/api/chef/courses/{$course->id}/lessons", [
            'title' => 'Baking',
            'youtube_url' => 'https://youtu.be/dQw4w9WgXcQ',
        ])->assertNoContent();

        $lesson = $course->lessons()->get()->last();
        $this->assertSame('Baking', $lesson->title);
        $this->assertSame(2, $lesson->sort_order);
        $this->assertSame(self::VIDEO, $lesson->youtube_url);
    }

    public function test_lesson_needs_a_title_and_a_youtube_link(): void
    {
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);

        Sanctum::actingAs($chef);
        $this->postJson("/api/chef/courses/{$course->id}/lessons", [])
            ->assertJsonValidationErrors(['title', 'youtube_url']);
        $this->postJson("/api/chef/courses/{$course->id}/lessons", ['title' => 'Intro', 'youtube_url' => 'https://example.com/video'])
            ->assertJsonValidationErrors(['youtube_url']);

        $this->assertSame(0, $course->lessons()->count());
    }

    public function test_chef_updates_a_lesson(): void
    {
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);
        $lesson = $this->createLesson($course);

        Sanctum::actingAs($chef);
        $this->putJson("/api/chef/courses/{$course->id}/lessons/{$lesson->id}", [
            'title' => 'Kneading',
            'youtube_url' => self::VIDEO,
        ])->assertNoContent();

        $this->assertSame('Kneading', $lesson->fresh()->title);
    }

    public function test_chef_reorders_lessons(): void
    {
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);
        $first = $this->createLesson($course, 'First', 1);
        $second = $this->createLesson($course, 'Second', 2);

        Sanctum::actingAs($chef);
        $this->patchJson("/api/chef/courses/{$course->id}/lessons/reorder", ['ids' => [$second->id, $first->id]])
            ->assertNoContent();

        $this->getJson("/api/chef/courses/{$course->id}/lessons")
            ->assertJsonPath('lessons.0.title', 'Second')
            ->assertJsonPath('lessons.1.title', 'First');
    }

    public function test_reorder_rejects_a_list_that_is_not_the_current_lessons(): void
    {
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);
        $first = $this->createLesson($course, 'First', 1);
        $this->createLesson($course, 'Second', 2);

        Sanctum::actingAs($chef);
        $this->patchJson("/api/chef/courses/{$course->id}/lessons/reorder", ['ids' => [$first->id]])
            ->assertStatus(422);
    }

    public function test_chef_deletes_a_lesson(): void
    {
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);
        $this->createLesson($course, 'First', 1);
        $second = $this->createLesson($course, 'Second', 2);

        Sanctum::actingAs($chef);
        $this->deleteJson("/api/chef/courses/{$course->id}/lessons/{$second->id}")->assertNoContent();

        $this->assertSame(1, $course->lessons()->count());
    }

    public function test_lesson_with_student_progress_cannot_be_deleted(): void
    {
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);
        $lesson = $this->createLesson($course);
        $lesson->completions()->create(['user_id' => User::factory()->student()->create()->id]);

        Sanctum::actingAs($chef);
        $this->deleteJson("/api/chef/courses/{$course->id}/lessons/{$lesson->id}")->assertStatus(422);

        $this->assertSame(1, $course->lessons()->count());
    }

    public function test_last_lesson_of_a_published_course_cannot_be_deleted(): void
    {
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);
        $lesson = $this->createLesson($course);
        $course->update(['is_published' => true]);

        Sanctum::actingAs($chef);
        $this->deleteJson("/api/chef/courses/{$course->id}/lessons/{$lesson->id}")->assertStatus(422);

        $this->assertSame(1, $course->lessons()->count());
    }

    public function test_chef_cannot_manage_another_chefs_lessons(): void
    {
        $course = $this->createCourseFor($this->createChef());
        $lesson = $this->createLesson($course);

        Sanctum::actingAs($this->createChef());
        $this->getJson("/api/chef/courses/{$course->id}/lessons")->assertForbidden();
        $this->postJson("/api/chef/courses/{$course->id}/lessons", ['title' => 'X', 'youtube_url' => self::VIDEO])
            ->assertForbidden();
        $this->deleteJson("/api/chef/courses/{$course->id}/lessons/{$lesson->id}")->assertForbidden();

        $this->assertSame(1, $course->lessons()->count());
    }

    public function test_pending_chef_and_guest_cannot_list_lessons(): void
    {
        $pending = $this->createChef('pending');
        $course = $this->createCourseFor($pending);

        $this->getJson("/api/chef/courses/{$course->id}/lessons")->assertUnauthorized();

        Sanctum::actingAs($pending);
        $this->getJson("/api/chef/courses/{$course->id}/lessons")->assertForbidden();
    }
}
