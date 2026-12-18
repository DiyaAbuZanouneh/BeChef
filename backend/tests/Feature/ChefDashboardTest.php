<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Course;
use App\Models\User;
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

        $this->getJson('/api/chef/dashboard')->assertOk()->assertJsonPath('data.unique_students', 0)->assertJsonPath('data.courses', []);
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
