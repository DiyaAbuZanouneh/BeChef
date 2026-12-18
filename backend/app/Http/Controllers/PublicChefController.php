<?php

namespace App\Http\Controllers;

use App\Models\ChefProfile;
use App\Models\Course;
use App\Services\FileUploader;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PublicChefController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'specialty' => ['nullable', 'string', 'max:255'],
            'min_rating' => ['nullable', 'integer', Rule::in([3, 4])],
            'published_only' => ['nullable', 'boolean'],
            'sort' => ['nullable', Rule::in(['rating', 'courses', 'students', 'newest', 'name'])],
            'page' => ['nullable', 'integer', 'min:1', 'max:1000000'],
        ]);

        $approved = ChefProfile::query()->join('users', 'users.id', '=', 'chef_profiles.user_id')
            ->where('users.role', 'chef')->where('chef_profiles.status', 'approved');

        $specialties = (clone $approved)->whereNotNull('specialty')
            ->whereRaw("TRIM(specialty) <> ''")->selectRaw('DISTINCT TRIM(specialty) as specialty')
            ->orderBy('specialty')->pluck('specialty');

        $published = Course::query()->where('courses.is_published', true)->groupBy('courses.chef_id');
        $counts = (clone $published)->selectRaw('courses.chef_id, COUNT(*) as courses_count');
        $ratings = (clone $published)->join('reviews', 'reviews.course_id', '=', 'courses.id')
            ->selectRaw('courses.chef_id, AVG(reviews.rating) as average_rating, COUNT(*) as review_count');
        $students = (clone $published)->join('enrollments', 'enrollments.course_id', '=', 'courses.id')
            ->selectRaw('courses.chef_id, COUNT(DISTINCT enrollments.user_id) as students_count');

        $chefs = $approved->leftJoinSub($counts, 'counts', 'counts.chef_id', '=', 'users.id')
            ->leftJoinSub($ratings, 'ratings', 'ratings.chef_id', '=', 'users.id')
            ->leftJoinSub($students, 'students', 'students.chef_id', '=', 'users.id')
            ->select('chef_profiles.id', 'chef_profiles.user_id', 'users.name', 'users.avatar', 'chef_profiles.specialty', 'ratings.average_rating')
            ->selectRaw('COALESCE(ratings.review_count, 0) as review_count, COALESCE(counts.courses_count, 0) as courses_count, COALESCE(students.students_count, 0) as students_count');

        $search = trim($filters['q'] ?? '');
        if ($search !== '') {
            $pattern = '%'.strtr(mb_strtolower($search), ['!' => '!!', '%' => '!%', '_' => '!_']).'%';
            $chefs->where(function ($query) use ($pattern) {
                $query->whereRaw("LOWER(users.name) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereRaw("LOWER(chef_profiles.specialty) LIKE ? ESCAPE '!'", [$pattern]);
            });
        }
        if (isset($filters['specialty']) && trim($filters['specialty']) !== '') {
            $chefs->whereRaw('TRIM(chef_profiles.specialty) = ?', [trim($filters['specialty'])]);
        }
        if (isset($filters['min_rating'])) {
            $chefs->where('ratings.average_rating', '>=', (int) $filters['min_rating']);
        }
        if (! empty($filters['published_only'])) {
            $chefs->where('counts.courses_count', '>', 0);
        }

        match ($filters['sort'] ?? 'rating') {
            'courses' => $chefs->orderByDesc('courses_count'),
            'students' => $chefs->orderByDesc('students_count'),
            'newest' => $chefs->orderByDesc('chef_profiles.created_at'),
            'name' => $chefs->orderByRaw('LOWER(users.name)'),
            default => $chefs->orderByDesc('ratings.average_rating')->orderByDesc('review_count'),
        };

        $page = $chefs->orderByDesc('chef_profiles.id')->paginate(12, page: $filters['page'] ?? 1);

        return response()->json([
            'chefs' => $page->getCollection()->map(fn (ChefProfile $chef) => [
                'id' => $chef->id,
                'user_id' => $chef->user_id,
                'name' => $chef->name,
                'avatar_url' => FileUploader::url($chef->avatar),
                'specialty' => trim($chef->specialty ?? ''),
                'average_rating' => $chef->average_rating === null ? null : (float) $chef->average_rating,
                'review_count' => (int) $chef->review_count,
                'courses_count' => (int) $chef->courses_count,
                'students_count' => (int) $chef->students_count,
            ]),
            'specialties' => $specialties,
            'pagination' => [
                'page' => $page->currentPage(), 'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(), 'total' => $page->total(),
            ],
        ]);
    }
}
