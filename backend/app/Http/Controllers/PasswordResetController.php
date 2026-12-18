<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Notifications\PasswordResetCode;
use App\Services\PasswordResetCodes;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

/** "Forgot password" with a six-digit code sent by email: request a code, check it, set a new password. */
class PasswordResetController extends Controller
{
    public function __construct(private readonly PasswordResetCodes $codes)
    {
    }

    public function forgot(Request $request): JsonResponse
    {
        $email = $request->validate(['email' => ['required', 'string', 'email']])['email'];

        $user = User::where('email', $email)->first();
        if ($user && ($code = $this->codes->issue($email))) {
            // Send after the response, so the page does not wait on the mail server.
            defer(fn () => $user->notifySafely(new PasswordResetCode($code)));
        }

        // Same answer whether or not the account exists, so the form never reveals who is registered.
        return response()->json([
            'message' => 'If an account exists for that email, we sent a 6-digit code. It is valid for '.PasswordResetCodes::TTL_MINUTES.' minutes.',
        ]);
    }

    public function verify(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'string', 'email'],
            'code' => ['required', 'digits:6'],
        ]);

        $this->assertCode($data['email'], $data['code']);

        return response()->json(['message' => 'Code confirmed.']);
    }

    public function reset(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'string', 'email'],
            'code' => ['required', 'digits:6'],
            'password' => ['required', 'confirmed', Password::min(8)],
        ]);

        $this->assertCode($data['email'], $data['code']);

        $user = User::where('email', $data['email'])->first();
        if (! $user) {
            $this->codes->forget($data['email']);
            throw ValidationException::withMessages(['code' => ['This code has expired. Request a new one.']]);
        }

        $user->forceFill(['password' => $data['password']])->save();
        $user->tokens()->delete(); // sign the account out everywhere
        $this->codes->forget($data['email']);

        return response()->json(['message' => 'Your password was changed. You can log in now.']);
    }

    private function assertCode(string $email, string $code): void
    {
        $result = $this->codes->check($email, $code);

        if ($result === PasswordResetCodes::EXPIRED) {
            throw ValidationException::withMessages(['code' => ['This code has expired. Request a new one.']]);
        }
        if ($result === PasswordResetCodes::INVALID) {
            throw ValidationException::withMessages(['code' => ['That code is not correct.']]);
        }
    }
}
