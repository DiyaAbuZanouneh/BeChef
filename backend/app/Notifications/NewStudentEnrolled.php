<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/** To the chef, when a student joins one of their courses. */
class NewStudentEnrolled extends Notification
{
    public function __construct(public string $student, public string $course)
    {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'key' => 'new_student_enrolled',
            'title' => 'New student in your course',
            'body' => $this->student.' enrolled in "'.$this->course.'".',
            'url' => '/chef/courses',
        ];
    }
}
