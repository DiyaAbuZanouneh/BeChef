<?php

namespace App\Http\Controllers;

use App\Models\ChefProfile;
use App\Models\Course;
use Illuminate\Http\JsonResponse;

class FeaturedChefController extends Controller
{
    public function index(): JsonResponse
    {
        $ratings = Course::query()
            ->join('reviews', 'reviews.course_id', '=', 'courses.id')
            ->where('courses.is_published', true)
            ->select('courses.chef_id')
            ->selectRaw('AVG(reviews.rating) AS average_rating, COUNT(*) AS review_count')
            ->groupBy('courses.chef_id');

        $chefs = ChefProfile::query()
            ->join('users', 'users.id', '=', 'chef_profiles.user_id')
            ->leftJoinSub($ratings, 'ratings', 'ratings.chef_id', '=', 'users.id')
            ->where('chef_profiles.status', 'approved')
            ->where('users.role', 'chef')
            ->orderByDesc('ratings.average_rating')
            ->orderByDesc('ratings.review_count')
            ->orderByDesc('chef_profiles.updated_at')
            ->orderByDesc('chef_profiles.id')
            ->limit(3)
            ->get(['chef_profiles.id', 'users.name', 'chef_profiles.specialty', 'users.avatar']);

        return response()->json(['chefs' => $chefs]);
    }
}
