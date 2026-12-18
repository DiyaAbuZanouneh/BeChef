<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ChefProfile;
use App\Notifications\ChefApplicationApproved;
use App\Notifications\ChefApplicationRejected;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ChefApprovalController extends Controller
{
    /**
     * Get all pending chef applications.
     */
    public function index()
    {
        $chefs = ChefProfile::with('user')
            ->where('status', 'pending')
            ->latest()
            ->get();

        return response()->json([
            'chefs' => $chefs,
        ]);
    }

    /**
     * Get one chef application.
     */
    public function show(ChefProfile $chefProfile)
    {
        $chefProfile->load('user');

        return response()->json([
            'chef' => $chefProfile,
        ]);
    }

    /**
     * Approve a chef application.
     */
    public function approve(ChefProfile $chefProfile)
    {
        if ($chefProfile->status !== 'pending') {
            return response()->json([
                'message' => 'This application has already been processed.',
            ], 422);
        }

        DB::transaction(function () use ($chefProfile) {
            $chefProfile->update([
                'status' => 'approved',
                'reject_reason' => null,
            ]);

            $chefProfile->user()->update([
                'role' => 'chef',
            ]);
        });

        $chefProfile->user->notifySafely(new ChefApplicationApproved());

        return response()->json([
            'message' => 'Chef application approved successfully.',
            'chef' => $chefProfile->fresh()->load('user'),
        ]);
    }

    /**
     * Reject a chef application.
     */
    public function reject(Request $request, ChefProfile $chefProfile)
    {
        if ($chefProfile->status !== 'pending') {
            return response()->json([
                'message' => 'This application has already been processed.',
            ], 422);
        }

        $validated = $request->validate([
            'reject_reason' => ['required', 'string', 'max:1000'],
        ]);

        $chefProfile->update([
            'status' => 'rejected',
            'reject_reason' => $validated['reject_reason'],
        ]);

        $chefProfile->user->notifySafely(new ChefApplicationRejected($validated['reject_reason']));

        return response()->json([
            'message' => 'Chef application rejected successfully.',
            'chef' => $chefProfile->fresh()->load('user'),
        ]);
    }
}
