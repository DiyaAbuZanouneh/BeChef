<?php

namespace Database\Seeders;

use App\Models\Badge;
use Illuminate\Database\Seeder;

class BadgeSeeder extends Seeder
{
    public function run(): void
    {
        $badges = [
            ['name' => 'Beginner Cook', 'description' => 'Finish 5 lessons', 'type' => 'lessons_count', 'threshold' => 5],
            ['name' => 'Kitchen Pro', 'description' => 'Finish 10 lessons', 'type' => 'lessons_count', 'threshold' => 10],
            ['name' => 'First Hour', 'description' => 'Watch 60 minutes of lessons', 'type' => 'watch_minutes', 'threshold' => 60],
            ['name' => 'Dedicated Learner', 'description' => 'Watch 300 minutes of lessons', 'type' => 'watch_minutes', 'threshold' => 300],
        ];

        foreach ($badges as $badge) {
            Badge::firstOrCreate(['name' => $badge['name']], $badge);
        }
    }
}
