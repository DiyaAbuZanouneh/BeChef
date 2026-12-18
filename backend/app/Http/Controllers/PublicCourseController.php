<?php

namespace App\Http\Controllers;

use App\Models\Course;
use App\Models\Review;
use App\Models\User;
use App\Services\FileUploader;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PublicCourseController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'category_id' => ['nullable', 'integer', 'min:1'],
            'chef_id' => ['nullable', 'integer', 'min:1'],
            'min_price' => ['nullable', 'numeric', 'min:0', 'max:999999.99'],
            'max_price' => [
                'nullable', 'numeric', 'min:0', 'max:999999.99',
                Rule::when($request->filled('min_price'), ['gte:min_price']),
            ],
            'min_rating' => ['nullable', 'integer', Rule::in([3, 4])],
            'sort' => ['nullable', 'string', Rule::in(['newest', 'rating', 'popular', 'price_asc', 'price_desc'])],
            'page' => ['nullable', 'integer', 'min:1', 'max:1000000'],
        ]);

        $ratings = Review::query()->select('course_id')
            ->selectRaw('AVG(rating) AS average_rating, COUNT(*) AS review_count')
            ->groupBy('course_id');
        $courses = Course::query()
            ->select(['courses.id', 'courses.title', 'courses.image', 'courses.price', 'courses.category_id', 'courses.chef_id',
                'ratings.average_rating', 'ratings.review_count'])
            ->leftJoinSub($ratings, 'ratings', 'ratings.course_id', '=', 'courses.id')
            ->where('courses.is_published', true)
            ->whereHas('chef', fn (Builder $query) => $this->approvedChefs($query))
            ->with(['category:id,name,image', 'chef:id,name,avatar'])
            ->withCount('lessons')
            ->withSum('lessons as duration_seconds', 'duration_seconds');

        $search = trim($filters['q'] ?? '');
        if ($search !== '') {
            $pattern = '%'.strtr(mb_strtolower($search), ['!' => '!!', '%' => '!%', '_' => '!_']).'%';
            $courses->where(function (Builder $query) use ($pattern) {
                $query->whereRaw("LOWER(courses.title) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereHas('chef', fn (Builder $chef) => $chef->whereRaw("LOWER(name) LIKE ? ESCAPE '!'", [$pattern]));
            });
        }

        foreach (['category_id', 'chef_id'] as $field) {
            if (isset($filters[$field])) {
                $courses->where('courses.'.$field, $filters[$field]);
            }
        }
        if (isset($filters['min_price'])) {
            $courses->where('courses.price', '>=', $filters['min_price']);
        }
        if (isset($filters['max_price'])) {
            $courses->where('courses.price', '<=', $filters['max_price']);
        }
        if (isset($filters['min_rating'])) {
            $courses->where('ratings.average_rating', '>=', (int) $filters['min_rating']);
        }

        match ($filters['sort'] ?? 'newest') {
            'rating' => $courses->orderByDesc('ratings.average_rating')->orderByDesc('ratings.review_count'),
            'popular' => $courses->withCount('enrollments')->orderByDesc('enrollments_count'),
            'price_asc' => $courses->orderBy('courses.price'),
            'price_desc' => $courses->orderByDesc('courses.price'),
            default => $courses,
        };

        $page = $courses->orderByDesc('courses.created_at')->orderByDesc('courses.id')
            ->paginate(12, page: $filters['page'] ?? 1);

        return response()->json([
            'courses' => $page->getCollection()->map(fn (Course $course) => [
                'id' => $course->id,
                'title' => $course->title,
                'image_url' => FileUploader::url($course->image),
                'price' => (float) $course->price,
                'average_rating' => $course->average_rating === null ? null : (float) $course->average_rating,
                'review_count' => (int) $course->review_count,
                'lessons_count' => $course->lessons_count,
                'duration_seconds' => (int) $course->duration_seconds,
                'category' => ['name' => $course->category->name, 'image_url' => $course->category->image_url],
                'chef' => ['name' => $course->chef->name, 'avatar' => $course->chef->avatar],
            ]),
            'pagination' => [
                'page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    public function chefs(): JsonResponse
    {
        $chefs = $this->approvedChefs(User::query())->orderBy('name')->orderBy('id')->get(['id', 'name']);

        return response()->json(['chefs' => $chefs]);
    }

    private function approvedChefs(Builder $query): Builder
    {
        return $query->where('role', 'chef')
            ->whereHas('chefProfile', fn (Builder $profile) => $profile->where('status', 'approved'));
    }
}
