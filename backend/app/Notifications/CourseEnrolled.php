<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/** To the student, right after they join a course (free or paid). */
class CourseEnrolled extends Notification
{
    public function __construct(public string $course, public int $courseId, public bool $paid)
    {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'key' => 'course_enrolled',
            'title' => 'You are enrolled',
            'body' => ($this->paid ? 'Payment received. ' : '').'You can start "'.$this->course.'" now.',
            'url' => '/courses/'.$this->courseId.'/learn',
        ];
    }
}
