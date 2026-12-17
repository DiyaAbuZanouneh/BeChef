<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class ChefCourseTest extends TestCase
{
    use RefreshDatabase;

    private function createChef(string $status = 'approved'): User
    {
        $chef = User::factory()->chef()->create();
        $chef->chefProfile()->create([
            'certificate_file' => 'certificates/test.pdf',
            'status' => $status,
        ]);

        return $chef;
    }

    public function test_chef_only_sees_their_own_courses_with_counts(): void
    {
        $chef = $this->createChef();
        $otherChef = $this->createChef();
        $category = Category::create(['name' => 'Baking']);
        $course = $chef->courses()->create([
            'title' => 'Bread',
            'category_id' => $category->id,
            'price' => 12.50,
            'is_published' => true,
        ]);
        $course->lessons()->create([
            'title' => 'Dough',
            'youtube_url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            'duration_seconds' => 120,
        ]);
        foreach (User::factory()->student()->count(2)->create() as $student) {
            $course->enrollments()->create(['user_id' => $student->id]);
        }

        $draft = $chef->courses()->create(['title' => 'Cakes', 'category_id' => $category->id]);
        $otherChef->courses()->create(['title' => 'Pies', 'category_id' => $category->id]);

        Sanctum::actingAs($chef);
        $this->getJson("/api/chef/courses?chef_id={$otherChef->id}")
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $draft->id)
            ->assertJsonPath('data.0.is_published', false)
            ->assertJsonPath('data.0.lessons_count', 0)
            ->assertJsonPath('data.0.enrollments_count', 0)
            ->assertJsonPath('data.1.id', $course->id)
            ->assertJsonPath('data.1.category.name', 'Baking')
            ->assertJsonPath('data.1.price', 12.5)
            ->assertJsonPath('data.1.is_published', true)
            ->assertJsonPath('data.1.lessons_count', 1)
            ->assertJsonPath('data.1.enrollments_count', 2)
            ->assertJsonMissingPath('data.1.lessons');
    }

    public function test_chef_without_courses_gets_an_empty_list(): void
    {
        Sanctum::actingAs($this->createChef());

        $this->getJson('/api/chef/courses')->assertOk()->assertExactJson(['data' => []]);
    }

    public function test_guests_cannot_list_courses(): void
    {
        $this->getJson('/api/chef/courses')->assertUnauthorized();
    }

    public static function forbiddenUsers(): array
    {
        return [
            'student' => ['student', null],
            'admin' => ['admin', null],
            'missing profile' => ['chef', null],
            'pending chef' => ['chef', 'pending'],
            'rejected chef' => ['chef', 'rejected'],
        ];
    }

    #[DataProvider('forbiddenUsers')]
    public function test_only_approved_chefs_can_list_courses(string $role, ?string $status): void
    {
        $user = $status === null
            ? User::factory()->create(['role' => $role])
            : $this->createChef($status);

        Sanctum::actingAs($user);
        $this->getJson('/api/chef/courses')->assertForbidden()->assertJsonMissingPath('data');
    }
}
