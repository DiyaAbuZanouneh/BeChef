<?php

namespace App\Notifications;

use App\Services\PasswordResetCodes;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class PasswordResetCode extends Notification
{
    public function __construct(private readonly string $code)
    {
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Your BeChef password reset code: '.$this->code)
            ->markdown('mail.password-reset-code', [
                'name' => $notifiable->name,
                'code' => $this->code,
                'minutes' => PasswordResetCodes::TTL_MINUTES,
            ]);
    }
}
