<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;
use Throwable;

class SendTestMail extends Command
{
    protected $signature = 'mail:test {to? : Recipient address (any address works with Mailtrap sandbox)}';

    protected $description = 'Send a test email with the current MAIL_* settings and report whether it worked';

    public function handle(): int
    {
        $mailer = config('mail.default');
        $config = config("mail.mailers.{$mailer}", []);
        $to = $this->argument('to') ?? 'test@example.com';

        $this->line("Mailer:  {$mailer}");
        if ($mailer === 'smtp') {
            $this->line('Server:  '.($config['host'] ?? '?').':'.($config['port'] ?? '?'));
            $this->line('From:    '.config('mail.from.address'));
            foreach (['username' => 'MAIL_USERNAME', 'password' => 'MAIL_PASSWORD'] as $key => $env) {
                if (empty($config[$key])) {
                    $this->error("{$env} is empty. Set it in backend/.env, then run: php artisan config:clear");

                    return self::FAILURE;
                }
            }
        } elseif ($mailer === 'log') {
            $this->warn('MAIL_MAILER=log: the email is only written to storage/logs/laravel.log, nothing is sent.');
        }

        try {
            Mail::raw('If you can read this, BeChef can send email.', function ($message) use ($to) {
                $message->to($to)->subject('BeChef test email');
            });
        } catch (Throwable $exception) {
            $this->error('Sending failed: '.$exception->getMessage());

            return self::FAILURE;
        }

        $this->info("Test email sent to {$to}.".($mailer === 'smtp' ? ' Check the recipient inbox.' : ''));

        return self::SUCCESS;
    }
}
