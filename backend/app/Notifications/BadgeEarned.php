<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

class BadgeEarned extends Notification
{
    public function __construct(public string $badgeName)
    {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'key' => 'badge_earned',
            'title' => 'You earned a new badge',
            'body' => 'Congratulations! You earned the "'.$this->badgeName.'" badge.',
            'url' => '/student/badges',
        ];
    }
}
