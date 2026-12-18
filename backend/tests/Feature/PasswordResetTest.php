<?php

namespace Tests\Feature;

use App\Models\User;
use App\Notifications\PasswordResetCode;
use App\Services\PasswordResetCodes;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    /** Requests a code and returns the one that was emailed. */
    private function requestCode(User $user): string
    {
        Notification::fake();
        $this->postJson('/api/forgot-password', ['email' => $user->email])->assertOk();

        $code = null;
        Notification::assertSentTo($user, PasswordResetCode::class, function ($notification) use (&$code, $user) {
            $code = (new \ReflectionProperty($notification, 'code'))->getValue($notification);

            return true;
        });

        return $code;
    }

    public function test_a_code_is_emailed_and_only_its_hash_is_stored(): void
    {
        $user = User::factory()->student()->create();
        $code = $this->requestCode($user);

        $this->assertMatchesRegularExpression('/^\d{6}$/', $code);
        $row = DB::table('password_reset_codes')->where('email', $user->email)->first();
        $this->assertNotSame($code, $row->code_hash);
        $this->assertStringNotContainsString($code, json_encode($row));
    }

    public function test_the_reset_email_renders_the_code(): void
    {
        $user = User::factory()->student()->create(['name' => 'Layla']);
        $html = (string) (new PasswordResetCode('048213'))->toMail($user)->render();

        $this->assertStringContainsString('048213', $html);
        $this->assertStringContainsString('Layla', $html);
    }

    public function test_an_unknown_email_gets_the_same_answer_and_no_mail(): void
    {
        Notification::fake();
        $known = $this->postJson('/api/forgot-password', ['email' => User::factory()->student()->create()->email]);
        $unknown = $this->postJson('/api/forgot-password', ['email' => 'nobody@bechef.test']);

        $unknown->assertOk();
        $this->assertSame($known->json('message'), $unknown->json('message'));
        Notification::assertSentTimes(PasswordResetCode::class, 1);
        $this->assertDatabaseMissing('password_reset_codes', ['email' => 'nobody@bechef.test']);
    }

    public function test_asking_again_within_a_minute_does_not_send_a_second_code(): void
    {
        Notification::fake();
        $user = User::factory()->student()->create();

        $this->postJson('/api/forgot-password', ['email' => $user->email])->assertOk();
        $this->postJson('/api/forgot-password', ['email' => $user->email])->assertOk();

        Notification::assertSentToTimes($user, PasswordResetCode::class, 1);

        $this->travel(61)->seconds();
        $this->postJson('/api/forgot-password', ['email' => $user->email])->assertOk();
        Notification::assertSentToTimes($user, PasswordResetCode::class, 2);
    }

    public function test_the_right_code_changes_the_password_and_signs_the_user_out_everywhere(): void
    {
        $user = User::factory()->student()->create();
        $user->createToken('old-device');
        $code = $this->requestCode($user);

        $this->postJson('/api/forgot-password/verify', ['email' => $user->email, 'code' => $code])->assertOk();
        $this->postJson('/api/reset-password', [
            'email' => $user->email, 'code' => $code,
            'password' => 'brand-new-pass', 'password_confirmation' => 'brand-new-pass',
        ])->assertOk();

        $this->assertTrue(Hash::check('brand-new-pass', $user->fresh()->password));
        $this->assertSame(0, $user->tokens()->count());
        $this->assertDatabaseMissing('password_reset_codes', ['email' => $user->email]);
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'brand-new-pass'])->assertOk();
    }

    public function test_the_code_works_only_once(): void
    {
        $user = User::factory()->student()->create();
        $code = $this->requestCode($user);
        $payload = ['email' => $user->email, 'code' => $code, 'password' => 'brand-new-pass', 'password_confirmation' => 'brand-new-pass'];

        $this->postJson('/api/reset-password', $payload)->assertOk();
        $this->postJson('/api/reset-password', $payload)->assertStatus(422)->assertJsonValidationErrors('code');
    }

    public function test_a_wrong_code_is_rejected_and_five_misses_burn_the_code(): void
    {
        $user = User::factory()->student()->create();
        $code = $this->requestCode($user);
        $wrong = $code === '000000' ? '111111' : '000000';

        for ($i = 0; $i < PasswordResetCodes::MAX_ATTEMPTS - 1; $i++) {
            $this->postJson('/api/forgot-password/verify', ['email' => $user->email, 'code' => $wrong])
                ->assertStatus(422)->assertJsonPath('errors.code.0', 'That code is not correct.');
        }
        $this->postJson('/api/forgot-password/verify', ['email' => $user->email, 'code' => $wrong])->assertStatus(422);

        // Even the real code no longer works: the user must request a new one.
        $this->postJson('/api/forgot-password/verify', ['email' => $user->email, 'code' => $code])
            ->assertStatus(422)->assertJsonPath('errors.code.0', 'This code has expired. Request a new one.');
    }

    public function test_an_old_code_expires(): void
    {
        $user = User::factory()->student()->create();
        $code = $this->requestCode($user);

        $this->travel(PasswordResetCodes::TTL_MINUTES + 1)->minutes();

        $this->postJson('/api/reset-password', [
            'email' => $user->email, 'code' => $code,
            'password' => 'brand-new-pass', 'password_confirmation' => 'brand-new-pass',
        ])->assertStatus(422)->assertJsonPath('errors.code.0', 'This code has expired. Request a new one.');
    }

    public function test_the_new_password_is_validated_and_the_old_one_stays_on_failure(): void
    {
        $user = User::factory()->student()->create();
        $old = $user->password;
        $code = $this->requestCode($user);

        $this->postJson('/api/reset-password', ['email' => $user->email, 'code' => $code, 'password' => 'short', 'password_confirmation' => 'short'])
            ->assertStatus(422)->assertJsonValidationErrors('password');
        $this->postJson('/api/reset-password', ['email' => $user->email, 'code' => $code, 'password' => 'long-enough-1', 'password_confirmation' => 'different-1'])
            ->assertStatus(422)->assertJsonValidationErrors('password');

        $this->assertSame($old, $user->fresh()->password);
    }

    public function test_a_code_for_one_account_cannot_reset_another(): void
    {
        $alice = User::factory()->student()->create();
        $bob = User::factory()->student()->create();
        $code = $this->requestCode($alice);

        $this->postJson('/api/reset-password', [
            'email' => $bob->email, 'code' => $code,
            'password' => 'brand-new-pass', 'password_confirmation' => 'brand-new-pass',
        ])->assertStatus(422);
        $this->assertFalse(Hash::check('brand-new-pass', $bob->fresh()->password));
    }
}
