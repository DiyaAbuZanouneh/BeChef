<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

class ChefApplicationApproved extends Notification
{
    public function __construct()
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
            'key' => 'chef_application_approved',
            'title' => 'Your chef application was approved',
            'body' => 'Welcome to BeChef! You can now create and publish courses.',
            'url' => '/chef',
        ];
    }
}
