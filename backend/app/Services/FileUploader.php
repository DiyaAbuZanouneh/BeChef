<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * Saves uploads on the "public" disk (storage/app/public/<folder>) and removes replaced files.
 *
 *   $path = $uploader->store($request->file('image'), 'courses', $course->image);   // replace
 *   $course->update(['image' => $path]);          // store only the path, e.g. "courses/abc123.jpg"
 *
 * Folders in use: avatars, courses, recipes, badges, certificates.
 * Turn a stored path into a URL with FileUploader::url($path) (or Storage::disk('public')->url()).
 */
class FileUploader
{
    public const DISK = 'public';

    /** Stores the file and returns its path. If $oldPath is given, that file is deleted after the new one is saved. */
    public function store(UploadedFile $file, string $folder, ?string $oldPath = null): string
    {
        $path = $file->store($folder, self::DISK);

        if ($oldPath && $oldPath !== $path) {
            $this->delete($oldPath);
        }

        return $path;
    }

    public function delete(?string $path): void
    {
        if ($path) {
            Storage::disk(self::DISK)->delete($path);
        }
    }

    public static function url(?string $path): ?string
    {
        return $path ? Storage::disk(self::DISK)->url($path) : null;
    }
}
