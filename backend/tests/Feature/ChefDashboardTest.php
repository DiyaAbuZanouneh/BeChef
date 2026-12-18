<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Course;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ChefDashboardTest extends TestCase
{
    use RefreshDatabase;

    private function createChef(string $status = 'approved'): User
    {
        $chef = User::factory()->chef()->create();
        $chef->chefProfile()->create(['certificate_file' => 'certificates/test.pdf', 'status' => $status]);

        return $chef;
    }

    private function createCourse(User $chef, string $title, bool $published = false): Course
    {
        $category = Category::first() ?? Category::create(['name' => 'Baking']);

        return $chef->courses()->create(['title' => $title, 'category_id' => $category->id, 'price' => 10, 'is_published' => $published]);
    }

    public function test_dashboard_counts_only_this_chefs_data_and_unique_students(): void
    {
        $chef = $this->createChef();
        $bread = $this->createCourse($chef, 'Bread', true);
        $pasta = $this->createCourse($chef, 'Pasta');
        $bread->lessons()->create(['title' => 'One', 'youtube_url' => 'https://www.youtube.com/watch?v=aaaaaaaaaaa', 'duration_seconds' => 60]);
        $bread->recipes()->create(['title' => 'Loaf', 'ingredients' => ['flour'], 'steps' => ['bake']]);

        $anna = User::factory()->student()->create();
        $ben = User::factory()->student()->create();
        $bread->enrollments()->create(['user_id' => $anna->id]);
        $pasta->enrollments()->create(['user_id' => $anna->id]); // same student, second course
        $bread->enrollments()->create(['user_id' => $ben->id]);

        // Another chef's data must not leak in.
        $other = $this->createChef();
        $this->createCourse($other, 'Not mine')->enrollments()->create(['user_id' => User::factory()->student()->create()->id]);

        Sanctum::actingAs($chef);
        $data = $this->getJson('/api/chef/dashboard')->assertOk()->json('data');

        $this->assertSame(2, $data['unique_students']);
        $this->assertCount(2, $data['courses']);
        $breadRow = collect($data['courses'])->firstWhere('title', 'Bread');
        $this->assertSame([1, 1, 2, true], [$breadRow['lessons_count'], $breadRow['recipes_count'], $breadRow['students_count'], $breadRow['is_published']]);
        $this->assertNotContains('Not mine', array_column($data['courses'], 'title'));
    }

    public function test_new_chef_gets_an_empty_dashboard(): void
    {
        Sanctum::actingAs($this->createChef());

        $this->getJson('/api/chef/dashboard')->assertOk()
            ->assertJsonPath('data.unique_students', 0)
            ->assertJsonPath('data.courses', [])
            ->assertJsonPath('data.analytics.stats.completion_rate', null)
            ->assertJsonPath('data.analytics.stats.average_rating', null)
            ->assertJsonCount(6, 'data.analytics.enrollment_trend')
            ->assertJsonCount(7, 'data.analytics.learning_activity');
    }

    public function test_analytics_are_scoped_to_owned_courses_and_include_empty_dates(): void
    {
        $this->travelTo(now()->setDate(2026, 12, 18)->setTime(12, 0));
        $chef = $this->createChef();
        $bread = $this->createCourse($chef, 'Bread', true);
        $pasta = $this->createCourse($chef, 'Pasta');
        $other = $this->createCourse($this->createChef(), 'Foreign course', true);

        $one = $bread->lessons()->create(['title' => 'One', 'youtube_url' => 'https://www.youtube.com/watch?v=aaaaaaaaaaa', 'duration_seconds' => 60]);
        $two = $bread->lessons()->create(['title' => 'Two', 'youtube_url' => 'https://www.youtube.com/watch?v=bbbbbbbbbbb', 'duration_seconds' => 60]);
        $foreignLesson = $other->lessons()->create(['title' => 'Foreign', 'youtube_url' => 'https://www.youtube.com/watch?v=ccccccccccc', 'duration_seconds' => 60]);
        $anna = User::factory()->student()->create();
        $ben = User::factory()->student()->create();
        $stranger = User::factory()->student()->create();
        $old = $bread->enrollments()->create(['user_id' => $anna->id]);
        DB::table('enrollments')->where('id', $old->id)->update(['created_at' => '2026-07-10 12:00:00']);
        $bread->enrollments()->create(['user_id' => $ben->id]);
        $pasta->enrollments()->create(['user_id' => $anna->id]);
        $other->enrollments()->create(['user_id' => $stranger->id]);

        $oldCompletion = $one->completions()->create(['user_id' => $anna->id]);
        DB::table('lesson_completions')->where('id', $oldCompletion->id)->update(['created_at' => '2026-12-02 12:00:00']);
        $two->completions()->create(['user_id' => $anna->id]);
        $one->completions()->create(['user_id' => $ben->id]);
        $one->completions()->create(['user_id' => $stranger->id]); // Not enrolled in Bread.
        $foreignLesson->completions()->create(['user_id' => $stranger->id]);
        $bread->reviews()->create(['user_id' => $anna->id, 'rating' => 5, 'comment' => 'Helpful']);
        $bread->reviews()->create(['user_id' => $ben->id, 'rating' => 3]);
        $other->reviews()->create(['user_id' => $stranger->id, 'rating' => 1, 'comment' => 'Private']);

        Sanctum::actingAs($chef);
        $response = $this->getJson('/api/chef/dashboard')->assertOk()
            ->assertJsonPath('data.analytics.stats.unique_students', 2)
            ->assertJsonPath('data.analytics.stats.total_enrollments', 3)
            ->assertJsonPath('data.analytics.stats.eligible_enrollments', 2)
            ->assertJsonPath('data.analytics.stats.completed_enrollments', 1)
            ->assertJsonPath('data.analytics.stats.completion_rate', 50)
            ->assertJsonPath('data.analytics.stats.average_rating', 4)
            ->assertJsonPath('data.analytics.stats.review_count', 2)
            ->assertJsonPath('data.analytics.enrollment_trend.0.count', 1)
            ->assertJsonPath('data.analytics.enrollment_trend.1.count', 0)
            ->assertJsonPath('data.analytics.enrollment_trend.5.count', 2)
            ->assertJsonPath('data.analytics.learning_activity.0.count', 0)
            ->assertJsonPath('data.analytics.learning_activity.6.count', 2)
            ->assertJsonPath('data.analytics.rating_distribution.0.count', 1)
            ->assertJsonPath('data.analytics.rating_distribution.2.count', 1)
            ->assertJsonCount(2, 'data.analytics.recent_reviews');
        $rows = collect($response->json('data.analytics.course_completion'));
        $this->assertNull($rows->firstWhere('id', $pasta->id)['rate']);

        $this->getJson('/api/chef/dashboard?course_id='.$bread->id.'&days=30')->assertOk()
            ->assertJsonPath('data.analytics.stats.total_enrollments', 2)
            ->assertJsonCount(1, 'data.analytics.course_completion')
            ->assertJsonCount(30, 'data.analytics.learning_activity')
            ->assertJsonPath('data.analytics.learning_activity.29.count', 2)
            ->assertJsonPath('data.analytics.learning_activity.13.count', 1);

        $this->getJson('/api/chef/dashboard?course_id='.$other->id)->assertNotFound();
        $this->getJson('/api/chef/dashboard?days=5')->assertUnprocessable();
    }

    public function test_only_approved_chefs_can_open_the_dashboard(): void
    {
        $this->getJson('/api/chef/dashboard')->assertUnauthorized();

        Sanctum::actingAs($this->createChef('pending'));
        $this->getJson('/api/chef/dashboard')->assertForbidden();

        Sanctum::actingAs(User::factory()->student()->create());
        $this->getJson('/api/chef/dashboard')->assertForbidden();
    }
}
