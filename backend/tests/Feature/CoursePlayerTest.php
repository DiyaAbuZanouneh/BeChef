<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Course;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CoursePlayerTest extends TestCase
{
    use RefreshDatabase;

    private function course(float $price = 0): Course
    {
        $chef = User::factory()->chef()->create();
        $chef->chefProfile()->create(['status' => 'approved', 'certificate_file' => 'private.pdf']);

        return $chef->courses()->create([
            'category_id' => Category::firstOrCreate(['name' => 'Cooking'])->id,
            'title' => 'Cooking', 'price' => $price, 'is_published' => true,
        ]);
    }

    public function test_only_enrolled_students_can_read_learning_content(): void
    {
        $course = $this->course(25);
        $url = "/api/student/courses/{$course->id}/learn";
        $this->getJson($url)->assertUnauthorized();
        $this->actingAs(User::factory()->chef()->create(), 'sanctum')->getJson($url)->assertForbidden();
        $student = User::factory()->student()->create();
        $other = User::factory()->student()->create();
        $course->enrollments()->create(['user_id' => $other->id, 'amount_paid' => 25]);
        $this->actingAs($student, 'sanctum')->getJson($url)->assertForbidden();
        $course->enrollments()->create(['user_id' => $student->id, 'amount_paid' => 25]);
        $this->getJson($url)->assertOk()->assertJsonPath('progress.percentage', 0)
            ->assertJsonPath('progress.completed', false)->assertJsonCount(0, 'lessons');
        $course->update(['is_published' => false]);
        $this->getJson($url)->assertNotFound();
    }

    public function test_data_is_ordered_private_and_progress_uses_only_student_records(): void
    {
        $course = $this->course();
        $student = User::factory()->student()->create();
        $other = User::factory()->student()->create();
        $course->enrollments()->create(['user_id' => $student->id, 'amount_paid' => 0]);
        $quiz = $course->lessons()->create([
            'title' => 'Quiz', 'youtube_url' => 'https://youtu.be/abcdefghijk', 'duration_seconds' => 60,
            'sort_order' => 2, 'quiz' => [['question' => 'Question', 'options' => ['A', 'B'], 'correct_index' => 0]],
        ]);
        $first = $course->lessons()->create([
            'title' => 'First', 'youtube_url' => 'https://youtu.be/abcdefghijk', 'duration_seconds' => 120, 'sort_order' => 1,
        ]);
        $course->recipes()->create(['title' => 'Recipe', 'ingredients' => ['private ingredient'], 'steps' => ['private step'], 'prep_time_minutes' => 20]);
        $first->completions()->create(['user_id' => $student->id]);
        $quiz->completions()->create(['user_id' => $student->id]);
        $quiz->quizAttempts()->create(['user_id' => $other->id, 'answers' => [0], 'score' => 100]);
        $attempt = $quiz->quizAttempts()->create(['user_id' => $student->id, 'answers' => [1], 'score' => 40]);
        $url = "/api/student/courses/{$course->id}/learn";
        $this->actingAs($student, 'sanctum')->getJson($url)->assertOk()
            ->assertJsonPath('lessons.0.id', $first->id)->assertJsonPath('lessons.0.completed', true)
            ->assertJsonPath('lessons.1.completed', false)->assertJsonPath('lessons.1.question_count', 1)
            ->assertJsonPath('lessons.1.quiz_attempted', true)
            ->assertJsonPath('progress.percentage', 50)->assertJsonPath('progress.passed_quizzes', 0)
            ->assertJsonPath('recipes.0.title', 'Recipe')->assertJsonMissingPath('recipes.0.ingredients')
            ->assertJsonMissingPath('recipes.0.steps')->assertJsonMissingPath('lessons.1.quiz')
            ->assertJsonMissingPath('lessons.1.answers');
        $attempt->update(['score' => 60]);
        $this->getJson($url)->assertOk()->assertJsonPath('progress.completed', true)
            ->assertJsonPath('progress.percentage', 100)->assertJsonPath('progress.passed_quizzes', 1);
        $this->getJson("/api/courses/{$course->id}")->assertOk()
            ->assertJsonMissingPath('course.lessons.0.youtube_url')->assertJsonMissingPath('course.lessons.1.quiz');
    }

    public function test_recipe_details_require_enrollment_and_matching_course(): void
    {
        $course = $this->course();
        $otherCourse = $this->course(25);
        $student = User::factory()->student()->create();
        $recipe = $course->recipes()->create([
            'title' => 'Recipe', 'description' => 'Actual description',
            'ingredients' => [['name' => 'Flour', 'quantity' => '250 g'], '2 eggs'],
            'steps' => ['Mix', 'Bake'], 'prep_time_minutes' => 15,
        ]);
        $otherRecipe = $otherCourse->recipes()->create([
            'title' => 'Other recipe', 'ingredients' => ['Private ingredient'], 'steps' => ['Private step'],
        ]);
        $emptyRecipe = $course->recipes()->create([
            'title' => 'Empty recipe', 'ingredients' => [], 'steps' => [],
        ]);
        $url = "/api/student/courses/{$course->id}/recipes/{$recipe->id}";

        $this->getJson($url)->assertUnauthorized();
        $this->actingAs(User::factory()->chef()->create(), 'sanctum')->getJson($url)->assertForbidden();
        $this->actingAs($student, 'sanctum')->getJson($url)->assertForbidden();
        $course->enrollments()->create(['user_id' => $student->id, 'amount_paid' => 0]);
        $this->getJson($url)->assertOk()
            ->assertJsonPath('recipe.title', 'Recipe')
            ->assertJsonPath('recipe.description', 'Actual description')
            ->assertJsonPath('recipe.prep_time_minutes', 15)
            ->assertJsonPath('recipe.ingredients', ['250 g Flour', '2 eggs'])
            ->assertJsonPath('recipe.steps', ['Mix', 'Bake']);
        $this->getJson("/api/student/courses/{$course->id}/learn")->assertOk()
            ->assertJsonCount(2, 'recipes')->assertJsonPath('recipes.0.ingredient_count', 2)
            ->assertJsonPath('recipes.1.ingredient_count', 0)->assertJsonMissingPath('recipes.0.ingredients');
        $this->getJson("/api/student/courses/{$course->id}/recipes/{$emptyRecipe->id}")->assertOk()
            ->assertJsonPath('recipe.ingredients', [])->assertJsonPath('recipe.steps', []);
        $this->getJson("/api/student/courses/{$course->id}/recipes/{$otherRecipe->id}")->assertNotFound();
        $this->getJson("/api/student/courses/{$otherCourse->id}/recipes/{$otherRecipe->id}")->assertForbidden();
        $this->getJson("/api/courses/{$course->id}")->assertOk()
            ->assertJsonMissingPath('course.recipes.0.ingredients')->assertJsonMissingPath('course.recipes.0.steps');
    }
}
