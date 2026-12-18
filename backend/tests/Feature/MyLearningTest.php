<?php

namespace Tests\Feature;

use App\Models\Badge;
use App\Models\Category;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\LessonCompletion;
use App\Models\QuizAttempt;
use App\Models\User;
use App\Models\UserBadge;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MyLearningTest extends TestCase
{
    use RefreshDatabase;

    private const QUIZ = [['question' => 'Q?', 'options' => ['a', 'b'], 'correct_index' => 0]];

    private function course(string $title, bool $published = true): Course
    {
        $chef = User::factory()->chef()->create(['name' => 'Chef '.$title]);
        $chef->chefProfile()->create(['specialty' => 'Pasta', 'certificate_file' => 'c.pdf', 'status' => 'approved']);

        return $chef->courses()->create([
            'category_id' => Category::firstOrCreate(['name' => 'Italian'])->id,
            'title' => $title,
            'is_published' => $published,
        ]);
    }

    private function lesson(Course $course, int $seconds = 600, ?array $quiz = null)
    {
        return $course->lessons()->create([
            'title' => 'Lesson',
            'youtube_url' => 'https://youtu.be/abcdefghijk',
            'duration_seconds' => $seconds,
            'quiz' => $quiz,
        ]);
    }

    public function test_only_students_can_use_the_endpoints(): void
    {
        $this->getJson('/api/student/courses')->assertUnauthorized();
        $this->getJson('/api/student/dashboard')->assertUnauthorized();

        $chef = User::factory()->chef()->create();
        $this->actingAs($chef, 'sanctum')->getJson('/api/student/courses')->assertForbidden();
    }

    public function test_courses_show_progress_using_the_player_rule_and_only_my_enrollments(): void
    {
        $student = User::factory()->student()->create();
        $other = User::factory()->student()->create();

        $pasta = $this->course('Pasta');
        $a = $this->lesson($pasta);
        $b = $this->lesson($pasta, 300, self::QUIZ);   // completed but quiz not passed: does not count
        $c = $this->lesson($pasta, 300, self::QUIZ);   // completed and quiz passed: counts
        $d = $this->lesson($pasta);
        $soup = $this->course('Soup');
        $this->lesson($soup);
        $notMine = $this->course('Not mine');
        $this->lesson($notMine);

        Enrollment::create(['user_id' => $student->id, 'course_id' => $pasta->id, 'amount_paid' => 0]);
        Enrollment::create(['user_id' => $student->id, 'course_id' => $soup->id, 'amount_paid' => 0]);
        Enrollment::create(['user_id' => $other->id, 'course_id' => $notMine->id, 'amount_paid' => 0]);

        foreach ([$a, $b, $c] as $lesson) {
            LessonCompletion::create(['user_id' => $student->id, 'lesson_id' => $lesson->id]);
        }
        QuizAttempt::create(['user_id' => $student->id, 'lesson_id' => $b->id, 'answers' => [1], 'score' => 40]);
        QuizAttempt::create(['user_id' => $student->id, 'lesson_id' => $c->id, 'answers' => [0], 'score' => 100]);

        $response = $this->actingAs($student, 'sanctum')->getJson('/api/student/courses')->assertOk();

        $response->assertJsonCount(2, 'data');
        $byTitle = collect($response->json('data'))->keyBy('title');
        $this->assertSame(2, $byTitle['Pasta']['completed_lessons']);
        $this->assertSame(4, $byTitle['Pasta']['lessons_count']);
        $this->assertSame(50, $byTitle['Pasta']['percentage']);
        $this->assertSame('in_progress', $byTitle['Pasta']['status']);
        $this->assertSame($b->id, $byTitle['Pasta']['next_lesson_id']);
        $this->assertSame('not_started', $byTitle['Soup']['status']);
        $this->assertSame('Chef Pasta', $byTitle['Pasta']['chef_name']);
        $this->assertNull($byTitle->get('Not mine'));

        $this->getJson('/api/student/courses?status=in_progress')->assertJsonCount(1, 'data');
        $this->getJson('/api/student/courses?status=completed')->assertJsonCount(0, 'data');
    }

    public function test_a_finished_course_is_completed_and_an_unpublished_one_is_unavailable(): void
    {
        $student = User::factory()->student()->create();
        $done = $this->course('Done');
        $lesson = $this->lesson($done);
        $hidden = $this->course('Hidden', published: false);
        $this->lesson($hidden);
        $empty = $this->course('Empty');

        foreach ([$done, $hidden, $empty] as $course) {
            Enrollment::create(['user_id' => $student->id, 'course_id' => $course->id, 'amount_paid' => 0]);
        }
        LessonCompletion::create(['user_id' => $student->id, 'lesson_id' => $lesson->id]);

        $byTitle = collect($this->actingAs($student, 'sanctum')->getJson('/api/student/courses')->json('data'))->keyBy('title');

        $this->assertSame('completed', $byTitle['Done']['status']);
        $this->assertSame(100, $byTitle['Done']['percentage']);
        $this->assertNull($byTitle['Done']['next_lesson_id']);
        $this->assertFalse($byTitle['Hidden']['available']);
        // No lessons yet: never "completed", never divides by zero.
        $this->assertSame('not_started', $byTitle['Empty']['status']);
        $this->assertSame(0, $byTitle['Empty']['percentage']);
    }

    public function test_dashboard_has_stats_continue_card_and_recent_badges(): void
    {
        $student = User::factory()->student()->create();
        $pasta = $this->course('Pasta');
        $a = $this->lesson($pasta, 600);
        $this->lesson($pasta, 600);
        $finished = $this->course('Finished');
        $f = $this->lesson($finished, 1200);
        $hidden = $this->course('Hidden', published: false);
        $this->lesson($hidden);

        foreach ([$pasta, $finished, $hidden] as $course) {
            Enrollment::create(['user_id' => $student->id, 'course_id' => $course->id, 'amount_paid' => 0]);
        }
        foreach ([$a, $f] as $lesson) {
            LessonCompletion::create(['user_id' => $student->id, 'lesson_id' => $lesson->id]);
        }
        $badge = Badge::create(['name' => 'First steps', 'description' => 'd', 'icon' => 'star', 'type' => 'lessons_count', 'threshold' => 1]);
        UserBadge::create(['user_id' => $student->id, 'badge_id' => $badge->id]);

        $data = $this->actingAs($student, 'sanctum')->getJson('/api/student/dashboard')->assertOk()->json('data');

        $this->assertSame(['enrolled' => 3, 'in_progress' => 1, 'completed_courses' => 1, 'lessons_completed' => 2, 'watch_minutes' => 30, 'badges' => 1], $data['stats']);
        $this->assertSame('Pasta', $data['continue']['title']);
        $this->assertCount(1, $data['recent_badges']);
        $this->assertSame('First steps', $data['recent_badges'][0]['name']);
    }

    public function test_dashboard_for_a_new_student_is_empty_not_broken(): void
    {
        $student = User::factory()->student()->create();

        $data = $this->actingAs($student, 'sanctum')->getJson('/api/student/dashboard')->assertOk()->json('data');

        $this->assertSame(0, $data['stats']['enrolled']);
        $this->assertNull($data['continue']);
        $this->assertSame([], $data['recent_badges']);
    }

    public function test_badges_list_earned_first_and_show_progress_for_the_rest(): void
    {
        $student = User::factory()->student()->create();
        $course = $this->course('Pasta');
        $lessons = collect([600, 600, 600])->map(fn ($seconds) => $this->lesson($course, $seconds));
        Enrollment::create(['user_id' => $student->id, 'course_id' => $course->id, 'amount_paid' => 0]);
        foreach ($lessons->take(2) as $lesson) {
            LessonCompletion::create(['user_id' => $student->id, 'lesson_id' => $lesson->id]);
        }

        $first = Badge::create(['name' => 'First steps', 'description' => 'Finish 1 lesson', 'icon' => '🥇', 'type' => 'lessons_count', 'threshold' => 1]);
        Badge::create(['name' => 'Five lessons', 'description' => 'Finish 5 lessons', 'icon' => '🔥', 'type' => 'lessons_count', 'threshold' => 5]);
        Badge::create(['name' => 'One hour', 'description' => '60 minutes', 'icon' => '⏱', 'type' => 'watch_minutes', 'threshold' => 60]);
        UserBadge::create(['user_id' => $student->id, 'badge_id' => $first->id]);

        $data = $this->actingAs($student, 'sanctum')->getJson('/api/student/badges')->assertOk()->json('data');

        $this->assertSame(1, $data['earned_count']);
        $this->assertSame(3, $data['total']);
        $byName = collect($data['badges'])->keyBy('name');

        $this->assertTrue($byName['First steps']['earned']);
        $this->assertSame(100, $byName['First steps']['percentage']);
        $this->assertSame('First steps', $data['badges'][0]['name']);   // earned comes first
        $this->assertFalse($byName['Five lessons']['earned']);
        $this->assertSame(2, $byName['Five lessons']['progress']);       // 2 of 5 lessons
        $this->assertSame(40, $byName['Five lessons']['percentage']);
        $this->assertSame(20, $byName['One hour']['progress']);          // 2 lessons x 10 min
        $this->assertSame(33, $byName['One hour']['percentage']);
        $this->assertSame('Five lessons', $data['badges'][1]['name']);   // closest locked badge next
    }

    public function test_badges_endpoint_is_for_students_only_and_works_without_badges(): void
    {
        $this->getJson('/api/student/badges')->assertUnauthorized();
        $this->actingAs(User::factory()->chef()->create(), 'sanctum')->getJson('/api/student/badges')->assertForbidden();

        $student = User::factory()->student()->create();
        $this->actingAs($student, 'sanctum')->getJson('/api/student/badges')
            ->assertOk()->assertJsonPath('data.total', 0)->assertJsonPath('data.badges', []);
    }
}
