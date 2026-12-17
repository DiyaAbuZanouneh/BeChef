<?php

namespace App\Http\Controllers\Chef;

use App\Http\Controllers\Controller;
use App\Http\Resources\CourseResource;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class CourseController extends Controller
{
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
