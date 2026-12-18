<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class ChefApplicationRejected extends Notification
{
    public function __construct(public string $reason)
    {
    }

    public function via(object $notifiable): array
    {
        return ['database', 'mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('About your BeChef chef application')
            ->greeting('Hello '.$notifiable->name.',')
            ->line('Thank you for applying. Unfortunately your chef application was not approved this time.')
            ->line('Reason: '.$this->reason)
            ->line('You can fix the issue and apply again from your student account.')
            ->action('Open my account', rtrim(config('app.frontend_url'), '/').'/student');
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
