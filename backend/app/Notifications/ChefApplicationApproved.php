<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class ChefApplicationApproved extends Notification
{
    public function __construct()
    {
    }

    public function via(object $notifiable): array
    {
        return ['database', 'mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Your BeChef chef application was approved')
            ->greeting('Hello '.$notifiable->name.',')
            ->line('Great news: your chef application was approved. You can now create and publish courses on BeChef.')
            ->action('Open my chef dashboard', rtrim(config('app.frontend_url'), '/').'/chef')
            ->line('Welcome to the team!');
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
