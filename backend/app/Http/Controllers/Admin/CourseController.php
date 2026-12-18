<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Notifications\CourseVisibilityChanged;
use App\Models\Category;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CourseController extends Controller
{
    // Display all courses
    public function index(): JsonResponse
    {
        $courses = Course::with(['chef', 'category'])
            ->withCount(['lessons', 'enrollments', 'reviews'])
            ->latest()
            ->get();

        return response()->json([
            'courses' => $courses,
        ]);
    }

    // Display one course
    public function show(Course $course): JsonResponse
    {
        $course->load(['chef', 'category', 'lessons', 'recipes'])
            ->loadCount(['enrollments', 'reviews']);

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
            'image' => ['nullable', 'string', 'max:255'],
            'price' => ['required', 'numeric', 'min:0', 'max:999999'],
            'is_published' => ['sometimes', 'boolean'],
        ]);

        $course = Course::create($validated);

        return response()->json([
            'message' => 'Course created successfully.',
            'course' => $course->load(['chef', 'category']),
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
            'image' => ['nullable', 'string', 'max:255'],
            'price' => ['sometimes', 'required', 'numeric', 'min:0', 'max:999999'],
            'is_published' => ['sometimes', 'boolean'],
        ]);

        $course->update($validated);

        return response()->json([
            'message' => 'Course updated successfully.',
            'course' => $course->fresh()->load(['chef', 'category']),
        ]);
    }

    // Publish or unpublish a course
    public function togglePublish(Course $course): JsonResponse
    {
        $course->update([
            'is_published' => ! $course->is_published,
        ]);

        $course->chef?->notify(new CourseVisibilityChanged($course->title, $course->is_published));

        return response()->json([
            'message' => $course->is_published
                ? 'Course published successfully.'
                : 'Course unpublished successfully.',
            'course' => $course->fresh(),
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
}
