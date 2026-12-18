<?php

namespace App\Http\Controllers\Chef;

use App\Http\Controllers\Controller;
use App\Models\Enrollment;
use App\Models\Review;
use App\Services\FileUploader;
use App\Support\FileRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProfileController extends Controller
{
    private const COURSES_SHOWN = 3;

    // Only an approved chef can open their own profile.
    private function approvedProfile(Request $request)
    {
        $profile = $request->user()->chefProfile;
        abort_unless($profile?->status === 'approved', 403, 'Your chef application is not approved.');

        return $profile;
    }

    public function show(Request $request): JsonResponse
    {
        $chef = $request->user();
        $profile = $this->approvedProfile($request);

        $courses = $chef->courses()
            ->withCount(['lessons', 'recipes', 'enrollments'])
            ->latest('updated_at')
            ->get();

        // Same rule as the public chef page: ratings come from published courses only.
        $reviews = Review::whereIn('course_id', $courses->where('is_published', true)->pluck('id'));
        $rating = (clone $reviews)->avg('rating');

        return response()->json(['data' => [
            'public_id' => $profile->id, // the id used by /chefs/{id}
            'name' => $chef->name,
            'email' => $chef->email,
            'avatar_url' => FileUploader::url($chef->avatar),
            'specialty' => $profile->specialty,
            'bio' => $profile->bio,
            'status' => $profile->status,
            'cover_image_url' => FileUploader::url($profile->cover_image),
            'average_rating' => $rating === null ? null : round((float) $rating, 1),
            'review_count' => $reviews->count(),
            'member_since' => $chef->created_at,
            'stats' => [
                'courses' => $courses->count(),
                // A student enrolled in several courses is counted once.
                'students' => Enrollment::whereIn('course_id', $courses->pluck('id'))->distinct()->count('user_id'),
                'lessons' => $courses->sum('lessons_count'),
                'recipes' => $courses->sum('recipes_count'),
            ],
            'courses' => $courses->take(self::COURSES_SHOWN)->map(fn ($course) => [
                'id' => $course->id,
                'title' => $course->title,
                'image_url' => FileUploader::url($course->image),
                'is_published' => (bool) $course->is_published,
                'lessons_count' => $course->lessons_count,
                'recipes_count' => $course->recipes_count,
                'students_count' => $course->enrollments_count,
            ])->values(),
        ]]);
    }

    // Name, avatar, specialty and bio only. Email, role, certificate and status are never accepted here.
    public function update(Request $request, FileUploader $uploader): JsonResponse
    {
        $profile = $this->approvedProfile($request);
        $chef = $request->user();

        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'specialty' => ['required', 'string', 'max:150'],
            'bio' => ['nullable', 'string', 'max:2000'],
            'avatar' => ['nullable', ...FileRules::image()],
        ]);

        $newAvatar = $request->hasFile('avatar') ? $uploader->store($request->file('avatar'), 'avatars') : null;
        $oldAvatar = $chef->avatar;

        try {
            DB::transaction(function () use ($chef, $profile, $data, $newAvatar) {
                $chef->update(['name' => $data['name'], ...($newAvatar ? ['avatar' => $newAvatar] : [])]);
                $profile->update(['specialty' => $data['specialty'], 'bio' => $data['bio'] ?? null]);
            });
        } catch (\Throwable $error) {
            $uploader->delete($newAvatar);
            throw $error;
        }

        if ($newAvatar) {
            $uploader->delete($oldAvatar);
        }

        return response()->json(['message' => 'Profile updated.']);
    }

    // The chef's own certificate, sent only to the signed-in owner.
    public function certificate(Request $request): StreamedResponse
    {
        $profile = $this->approvedProfile($request);
        $disk = Storage::disk('public');

        abort_unless($profile->certificate_file && $disk->exists($profile->certificate_file), 404, 'Certificate not found.');

        return $disk->response($profile->certificate_file);
    }
}
