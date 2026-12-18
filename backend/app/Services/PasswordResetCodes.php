<?php

namespace App\Services;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Six-digit codes for "forgot password". Only an HMAC of the code is stored, never the code itself. */
class PasswordResetCodes
{
    public const TTL_MINUTES = 10;

    public const MAX_ATTEMPTS = 5;

    public const RESEND_SECONDS = 60;

    public const OK = 'ok';

    public const INVALID = 'invalid';

    public const EXPIRED = 'expired';

    /** Creates a new code for the email, or returns null when one was issued less than a minute ago. */
    public function issue(string $email): ?string
    {
        $email = $this->normalize($email);
        $existing = DB::table('password_reset_codes')->where('email', $email)->first();

        if ($existing && Carbon::parse($existing->updated_at)->gt(now()->subSeconds(self::RESEND_SECONDS))) {
            return null;
        }

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        DB::table('password_reset_codes')->updateOrInsert(['email' => $email], [
            'code_hash' => $this->hash($code),
            'attempts' => 0,
            'expires_at' => now()->addMinutes(self::TTL_MINUTES),
            'created_at' => $existing->created_at ?? now(),
            'updated_at' => now(),
        ]);

        return $code;
    }

    /** OK, INVALID (wrong code) or EXPIRED (no code, too old, or too many wrong tries). */
    public function check(string $email, string $code): string
    {
        $email = $this->normalize($email);
        $row = DB::table('password_reset_codes')->where('email', $email)->first();

        if (! $row || Carbon::parse($row->expires_at)->isPast()) {
            $this->forget($email);

            return self::EXPIRED;
        }

        if (hash_equals($row->code_hash, $this->hash($code))) {
            return self::OK;
        }

        if ($row->attempts + 1 >= self::MAX_ATTEMPTS) {
            $this->forget($email);

            return self::EXPIRED;
        }

        DB::table('password_reset_codes')->where('email', $email)->increment('attempts');

        return self::INVALID;
    }

    public function forget(string $email): void
    {
        DB::table('password_reset_codes')->where('email', $this->normalize($email))->delete();
    }

    private function hash(string $code): string
    {
        return hash_hmac('sha256', $code, (string) config('app.key'));
    }

    private function normalize(string $email): string
    {
        return mb_strtolower(trim($email));
    }
}
