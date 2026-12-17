<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Course;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FeaturedCoursesTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_feed_ranks_published_courses_and_fills_with_latest_unrated(): void
    {
        $category = Category::create(['name' => 'Italian', 'image' => 'categories/italian.jpg']);
        $chef = User::factory()->chef()->create();
        $reviewers = User::factory()->count(2)->create();
        $create = function (string $title, int $age, array $ratings = [], bool $published = true) use ($category, $chef, $reviewers) {
            $course = new Course([
                'category_id' => $category->id, 'chef_id' => $chef->id, 'title' => $title,
                'image' => 'courses/cover.jpg', 'price' => 19.50, 'is_published' => $published,
            ]);
            $course->created_at = now()->subDays($age);
            $course->save();
            foreach ($ratings as $index => $rating) {
                $course->reviews()->create(['user_id' => $reviewers[$index]->id, 'rating' => $rating]);
            }
            return $course;
        };
        $first = $create('Highest rating and most reviews', 5, [5, 5]);
        $second = $create('Recent single review', 2, [5]);
        $third = $create('Older single review', 4, [5]);
        $fourth = $create('Lower rating', 6, [4, 5]);
        $fifth = $create('Latest without reviews', 1);
        $create('Older without reviews', 3);
        $create('Draft', 0, [5, 5], false);

        $first->lessons()->create([
            'title' => 'Fresh pasta', 'youtube_url' => 'https://youtu.be/x',
            'duration_seconds' => 60, 'sort_order' => 1,
        ]);

        $response = $this->getJson('/api/courses/featured')->assertOk()->assertJsonCount(5, 'courses')
            ->assertJsonPath('courses.0.average_rating', 5)
            ->assertJsonPath('courses.0.lessons_count', 1)
            ->assertJsonPath('courses.0.price', 19.5)
            ->assertJsonPath('courses.0.chef.name', $chef->name)
            ->assertJsonMissingPath('courses.0.chef.email')
            ->assertJsonPath('courses.0.category.name', 'Italian')
            ->assertJsonPath('courses.4.average_rating', null);
        $this->assertSame([$first->id, $second->id, $third->id, $fourth->id, $fifth->id], array_column($response->json('courses'), 'id'));
        $this->assertStringEndsWith('/storage/courses/cover.jpg', $response->json('courses.0.image_url'));
    }
}
