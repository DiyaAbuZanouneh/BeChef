<?php

namespace App\Http\Controllers\Dev;

use App\Http\Controllers\Controller;
use App\Services\FileUploader;
use App\Support\FileRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Temporary route to try the upload helper (local environment only).
 * Real endpoints (avatar, course image, ...) copy this pattern. Delete when no longer needed.
 */
class UploadTestController extends Controller
{
    public function store(Request $request, FileUploader $uploader): JsonResponse
    {
        $request->validate([
            'image' => ['required', ...FileRules::image()],
            'old_path' => ['nullable', 'string'],
        ]);

        // Only allow replacing files inside the test folder.
        $old = $request->input('old_path');
        $old = $old && str_starts_with($old, 'uploads-test/') ? $old : null;

        $path = $uploader->store($request->file('image'), 'uploads-test', $old);

        return response()->json(['path' => $path, 'url' => FileUploader::url($path)], 201);
    }
}
