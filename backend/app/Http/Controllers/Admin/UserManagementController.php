<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\DB;

class UserManagementController extends Controller
{
    /**
     * Display all users with search and role filter.
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:150'],
            'role' => ['nullable', Rule::in(['student', 'chef', 'admin'])],
        ]);

        $users = User::query()
            ->when($validated['search'] ?? null, function ($query, $search) {
                $query->where(function ($query) use ($search) {
                    $query->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->when($validated['role'] ?? null, function ($query, $role) {
                $query->where('role', $role);
            })
            ->latest()
            ->paginate(15);

        return response()->json($users);
    }

    /**
     * Display one user with related data counts.
     */
    public function show(User $user): JsonResponse
    {
        $user->loadCount([
            'courses',
            'enrollments',
            'reviews',
            'badges',
        ]);

        return response()->json([
            'user' => $user,
        ]);
    }

    /**
     * Update user role.
     */
    public function updateRole(Request $request, User $user): JsonResponse
    {
        if ($user->isAdmin()) {
            return response()->json([
                'message' => 'Admin accounts cannot be modified here.',
            ], 403);
        }

        $validated = $request->validate([
            'role' => [
                'required',
                Rule::in(['student', 'chef']),
            ],
        ]);

        if ($validated['role'] === 'chef') {
            $hasApprovedApplication = $user->chefProfile()
                ->where('status', 'approved')
                ->exists();

            if (! $hasApprovedApplication) {
                return response()->json([
                    'message' => 'This user does not have an approved chef application.',
                ], 422);
            }
        }

        $user->update([
            'role' => $validated['role'],
        ]);

        return response()->json([
            'message' => 'User role updated successfully.',
            'user' => $user->fresh(),
        ]);
    }

    /**
     * Delete user only if they have no related data.
     */
    public function destroy(User $user): JsonResponse
    {
        // Prevent deleting admin accounts.
        if ($user->isAdmin()) {
            return response()->json([
                'message' => 'Admin accounts cannot be deleted.',
            ], 403);
        }

        // Check whether the user has related data.
        $hasRelatedData =
            $user->chefProfile()->exists() ||
            $user->courses()->exists() ||
            $user->enrollments()->exists() ||
            $user->lessonCompletions()->exists() ||
            $user->quizAttempts()->exists() ||
            $user->userBadges()->exists() ||
            $user->foodAnalyses()->exists() ||
            $user->reviews()->exists();

        // Prevent deleting users who have related data.
        if ($hasRelatedData) {
            return response()->json([
                'message' => 'This user cannot be deleted because they have related data.',
            ], 409);
        }

        DB::transaction(function () use ($user) {
            $user->tokens()->delete();
            $user->delete();
        });

        return response()->json([
            'message' => 'User deleted successfully.',
        ]);
    }
}
