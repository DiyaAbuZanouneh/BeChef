<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        User::updateOrCreate(
            ['email' => 'admin@bechef.test'],
            ['name' => 'BeChef Admin', 'password' => 'password', 'role' => 'admin'],
        );
    }
}
