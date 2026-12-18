<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Course;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FreeEnrollmentTest extends TestCase
{
    use RefreshDatabase;

    private function course(float $price = 0, bool $published = true, string $status = 'approved'): Course
    {
        $chef = User::factory()->chef()->create();
        $chef->chefProfile()->create(['status' => $status, 'certificate_file' => 'private.pdf']);
        $category = Category::firstOrCreate(['name' => 'Cooking']);

        return $chef->courses()->create([
            'category_id' => $category->id, 'title' => 'Course', 'price' => $price, 'is_published' => $published,
        ]);
    }

    public function test_student_enrollment_is_persistent_idempotent_and_uses_authenticated_identity(): void
    {
        $student = User::factory()->student()->create();
        $other = User::factory()->student()->create();
        $course = $this->course();
        $url = "/api/student/courses/{$course->id}/enroll";
        $this->actingAs($student, 'sanctum')->postJson($url, ['user_id' => $other->id, 'amount_paid' => 100])
            ->assertCreated()->assertJsonPath('student.enrolled', true)->assertJsonPath('enrollment_count', 1)
            ->assertJsonPath('enrollment.course_id', $course->id)
            ->assertJsonMissingPath('enrollment.user_id');
        $this->assertDatabaseHas('enrollments', ['user_id' => $student->id, 'course_id' => $course->id, 'amount_paid' => 0, 'stripe_session_id' => null]);
        $this->assertNotNull($course->enrollments()->first()->created_at);
        $this->postJson($url)->assertOk()->assertJsonPath('enrollment_count', 1);
        $this->assertDatabaseCount('enrollments', 1);
        $this->getJson("/api/courses/{$course->id}")->assertOk()->assertJsonPath('student.enrolled', true)
            ->assertJsonPath('student.completed', false)->assertJsonPath('course.enrollment_count', 1);
    }

    public function test_existing_paid_enrollment_is_preserved_and_other_paid_courses_are_rejected(): void
    {
        $student = User::factory()->student()->create();
        $course = $this->course(25);
        $this->actingAs($student, 'sanctum')->postJson("/api/student/courses/{$course->id}/enroll", ['price' => 0])->assertUnprocessable();
        $enrollment = $course->enrollments()->create(['user_id' => $student->id, 'amount_paid' => 25, 'stripe_session_id' => 'checkout_existing']);
        $this->postJson("/api/student/courses/{$course->id}/enroll")->assertOk()->assertJsonPath('enrollment.id', $enrollment->id);
        $this->assertDatabaseHas('enrollments', ['id' => $enrollment->id, 'amount_paid' => 25, 'stripe_session_id' => 'checkout_existing']);
        $this->assertDatabaseCount('enrollments', 1);
    }

    public function test_authorization_and_unavailable_courses(): void
    {
        $free = $this->course();
        $url = "/api/student/courses/{$free->id}/enroll";
        $this->postJson($url)->assertUnauthorized();
        $this->actingAs(User::factory()->admin()->create(), 'sanctum')->postJson($url)->assertForbidden();
        $this->actingAs(User::factory()->chef()->create(), 'sanctum')->postJson($url)->assertForbidden();
        $this->actingAs(User::factory()->student()->create(), 'sanctum');
        foreach ([$this->course(0, false), $this->course(0, true, 'pending'), $this->course(0, true, 'rejected')] as $course) {
            $this->postJson("/api/student/courses/{$course->id}/enroll")->assertNotFound();
        }
        $this->postJson('/api/student/courses/999999/enroll')->assertNotFound();
        $this->assertDatabaseCount('enrollments', 0);
    }
}
