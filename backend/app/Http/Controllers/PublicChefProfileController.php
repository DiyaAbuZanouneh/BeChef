<?php

namespace App\Http\Controllers;

use App\Models\ChefProfile;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Review;
use App\Services\FileUploader;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PublicChefProfileController extends Controller
{
    private function profile(Request $request): ChefProfile
    {
        $id = $request->route('id');
        abort_unless(filter_var($id, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]), 404);

        return ChefProfile::where('status', 'approved')
            ->whereHas('user', fn (Builder $user) => $user->where('role', 'chef'))
            ->with('user:id,name,avatar')->findOrFail($id);
    }

    private function coursesFor(ChefProfile $profile): Builder
    {
        return Course::where('chef_id', $profile->user_id)->where('is_published', true);
    }

    private function reviewsFor(ChefProfile $profile): Builder
    {
        return Review::whereIn('course_id', $this->coursesFor($profile)->select('id'));
    }

    public function show(Request $request): JsonResponse
    {
        $profile = $this->profile($request);
        $reviews = $this->reviewsFor($profile);
        $rating = (clone $reviews)->avg('rating');
        $distribution = (clone $reviews)->selectRaw('rating, COUNT(*) as total')->groupBy('rating')->pluck('total', 'rating');

        return response()->json(['chef' => [
            'id' => $profile->id,
            'user_id' => $profile->user_id,
            'name' => $profile->user->name,
            'avatar_url' => FileUploader::url($profile->user->avatar),
            'cover_image_url' => FileUploader::url($profile->cover_image),
            'specialty' => $profile->specialty,
            'bio' => $profile->bio,
            'courses_count' => $this->coursesFor($profile)->count(),
            'students_count' => Enrollment::whereIn('course_id', $this->coursesFor($profile)->select('id'))->distinct()->count('user_id'),
            'average_rating' => $rating === null ? null : (float) $rating,
            'review_count' => (int) $distribution->sum(),
            'distribution' => collect(range(5, 1))->map(fn ($stars) => ['rating' => $stars, 'count' => (int) ($distribution[$stars] ?? 0)]),
        ]]);
    }

    public function courses(Request $request): JsonResponse
    {
        $profile = $this->profile($request);
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'sort' => ['nullable', Rule::in(['newest', 'rating', 'popular', 'price_asc', 'price_desc'])],
            'page' => ['nullable', 'integer', 'min:1', 'max:1000000'],
        ]);
        $courses = $this->coursesFor($profile)->with(['category:id,name,image', 'chef:id,name,avatar'])
            ->withCount(['lessons', 'reviews', 'enrollments'])->withAvg('reviews', 'rating')
            ->withSum('lessons as duration_seconds', 'duration_seconds');
        $search = trim($filters['q'] ?? '');
        if ($search !== '') {
            $pattern = '%'.strtr(mb_strtolower($search), ['!' => '!!', '%' => '!%', '_' => '!_']).'%';
            $courses->whereRaw("LOWER(title) LIKE ? ESCAPE '!'", [$pattern]);
        }
        match ($filters['sort'] ?? 'newest') {
            'rating' => $courses->orderByDesc('reviews_avg_rating')->orderByDesc('reviews_count'),
            'popular' => $courses->orderByDesc('enrollments_count'),
            'price_asc' => $courses->orderBy('price'),
            'price_desc' => $courses->orderByDesc('price'),
            default => $courses,
        };
        $page = $courses->latest()->orderByDesc('id')->paginate(12, page: $filters['page'] ?? 1);

        return response()->json([
            'courses' => $page->getCollection()->map(fn (Course $course) => [
                'id' => $course->id,
                'title' => $course->title,
                'image_url' => FileUploader::url($course->image),
                'price' => (float) $course->price,
                'average_rating' => $course->reviews_avg_rating === null ? null : (float) $course->reviews_avg_rating,
                'review_count' => $course->reviews_count,
                'lessons_count' => $course->lessons_count,
                'duration_seconds' => (int) $course->duration_seconds,
                'category' => ['name' => $course->category->name, 'image_url' => $course->category->image_url],
                'chef' => ['name' => $course->chef->name, 'avatar' => $course->chef->avatar],
            ]),
            'pagination' => ['page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }

    public function reviews(Request $request): JsonResponse
    {
        $profile = $this->profile($request);
        $filters = $request->validate(['page' => ['nullable', 'integer', 'min:1', 'max:1000000']]);
        $page = $this->reviewsFor($profile)->with(['user:id,name,avatar', 'course:id,title'])
            ->latest()->orderByDesc('id')->paginate(6, page: $filters['page'] ?? 1);

        return response()->json([
            'reviews' => $page->getCollection()->map(fn (Review $review) => [
                'id' => $review->id,
                'rating' => $review->rating,
                'comment' => $review->comment,
                'created_at' => $review->created_at,
                'user' => ['name' => $review->user->name, 'avatar' => $review->user->avatar],
                'course' => ['id' => $review->course->id, 'title' => $review->course->title],
            ]),
            'pagination' => ['page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }
}
