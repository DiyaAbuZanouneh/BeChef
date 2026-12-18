<?php

namespace App\Http\Controllers\Chef;

use App\Http\Controllers\Controller;
use App\Models\Course;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class LessonController extends Controller
{
    private function authorizeCourse(Request $request, Course $course): void
    {
        Gate::authorize('update', $course);
        abort_unless($request->user()->chefProfile?->status === 'approved', 403);
    }

    public function index(Request $request, Course $course)
    {
        $this->authorizeCourse($request, $course);
        return response()->json([
            'title' => $course->title,
            'lessons' => $course->lessons()->orderBy('id')->get(['id', 'title', 'youtube_url', 'duration_seconds', 'quiz'])
                ->map(fn ($lesson) => [
                    'id' => $lesson->id,
                    'title' => $lesson->title,
                    'youtube_url' => $lesson->youtube_url,
                    'duration_seconds' => $lesson->duration_seconds,
                    'has_quiz' => ! empty($lesson->quiz),
                ]),
        ]);
    }

    public function save(Request $request, Course $course, ?int $lesson = null)
    {
        $this->authorizeCourse($request, $course);
        $data = $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'duration_seconds' => ['nullable', 'integer', 'min:1', 'max:4294967295'],
            'youtube_url' => ['required', 'url:https', 'max:2048'],
        ]);
        $url = parse_url($data['youtube_url']);
        $host = strtolower($url['host'] ?? '');
        $path = $url['path'] ?? '';
        $id = null;
        if ($host === 'youtu.be') {
            $id = substr($path, 1);
        } elseif (in_array($host, ['youtube.com', 'www.youtube.com', 'm.youtube.com'], true)) {
            if ($path === '/watch') {
                parse_str($url['query'] ?? '', $query);
                $id = $query['v'] ?? null;
            } elseif (preg_match('~^/(?:embed|shorts)/([^/]+)$~', $path, $matches)) {
                $id = $matches[1];
            }
        }
        if (!is_string($id) || !preg_match('/^[A-Za-z0-9_-]{11}$/D', $id)) {
            throw ValidationException::withMessages(['youtube_url' => 'Enter a valid YouTube video link.']);
        }
        $submittedUrl = $data['youtube_url'];
        $data['youtube_url'] = 'https://www.youtube.com/watch?v='.$id;
        DB::transaction(function () use ($course, $lesson, $data, $submittedUrl) {
            Course::whereKey($course->id)->lockForUpdate()->firstOrFail();
            // The existing non-null column uses zero when the duration is unknown.
            $data['duration_seconds'] ??= 0;
            if ($lesson !== null) {
                $item = $course->lessons()->findOrFail($lesson);
                if (!$data['duration_seconds'] && in_array($item->youtube_url, [$submittedUrl, $data['youtube_url']], true)) {
                    $data['duration_seconds'] = $item->duration_seconds;
                }
                $item->update($data);
            } else {
                $data['sort_order'] = 1 + (int) $course->lessons()->reorder()->max('sort_order');
                $course->lessons()->create($data);
            }
        });
        return response()->noContent();
    }

    public function reorder(Request $request, Course $course)
    {
        $this->authorizeCourse($request, $course);
        $ids = $request->validate(['ids' => 'required|array|list', 'ids.*' => 'required|integer|distinct'])['ids'];
        DB::transaction(function () use ($course, $ids) {
            Course::whereKey($course->id)->lockForUpdate()->firstOrFail();
            $current = $course->lessons()->pluck('id')->all();
            abort_if(count($current) !== count($ids) || array_diff($current, $ids), 422, 'Reload the lesson list.');
            foreach ($ids as $order => $id) {
                $course->lessons()->whereKey($id)->update(['sort_order' => $order + 1]);
            }
        });
        return response()->noContent();
    }

    public function destroy(Request $request, Course $course, int $lesson)
    {
        $this->authorizeCourse($request, $course);
        DB::transaction(function () use ($course, $lesson) {
            $current = Course::whereKey($course->id)->lockForUpdate()->firstOrFail();
            $item = $current->lessons()->findOrFail($lesson);
            // Deleting would also erase students' progress.
            abort_if($item->completions()->exists() || $item->quizAttempts()->exists(), 422, 'Students have progress on this lesson, so it cannot be deleted.');
            abort_if($current->is_published && $current->lessons()->count() === 1, 422, 'Unpublish this course before removing its last lesson.');
            $item->delete();
        });
        return response()->noContent();
    }
}
