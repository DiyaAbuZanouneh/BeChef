<?php

namespace Tests\Feature;

use App\Http\Resources\CourseResource;
use App\Models\Category;
use App\Models\Course;
use App\Models\User;
use App\Services\FileUploader;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SharedServicesTest extends TestCase
{
    use RefreshDatabase;

    /** A real 1x1 PNG (no GD needed), padded with extra bytes up to $kb kilobytes. */
    private function png(string $name = 'a.png', int $kb = 1): UploadedFile
    {
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==');

        return UploadedFile::fake()->createWithContent($name, str_pad($png, $kb * 1024, "\0"));
    }

    public function test_upload_saves_file_returns_path_and_url(): void
    {
        Storage::fake('public');

        $response = $this->actingAs(User::factory()->create(), 'sanctum')
            ->postJson('/api/dev/upload-test', ['image' => $this->png('a.png')])
            ->assertCreated()
            ->assertJsonStructure(['path', 'url']);

        Storage::disk('public')->assertExists($response->json('path'));
        $this->assertStringEndsWith('/storage/'.$response->json('path'), $response->json('url'));
    }

    public function test_replacing_a_file_deletes_the_old_one(): void
    {
        Storage::fake('public');
        $uploader = app(FileUploader::class);

        $old = $uploader->store($this->png('old.png'), 'avatars');
        $new = $uploader->store($this->png('new.png'), 'avatars', $old);

        Storage::disk('public')->assertMissing($old);
        Storage::disk('public')->assertExists($new);
    }

    public function test_image_rules_reject_wrong_type_and_big_files(): void
    {
        Storage::fake('public');
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/dev/upload-test', ['image' => UploadedFile::fake()->create('doc.pdf', 100, 'application/pdf')])
            ->assertUnprocessable()->assertJsonValidationErrors('image');

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/dev/upload-test', ['image' => $this->png('big.png', 2049)])
            ->assertUnprocessable()->assertJsonValidationErrors('image');

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/dev/upload-test', ['image' => $this->png('ok.png', 2000)])
            ->assertCreated();
    }

    public function test_upload_test_route_rejects_paths_outside_its_folder(): void
    {
        Storage::fake('public');

        $this->actingAs(User::factory()->create(), 'sanctum')
            ->postJson('/api/dev/upload-test', ['image' => $this->png(), 'old_path' => 'uploads-test/../avatars/x.png'])
            ->assertUnprocessable()->assertJsonValidationErrors('old_path');
    }

    public function test_errors_use_one_shape(): void
    {
        // 422
        $this->postJson('/api/login', [])->assertUnprocessable()
            ->assertJsonStructure(['message', 'errors' => ['email', 'password']]);

        // 401
        $this->getJson('/api/me')->assertUnauthorized()
            ->assertExactJson(['message' => 'Unauthenticated.', 'errors' => []]);

        // 403
        $this->actingAs(User::factory()->student()->create(), 'sanctum')
            ->getJson('/api/admin/ping')->assertForbidden()->assertJsonStructure(['message', 'errors']);

        // 404
        $this->getJson('/api/does-not-exist')->assertNotFound()
            ->assertExactJson(['message' => 'Resource not found.', 'errors' => []]);

        // 405
        $this->getJson('/api/login')->assertStatus(405)->assertJsonStructure(['message', 'errors']);
    }

    public function test_resources_hide_secrets_and_quiz_answers(): void
    {
        $chef = User::factory()->chef()->create(['avatar' => 'avatars/me.jpg']);
        $course = Course::create([
            'chef_id' => $chef->id,
            'category_id' => Category::create(['name' => 'Test'])->id,
            'title' => 'T', 'price' => 0, 'is_published' => true,
        ]);
        $course->lessons()->create([
            'title' => 'L1', 'youtube_url' => 'https://youtu.be/x', 'duration_seconds' => 60, 'sort_order' => 1,
            'quiz' => [['question' => 'q', 'options' => ['a', 'b', 'c', 'd'], 'correct_index' => 2]],
        ]);

        $data = (new CourseResource($course->load('chef', 'lessons', 'category')->loadCount('lessons')))->resolve();
        $json = json_encode($data);

        $this->assertStringNotContainsString('password', $json);
        $this->assertStringNotContainsString('correct_index', $json);
        $this->assertTrue($data['is_free']);
        $this->assertSame(1, $data['lessons_count']);
        $this->assertTrue($data['lessons']->first()->resolve()['has_quiz']);
        $this->assertStringContainsString('/storage/avatars/me.jpg', $data['chef']->resolve()['avatar_url']);
    }

    public function test_cors_allows_the_react_dev_url(): void
    {
        $this->call('OPTIONS', '/api/login', [], [], [], [
            'HTTP_ORIGIN' => 'http://localhost:5173',
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
        ])->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5173');

        $evil = $this->call('OPTIONS', '/api/login', [], [], [], [
            'HTTP_ORIGIN' => 'http://evil.example',
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
        ]);

        // The server only ever answers with the configured origin, so a browser on another site rejects it.
        $this->assertNotContains($evil->headers->get('Access-Control-Allow-Origin'), ['*', 'http://evil.example']);
    }
}
