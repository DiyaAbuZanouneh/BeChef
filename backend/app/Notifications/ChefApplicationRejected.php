<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

class ChefApplicationRejected extends Notification
{
    public function __construct(public string $reason)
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
            'key' => 'chef_application_rejected',
            'title' => 'Your chef application was not approved',
            'body' => 'Reason: '.$this->reason,
            'url' => '/student',
        ];
    }
}
