<?php

namespace App\Http\Controllers\Chef;

use App\Http\Controllers\Controller;
use App\Http\Resources\RecipeResource;
use App\Models\Course;
use App\Services\FileUploader;
use App\Support\FileRules;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class RecipeController extends Controller
{
    // Only the approved chef who owns the course can manage its recipes.
    private function authorizeCourse(Request $request, Course $course): void
    {
        Gate::authorize('update', $course);
        abort_unless($request->user()->chefProfile?->status === 'approved', 403);
    }

    private function recipeDetails(Request $request): array
    {
        return $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string'],
            'ingredients' => ['required', 'array', 'min:1'],
            'ingredients.*' => ['required', 'string', 'max:255'],
            'steps' => ['required', 'array', 'min:1'],
            'steps.*' => ['required', 'string', 'max:2000'],
            'prep_time_minutes' => ['nullable', 'integer', 'min:1', 'max:65535'],
            'image' => ['nullable', ...FileRules::image()],
        ]);
    }

    public function index(Request $request, Course $course): AnonymousResourceCollection
    {
        $this->authorizeCourse($request, $course);

        return RecipeResource::collection($course->recipes()->orderBy('id')->get());
    }

    public function store(Request $request, Course $course, FileUploader $uploader): Response
    {
        $this->authorizeCourse($request, $course);
        $details = $this->recipeDetails($request);

        if ($request->hasFile('image')) {
            $details['image'] = $uploader->store($request->file('image'), 'recipes');
        }
        $course->recipes()->create($details);

        return response()->noContent(201);
    }

    public function update(Request $request, Course $course, int $recipe, FileUploader $uploader): Response
    {
        $this->authorizeCourse($request, $course);
        $item = $course->recipes()->findOrFail($recipe);
        $details = $this->recipeDetails($request);

        // Without a new image the current one stays.
        unset($details['image']);
        if ($request->hasFile('image')) {
            $details['image'] = $uploader->store($request->file('image'), 'recipes', $item->image);
        }
        $item->update($details);

        return response()->noContent();
    }

    public function destroy(Request $request, Course $course, int $recipe, FileUploader $uploader): Response
    {
        $this->authorizeCourse($request, $course);
        $item = $course->recipes()->findOrFail($recipe);

        $item->delete();
        $uploader->delete($item->image);

        return response()->noContent();
    }
}
