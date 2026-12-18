<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicChefsTest extends TestCase
{
    use RefreshDatabase;

    private function chef(string $name, ?string $specialty, string $status = 'approved'): User
    {
        $chef = User::factory()->chef()->create(['name' => $name]);
        $chef->chefProfile()->create(['specialty' => $specialty, 'status' => $status, 'certificate_file' => 'private.pdf']);

        return $chef;
    }

    public function test_directory_search_filters_sorting_aggregates_and_privacy(): void
    {
        $category = Category::create(['name' => 'Cooking']);
        $anna = $this->chef('Anna', 'Pastry');
        $ben = $this->chef('Ben', 'Italian');
        $cara = $this->chef('Cara', null);
        $this->chef('Pending', 'Hidden', 'pending');
        $this->chef('Rejected', 'Hidden', 'rejected');
        $one = User::factory()->student()->create();
        $two = User::factory()->student()->create();
        $make = fn ($chef, $title, $published = true) => $chef->courses()->create([
            'category_id' => $category->id, 'title' => $title, 'is_published' => $published,
        ]);
        $a = $make($anna, 'A');
        $b = $make($anna, 'B');
        $draft = $make($anna, 'Draft', false);
        $c = $make($ben, 'C');
        $a->reviews()->create(['user_id' => $one->id, 'rating' => 5]);
        $a->reviews()->create(['user_id' => $two->id, 'rating' => 5]);
        $b->reviews()->create(['user_id' => $one->id, 'rating' => 2]);
        $draft->reviews()->create(['user_id' => $one->id, 'rating' => 1]);
        $c->reviews()->create(['user_id' => $one->id, 'rating' => 5]);
        $a->enrollments()->create(['user_id' => $one->id, 'amount_paid' => 0]);
        $b->enrollments()->create(['user_id' => $one->id, 'amount_paid' => 0]);
        $b->enrollments()->create(['user_id' => $two->id, 'amount_paid' => 0]);

        $response = $this->getJson('/api/chefs')->assertOk()->assertJsonPath('pagination.total', 3)
            ->assertJsonPath('chefs.0.name', 'Ben')
            ->assertJsonPath('chefs.1.average_rating', 4)
            ->assertJsonPath('chefs.1.review_count', 3)
            ->assertJsonPath('chefs.1.students_count', 2)
            ->assertJsonPath('chefs.1.courses_count', 2)
            ->assertJsonPath('chefs.1.user_id', $anna->id)
            ->assertJsonPath('chefs.1.id', $anna->chefProfile->id)
            ->assertJsonPath('chefs.2.avatar_url', null)
            ->assertJsonPath('chefs.2.average_rating', null)
            ->assertJsonMissingPath('chefs.0.email')
            ->assertJsonMissingPath('chefs.0.certificate_file')
            ->assertJsonPath('specialties', ['Italian', 'Pastry']);
        $this->assertSame(['Ben', 'Anna', 'Cara'], array_column($response->json('chefs'), 'name'));
        foreach (['q=%20ANn%20', 'q=ASTr', 'specialty=Pastry'] as $filter) {
            $this->getJson("/api/chefs?{$filter}")->assertOk()->assertJsonCount(1, 'chefs')->assertJsonPath('chefs.0.name', 'Anna');
        }
        $this->getJson('/api/chefs?min_rating=4')->assertOk()->assertJsonCount(2, 'chefs');
        $this->getJson('/api/chefs?published_only=1')->assertOk()->assertJsonCount(2, 'chefs');
        foreach (['courses' => 'Anna', 'students' => 'Anna', 'newest' => 'Cara', 'name' => 'Anna'] as $sort => $first) {
            $this->getJson("/api/chefs?sort={$sort}")->assertOk()->assertJsonPath('chefs.0.name', $first);
        }
        $this->getJson('/api/chefs?sort=bad&page=0&min_rating=5&published_only=yes')->assertUnprocessable()
            ->assertJsonValidationErrors(['sort', 'page', 'min_rating', 'published_only']);
        $this->getJson('/api/chefs?q=missing')->assertOk()->assertJsonPath('pagination.total', 0);
    }

    public function test_directory_paginates_12_with_deterministic_order(): void
    {
        $this->getJson('/api/chefs')->assertOk()->assertJsonPath('pagination.total', 0);
        $ids = [];
        for ($index = 0; $index < 13; $index++) {
            $ids[] = $this->chef("Chef {$index}", null)->chefProfile->id;
        }
        $first = $this->getJson('/api/chefs')->assertOk()->assertJsonCount(12, 'chefs')->assertJsonPath('pagination.last_page', 2);
        $second = $this->getJson('/api/chefs?page=2')->assertOk()->assertJsonCount(1, 'chefs');
        $this->assertSame(array_reverse($ids), array_column(array_merge($first->json('chefs'), $second->json('chefs')), 'id'));
    }
}
