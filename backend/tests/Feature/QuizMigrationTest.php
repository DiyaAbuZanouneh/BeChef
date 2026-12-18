<?php

namespace Tests\Feature;

use Illuminate\Database\QueryException;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class QuizMigrationTest extends TestCase
{
    public function test_migration_preserves_lesson_attempts_and_checks_target_and_uniqueness(): void
    {
        $original = DB::getDefaultConnection();
        $originalSchema = Schema::getFacadeRoot();
        config(['database.connections.quiz_migration_test' => [
            'driver' => 'sqlite', 'database' => ':memory:', 'foreign_key_constraints' => true,
        ]]);
        DB::setDefaultConnection('quiz_migration_test');
        Schema::swap(DB::connection()->getSchemaBuilder());
        try {
            foreach (['users', 'courses', 'lessons'] as $table) {
                Schema::create($table, fn (Blueprint $blueprint) => $blueprint->id());
                DB::table($table)->insert(['id' => 1]);
            }
            $originalMigration = require database_path('migrations/2026_12_17_000009_create_quiz_attempts_table.php');
            $originalMigration->up();
            DB::table('quiz_attempts')->insert(['id' => 10, 'user_id' => 1, 'lesson_id' => 1, 'score' => 80, 'answers' => '[0]']);
            $migration = require database_path('migrations/2026_12_18_230000_add_final_course_quizzes.php');
            $migration->up();
            $saved = DB::table('quiz_attempts')->where('id', 10)->first();
            $this->assertSame(80, $saved->score);
            $this->assertSame('[0]', $saved->answers);
            $this->assertNull($saved->course_id);
            DB::table('quiz_attempts')->insert(['user_id' => 1, 'lesson_id' => null, 'course_id' => 1, 'score' => 70, 'answers' => '[]']);
            $this->assertSame(2, DB::table('quiz_attempts')->count());
            foreach ([
                ['lesson_id' => null, 'course_id' => null],
                ['lesson_id' => 1, 'course_id' => 1],
                ['lesson_id' => 1, 'course_id' => null],
                ['lesson_id' => null, 'course_id' => 1],
                ['lesson_id' => null, 'course_id' => 99],
                ['lesson_id' => 99, 'course_id' => null],
            ] as $target) {
                try {
                    DB::table('quiz_attempts')->insert(['user_id' => 1, 'score' => 0, 'answers' => '[]', ...$target]);
                    $this->fail('Invalid or duplicate quiz target was accepted.');
                } catch (QueryException) {
                    $this->assertSame(2, DB::table('quiz_attempts')->count());
                }
            }
        } finally {
            DB::purge('quiz_migration_test');
            DB::setDefaultConnection($original);
            Schema::swap($originalSchema);
        }
    }
}
