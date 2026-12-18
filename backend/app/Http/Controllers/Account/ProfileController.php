<?php

namespace App\Http\Controllers\Account;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Services\FileUploader;
use App\Support\FileRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProfileController extends Controller
{
    // The signed-in user's own name and avatar. The user always comes from the token, never from the URL.
    // Email, role and password are never accepted here.
    public function update(Request $request, FileUploader $uploader): JsonResponse
    {
        $user = $request->user();

        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'avatar' => ['nullable', ...FileRules::image()],
        ]);

        $newAvatar = $request->hasFile('avatar') ? $uploader->store($request->file('avatar'), 'avatars') : null;
        $oldAvatar = $user->avatar;

        try {
            DB::transaction(fn () => $user->update(['name' => $data['name'], ...($newAvatar ? ['avatar' => $newAvatar] : [])]));
        } catch (\Throwable $error) {
            $uploader->delete($newAvatar);
            throw $error;
        }

        if ($newAvatar) {
            $uploader->delete($oldAvatar);
        }

        return response()->json(['user' => new UserResource($user->fresh())]);
    }
}
