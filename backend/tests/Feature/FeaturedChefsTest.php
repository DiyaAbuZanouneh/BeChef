<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FeaturedChefsTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_showcase_ranks_eligible_reviews_and_fills_with_recent_approved_chefs(): void
    {
        $category = Category::create(['name' => 'Italian']);
        $reviewers = User::factory()->count(3)->create();
        $create = function (int $daysAgo, array $publishedRatings = [], array $draftRatings = [], string $status = 'approved', string $role = 'chef') use ($category, $reviewers) {
            $user = User::factory()->create(['role' => $role, 'avatar' => 'avatars/portrait.jpg']);
            $profile = $user->chefProfile()->make([
                'specialty' => 'Pasta', 'certificate_file' => 'certificates/private.pdf', 'status' => $status,
            ]);
            $profile->updated_at = now()->subDays($daysAgo);
            $profile->save();
            foreach ([$publishedRatings, $draftRatings] as $index => $ratings) {
                if (! $ratings) {
                    continue;
                }
                $course = $user->courses()->create([
                    'category_id' => $category->id, 'title' => 'Pasta', 'is_published' => $index === 0,
                ]);
                foreach ($ratings as $reviewer => $rating) {
                    $course->reviews()->create(['user_id' => $reviewers[$reviewer]->id, 'rating' => $rating]);
                }
            }

            return [$profile, $user];
        };

        [$first, $firstUser] = $create(9, [5, 5]);
        [$second] = $create(6, [5], [1, 1]);
        [$third] = $create(2, [], [5, 5, 5]);
        $create(5);
        $create(1, [5, 5, 5], [], 'pending');
        $create(1, [5, 5, 5], [], 'rejected');
        $create(1, [5, 5, 5], [], 'approved', 'student');

        $response = $this->getJson('/api/chefs/featured')->assertOk()->assertJsonCount(3, 'chefs');
        $this->assertSame([$first->id, $second->id, $third->id], array_column($response->json('chefs'), 'id'));
        $this->assertEquals([
            'id' => $first->id, 'name' => $firstUser->name, 'specialty' => 'Pasta',
            'avatar' => 'avatars/portrait.jpg',
        ], $response->json('chefs.0'));

        // A better average outranks a larger review count.
        $firstUser->courses()->first()->reviews()->first()->update(['rating' => 4]);
        $response = $this->getJson('/api/chefs/featured')->assertOk();
        $this->assertSame([$second->id, $first->id, $third->id], array_column($response->json('chefs'), 'id'));
    }
}
