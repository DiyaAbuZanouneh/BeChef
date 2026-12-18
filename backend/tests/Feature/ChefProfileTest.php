<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ChefProfileTest extends TestCase
{
    use RefreshDatabase;

    private function createChef(string $status = 'approved'): User
    {
        $chef = User::factory()->chef()->create();
        $chef->chefProfile()->create([
            'specialty' => 'Bread',
            'bio' => 'Baker.',
            'certificate_file' => 'certificates/test.pdf',
            'status' => $status,
        ]);

        return $chef;
    }

    private function updateProfile(array $fields)
    {
        // File uploads need a multipart POST, so PUT is sent as a spoofed field.
        return $this->post('/api/chef/profile', ['_method' => 'PUT', ...$fields], ['Accept' => 'application/json']);
    }

    public function test_chef_sees_their_own_profile_with_stats_and_latest_three_courses(): void
    {
        $chef = $this->createChef();
        $category = Category::create(['name' => 'Baking']);
        foreach (['A', 'B', 'C', 'D'] as $title) {
            $chef->courses()->create(['title' => $title, 'category_id' => $category->id, 'price' => 5]);
        }
        $course = $chef->courses()->first();
        $course->lessons()->create(['title' => 'L', 'youtube_url' => 'https://www.youtube.com/watch?v=aaaaaaaaaaa', 'duration_seconds' => 1]);
        $student = User::factory()->student()->create();
        $course->enrollments()->create(['user_id' => $student->id]);
        $chef->courses()->latest('id')->first()->enrollments()->create(['user_id' => $student->id]); // same student twice

        $other = $this->createChef();
        $other->courses()->create(['title' => 'Not mine', 'category_id' => $category->id, 'price' => 5]);

        Sanctum::actingAs($chef);
        $data = $this->getJson('/api/chef/profile')->assertOk()->json('data');

        $this->assertSame($chef->email, $data['email']);
        $this->assertSame('approved', $data['status']);
        $this->assertSame(['courses' => 4, 'students' => 1, 'lessons' => 1, 'recipes' => 0], $data['stats']);
        $this->assertCount(3, $data['courses']);
        $this->assertNotContains('Not mine', array_column($data['courses'], 'title'));
    }

    public function test_profile_returns_public_id_cover_rating_and_review_count_from_published_courses(): void
    {
        $chef = $this->createChef();
        $category = Category::create(['name' => 'Baking']);
        $published = $chef->courses()->create(['title' => 'P', 'category_id' => $category->id, 'price' => 5, 'is_published' => true]);
        $draft = $chef->courses()->create(['title' => 'D', 'category_id' => $category->id, 'price' => 5, 'is_published' => false]);
        $a = User::factory()->student()->create();
        $b = User::factory()->student()->create();
        $published->reviews()->create(['user_id' => $a->id, 'rating' => 5]);
        $published->reviews()->create(['user_id' => $b->id, 'rating' => 4]);
        $draft->reviews()->create(['user_id' => $a->id, 'rating' => 1]); // drafts are not public, so they do not count

        Sanctum::actingAs($chef);
        $data = $this->getJson('/api/chef/profile')->assertOk()->json('data');

        $this->assertSame($chef->chefProfile->id, $data['public_id']);
        $this->assertSame(4.5, $data['average_rating']);
        $this->assertSame(2, $data['review_count']);
        $this->assertNull($data['cover_image_url']);
    }

    public function test_profile_without_reviews_has_no_rating(): void
    {
        Sanctum::actingAs($this->createChef());
        $data = $this->getJson('/api/chef/profile')->assertOk()->json('data');

        $this->assertNull($data['average_rating']);
        $this->assertSame(0, $data['review_count']);
    }

    public function test_only_approved_chefs_can_use_the_profile(): void
    {
        $this->getJson('/api/chef/profile')->assertUnauthorized();

        Sanctum::actingAs($this->createChef('pending'));
        $this->getJson('/api/chef/profile')->assertForbidden();
        $this->updateProfile(['name' => 'X', 'specialty' => 'Y'])->assertForbidden();
        $this->getJson('/api/chef/profile/certificate')->assertForbidden();

        Sanctum::actingAs(User::factory()->student()->create());
        $this->getJson('/api/chef/profile')->assertForbidden();
    }

    public function test_chef_can_update_name_specialty_and_bio(): void
    {
        $chef = $this->createChef();
        Sanctum::actingAs($chef);

        $this->updateProfile(['name' => 'Marco R', 'specialty' => 'Pasta', 'bio' => 'New bio.'])->assertOk();

        $this->assertSame('Marco R', $chef->fresh()->name);
        $this->assertSame('Pasta', $chef->chefProfile->fresh()->specialty);
        $this->assertSame('New bio.', $chef->chefProfile->fresh()->bio);
    }

    public function test_read_only_fields_cannot_be_changed(): void
    {
        $chef = $this->createChef();
        Sanctum::actingAs($chef);

        $this->updateProfile([
            'name' => 'Marco', 'specialty' => 'Pasta', 'email' => 'hacker@example.com', 'role' => 'admin',
            'status' => 'rejected', 'certificate_file' => 'certificates/other.pdf',
        ])->assertOk();

        $this->assertSame($chef->email, $chef->fresh()->email);
        $this->assertSame('chef', $chef->fresh()->role);
        $this->assertSame('approved', $chef->chefProfile->fresh()->status);
        $this->assertSame('certificates/test.pdf', $chef->chefProfile->fresh()->certificate_file);
    }

    public function test_profile_needs_name_and_specialty_and_a_valid_avatar(): void
    {
        Sanctum::actingAs($this->createChef());

        $this->updateProfile(['name' => '', 'specialty' => ''])->assertJsonValidationErrors(['name', 'specialty']);
        $this->updateProfile(['name' => 'A', 'specialty' => 'B', 'bio' => str_repeat('x', 2001)])->assertJsonValidationErrors(['bio']);
        $this->updateProfile(['name' => 'A', 'specialty' => 'B', 'avatar' => UploadedFile::fake()->create('a.pdf', 10, 'application/pdf')])
            ->assertJsonValidationErrors(['avatar']);
    }

    public function test_new_avatar_replaces_the_old_one(): void
    {
        Storage::fake('public');
        $chef = $this->createChef();
        Storage::disk('public')->put('avatars/old.png', 'old');
        $chef->update(['avatar' => 'avatars/old.png']);
        Sanctum::actingAs($chef);

        $this->updateProfile(['name' => 'Marco', 'specialty' => 'Pasta', 'avatar' => UploadedFile::fake()->image('new.png')])->assertOk();

        $new = $chef->fresh()->avatar;
        $this->assertNotSame('avatars/old.png', $new);
        Storage::disk('public')->assertExists($new);
        Storage::disk('public')->assertMissing('avatars/old.png');
    }

    public function test_update_without_an_avatar_keeps_the_current_one(): void
    {
        Storage::fake('public');
        $chef = $this->createChef();
        Storage::disk('public')->put('avatars/keep.png', 'keep');
        $chef->update(['avatar' => 'avatars/keep.png']);
        Sanctum::actingAs($chef);

        $this->updateProfile(['name' => 'Marco', 'specialty' => 'Pasta'])->assertOk();

        $this->assertSame('avatars/keep.png', $chef->fresh()->avatar);
        Storage::disk('public')->assertExists('avatars/keep.png');
    }

    public function test_chef_can_open_only_their_own_certificate(): void
    {
        Storage::fake('public');
        $chef = $this->createChef();
        Storage::disk('public')->put('certificates/test.pdf', 'my certificate');
        $other = $this->createChef();
        $other->chefProfile->update(['certificate_file' => 'certificates/other.pdf']);
        Storage::disk('public')->put('certificates/other.pdf', 'someone elses');

        $this->getJson('/api/chef/profile/certificate')->assertUnauthorized();

        Sanctum::actingAs($chef);
        $response = $this->get('/api/chef/profile/certificate')->assertOk();
        $this->assertSame('my certificate', $response->streamedContent());
    }

    public function test_missing_certificate_file_returns_not_found(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->createChef());

        $this->getJson('/api/chef/profile/certificate')->assertNotFound();
    }
}
