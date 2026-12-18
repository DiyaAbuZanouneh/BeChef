<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/** Sent to a chef when an admin publishes or unpublishes one of their courses. */
class CourseVisibilityChanged extends Notification
{
    public function __construct(public string $courseTitle, public bool $published)
    {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'key' => $this->published ? 'course_published' : 'course_unpublished',
            'title' => $this->published ? 'Your course was published' : 'Your course was unpublished',
            'body' => $this->published
                ? '"'.$this->courseTitle.'" is now visible to students.'
                : '"'.$this->courseTitle.'" was hidden from students by an admin.',
            'url' => '/chef/courses',
        ];
    }
}
