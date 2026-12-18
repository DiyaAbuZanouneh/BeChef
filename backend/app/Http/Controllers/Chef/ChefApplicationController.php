<?php

namespace App\Http\Controllers\Chef;

use App\Http\Controllers\Controller;
use App\Models\ChefProfile;
use App\Models\User;
use App\Notifications\NewChefApplication;
use App\Services\FileUploader;
use App\Support\FileRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;

class ChefApplicationController extends Controller
{
    public function store(Request $request, FileUploader $uploader): JsonResponse
    {
        $validated = $request->validate([
            'specialty' => ['required', 'string', 'max:150'],
            'bio' => ['nullable', 'string', 'max:2000'],
            'certificate' => ['required', ...FileRules::certificate()],
        ]);

        $user = $request->user();

        // Only students can submit a chef application.
        if ($user->role !== 'student') {
            return response()->json([
                'message' => 'Only students can apply to become chefs.',
            ], 403);
        }

        $existingProfile = ChefProfile::where('user_id', $user->id)->first();

        if ($existingProfile && $existingProfile->status !== 'rejected') {
            return response()->json([
                'message' => 'You already have a chef application.',
                'status' => $existingProfile->status,
            ], 422);
        }

        $certificatePath = $uploader->store(
            $validated['certificate'],
            'certificates'
        );

        if ($existingProfile) {
            $existingProfile->update([
                'specialty' => $validated['specialty'],
                'bio' => $validated['bio'] ?? null,
                'certificate_file' => $certificatePath,
                'status' => 'pending',
                'reject_reason' => null,
            ]);

            $chefProfile = $existingProfile;
        } else {
            $chefProfile = ChefProfile::create([
                'user_id' => $user->id,
                'specialty' => $validated['specialty'],
                'bio' => $validated['bio'] ?? null,
                'certificate_file' => $certificatePath,
                'status' => 'pending',
            ]);
        }

        Notification::send(
            User::where('role', 'admin')->get(),
            new NewChefApplication($user->name)
        );

        return response()->json([
            'message' => 'Chef application submitted successfully.',
            'chef' => $chefProfile,
        ], 201);
    }
}
