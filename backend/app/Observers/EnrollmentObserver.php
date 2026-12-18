<?php

namespace App\Observers;

use App\Models\Enrollment;
use App\Notifications\CourseEnrolled;
use App\Notifications\NewStudentEnrolled;

/**
 * One place for "someone joined a course" notifications, so both enrolment paths
 * (free enrol and paid checkout) behave the same without touching either of them.
 */
class EnrollmentObserver
{
    /** Wait for the surrounding transaction, so nothing is sent for a rolled-back enrolment. */
    public bool $afterCommit = true;

    public function created(Enrollment $enrollment): void
    {
        $enrollment->loadMissing(['user', 'course.chef']);
        $student = $enrollment->user;
        $course = $enrollment->course;

        if (! $student || ! $course) {
            return;
        }

        $student->notifySafely(new CourseEnrolled($course->title, $course->id, (float) $enrollment->amount_paid > 0));
        $course->chef?->notifySafely(new NewStudentEnrolled($student->name, $course->title));
    }
}
