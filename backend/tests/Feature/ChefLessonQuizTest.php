<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Lesson;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ChefLessonQuizTest extends TestCase
{
    use RefreshDatabase;

    private function lesson(string $status = 'approved'): Lesson
    {
        $chef = User::factory()->chef()->create();
        $chef->chefProfile()->create(['certificate_file' => 'certificates/test.pdf', 'status' => $status]);
        $category = Category::firstOrCreate(['name' => 'Baking']);
        $course = $chef->courses()->create(['title' => 'Bread', 'category_id' => $category->id]);

        return $course->lessons()->create([
            'title' => 'Kneading dough',
            'youtube_url' => 'https://www.youtube.com/watch?v=aaaaaaaaaaa',
            'duration_seconds' => 60,
        ]);
    }

    private function path(Lesson $lesson): string
    {
        return "/api/chef/courses/{$lesson->course_id}/lessons/{$lesson->id}/quiz";
    }

    private function questions(): array
    {
        return [
            ['question' => 'Why knead dough?', 'options' => ['Develop gluten', 'Freeze yeast', 'Add sugar', 'Cool butter'], 'correct_index' => 0],
            ['question' => 'What shows developed gluten?', 'options' => ['Dark color', 'Elastic texture', 'Dry crust', 'Cold center'], 'correct_index' => 1],
            ['question' => 'What helps prevent sticking?', 'options' => ['Ice', 'A heavy lid', 'Light flour', 'Chocolate'], 'correct_index' => 2],
        ];
    }

    private function fakeGemini(array $questions): void
    {
        config(['services.gemini.key' => 'test-key', 'services.gemini.models' => ['test-model']]);
        Http::preventStrayRequests();
        Http::fake([
            'https://generativelanguage.googleapis.com/v1beta/interactions' => Http::response([
                'status' => 'completed',
                'steps' => [[
                    'type' => 'model_output',
                    'content' => [['type' => 'text', 'text' => json_encode(['questions' => $questions])]],
                ]],
            ]),
        ]);
    }

    public function test_generation_returns_preview_then_chef_reviews_and_saves(): void
    {
        $lesson = $this->lesson();
        Sanctum::actingAs($lesson->course->chef);
        $questions = $this->questions();
        $this->fakeGemini($questions);
        $this->getJson($this->path($lesson))->assertOk()->assertJsonPath('quiz', null);

        $this->postJson($this->path($lesson).'/generate', ['source' => 'video'])
            ->assertOk()->assertJsonPath('quiz.0.correct_index', 0)->assertJsonCount(3, 'quiz');
        $this->assertNull($lesson->fresh()->quiz);
        Http::assertSent(fn ($request) => $request->hasHeader('x-goog-api-key', 'test-key')
            && $request['input'][1]['uri'] === $lesson->youtube_url && $request['store'] === false);

        $questions[0]['question'] = 'What is the main purpose of kneading?';
        $this->putJson($this->path($lesson), ['quiz' => $questions])->assertOk();
        $this->assertSame($questions, $lesson->fresh()->quiz);
        $this->getJson($this->path($lesson))->assertOk()->assertJsonPath('quiz.0.question', $questions[0]['question']);
        $this->getJson("/api/chef/courses/{$lesson->course_id}/lessons")
            ->assertOk()->assertJsonPath('lessons.0.has_quiz', true)->assertJsonMissingPath('lessons.0.quiz');
    }

    public function test_invalid_provider_output_and_invalid_edits_never_save(): void
    {
        $lesson = $this->lesson();
        Sanctum::actingAs($lesson->course->chef);
        $this->fakeGemini([$this->questions()[0]]);
        $this->postJson($this->path($lesson).'/generate', ['source' => 'video'])->assertUnprocessable();
        $this->assertNull($lesson->fresh()->quiz);

        $questions = $this->questions();
        $questions[0]['correct_index'] = 4;
        $this->putJson($this->path($lesson), ['quiz' => $questions])->assertUnprocessable();
        $questions = $this->questions();
        $questions[1]['options'][1] = $questions[1]['options'][0];
        $this->putJson($this->path($lesson), ['quiz' => $questions])->assertUnprocessable();
        $this->assertNull($lesson->fresh()->quiz);
    }

    public function test_missing_key_and_provider_rate_limit_are_handled(): void
    {
        $lesson = $this->lesson();
        Sanctum::actingAs($lesson->course->chef);
        config(['services.gemini.key' => null]);
        Http::fake(['https://generativelanguage.googleapis.com/v1beta/interactions' => Http::response([], 429)]);
        $this->postJson($this->path($lesson).'/generate', ['source' => 'video'])->assertStatus(503);
        Http::assertNothingSent();
        config(['services.gemini.key' => 'test-key']);
        $this->postJson($this->path($lesson).'/generate', ['source' => 'video'])->assertStatus(429);
    }

    public function test_generation_falls_back_in_order_and_stops_at_success(): void
    {
        $lesson = $this->lesson();
        Sanctum::actingAs($lesson->course->chef);
        config(['services.gemini.key' => 'test-key', 'services.gemini.models' => ['first', 'second', 'third']]);
        Http::preventStrayRequests();
        Http::fake([
            'https://generativelanguage.googleapis.com/v1beta/interactions' => Http::sequence()
                ->push([], 503)
                ->push([], 429)
                ->push(['status' => 'completed', 'steps' => [['type' => 'model_output', 'content' => [
                    ['type' => 'text', 'text' => json_encode(['questions' => $this->questions()])],
                ]]]]),
        ]);

        $this->postJson($this->path($lesson).'/generate', ['source' => 'video'])->assertOk()->assertJsonCount(3, 'quiz');
        $models = Http::recorded()->map(fn ($pair) => $pair[0]['model'])->all();
        $this->assertSame(['first', 'second', 'third'], $models);
        $this->assertNull($lesson->fresh()->quiz);
    }

    public function test_invalid_key_does_not_try_other_models(): void
    {
        $lesson = $this->lesson();
        Sanctum::actingAs($lesson->course->chef);
        config(['services.gemini.key' => 'test-key', 'services.gemini.models' => ['first', 'second', 'third']]);
        Http::fake(['https://generativelanguage.googleapis.com/v1beta/interactions' => Http::response([], 403)]);
        $this->postJson($this->path($lesson).'/generate', ['source' => 'video'])->assertStatus(503);
        Http::assertSentCount(1);
    }

    public function test_timeout_uses_next_model_and_does_not_call_third_on_success(): void
    {
        $lesson = $this->lesson();
        Sanctum::actingAs($lesson->course->chef);
        config(['services.gemini.key' => 'test-key', 'services.gemini.models' => ['first', 'second', 'third']]);
        $attempts = [];
        Http::fake(function ($request) use (&$attempts) {
            $attempts[] = $request['model'];
            if ($request['model'] === 'first') {
                throw new ConnectionException('Connection timed out');
            }

            return Http::response(['status' => 'completed', 'steps' => [['type' => 'model_output', 'content' => [
                ['type' => 'text', 'text' => json_encode(['questions' => $this->questions()])],
            ]]]]);
        });
        $this->postJson($this->path($lesson).'/generate', ['source' => 'video'])->assertOk();
        $this->assertSame(['first', 'second'], $attempts);
    }

    public function test_notes_source_and_ownership(): void
    {
        $lesson = $this->lesson();
        $other = $this->lesson();
        $this->fakeGemini($this->questions());
        Sanctum::actingAs($other->course->chef);
        $this->getJson($this->path($lesson))->assertForbidden();
        $this->postJson($this->path($lesson).'/generate', ['source' => 'video'])->assertForbidden();
        $this->putJson($this->path($lesson), ['quiz' => $this->questions()])->assertForbidden();
        Http::assertNothingSent();

        Sanctum::actingAs($lesson->course->chef);
        $this->getJson("/api/chef/courses/{$lesson->course_id}/lessons/{$other->id}/quiz")->assertNotFound();
        $this->postJson($this->path($lesson).'/generate', ['source' => 'notes'])->assertUnprocessable();
        $this->postJson($this->path($lesson).'/generate', [
            'source' => 'notes', 'notes' => 'Knead bread dough to develop gluten and build elasticity.',
        ])->assertOk();
        Http::assertSent(fn ($request) => $request['input'][1]['type'] === 'text'
            && str_contains($request['input'][1]['text'], 'develop gluten'));
    }

    public function test_attempted_quiz_is_read_only(): void
    {
        $lesson = $this->lesson();
        $lesson->update(['quiz' => $this->questions()]);
        $student = User::factory()->student()->create();
        $lesson->quizAttempts()->create(['user_id' => $student->id, 'answers' => [0, 1, 2], 'score' => 3]);
        Sanctum::actingAs($lesson->course->chef);
        $this->getJson($this->path($lesson))->assertOk()->assertJsonPath('locked', true);
        Http::fake();
        $this->postJson($this->path($lesson).'/generate', ['source' => 'video'])->assertStatus(409);
        $this->putJson($this->path($lesson), ['quiz' => $this->questions()])->assertStatus(409);
        Http::assertNothingSent();
    }

    public function test_student_and_pending_chef_cannot_manage_quizzes(): void
    {
        $lesson = $this->lesson('pending');
        $this->getJson($this->path($lesson))->assertUnauthorized();
        Sanctum::actingAs($lesson->course->chef);
        $this->getJson($this->path($lesson))->assertForbidden();
        Sanctum::actingAs(User::factory()->student()->create());
        $this->getJson($this->path($lesson))->assertForbidden();
    }
}
