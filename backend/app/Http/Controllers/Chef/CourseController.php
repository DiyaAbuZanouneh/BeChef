<?php

namespace App\Http\Controllers\Chef;

use App\Http\Controllers\Controller;
use App\Http\Resources\CourseResource;
use App\Models\Category;
use App\Models\Course;
use App\Services\FileUploader;
use App\Support\FileRules;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class CourseController extends Controller
{
    public function categories(): JsonResponse
    {
        return response()->json(['data' => Category::query()->orderBy('name')->get(['id', 'name'])]);
    }

    public function store(Request $request, FileUploader $uploader): JsonResponse
    {
        $chef = $request->user();
        abort_unless($chef->chefProfile?->status === 'approved', 403, 'Your chef application is not approved.');

        $validated = $this->courseDetails($request);
        if (isset($validated['image'])) {
            $validated['image'] = $uploader->store($validated['image'], 'courses');
        }
        $course = $chef->courses()->create([...$validated, 'is_published' => false]);

        return response()->json(['data' => new CourseResource($course->load('category')), 'message' => 'Course saved as draft.'], 201);
    }

    private function courseDetails(Request $request): array
    {
        return $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string'],
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'price' => ['required', 'numeric', 'min:0', 'max:999999.99'],
            'image' => ['nullable', ...FileRules::image()],
        ]);
    }

    private function authorizeEditing(Request $request, Course $course): void
    {
        Gate::authorize('update', $course);
        abort_unless($request->user()->chefProfile?->status === 'approved', 403);
    }

    public function show(Request $request, Course $course): CourseResource
    {
        $this->authorizeEditing($request, $course);
        return new CourseResource($course);
    }

    public function update(Request $request, Course $course, FileUploader $uploader): CourseResource
    {
        $this->authorizeEditing($request, $course);
        $details = $this->courseDetails($request);
        unset($details['image']);
        $newCover = $request->hasFile('image') ? $uploader->store($request->file('image'), 'courses') : null;
        if ($newCover) {
            $details['image'] = $newCover;
        }

        try {
            $oldCover = DB::transaction(function () use ($course, $details) {
                $current = Course::whereKey($course->id)->lockForUpdate()->firstOrFail();
                $oldCover = $current->image;
                $current->update($details);
                return $oldCover;
            });
        } catch (\Throwable $error) {
            $uploader->delete($newCover);
            throw $error;
        }
        if ($newCover) {
            $uploader->delete($oldCover);
        }
        return new CourseResource($course->refresh());
    }

    public function setPublication(Request $request, Course $course): JsonResponse
    {
        Gate::authorize('publish', $course);
        abort_unless($request->user()->chefProfile?->status === 'approved', 403);
        $request->validate(['is_published' => ['required', 'boolean']]);

        DB::transaction(function () use ($course, $request) {
            $current = Course::whereKey($course->id)->lockForUpdate()->firstOrFail();
            $publish = $request->boolean('is_published');
            abort_if($publish && ! $current->lessons()->exists(), 422, 'Add a lesson before publishing this course.');
            $current->update(['is_published' => $publish]);
        });

        return response()->json(['is_published' => $request->boolean('is_published')]);
    }

    public function destroy(Request $request, Course $course, FileUploader $uploader): JsonResponse
    {
        Gate::authorize('delete', $course);
        abort_unless($request->user()->chefProfile?->status === 'approved', 403);

        // Deleting a course cascades in the database, so refuse while anything is attached to it.
        DB::transaction(function () use ($course) {
            $current = Course::whereKey($course->id)->lockForUpdate()->firstOrFail();
            $hasRelatedData = $current->lessons()->exists()
                || $current->recipes()->exists()
                || $current->enrollments()->exists()
                || $current->reviews()->exists();

            abort_if(
                $hasRelatedData,
                422,
                'This course has lessons, recipes, students or reviews, so it cannot be deleted. Remove its lessons and unpublish it instead.'
            );
            $current->delete();
        });
        $uploader->delete($course->image);

        return response()->json(['message' => 'Course deleted.']);
    }

    public function index(Request $request): AnonymousResourceCollection
    {
        $chef = $request->user();
        $status = $chef->chefProfile?->status;

        abort_if($status === null, 403, 'Chef profile required.');
        abort_unless($status === 'approved', 403, "Your chef application is {$status}.");

        $courses = $chef->courses()
            ->with('category')
            ->withCount(['lessons', 'enrollments'])
            ->latest('id')
            ->get();

        return CourseResource::collection($courses);
    }
}
