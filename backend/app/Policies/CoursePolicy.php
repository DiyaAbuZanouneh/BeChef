<?php

namespace App\Policies;

use App\Models\Course;
use App\Models\User;

class CoursePolicy
{
    public function view(User $user, Course $course): bool
    {
        return $this->ownsCourse($user, $course);
    }

    public function update(User $user, Course $course): bool
    {
        return $this->ownsCourse($user, $course);
    }

    public function delete(User $user, Course $course): bool
    {
        return $this->ownsCourse($user, $course);
    }

    public function publish(User $user, Course $course): bool
    {
        return $this->ownsCourse($user, $course);
    }

    private function ownsCourse(User $user, Course $course): bool
    {
        return $user->isChef()
            && $user->id !== null
            && (string) $user->id === (string) $course->chef_id;
    }
}
