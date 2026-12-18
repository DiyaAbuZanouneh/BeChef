<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicCoursesTest extends TestCase
{
    use RefreshDatabase;

    private function chef(string $name, string $status = 'approved'): User
    {
        $chef = User::factory()->chef()->create(['name' => $name]);
        $chef->chefProfile()->create(['status' => $status, 'certificate_file' => 'private.pdf']);

        return $chef;
    }

    public function test_catalog_uses_public_data_published_courses_filters_and_all_sort_orders(): void
    {
        $italian = Category::create(['name' => 'Italian']);
        $baking = Category::create(['name' => 'Baking']);
        $layla = $this->chef('Chef Layla');
        $omar = $this->chef('Chef Omar');
        $pending = $this->chef('Pending Chef', 'pending');
        $student = User::factory()->student()->create();
        $pasta = $omar->courses()->create([
            'category_id' => $italian->id, 'title' => 'Fresh 100% Pasta', 'price' => 20, 'is_published' => true,
        ]);
        $bread = $layla->courses()->create([
            'category_id' => $baking->id, 'title' => 'Bread', 'price' => 10, 'is_published' => true,
        ]);
        $free = $layla->courses()->create([
            'category_id' => $baking->id, 'title' => 'Free baking', 'price' => 0, 'is_published' => true,
        ]);
        $omar->courses()->create(['category_id' => $italian->id, 'title' => 'Draft']);
        $pending->courses()->create(['category_id' => $baking->id, 'title' => 'Pending', 'is_published' => true]);
        $pasta->reviews()->create(['user_id' => $student->id, 'rating' => 5]);
        $bread->reviews()->create(['user_id' => $student->id, 'rating' => 3]);
        $bread->enrollments()->create(['user_id' => $student->id, 'amount_paid' => 10]);
        foreach ([60, 125] as $index => $duration) {
            $pasta->lessons()->create([
                'title' => "Lesson {$index}", 'duration_seconds' => $duration,
                'youtube_url' => 'https://youtu.be/private', 'sort_order' => $index + 1,
            ]);
        }

        $endpoint = '/api/courses';
        foreach ([
            'newest' => [$free->id, $bread->id, $pasta->id],
            'rating' => [$pasta->id, $bread->id, $free->id],
            'popular' => [$bread->id, $free->id, $pasta->id],
            'price_asc' => [$free->id, $bread->id, $pasta->id],
            'price_desc' => [$pasta->id, $bread->id, $free->id],
        ] as $sort => $ids) {
            $response = $this->getJson("{$endpoint}?sort={$sort}")->assertOk()->assertJsonPath('pagination.total', 3);
            $this->assertSame($ids, array_column($response->json('courses'), 'id'));
        }

        $this->getJson($endpoint.'?'.http_build_query([
            'q' => 'chef omar', 'category_id' => $italian->id, 'chef_id' => $omar->id,
            'min_rating' => 4, 'min_price' => 15, 'max_price' => 25,
        ]))->assertOk()->assertJsonCount(1, 'courses')
            ->assertJsonPath('courses.0.id', $pasta->id)
            ->assertJsonPath('courses.0.review_count', 1)
            ->assertJsonPath('courses.0.lessons_count', 2)
            ->assertJsonPath('courses.0.duration_seconds', 185)
            ->assertJsonMissingPath('courses.0.chef.email')
            ->assertJsonMissingPath('courses.0.chef.certificate_file')
            ->assertJsonMissingPath('courses.0.lessons')
            ->assertJsonMissingPath('courses.0.enrollments');
        $this->getJson($endpoint.'?q=%25')->assertOk()->assertJsonPath('pagination.total', 1);
        $this->getJson($endpoint.'?max_price=0')->assertOk()->assertJsonPath('courses.0.id', $free->id);
        $this->getJson($endpoint.'?min_price=20&max_price=10&sort=bad&min_rating=2&page=0')
            ->assertUnprocessable()->assertJsonValidationErrors(['max_price', 'sort', 'min_rating', 'page']);
        $this->getJson($endpoint.'/chefs')->assertOk()->assertExactJson(['chefs' => [
            ['id' => $layla->id, 'name' => 'Chef Layla'],
            ['id' => $omar->id, 'name' => 'Chef Omar'],
        ]]);
        $this->actingAs($student, 'sanctum')->getJson($endpoint)->assertOk()->assertJsonPath('pagination.total', 3);
    }

    public function test_catalog_paginates_twelve_courses_with_stable_tiebreakers(): void
    {
        $chef = $this->chef('Chef Omar');
        $category = Category::create(['name' => 'Italian']);
        $this->getJson('/api/courses')->assertOk()->assertJsonPath('pagination.total', 0);

        $ids = [];
        for ($index = 0; $index < 13; $index++) {
            $ids[] = $chef->courses()->create([
                'category_id' => $category->id, 'title' => "Course {$index}",
                'price' => 10, 'is_published' => true,
            ])->id;
        }

        $first = $this->getJson('/api/courses?sort=price_asc')->assertOk()->assertJsonCount(12, 'courses')
            ->assertJsonPath('pagination.total', 13)->assertJsonPath('pagination.last_page', 2);
        $second = $this->getJson('/api/courses?sort=price_asc&page=2')->assertOk()->assertJsonCount(1, 'courses');
        $this->assertSame(array_reverse($ids), array_column(array_merge($first->json('courses'), $second->json('courses')), 'id'));
    }
}
