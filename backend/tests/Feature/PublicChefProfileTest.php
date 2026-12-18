<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PublicChefProfileTest extends TestCase
{
    use RefreshDatabase;

    private function chef(string $status = 'approved'): User
    {
        $chef = User::factory()->chef()->create();
        $chef->chefProfile()->create(['status' => $status, 'certificate_file' => 'private.pdf', 'specialty' => 'Pastry', 'bio' => 'Cooking biography']);

        return $chef;
    }

    public function test_public_metadata_courses_reviews_and_privacy(): void
    {
        $chef = $this->chef();
        $pending = $this->chef('pending');
        $category = Category::create(['name' => 'Cooking']);
        $first = $chef->courses()->create(['title' => 'Pasta', 'category_id' => $category->id, 'is_published' => true, 'price' => 15]);
        $second = $chef->courses()->create(['title' => 'Bread', 'category_id' => $category->id, 'is_published' => true, 'price' => 5]);
        $draft = $chef->courses()->create(['title' => 'Draft', 'category_id' => $category->id, 'is_published' => false]);
        $student = User::factory()->student()->create();
        $first->enrollments()->create(['user_id' => $student->id, 'amount_paid' => 15]);
        $second->enrollments()->create(['user_id' => $student->id, 'amount_paid' => 5]);
        $first->reviews()->create(['user_id' => $student->id, 'rating' => 5]);
        $second->reviews()->create(['user_id' => $student->id, 'rating' => 3]);
        $draft->reviews()->create(['user_id' => $student->id, 'rating' => 1]);
        $base = '/api/chefs/'.$chef->chefProfile->id;
        $this->getJson($base)->assertOk()->assertJsonPath('chef.user_id', $chef->id)
            ->assertJsonPath('chef.courses_count', 2)->assertJsonPath('chef.students_count', 1)
            ->assertJsonPath('chef.average_rating', 4)->assertJsonPath('chef.review_count', 2)
            ->assertJsonPath('chef.distribution.0.count', 1)->assertJsonPath('chef.cover_image_url', null)
            ->assertJsonMissingPath('chef.email')->assertJsonMissingPath('chef.certificate_file');
        $this->getJson($base.'/courses?q=pAs')->assertOk()->assertJsonCount(1, 'courses')->assertJsonPath('courses.0.id', $first->id);
        $this->getJson($base.'/courses?q=Draft')->assertOk()->assertJsonPath('pagination.total', 0);
        foreach (['newest' => $second->id, 'rating' => $first->id, 'popular' => $second->id, 'price_asc' => $second->id, 'price_desc' => $first->id] as $sort => $id) {
            $this->getJson($base.'/courses?sort='.$sort)->assertOk()->assertJsonPath('courses.0.id', $id);
        }
        $this->getJson($base.'/courses?page=0&sort=invalid')->assertUnprocessable();
        for ($index = 0; $index < 5; $index++) {
            $reviewer = User::factory()->student()->create();
            $first->reviews()->create(['user_id' => $reviewer->id, 'rating' => 5]);
        }
        $this->getJson($base.'/reviews')->assertOk()->assertJsonCount(6, 'reviews')->assertJsonPath('pagination.total', 7)
            ->assertJsonPath('reviews.0.course.id', $first->id)->assertJsonMissingPath('reviews.0.user.email');
        $this->getJson($base.'/reviews?page=2')->assertOk()->assertJsonCount(1, 'reviews');
        for ($index = 0; $index < 11; $index++) {
            $chef->courses()->create(['title' => "Course {$index}", 'category_id' => $category->id, 'is_published' => true]);
        }
        $this->getJson($base.'/courses')->assertOk()->assertJsonCount(12, 'courses');
        $this->getJson($base.'/courses?page=2')->assertOk()->assertJsonCount(1, 'courses');
        foreach (['', '/courses', '/reviews'] as $suffix) {
            $this->getJson('/api/chefs/'.$pending->chefProfile->id.$suffix)->assertNotFound();
        }
    }

    public function test_cover_validation_ownership_replacement_and_removal(): void
    {
        Storage::fake('public');
        $chef = $this->chef();
        $other = $this->chef();
        $pending = $this->chef('pending');
        $url = '/api/chef/profile/cover';
        $this->postJson($url, [])->assertUnauthorized();
        $this->actingAs(User::factory()->student()->create(), 'sanctum')->postJson($url, [])->assertForbidden();
        $this->actingAs($pending, 'sanctum')->postJson($url, [])->assertForbidden();
        $this->actingAs($chef, 'sanctum');
        $this->postJson($url, ['cover_image' => UploadedFile::fake()->create('file.pdf', 50, 'application/pdf')])->assertUnprocessable();
        $this->postJson($url, ['cover_image' => UploadedFile::fake()->image('large.jpg')->size(5121)])->assertUnprocessable();
        $this->postJson($url, ['cover_image' => UploadedFile::fake()->image('invalid.gif')])->assertUnprocessable();
        $this->postJson($url, ['cover_image' => UploadedFile::fake()->image('cover.jpg'), 'user_id' => $other->id])->assertOk();
        $first = $chef->chefProfile()->first()->cover_image;
        Storage::disk('public')->assertExists($first);
        $this->assertNull($other->chefProfile()->first()->cover_image);
        $this->getJson('/api/chefs/'.$chef->chefProfile->id)->assertOk()->assertJsonPath('chef.cover_image_url', Storage::disk('public')->url($first));
        $this->postJson($url, ['cover_image' => UploadedFile::fake()->image('next.png')])->assertOk();
        $second = $chef->chefProfile()->first()->cover_image;
        $this->assertNotSame($first, $second);
        Storage::disk('public')->assertMissing($first);
        Storage::disk('public')->assertExists($second);
        $this->deleteJson($url)->assertOk()->assertJsonPath('cover_image_url', null);
        $this->assertNull($chef->chefProfile()->first()->cover_image);
        Storage::disk('public')->assertMissing($second);
        $this->deleteJson($url)->assertOk();
    }
}
