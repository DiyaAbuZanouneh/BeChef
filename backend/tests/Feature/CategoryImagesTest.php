<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CategoryImagesTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_categories_include_nullable_image_urls(): void
    {
        $legacy = Category::create(['name' => 'Baking']);
        $new = Category::create(['name' => 'Desserts', 'image' => 'categories/desserts.webp']);

        $this->getJson('/api/categories')->assertOk()->assertExactJson(['categories' => [
            ['id' => $legacy->id, 'name' => 'Baking', 'image_url' => null],
            ['id' => $new->id, 'name' => 'Desserts', 'image_url' => Storage::disk('public')->url($new->image)],
        ]]);

        $this->postJson('/api/admin/categories', ['name' => 'Guest'])->assertUnauthorized();
        $this->actingAs(User::factory()->student()->create(), 'sanctum')
            ->postJson('/api/admin/categories', ['name' => 'Student'])->assertForbidden();
    }

    public function test_admin_upload_validation_and_replacement(): void
    {
        Storage::fake('public');
        $this->actingAs(User::factory()->create(['role' => 'admin']), 'sanctum');
        $endpoint = '/api/admin/categories';
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQIHWP4DwQACfsD/Q3vonoAAAAASUVORK5CYII=');

        foreach ([[], ['image' => UploadedFile::fake()->create('invalid.pdf')], [
            'image' => UploadedFile::fake()->createWithContent('oversize.png', str_pad($png, 5121 * 1024, "\0")),
        ]] as $input) {
            $this->post($endpoint, ['name' => 'Baking', ...$input], ['Accept' => 'application/json'])
                ->assertUnprocessable()->assertJsonValidationErrors('image');
        }

        $created = $this->post($endpoint, [
            'name' => 'Baking', 'image' => UploadedFile::fake()->createWithContent('initial.png', $png),
        ], ['Accept' => 'application/json'])->assertCreated()->json('category');
        $path = $created['image'];
        $endpoint .= '/'.$created['id'];
        Storage::disk('public')->assertExists($path);

        $this->patchJson($endpoint, ['name' => 'Bread'])->assertOk()->assertJsonPath('category.image', $path);
        $this->post($endpoint, ['_method' => 'PATCH', 'name' => 'Bread', 'image' => UploadedFile::fake()->create('bad.pdf')],
            ['Accept' => 'application/json'])->assertUnprocessable()->assertJsonValidationErrors('image');
        Storage::disk('public')->assertExists($path);

        $replacement = $this->post($endpoint, [
            '_method' => 'PATCH', 'name' => 'Bread',
            'image' => UploadedFile::fake()->createWithContent('replacement.png', $png),
        ], ['Accept' => 'application/json'])->assertOk()->json('category');
        Storage::disk('public')->assertMissing($path);
        Storage::disk('public')->assertExists($replacement['image']);
        $this->assertSame(Storage::disk('public')->url($replacement['image']), $replacement['image_url']);
    }
}
