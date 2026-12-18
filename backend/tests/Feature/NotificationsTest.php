<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\ChefProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class NotificationsTest extends TestCase
{
    use RefreshDatabase;

    private function pendingChef(): ChefProfile
    {
        $user = User::factory()->student()->create(['name' => 'Layla']);

        return $user->chefProfile()->create([
            'specialty' => 'Pasta', 'certificate_file' => 'certificates/c.pdf', 'status' => 'pending',
        ]);
    }

    public function test_approving_and_rejecting_a_chef_notifies_the_applicant(): void
    {
        $admin = User::factory()->admin()->create();
        $approved = $this->pendingChef();
        $rejected = $this->pendingChef();

        $this->actingAs($admin, 'sanctum');
        $this->patchJson("/api/admin/chefs/{$approved->id}/approve")->assertOk();
        $this->patchJson("/api/admin/chefs/{$rejected->id}/reject", ['reject_reason' => 'Certificate is unreadable'])->assertOk();

        $first = $approved->user->notifications()->sole();
        $this->assertSame('chef_application_approved', $first->data['key']);
        $this->assertSame('/chef', $first->data['url']);

        $second = $rejected->user->notifications()->sole();
        $this->assertSame('chef_application_rejected', $second->data['key']);
        $this->assertStringContainsString('Certificate is unreadable', $second->data['body']);

        // Nobody else is notified.
        $this->assertSame(0, $admin->notifications()->count());
    }

    public function test_a_chef_application_from_a_student_notifies_every_admin_but_nobody_else(): void
    {
        $admins = User::factory()->admin()->count(2)->create();
        $student = User::factory()->student()->create(['name' => 'Omar']);
        $other = User::factory()->student()->create();

        $this->actingAs($student, 'sanctum')->postJson('/api/student/chef-application', [
            'specialty' => 'Grill',
            'certificate' => \Illuminate\Http\UploadedFile::fake()->create('cert.pdf', 100, 'application/pdf'),
        ])->assertCreated();

        foreach ($admins as $admin) {
            $notification = $admin->notifications()->sole();
            $this->assertSame('new_chef_application', $notification->data['key']);
            $this->assertStringContainsString('Omar', $notification->data['body']);
            $this->assertSame('/admin/chefs', $notification->data['url']);
        }
        $this->assertSame(0, $student->notifications()->count());
        $this->assertSame(0, $other->notifications()->count());
    }

    public function test_a_contact_message_notifies_admins(): void
    {
        $admin = User::factory()->admin()->create();
        $student = User::factory()->student()->create();

        $this->postJson('/api/contact', [
            'name' => 'Sara', 'email' => 'sara@example.com', 'subject' => 'Question', 'message' => 'Hello there',
        ])->assertCreated();

        $notification = $admin->notifications()->sole();
        $this->assertSame('new_contact_message', $notification->data['key']);
        $this->assertSame('From Sara: Question', $notification->data['body']);
        $this->assertSame(0, $student->notifications()->count());
    }

    private function publishedCourse(User $chef, string $title = 'Pasta 101'): \App\Models\Course
    {
        $chef->chefProfile()->create(['specialty' => 'Pasta', 'certificate_file' => 'c.pdf', 'status' => 'approved']);
        $category = Category::firstOrCreate(['name' => 'Italian']);

        return $chef->courses()->create(['category_id' => $category->id, 'title' => $title, 'is_published' => true, 'price' => 0]);
    }

    public function test_joining_a_free_course_notifies_the_student_and_the_chef(): void
    {
        $chef = User::factory()->chef()->create();
        $course = $this->publishedCourse($chef);
        $student = User::factory()->student()->create(['name' => 'Huda']);

        $this->actingAs($student, 'sanctum');
        $this->postJson("/api/student/courses/{$course->id}/enroll")->assertCreated();
        $this->postJson("/api/student/courses/{$course->id}/enroll")->assertOk(); // joining again changes nothing

        $mine = $student->notifications()->sole();
        $this->assertSame('course_enrolled', $mine->data['key']);
        $this->assertStringContainsString('Pasta 101', $mine->data['body']);
        $this->assertSame("/courses/{$course->id}/learn", $mine->data['url']);

        $theirs = $chef->notifications()->sole();
        $this->assertSame('new_student_enrolled', $theirs->data['key']);
        $this->assertStringContainsString('Huda', $theirs->data['body']);
    }

    public function test_a_paid_enrollment_says_payment_was_received(): void
    {
        $chef = User::factory()->chef()->create();
        $course = $this->publishedCourse($chef);
        $student = User::factory()->student()->create();

        $course->enrollments()->create(['user_id' => $student->id, 'amount_paid' => 19.99, 'stripe_session_id' => 'cs_test_1']);

        $this->assertStringContainsString('Payment received', $student->notifications()->sole()->data['body']);
    }

    public function test_a_new_review_notifies_the_chef_once_and_edits_do_not(): void
    {
        $chef = User::factory()->chef()->create();
        $chef->chefProfile()->create(['specialty' => 'Pasta', 'certificate_file' => 'c.pdf', 'status' => 'approved']);
        $student = User::factory()->student()->create(['name' => 'Huda']);
        $category = Category::create(['name' => 'Italian']);
        $course = $chef->courses()->create(['category_id' => $category->id, 'title' => 'Pasta 101', 'is_published' => true]);
        $lesson = $course->lessons()->create(['title' => 'L1', 'youtube_url' => 'https://youtu.be/abc', 'duration_seconds' => 60]);
        $course->enrollments()->create(['user_id' => $student->id, 'amount_paid' => 0]);
        $student->lessonCompletions()->create(['lesson_id' => $lesson->id]);

        $this->actingAs($student, 'sanctum');
        $this->putJson("/api/student/courses/{$course->id}/review", ['rating' => 5])->assertOk();
        $this->putJson("/api/student/courses/{$course->id}/review", ['rating' => 3])->assertOk();

        $notification = $chef->notifications->where('data.key', 'new_course_review')->sole();
        $this->assertSame('new_course_review', $notification->data['key']);
        $this->assertStringContainsString('Huda', $notification->data['body']);
        $this->assertStringContainsString('5/5', $notification->data['body']);
        $this->assertSame("/courses/{$course->id}", $notification->data['url']);
    }

    public function test_an_admin_publishing_or_unpublishing_a_course_notifies_its_chef(): void
    {
        $admin = User::factory()->admin()->create();
        $chef = User::factory()->chef()->create();
        $category = Category::create(['name' => 'Italian']);
        $course = $chef->courses()->create(['category_id' => $category->id, 'title' => 'Pasta 101', 'is_published' => false]);

        $this->actingAs($admin, 'sanctum');
        $this->patchJson("/api/admin/courses/{$course->id}/toggle-publish")->assertOk();
        $this->patchJson("/api/admin/courses/{$course->id}/toggle-publish")->assertOk();

        $keys = $chef->notifications()->oldest()->get()->pluck('data.key')->all();
        $this->assertEqualsCanonicalizing(['course_published', 'course_unpublished'], $keys);
        $this->assertSame('/chef/courses', $chef->notifications()->first()->data['url']);
        $this->assertSame(0, $admin->notifications()->count());
    }

    public function test_awarding_a_badge_notifies_the_student(): void
    {
        $student = User::factory()->student()->create();
        $other = User::factory()->student()->create();
        $badge = \App\Models\Badge::create([
            'name' => 'First Steps', 'description' => 'Finish a lesson', 'icon' => 'star', 'type' => 'lessons_count', 'threshold' => 1,
        ]);

        \App\Models\UserBadge::create(['user_id' => $student->id, 'badge_id' => $badge->id]);

        $notification = $student->notifications()->sole();
        $this->assertSame('badge_earned', $notification->data['key']);
        $this->assertStringContainsString('First Steps', $notification->data['body']);
        $this->assertSame('/student/badges', $notification->data['url']);
        $this->assertSame(0, $other->notifications()->count());
    }

    public function test_chef_decisions_are_also_sent_by_email(): void
    {
        \Illuminate\Support\Facades\Notification::fake();
        $admin = User::factory()->admin()->create();
        $approved = $this->pendingChef();
        $rejected = $this->pendingChef();

        $this->actingAs($admin, 'sanctum');
        $this->patchJson("/api/admin/chefs/{$approved->id}/approve")->assertOk();
        $this->patchJson("/api/admin/chefs/{$rejected->id}/reject", ['reject_reason' => 'Blurry certificate'])->assertOk();

        \Illuminate\Support\Facades\Notification::assertSentTo(
            $approved->user,
            \App\Notifications\ChefApplicationApproved::class,
            fn ($notification, array $channels) => $channels === ['database', 'mail'],
        );
        \Illuminate\Support\Facades\Notification::assertSentTo(
            $rejected->user,
            \App\Notifications\ChefApplicationRejected::class,
            fn ($notification, array $channels) => $channels === ['database', 'mail'],
        );
    }

    public function test_the_emails_have_the_right_content_and_a_frontend_link(): void
    {
        config(['app.frontend_url' => 'https://bechef.test']);
        $user = User::factory()->student()->create(['name' => 'Layla']);

        $approved = (new \App\Notifications\ChefApplicationApproved())->toMail($user);
        $this->assertStringContainsString('approved', $approved->subject);
        $html = (string) $approved->render();
        $this->assertStringContainsString('Layla', $html);
        $this->assertStringContainsString('https://bechef.test/chef', $html);
        $this->assertStringContainsString('Open my chef dashboard', $html);

        $rejected = (new \App\Notifications\ChefApplicationRejected('Blurry certificate'))->toMail($user);
        $html = (string) $rejected->render();
        $this->assertStringContainsString('Blurry certificate', $html);
        $this->assertStringContainsString('https://bechef.test/student', $html);
    }

    public function test_a_broken_mail_server_does_not_break_the_decision(): void
    {
        config([
            'mail.default' => 'smtp',
            'mail.mailers.smtp.host' => '127.0.0.1',
            'mail.mailers.smtp.port' => 1,
        ]);
        $admin = User::factory()->admin()->create();
        $chef = $this->pendingChef();

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/chefs/{$chef->id}/approve")
            ->assertOk();

        $this->assertSame('approved', $chef->fresh()->status);
        // The in-site notification was still stored before the mail channel failed.
        $this->assertSame(1, $chef->user->notifications()->count());
    }

    public function test_prune_deletes_only_old_read_notifications(): void
    {
        $user = User::factory()->student()->create();
        $seen = [];
        $make = function (?int $readDaysAgo) use ($user, &$seen) {
            $user->notify(new \App\Notifications\ChefApplicationApproved());
            $notification = $user->notifications()->whereNotIn('id', $seen)->firstOrFail();
            $seen[] = $notification->id;
            $notification->forceFill(['read_at' => $readDaysAgo === null ? null : now()->subDays($readDaysAgo)])->save();

            return $notification->id;
        };

        $oldRead = $make(45);
        $recentRead = $make(5);
        $oldUnread = $make(null);

        $this->artisan('notifications:prune')->assertSuccessful();

        $this->assertDatabaseMissing('notifications', ['id' => $oldRead]);
        $this->assertDatabaseHas('notifications', ['id' => $recentRead]);
        $this->assertDatabaseHas('notifications', ['id' => $oldUnread]);

        $this->artisan('notifications:prune', ['--days' => 1])->assertSuccessful();
        $this->assertDatabaseMissing('notifications', ['id' => $recentRead]);
        $this->assertDatabaseHas('notifications', ['id' => $oldUnread]);
    }

    public function test_the_mail_test_command_sends_and_reports_missing_smtp_credentials(): void
    {
        $this->artisan('mail:test', ['to' => 'someone@example.com'])->assertSuccessful();

        config(['mail.default' => 'smtp', 'mail.mailers.smtp.username' => null, 'mail.mailers.smtp.password' => null]);
        $this->artisan('mail:test')->assertFailed();
    }

    public function test_the_api_lists_counts_and_marks_only_my_notifications(): void
    {
        $me = User::factory()->student()->create();
        $other = User::factory()->student()->create();
        $me->notify(new \App\Notifications\ChefApplicationApproved());
        $me->notify(new \App\Notifications\ChefApplicationRejected('No certificate'));
        $other->notify(new \App\Notifications\ChefApplicationApproved());

        $this->getJson('/api/notifications')->assertUnauthorized();

        $this->actingAs($me, 'sanctum');
        $this->getJson('/api/notifications/unread-count')->assertOk()->assertExactJson(['unread_count' => 2]);

        $list = $this->getJson('/api/notifications')->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('unread_count', 2)
            ->assertJsonStructure(['data' => [['id', 'key', 'title', 'body', 'url', 'read_at', 'created_at']], 'meta']);

        // Mark one as read.
        $id = $list->json('data.0.id');
        $this->patchJson("/api/notifications/{$id}/read")->assertOk()->assertJsonPath('unread_count', 1);
        $this->getJson('/api/notifications?unread=1')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/notifications?per_page=1&page=2')->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('meta.last_page', 2)->assertJsonPath('meta.current_page', 2);

        // Another user's notification is not reachable.
        $foreign = $other->notifications()->first()->id;
        $this->patchJson("/api/notifications/{$foreign}/read")->assertNotFound();
        $this->assertNull($other->notifications()->first()->read_at);

        // Read all only touches mine.
        $this->postJson('/api/notifications/read-all')->assertOk()->assertExactJson(['unread_count' => 0]);
        $this->assertSame(1, $other->unreadNotifications()->count());
    }
}
