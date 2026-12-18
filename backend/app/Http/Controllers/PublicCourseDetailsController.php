<?php

namespace App\Http\Controllers;

use App\Models\Course;
use App\Models\CheckoutSession;
use App\Models\Enrollment;
use App\Models\Review;
use App\Models\User;
use App\Notifications\NewCourseReview;
use App\Services\FileUploader;
use App\Services\CourseQuizProgress;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PublicCourseDetailsController extends Controller
{
    public function enroll(Request $request, int $id): JsonResponse
    {
        $user = $request->user();

        return DB::transaction(function () use ($user, $id) {
            $course = $this->published()->lockForUpdate()->findOrFail($id);
            $enrollment = $course->enrollments()->where('user_id', $user->id)->first();

            if (! $enrollment) {
                abort_unless((float) $course->price === 0.0, 422, 'This course requires payment.');
                abort_if(CheckoutSession::where('user_id', $user->id)->where('course_id', $id)
                    ->whereIn('status', ['pending', 'paid'])->exists(), 409, 'A checkout needs to be verified before enrollment.');
                $enrollment = $course->enrollments()->firstOrCreate(
                    ['user_id' => $user->id],
                    ['amount_paid' => 0, 'stripe_session_id' => null],
                );
            }

            return response()->json([
                'enrollment' => ['id' => $enrollment->id, 'course_id' => $course->id],
                'student' => $this->studentState($course, $user),
                'enrollment_count' => $course->enrollments()->count(),
            ], $enrollment->wasRecentlyCreated ? 201 : 200);
        }, 3);
    }

    private function published(): Builder
    {
        return Course::query()->where('is_published', true)
            ->whereHas('chef', fn (Builder $chef) => $chef->where('role', 'chef')
                ->whereHas('chefProfile', fn (Builder $profile) => $profile->where('status', 'approved')));
    }

    private function studentState(Course $course, ?User $user): array
    {
        $enrolled = $user?->isStudent() && $course->enrollments()->where('user_id', $user->id)->exists();
        $completed = $enrolled && CourseQuizProgress::forStudent($course, $user->id)['progress']['completed'];

        return [
            'enrolled' => $enrolled,
            'completed' => $completed,
            'can_review' => $completed,
            'own_review' => $enrolled ? $course->reviews()->where('user_id', $user->id)->first(['rating', 'comment']) : null,
        ];
    }

    private function card(Course $course): array
    {
        return [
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
        ];
    }

    private function withCardData(Builder $courses): Builder
    {
        return $courses->with(['category:id,name,image', 'chef:id,name,avatar'])
            ->withCount(['lessons', 'reviews'])->withAvg('reviews', 'rating')
            ->withSum('lessons as duration_seconds', 'duration_seconds');
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $course = $this->withCardData($this->published())->with([
            'chef.chefProfile:id,user_id,specialty,bio',
            'lessons:id,course_id,title,duration_seconds,sort_order,quiz',
            'recipes:id,course_id,title,image,prep_time_minutes',
        ])->withCount('enrollments')->findOrFail($id);

        $instructorCourses = $this->published()->where('chef_id', $course->chef_id);
        $instructorIds = (clone $instructorCourses)->select('id');
        $distribution = $course->reviews()->selectRaw('rating, COUNT(*) as total')->groupBy('rating')->pluck('total', 'rating');
        $related = $this->withCardData($this->published())
            ->whereKeyNot($course->id)
            ->orderByRaw('CASE WHEN category_id = ? THEN 0 ELSE 1 END', [$course->category_id])
            ->orderByDesc('reviews_avg_rating')->orderByDesc('reviews_count')
            ->latest()->orderByDesc('id')->limit(4)->get();

        return response()->json([
            'course' => [
                ...$this->card($course),
                'description' => $course->description,
                'enrollment_count' => $course->enrollments_count,
                'recipe_count' => $course->recipes->count(),
                'lessons' => $course->lessons->map(fn ($lesson) => [
                    'id' => $lesson->id, 'title' => $lesson->title, 'duration_seconds' => $lesson->duration_seconds,
                    'has_quiz' => ! empty($lesson->quiz),
                ]),
                'recipes' => $course->recipes->map(fn ($recipe) => [
                    'id' => $recipe->id, 'title' => $recipe->title,
                    'image_url' => FileUploader::url($recipe->image), 'prep_time_minutes' => $recipe->prep_time_minutes,
                ]),
                'instructor' => [
                    'id' => $course->chef->chefProfile->id,
                    'name' => $course->chef->name, 'avatar' => $course->chef->avatar,
                    'specialty' => $course->chef->chefProfile->specialty, 'bio' => $course->chef->chefProfile->bio,
                    'courses_count' => (clone $instructorCourses)->count(),
                    'students_count' => Enrollment::whereIn('course_id', clone $instructorIds)->distinct()->count('user_id'),
                    'average_rating' => Review::whereIn('course_id', $instructorIds)->avg('rating'),
                ],
                'distribution' => collect(range(5, 1))->map(fn ($rating) => [
                    'rating' => $rating, 'count' => (int) ($distribution[$rating] ?? 0),
                ]),
            ],
            'student' => $this->studentState($course, $request->user('sanctum')),
            'related' => $related->map(fn (Course $item) => $this->card($item)),
        ])->header('Cache-Control', 'private, no-store');
    }

    public function reviews(Request $request, int $id): JsonResponse
    {
        $options = $request->validate([
            'page' => ['sometimes', 'integer', 'min:1', 'max:1000000'],
            'rating' => ['sometimes', 'integer', 'between:1,5'],
            'sort' => ['sometimes', 'in:newest,oldest'],
        ]);
        $course = $this->published()->findOrFail($id);
        $direction = ($options['sort'] ?? 'newest') === 'oldest' ? 'asc' : 'desc';
        $page = $course->reviews()->with('user:id,name,avatar')
            ->when(isset($options['rating']), fn ($query) => $query->where('rating', $options['rating']))
            ->orderBy('created_at', $direction)->orderBy('id', $direction)->paginate(6);

        return response()->json([
            'reviews' => $page->getCollection()->map(fn (Review $review) => [
                'id' => $review->id, 'rating' => $review->rating, 'comment' => $review->comment,
                'created_at' => $review->created_at,
                'user' => ['name' => $review->user->name, 'avatar' => $review->user->avatar],
            ]),
            'pagination' => ['page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }

    public function saveReview(Request $request, int $id): JsonResponse
    {
        $course = $this->published()->findOrFail($id);
        $user = $request->user();
        abort_unless($this->studentState($course, $user)['can_review'], 403, 'Complete all course lessons before reviewing.');
        $existing = $course->reviews()->where('user_id', $user->id)->first();
        $unchangedComment = $existing && $request->input('comment') === $existing->comment;
        $data = $request->validate([
            'rating' => ['required', 'integer', 'between:1,5'],
            'comment' => ['nullable', 'string', ...($unchangedComment ? [] : ['max:1000'])],
        ]);
        $values = ['rating' => $data['rating']];
        if (array_key_exists('comment', $data)) {
            $values['comment'] = $data['comment'];
        }
        $review = $course->reviews()->updateOrCreate(['user_id' => $user->id], $values);

        // Tell the chef about a new review only, not about every edit.
        if ($review->wasRecentlyCreated) {
            $course->chef->notify(new NewCourseReview($user->name, $course->title, $course->id, $review->rating));
        }

        return response()->json(['message' => 'Review saved.']);
    }

    public function deleteReview(Request $request, int $id): JsonResponse
    {
        $course = $this->published()->findOrFail($id);
        $review = $course->reviews()->where('user_id', $request->user()->id)->firstOrFail();
        $review->delete();

        return response()->json(['message' => 'Review deleted.']);
    }
}
