<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('courses', function (Blueprint $table) {
            $table->json('final_quiz')->nullable();
        });

        if (DB::getDriverName() === 'sqlite') {
            Schema::table('quiz_attempts', function (Blueprint $table) {
                $table->unsignedBigInteger('lesson_id')->nullable()->change();
            });
            DB::statement('ALTER TABLE quiz_attempts ADD COLUMN course_id INTEGER NULL REFERENCES courses(id) ON DELETE CASCADE CONSTRAINT quiz_attempts_one_target CHECK ((lesson_id IS NULL) <> (course_id IS NULL))');
            Schema::table('quiz_attempts', function (Blueprint $table) {
                $table->unique(['user_id', 'course_id']);
            });
            return;
        }

        DB::statement('ALTER TABLE quiz_attempts
            MODIFY lesson_id BIGINT UNSIGNED NULL,
            ADD COLUMN course_id BIGINT UNSIGNED NULL,
            ADD CONSTRAINT quiz_attempts_course_id_foreign FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
            ADD CONSTRAINT quiz_attempts_user_id_course_id_unique UNIQUE (user_id, course_id),
            ADD CONSTRAINT quiz_attempts_one_target CHECK ((lesson_id IS NULL) <> (course_id IS NULL))');
    }

    public function down(): void
    {
        if (DB::table('quiz_attempts')->whereNotNull('course_id')->exists()
            || DB::table('courses')->whereNotNull('final_quiz')->exists()) {
            throw new RuntimeException('Cannot roll back while final quiz content or attempts exist.');
        }
        if (DB::getDriverName() === 'sqlite') {
            Schema::table('quiz_attempts', function (Blueprint $table) {
                $table->dropUnique(['user_id', 'course_id']);
            });
            DB::statement('ALTER TABLE quiz_attempts DROP COLUMN course_id');
            Schema::table('quiz_attempts', function (Blueprint $table) {
                $table->unsignedBigInteger('lesson_id')->nullable(false)->change();
            });
        } else {
            $dropCheck = DB::connection()->isMaria() ? 'DROP CONSTRAINT' : 'DROP CHECK';
            DB::statement("ALTER TABLE quiz_attempts
                {$dropCheck} quiz_attempts_one_target,
                DROP FOREIGN KEY quiz_attempts_course_id_foreign,
                DROP INDEX quiz_attempts_user_id_course_id_unique,
                DROP COLUMN course_id,
                MODIFY lesson_id BIGINT UNSIGNED NOT NULL");
        }
        Schema::table('courses', function (Blueprint $table) {
            $table->dropColumn('final_quiz');
        });
    }
};
