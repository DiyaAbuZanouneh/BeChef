<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Course;
use App\Models\Recipe;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ChefRecipeTest extends TestCase
{
    use RefreshDatabase;

    private function createChef(string $status = 'approved'): User
    {
        $chef = User::factory()->chef()->create();
        $chef->chefProfile()->create(['certificate_file' => 'certificates/test.pdf', 'status' => $status]);

        return $chef;
    }

    private function createCourseFor(User $chef): Course
    {
        $category = Category::firstOrCreate(['name' => 'Baking']);

        return $chef->courses()->create(['title' => 'Bread', 'category_id' => $category->id]);
    }

    private function createRecipe(Course $course, string $title = 'Focaccia'): Recipe
    {
        return $course->recipes()->create([
            'title' => $title,
            'ingredients' => ['Flour', 'Water'],
            'steps' => ['Mix', 'Bake'],
        ]);
    }

    private function recipeData(array $overrides = []): array
    {
        return array_merge([
            'title' => 'Focaccia',
            'description' => 'Soft and salty.',
            'ingredients' => ['Flour', 'Water', 'Salt'],
            'steps' => ['Mix', 'Rest', 'Bake'],
            'prep_time_minutes' => 45,
        ], $overrides);
    }

    public function test_chef_adds_a_recipe_with_an_image(): void
    {
        Storage::fake('public');
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);

        Sanctum::actingAs($chef);
        $this->postJson("/api/chef/courses/{$course->id}/recipes", $this->recipeData([
            'image' => UploadedFile::fake()->image('focaccia.jpg'),
        ]))->assertCreated();

        $recipe = $course->recipes()->firstOrFail();
        $this->assertSame(['Flour', 'Water', 'Salt'], $recipe->ingredients);
        $this->assertSame(45, $recipe->prep_time_minutes);
        Storage::disk('public')->assertExists($recipe->image);
    }

    public function test_recipe_needs_a_title_ingredients_and_steps(): void
    {
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);

        Sanctum::actingAs($chef);
        $this->postJson("/api/chef/courses/{$course->id}/recipes", ['ingredients' => [], 'steps' => ['']])
            ->assertJsonValidationErrors(['title', 'ingredients', 'steps.0']);

        $this->assertSame(0, $course->recipes()->count());
    }

    public function test_chef_lists_only_the_recipes_of_the_course(): void
    {
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);
        $this->createRecipe($course, 'Focaccia');
        $this->createRecipe($this->createCourseFor($chef), 'Pizza');

        Sanctum::actingAs($chef);
        $this->getJson("/api/chef/courses/{$course->id}/recipes")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Focaccia')
            ->assertJsonPath('data.0.ingredients.0', 'Flour');
    }

    public function test_chef_updates_a_recipe_and_replaces_the_image(): void
    {
        Storage::fake('public');
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);
        $recipe = $this->createRecipe($course);
        $oldImage = UploadedFile::fake()->image('old.jpg')->store('recipes', 'public');
        $recipe->update(['image' => $oldImage]);

        Sanctum::actingAs($chef);
        $this->putJson("/api/chef/courses/{$course->id}/recipes/{$recipe->id}", $this->recipeData([
            'title' => 'Garlic focaccia',
            'image' => UploadedFile::fake()->image('new.jpg'),
        ]))->assertNoContent();

        $recipe->refresh();
        $this->assertSame('Garlic focaccia', $recipe->title);
        Storage::disk('public')->assertMissing($oldImage);
        Storage::disk('public')->assertExists($recipe->image);
    }

    public function test_update_without_an_image_keeps_the_current_one(): void
    {
        Storage::fake('public');
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);
        $recipe = $this->createRecipe($course);
        $image = UploadedFile::fake()->image('keep.jpg')->store('recipes', 'public');
        $recipe->update(['image' => $image]);

        Sanctum::actingAs($chef);
        $this->putJson("/api/chef/courses/{$course->id}/recipes/{$recipe->id}", $this->recipeData())->assertNoContent();

        $this->assertSame($image, $recipe->fresh()->image);
        Storage::disk('public')->assertExists($image);
    }

    public function test_chef_deletes_a_recipe_and_its_image(): void
    {
        Storage::fake('public');
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);
        $recipe = $this->createRecipe($course);
        $image = UploadedFile::fake()->image('gone.jpg')->store('recipes', 'public');
        $recipe->update(['image' => $image]);

        Sanctum::actingAs($chef);
        $this->deleteJson("/api/chef/courses/{$course->id}/recipes/{$recipe->id}")->assertNoContent();

        $this->assertSame(0, $course->recipes()->count());
        Storage::disk('public')->assertMissing($image);
    }

    public function test_chef_cannot_manage_another_chefs_recipes(): void
    {
        $course = $this->createCourseFor($this->createChef());
        $recipe = $this->createRecipe($course);

        Sanctum::actingAs($this->createChef());
        $this->getJson("/api/chef/courses/{$course->id}/recipes")->assertForbidden();
        $this->postJson("/api/chef/courses/{$course->id}/recipes", $this->recipeData())->assertForbidden();
        $this->putJson("/api/chef/courses/{$course->id}/recipes/{$recipe->id}", $this->recipeData(['title' => 'Stolen']))
            ->assertForbidden();
        $this->deleteJson("/api/chef/courses/{$course->id}/recipes/{$recipe->id}")->assertForbidden();

        $this->assertSame('Focaccia', $recipe->fresh()->title);
    }

    public function test_recipe_must_belong_to_the_course_in_the_url(): void
    {
        $chef = $this->createChef();
        $course = $this->createCourseFor($chef);
        $otherRecipe = $this->createRecipe($this->createCourseFor($chef));

        Sanctum::actingAs($chef);
        $this->deleteJson("/api/chef/courses/{$course->id}/recipes/{$otherRecipe->id}")->assertNotFound();

        $this->assertNotNull($otherRecipe->fresh());
    }

    public function test_pending_chef_and_guest_cannot_use_recipes(): void
    {
        $pending = $this->createChef('pending');
        $course = $this->createCourseFor($pending);

        $this->getJson("/api/chef/courses/{$course->id}/recipes")->assertUnauthorized();

        Sanctum::actingAs($pending);
        $this->getJson("/api/chef/courses/{$course->id}/recipes")->assertForbidden();
        $this->postJson("/api/chef/courses/{$course->id}/recipes", $this->recipeData())->assertForbidden();
    }
}
