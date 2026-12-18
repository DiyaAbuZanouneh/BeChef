<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_student_and_chef_can_register(): void
    {
        foreach (['student', 'chef'] as $role) {
            $this->postJson('/api/register', [
                'name' => "Test $role",
                'email' => "$role@example.com",
                'password' => 'secret123',
                'password_confirmation' => 'secret123',
                'role' => $role,
            ])->assertCreated()
              ->assertJsonStructure(['token', 'user' => ['id', 'name', 'email', 'role']])
              ->assertJsonPath('user.role', $role)
              ->assertJsonMissingPath('user.password');
        }

        $this->assertNotSame('secret123', User::where('email', 'chef@example.com')->value('password'));
    }

    public function test_admin_role_cannot_be_registered(): void
    {
        $this->postJson('/api/register', [
            'name' => 'Sneaky',
            'email' => 'sneaky@example.com',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
            'role' => 'admin',
        ])->assertUnprocessable()->assertJsonValidationErrors('role');
    }

    #[DataProvider('roles')]
    public function test_each_role_can_login_and_use_me_then_logout(string $role): void
    {
        User::factory()->{$role}()->create(['email' => "$role@example.com"]);

        // Admins have their own login endpoint; students and chefs use the normal one.
        $endpoint = $role === 'admin' ? '/api/admin/login' : '/api/login';

        $token = $this->postJson($endpoint, ['email' => "$role@example.com", 'password' => 'password'])
            ->assertOk()
            ->assertJsonPath('user.role', $role)
            ->json('token');

        $this->withToken($token)->getJson('/api/me')->assertOk()->assertJsonPath('user.email', "$role@example.com");
        $this->withToken($token)->postJson('/api/logout')->assertOk();
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public static function roles(): array
    {
        return [['admin'], ['chef'], ['student']];
    }

    public function test_admin_cannot_use_the_user_login_and_users_cannot_use_the_admin_login(): void
    {
        User::factory()->admin()->create(['email' => 'admin@example.com']);
        User::factory()->student()->create(['email' => 'student@example.com']);
        User::factory()->chef()->create(['email' => 'chef@example.com']);

        $this->postJson('/api/login', ['email' => 'admin@example.com', 'password' => 'password'])
            ->assertUnprocessable()->assertJsonValidationErrors('email');

        foreach (['student', 'chef'] as $role) {
            $this->postJson('/api/admin/login', ['email' => "$role@example.com", 'password' => 'password'])
                ->assertUnprocessable()->assertJsonValidationErrors('email');
        }

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_wrong_credentials_are_rejected(): void
    {
        User::factory()->create(['email' => 'a@example.com']);

        $this->postJson('/api/login', ['email' => 'a@example.com', 'password' => 'wrong'])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    public function test_role_middleware_blocks_other_roles(): void
    {
        $student = User::factory()->student()->create();
        $chef = User::factory()->chef()->create();
        $admin = User::factory()->admin()->create();

        $this->actingAs($student, 'sanctum')->getJson('/api/admin/ping')->assertForbidden();
        $this->actingAs($student, 'sanctum')->getJson('/api/chef/ping')->assertForbidden();
        $this->actingAs($student, 'sanctum')->getJson('/api/student/ping')->assertOk();

        $this->actingAs($chef, 'sanctum')->getJson('/api/student/ping')->assertForbidden();
        $this->actingAs($chef, 'sanctum')->getJson('/api/chef/ping')->assertOk();

        $this->actingAs($admin, 'sanctum')->getJson('/api/admin/ping')->assertOk();
        $this->actingAs($admin, 'sanctum')->getJson('/api/chef/ping')->assertForbidden();
    }

    public function test_guest_gets_401_json_on_protected_routes(): void
    {
        $this->getJson('/api/me')->assertUnauthorized();
        $this->getJson('/api/admin/ping')->assertUnauthorized();
    }
}
