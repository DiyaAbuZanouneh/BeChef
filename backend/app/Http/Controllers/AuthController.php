<?php

namespace App\Http\Controllers;

use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Notifications\NewChefApplication;
use App\Services\FileUploader;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;
use Throwable;

class AuthController extends Controller
{
    public function register(
        RegisterRequest $request,
        FileUploader $uploader
    ): JsonResponse {
        $validated = $request->validated();

        $isChefApplication = $validated['role'] === 'chef';

        $certificatePath = null;

        try {
            if ($isChefApplication) {
                $certificatePath = $uploader->store(
                    $validated['certificate'],
                    'certificates'
                );
            }

            $user = DB::transaction(function () use (
                $validated,
                $isChefApplication,
                $certificatePath
            ) {
                $user = User::create([
                    'name' => $validated['name'],
                    'email' => $validated['email'],
                    'password' => $validated['password'],

                    // Chef applicants wait for admin approval.
                    'role' => $isChefApplication ? 'student' : 'student',
                ]);

                if ($isChefApplication) {
                    $user->chefProfile()->create([
                        'specialty' => $validated['specialty'],
                        'bio' => $validated['bio'] ?? null,
                        'certificate_file' => $certificatePath,
                        'status' => 'pending',
                    ]);
                }

                return $user;
            });

        } catch (Throwable $exception) {
            $uploader->delete($certificatePath);

            throw $exception;
        }

        // Chef applicants must wait for admin approval.
        if ($isChefApplication) {
            Notification::send(
                User::where('role', 'admin')->get(),
                new NewChefApplication($user->name)
            );

            return response()->json([
                'message' => 'Your account has been created successfully. Please wait for admin approval.',
                'application_status' => 'pending',
            ], 201);
        }

        // Students can log in automatically.
        return response()->json([
            'message' => 'Account created successfully.',
            'token' => $user->createToken('auth')->plainTextToken,
            'user' => new UserResource($user),
        ], 201);
    }

    /**
     * Login for students and chefs only. Admins must use /admin/login.
     */
    public function login(LoginRequest $request): JsonResponse
    {
        return $this->attemptLogin($request, adminOnly: false);
    }

    /**
     * Login for admins only. Students and chefs cannot use it.
     */
    public function adminLogin(LoginRequest $request): JsonResponse
    {
        return $this->attemptLogin($request, adminOnly: true);
    }

    private function attemptLogin(LoginRequest $request, bool $adminOnly): JsonResponse
    {
        $user = User::where(
            'email',
            $request->validated('email')
        )->first();

        // Same generic error for a wrong password and for the wrong portal,
        // so the form never reveals that an account exists.
        if (
            ! $user ||
            ! Hash::check(
                $request->validated('password'),
                $user->password
            ) ||
            ($user->role === 'admin') !== $adminOnly
        ) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        // Prevent pending or rejected chef applicants from logging in.
        if (
            $user->chefProfile &&
            $user->chefProfile->status !== 'approved'
        ) {
            throw ValidationException::withMessages([
                'email' => [
                    'Your chef application is still awaiting admin approval.',
                ],
            ]);
        }

        return response()->json([
            'token' => $user->createToken('auth')->plainTextToken,
            'user' => new UserResource($user),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'message' => 'Logged out.',
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'user' => new UserResource($request->user()),
        ]);
    }
}
