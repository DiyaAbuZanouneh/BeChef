<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Notifications\CourseVisibilityChanged;
use App\Services\FileUploader;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use RuntimeException;
use Throwable;

class CourseController extends Controller
{
    private const IMAGE_RULES = [
        'file',
        'image',
        'mimes:jpg,jpeg,png,webp',
        'extensions:jpg,jpeg,png,webp',
        'max:5120',
    ];

    public function __construct(private FileUploader $uploader) {}

    // Display all courses
    public function index(): JsonResponse
    {
        $courses = Course::with(['chef', 'category'])
            ->withCount(['lessons', 'enrollments', 'reviews'])
            ->latest()
            ->get();

        $courses->each(function (Course $course) {
            $this->addImageUrl($course);
        });

        return response()->json([
            'courses' => $courses,
        ]);
    }

    // Display one course
    public function show(Course $course): JsonResponse
    {
        $course->load(['chef', 'category', 'lessons', 'recipes'])
            ->loadCount(['enrollments', 'reviews']);

        $this->addImageUrl($course);

        return response()->json([
            'course' => $course,
        ]);
    }

    // Create a course
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'chef_id' => [
                'required',
                'integer',
                Rule::exists('users', 'id')->where('role', 'chef'),
            ],
            'category_id' => [
                'required',
                'integer',
                'exists:categories,id',
            ],
            'title' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string'],
            'image' => ['nullable', ...self::IMAGE_RULES],
            'price' => ['required', 'numeric', 'min:0', 'max:999999'],
            'is_published' => ['sometimes', 'boolean'],
        ]);

        unset($validated['image']);

        if ($request->hasFile('image')) {
            $validated['image'] = $this->storeImage(
                $request->file('image')
            );
        }

        try {
            $course = Course::create($validated);
        } catch (Throwable $exception) {
            if (! empty($validated['image'])) {
                $this->uploader->delete($validated['image']);
            }

            throw $exception;
        }

        $course->load(['chef', 'category']);

        $this->addImageUrl($course);

        return response()->json([
            'message' => 'Course created successfully.',
            'course' => $course,
        ], 201);
    }

    // Update a course
    public function update(Request $request, Course $course): JsonResponse
    {
        $validated = $request->validate([
            'chef_id' => [
                'sometimes',
                'required',
                'integer',
                Rule::exists('users', 'id')->where('role', 'chef'),
            ],
            'category_id' => [
                'sometimes',
                'required',
                'integer',
                'exists:categories,id',
            ],
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'description' => ['nullable', 'string'],
            'image' => ['sometimes', 'required', ...self::IMAGE_RULES],
            'price' => ['sometimes', 'required', 'numeric', 'min:0', 'max:999999'],
            'is_published' => ['sometimes', 'boolean'],
        ]);

        unset($validated['image']);

        if ($request->hasFile('image')) {
            $newPath = $this->storeImage($request->file('image'));

            try {
                $oldPath = DB::transaction(function () use (
                    $course,
                    $validated,
                    $newPath
                ) {
                    $lockedCourse = Course::query()
                        ->lockForUpdate()
                        ->findOrFail($course->id);

                    $oldPath = $lockedCourse->image;

                    if (! $lockedCourse->update([
                        ...$validated,
                        'image' => $newPath,
                    ])) {
                        throw new RuntimeException(
                            'Unable to save the course image.'
                        );
                    }

                    return $oldPath;
                });
            } catch (Throwable $exception) {
                $this->uploader->delete($newPath);

                throw $exception;
            }

            if (
                $oldPath &&
                ! Str::startsWith($oldPath, ['http://', 'https://'])
            ) {
                $this->uploader->delete($oldPath);
            }
        } else {
            $course->update($validated);
        }

        $course = $course->fresh()->load(['chef', 'category']);

        $this->addImageUrl($course);

        return response()->json([
            'message' => 'Course updated successfully.',
            'course' => $course,
        ]);
    }

    // Publish or unpublish a course
    public function togglePublish(Course $course): JsonResponse
    {
        $course->update([
            'is_published' => ! $course->is_published,
        ]);

        $course->chef?->notify(
            new CourseVisibilityChanged(
                $course->title,
                $course->is_published
            )
        );

        $course = $course->fresh();

        $this->addImageUrl($course);

        return response()->json([
            'message' => $course->is_published
                ? 'Course published successfully.'
                : 'Course unpublished successfully.',
            'course' => $course,
        ]);
    }

    // Delete a course
    public function destroy(Course $course): JsonResponse
    {
        $course->delete();

        return response()->json([
            'message' => 'Course deleted successfully.',
        ]);
    }

    // Add the public image URL to the course response
    private function addImageUrl(Course $course): void
    {
        $course->setAttribute(
            'image_url',
            FileUploader::url($course->image)
        );
    }

    private function storeImage(
        \Illuminate\Http\UploadedFile $image
    ): string {
        $path = $this->uploader->store($image, 'courses');

        if ($path === '') {
            throw new RuntimeException(
                'Unable to store the course image.'
            );
        }

        return $path;
    }
}
