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
            // Only a file name inside the test folder (no "..", so nothing outside it can be touched).
            'old_path' => ['nullable', 'string', 'regex:#^uploads-test/[A-Za-z0-9._-]+$#'],
        ]);

        $path = $uploader->store($request->file('image'), 'uploads-test', $request->input('old_path'));

        return response()->json(['path' => $path, 'url' => FileUploader::url($path)], 201);
    }
}
