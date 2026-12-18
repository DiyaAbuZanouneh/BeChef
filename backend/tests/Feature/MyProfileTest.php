<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MyProfileTest extends TestCase
{
    use RefreshDatabase;

    private function updateProfile(array $fields)
    {
        // File uploads need a multipart POST, so PUT is sent as a spoofed field.
        return $this->post('/api/me/profile', ['_method' => 'PUT', ...$fields], ['Accept' => 'application/json']);
    }

    public function test_student_and_admin_can_update_their_own_name_and_avatar(): void
    {
        Storage::fake('public');

        foreach ([User::factory()->student()->create(), User::factory()->admin()->create()] as $user) {
            Sanctum::actingAs($user);
            $response = $this->updateProfile(['name' => 'New Name', 'avatar' => UploadedFile::fake()->image('me.png')])->assertOk();

            $response->assertJsonPath('user.name', 'New Name')->assertJsonPath('user.id', $user->id);
            $this->assertNotNull($response->json('user.avatar_url'));
            Storage::disk('public')->assertExists($user->fresh()->avatar);
        }
    }

    public function test_a_new_avatar_replaces_and_deletes_the_old_file(): void
    {
        Storage::fake('public');
        $user = User::factory()->student()->create();
        Sanctum::actingAs($user);

        $this->updateProfile(['name' => 'A', 'avatar' => UploadedFile::fake()->image('one.png')])->assertOk();
        $first = $user->fresh()->avatar;
        $this->updateProfile(['name' => 'A', 'avatar' => UploadedFile::fake()->image('two.png')])->assertOk();

        Storage::disk('public')->assertMissing($first);
        Storage::disk('public')->assertExists($user->fresh()->avatar);
    }

    public function test_name_only_update_keeps_the_avatar(): void
    {
        Storage::fake('public');
        $user = User::factory()->student()->create();
        Sanctum::actingAs($user);
        $this->updateProfile(['name' => 'A', 'avatar' => UploadedFile::fake()->image('one.png')])->assertOk();
        $avatar = $user->fresh()->avatar;

        $this->updateProfile(['name' => 'B'])->assertOk();

        $this->assertSame($avatar, $user->fresh()->avatar);
        $this->assertSame('B', $user->fresh()->name);
    }

    public function test_email_role_and_password_cannot_be_changed(): void
    {
        $user = User::factory()->student()->create(['email' => 'keep@example.test']);
        $password = $user->password;
        Sanctum::actingAs($user);

        $this->updateProfile(['name' => 'Safe', 'email' => 'new@example.test', 'role' => 'admin', 'password' => 'hacked123'])->assertOk();

        $user->refresh();
        $this->assertSame('keep@example.test', $user->email);
        $this->assertSame('student', $user->role);
        $this->assertSame($password, $user->password);
    }

    public function test_only_the_signed_in_user_is_changed(): void
    {
        $me = User::factory()->student()->create();
        $other = User::factory()->student()->create(['name' => 'Untouched']);
        Sanctum::actingAs($me);

        $this->updateProfile(['name' => 'Mine', 'user_id' => $other->id, 'id' => $other->id])->assertOk();

        $this->assertSame('Untouched', $other->fresh()->name);
        $this->assertSame('Mine', $me->fresh()->name);
    }

    public function test_validation_and_authentication(): void
    {
        $this->updateProfile(['name' => 'X'])->assertUnauthorized();

        Sanctum::actingAs(User::factory()->student()->create());
        $this->updateProfile(['name' => ''])->assertUnprocessable()->assertJsonValidationErrors('name');
        $this->updateProfile(['name' => str_repeat('a', 151)])->assertUnprocessable()->assertJsonValidationErrors('name');
        $this->updateProfile(['name' => 'X', 'avatar' => UploadedFile::fake()->create('a.pdf', 10, 'application/pdf')])
            ->assertUnprocessable()->assertJsonValidationErrors('avatar');
        $this->updateProfile(['name' => 'X', 'avatar' => UploadedFile::fake()->image('big.png')->size(3000)])
            ->assertUnprocessable()->assertJsonValidationErrors('avatar');
    }

    public function test_student_profile_shows_stats_and_progress_for_their_own_courses_only(): void
    {
        $chef = User::factory()->chef()->create(['name' => 'Chef Anna']);
        $category = Category::create(['name' => 'Baking']);
        $started = $chef->courses()->create(['title' => 'Started', 'category_id' => $category->id, 'price' => 5, 'is_published' => true]);
        $finished = $chef->courses()->create(['title' => 'Finished', 'category_id' => $category->id, 'price' => 5, 'is_published' => true]);
        $empty = $chef->courses()->create(['title' => 'No lessons', 'category_id' => $category->id, 'price' => 5, 'is_published' => true]);
        $notMine = $chef->courses()->create(['title' => 'Not enrolled', 'category_id' => $category->id, 'price' => 5, 'is_published' => true]);

        $lesson = fn ($course) => $course->lessons()->create(['title' => 'L', 'youtube_url' => 'https://www.youtube.com/watch?v=aaaaaaaaaaa', 'duration_seconds' => 1]);
        [$s1, $s2] = [$lesson($started), $lesson($started)];
        $f1 = $lesson($finished);
        $other = $lesson($notMine);

        $student = User::factory()->student()->create();
        $stranger = User::factory()->student()->create();
        foreach ([$started, $finished, $empty] as $course) {
            $course->enrollments()->create(['user_id' => $student->id]);
        }
        $student->lessonCompletions()->create(['lesson_id' => $s1->id]);
        $student->lessonCompletions()->create(['lesson_id' => $f1->id]);
        $stranger->lessonCompletions()->create(['lesson_id' => $s2->id]);
        $notMine->enrollments()->create(['user_id' => $stranger->id]);

        Sanctum::actingAs($student);
        $data = $this->getJson('/api/student/profile')->assertOk()->json('data');

        $this->assertSame(['enrolled' => 3, 'lessons_completed' => 2, 'courses_completed' => 1], $data['stats']);
        $this->assertEqualsCanonicalizing(['Started', 'Finished', 'No lessons'], array_column($data['courses'], 'title'));
        $byTitle = array_column($data['courses'], null, 'title');
        $this->assertSame([2, 1], [$byTitle['Started']['lessons_count'], $byTitle['Started']['completed_lessons']]);
        $this->assertSame([0, 0], [$byTitle['No lessons']['lessons_count'], $byTitle['No lessons']['completed_lessons']]);
        $this->assertSame('Chef Anna', $byTitle['Started']['chef_name']);
    }

    public function test_student_profile_is_for_students_only(): void
    {
        $this->getJson('/api/student/profile')->assertUnauthorized();

        Sanctum::actingAs(User::factory()->admin()->create());
        $this->getJson('/api/student/profile')->assertForbidden();

        Sanctum::actingAs(User::factory()->student()->create());
        $this->getJson('/api/student/profile')->assertOk()
            ->assertJsonPath('data.stats', ['enrolled' => 0, 'lessons_completed' => 0, 'courses_completed' => 0])
            ->assertJsonPath('data.courses', []);
    }
}
