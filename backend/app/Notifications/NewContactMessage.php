<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

class NewContactMessage extends Notification
{
    public function __construct(public string $sender, public ?string $subject = null)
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
            'key' => 'new_contact_message',
            'title' => 'New contact message',
            'body' => 'From '.$this->sender.($this->subject ? ': '.$this->subject : ''),
            'url' => '/admin/messages',
        ];
    }
}
