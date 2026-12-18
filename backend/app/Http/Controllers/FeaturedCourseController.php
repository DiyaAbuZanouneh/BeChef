<?php

namespace App\Http\Controllers;

use App\Models\Course;
use App\Services\FileUploader;
use Illuminate\Http\JsonResponse;

class FeaturedCourseController extends Controller
{
    public function index(): JsonResponse
    {
        $courses = Course::query()
            ->select(['id', 'category_id', 'chef_id', 'title', 'description', 'image', 'price'])
            ->where('is_published', true)
            ->with(['category:id,name,image', 'chef:id,name,avatar'])
            ->withAvg('reviews as average_rating', 'rating')
            ->withCount(['reviews', 'lessons'])
            ->orderByDesc('average_rating')
            ->orderByDesc('reviews_count')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(5)
            ->get()
            ->map(fn (Course $course) => [
                'id' => $course->id,
                'title' => $course->title,
                'description' => $course->description,
                'image_url' => FileUploader::url($course->image),
                'price' => (float) $course->price,
                'average_rating' => $course->average_rating === null ? null : (float) $course->average_rating,
                'lessons_count' => $course->lessons_count,
                'category' => [
                    'name' => $course->category->name,
                    'image_url' => $course->category->image_url,
                ],
                'chef' => [
                    'name' => $course->chef->name,
                    'avatar' => $course->chef->avatar,
                ],
            ]);

        return response()->json(['courses' => $courses]);
    }
}
