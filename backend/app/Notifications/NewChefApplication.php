<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

class NewChefApplication extends Notification
{
    public function __construct(public string $name)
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
            'key' => 'new_chef_application',
            'title' => 'New chef application',
            'body' => $this->name.' applied to become a chef and is waiting for review.',
            'url' => '/admin/chefs',
        ];
    }
}
