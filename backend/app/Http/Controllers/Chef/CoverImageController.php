<?php

namespace App\Http\Controllers\Chef;

use App\Http\Controllers\Controller;
use App\Models\ChefProfile;
use App\Services\FileUploader;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Throwable;

class CoverImageController extends Controller
{
    public function store(Request $request, FileUploader $uploader): JsonResponse
    {
        abort_unless($request->user()->chefProfile()->where('status', 'approved')->exists(), 403);
        $request->validate([
            'cover_image' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'extensions:jpg,jpeg,png,webp', 'max:5120'],
        ]);
        $path = $uploader->store($request->file('cover_image'), 'chef-covers');
        if (! $path) {
            throw new RuntimeException('Unable to store cover image.');
        }

        try {
            $previous = $this->replace($request, $path);
        } catch (Throwable $exception) {
            $uploader->delete($path);
            throw $exception;
        }
        $this->deletePrevious($uploader, $previous);

        return response()->json(['cover_image_url' => FileUploader::url($path)]);
    }

    public function destroy(Request $request, FileUploader $uploader): JsonResponse
    {
        $previous = $this->replace($request, null);
        $this->deletePrevious($uploader, $previous);

        return response()->json(['cover_image_url' => null]);
    }

    private function replace(Request $request, ?string $path): ?string
    {
        return DB::transaction(function () use ($request, $path) {
            $profile = ChefProfile::where('user_id', $request->user()->id)
                ->where('status', 'approved')->lockForUpdate()->first();
            abort_unless($profile, 403);
            $previous = $profile->cover_image;
            $profile->cover_image = $path;
            $profile->saveOrFail();

            return $previous;
        });
    }

    private function deletePrevious(FileUploader $uploader, ?string $path): void
    {
        if ($path && str_starts_with($path, 'chef-covers/')) {
            $uploader->delete($path);
        }
    }
}
