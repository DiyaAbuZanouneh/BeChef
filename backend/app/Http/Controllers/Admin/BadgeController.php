<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Badge;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class BadgeController extends Controller
{
    // Get all badges
    public function index(): JsonResponse
    {
        return response()->json([
            'badges' => Badge::withCount('users')->latest()->get(),
        ]);
    }

    // Get one badge
    public function show(Badge $badge): JsonResponse
    {
        $badge->loadCount('users');

        return response()->json([
            'badge' => $badge,
        ]);
    }

    // Create a badge
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:255'],
            'icon' => ['nullable', 'string', 'max:255'],
            'type' => [
                'required',
                Rule::in(['lessons_count', 'watch_minutes']),
            ],
            'threshold' => ['required', 'integer', 'min:1'],
        ]);

        $badge = Badge::create($validated);

        return response()->json([
            'message' => 'Badge created successfully.',
            'badge' => $badge,
        ], 201);
    }

    // Update a badge
    public function update(Request $request, Badge $badge): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:255'],
            'icon' => ['nullable', 'string', 'max:255'],
            'type' => [
                'required',
                Rule::in(['lessons_count', 'watch_minutes']),
            ],
            'threshold' => ['required', 'integer', 'min:1'],
        ]);

        $badge->update($validated);

        return response()->json([
            'message' => 'Badge updated successfully.',
            'badge' => $badge->fresh(),
        ]);
    }

    // Delete a badge
    public function destroy(Badge $badge): JsonResponse
    {
        $badge->delete();

        return response()->json([
            'message' => 'Badge deleted successfully.',
        ]);
    }
}
