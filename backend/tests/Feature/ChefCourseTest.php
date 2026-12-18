<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Course;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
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

    private function createCourseFor(User $chef): \App\Models\Course
    {
        $category = Category::firstOrCreate(['name' => 'Baking']);

        return $chef->courses()->create(['title' => 'Bread', 'category_id' => $category->id]);
    }

    public function test_chef_can_delete_their_empty_course(): void
    {
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);

        Sanctum::actingAs($chef);
        $this->deleteJson("/api/chef/courses/{$course->id}")->assertOk();

        $this->assertDatabaseMissing('courses', ['id' => $course->id]);
    }

    public function test_chef_cannot_delete_another_chefs_course(): void
    {
        $course = $this->createCourseFor($this->createChef());

        Sanctum::actingAs($this->createChef());
        $this->deleteJson("/api/chef/courses/{$course->id}")->assertForbidden();

        $this->assertDatabaseHas('courses', ['id' => $course->id]);
    }

    public function test_pending_chef_cannot_delete_a_course(): void
    {
        $chef = $this->createChef('pending');
        $course = $this->createCourseFor($chef);

        Sanctum::actingAs($chef);
        $this->deleteJson("/api/chef/courses/{$course->id}")->assertForbidden();

        $this->assertDatabaseHas('courses', ['id' => $course->id]);
    }

    public function test_guest_cannot_delete_a_course(): void
    {
        $course = $this->createCourseFor($this->createChef());

        $this->deleteJson("/api/chef/courses/{$course->id}")->assertUnauthorized();
    }

    public function test_course_with_related_data_cannot_be_deleted(): void
    {
        $chef = $this->createChef();
        $student = User::factory()->student()->create();
        $related = [
            'lessons' => fn ($course) => $course->lessons()->create([
                'title' => 'Dough',
                'youtube_url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
                'duration_seconds' => 120,
            ]),
            'recipes' => fn ($course) => $course->recipes()->create([
                'title' => 'Loaf',
                'ingredients' => ['flour'],
                'steps' => ['bake'],
            ]),
            'enrollments' => fn ($course) => $course->enrollments()->create(['user_id' => $student->id]),
            'reviews' => fn ($course) => $course->reviews()->create(['user_id' => $student->id, 'rating' => 5]),
        ];

        Sanctum::actingAs($chef);
        foreach ($related as $name => $attach) {
            $course = $this->createCourseFor($chef);
            $attach($course);

            $this->deleteJson("/api/chef/courses/{$course->id}")->assertStatus(422);
            $this->assertTrue(\App\Models\Course::whereKey($course->id)->exists(), "Course with {$name} was deleted.");
        }
    }

    private function courseData(Category $category, array $overrides = []): array
    {
        return array_merge([
            'title' => 'Sourdough',
            'description' => 'Bake at home.',
            'category_id' => $category->id,
            'price' => 19.99,
        ], $overrides);
    }

    public function test_chef_creates_a_draft_course_with_a_cover(): void
    {
        Storage::fake('public');
        $chef = $this->createChef();
        $category = Category::create(['name' => 'Baking']);

        Sanctum::actingAs($chef);
        $response = $this->postJson('/api/chef/courses', $this->courseData($category, [
            'image' => UploadedFile::fake()->image('cover.jpg'),
        ]))->assertCreated()->assertJsonPath('data.is_published', false);

        $course = Course::findOrFail($response->json('data.id'));
        $this->assertSame($chef->id, $course->chef_id);
        Storage::disk('public')->assertExists($course->image);
    }

    public function test_course_requires_valid_details(): void
    {
        Sanctum::actingAs($this->createChef());

        $this->postJson('/api/chef/courses', ['price' => -1, 'category_id' => 999])
            ->assertJsonValidationErrors(['title', 'category_id', 'price']);
    }

    public function test_pending_chef_cannot_create_a_course(): void
    {
        $category = Category::create(['name' => 'Baking']);

        Sanctum::actingAs($this->createChef('pending'));
        $this->postJson('/api/chef/courses', $this->courseData($category))->assertForbidden();

        $this->assertDatabaseCount('courses', 0);
    }

    public function test_chef_updates_their_course_and_replaces_the_cover(): void
    {
        Storage::fake('public');
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);
        $oldCover = UploadedFile::fake()->image('old.jpg')->store('courses', 'public');
        $course->update(['image' => $oldCover]);
        $category = Category::create(['name' => 'Pastry']);

        Sanctum::actingAs($chef);
        $this->putJson("/api/chef/courses/{$course->id}", $this->courseData($category, [
            'title' => 'Croissants',
            'image' => UploadedFile::fake()->image('new.jpg'),
        ]))->assertOk()->assertJsonPath('data.title', 'Croissants');

        $course->refresh();
        $this->assertSame($category->id, $course->category_id);
        $this->assertNotSame($oldCover, $course->image);
        Storage::disk('public')->assertMissing($oldCover);
        Storage::disk('public')->assertExists($course->image);
    }

    public function test_chef_cannot_view_or_update_another_chefs_course(): void
    {
        $course = $this->createCourseFor($this->createChef());
        $category = Category::first();

        Sanctum::actingAs($this->createChef());
        $this->getJson("/api/chef/courses/{$course->id}")->assertForbidden();
        $this->putJson("/api/chef/courses/{$course->id}", $this->courseData($category, ['title' => 'Stolen']))
            ->assertForbidden();

        $this->assertSame('Bread', $course->fresh()->title);
    }

    public function test_course_with_a_lesson_can_be_published_and_unpublished(): void
    {
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);
        $course->lessons()->create([
            'title' => 'Dough',
            'youtube_url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            'duration_seconds' => 120,
        ]);

        Sanctum::actingAs($chef);
        $this->patchJson("/api/chef/courses/{$course->id}/publication", ['is_published' => true])->assertOk();
        $this->assertTrue($course->fresh()->is_published);

        $this->patchJson("/api/chef/courses/{$course->id}/publication", ['is_published' => false])->assertOk();
        $this->assertFalse($course->fresh()->is_published);
    }

    public function test_course_without_lessons_cannot_be_published(): void
    {
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);

        Sanctum::actingAs($chef);
        $this->patchJson("/api/chef/courses/{$course->id}/publication", ['is_published' => true])
            ->assertStatus(422);

        $this->assertFalse($course->fresh()->is_published);
    }

    public function test_chef_cannot_publish_another_chefs_course(): void
    {
        $course = $this->createCourseFor($this->createChef());

        Sanctum::actingAs($this->createChef());
        $this->patchJson("/api/chef/courses/{$course->id}/publication", ['is_published' => true])
            ->assertForbidden();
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
