<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicStatsTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_stats_count_only_public_information(): void
    {
        $category = Category::create(['name' => 'Italian']);

        User::factory()->count(2)->create(['role' => 'student']);
        User::factory()->create(['role' => 'admin']);

        $approved = User::factory()->create(['role' => 'chef']);
        $approved->chefProfile()->create(['specialty' => 'Pasta', 'certificate_file' => 'c.pdf', 'status' => 'approved']);
        $pending = User::factory()->create(['role' => 'chef']);
        $pending->chefProfile()->create(['specialty' => 'Pasta', 'certificate_file' => 'c.pdf', 'status' => 'pending']);

        $published = $approved->courses()->create(['category_id' => $category->id, 'title' => 'Pasta', 'is_published' => true]);
        $draft = $approved->courses()->create(['category_id' => $category->id, 'title' => 'Draft', 'is_published' => false]);
        foreach ([$published, $published, $draft] as $course) {
            $course->lessons()->create(['title' => 'Lesson', 'youtube_url' => 'https://youtu.be/abc', 'duration_seconds' => 60]);
        }

        // No login needed.
        $this->getJson('/api/stats')->assertOk()->assertExactJson([
            'stats' => ['courses' => 1, 'lessons' => 2, 'chefs' => 1, 'students' => 2],
        ]);
    }
}
