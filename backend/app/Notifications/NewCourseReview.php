<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

class NewCourseReview extends Notification
{
    public function __construct(public string $reviewer, public string $course, public int $courseId, public int $rating)
    {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /** Stored in notifications.data; the API returns it as title, body and url. */
    public function toArray(object $notifiable): array
    {
        return [
            'key' => 'new_course_review',
            'title' => 'New review on your course',
            'body' => $this->reviewer.' rated "'.$this->course.'" '.$this->rating.'/5.',
            'url' => '/courses/'.$this->courseId,
        ];
    }
}
