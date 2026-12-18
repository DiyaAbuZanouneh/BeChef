<?php

namespace App\Http\Controllers\Chef;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\Lesson;
use App\Services\GeminiQuizGenerator;
use App\Services\QuizQuestions;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class LessonQuizController extends Controller
{
    private function authorizeLesson(Request $request, Course $course, int $lesson): Lesson
    {
        Gate::authorize('update', $course);
        abort_unless($request->user()->chefProfile?->status === 'approved', 403);

        return $course->lessons()->findOrFail($lesson);
    }

    public function show(Request $request, Course $course, int $lesson)
    {
        $item = $this->authorizeLesson($request, $course, $lesson);

        return response()->json(['quiz' => $item->quiz, 'locked' => $item->quizAttempts()->exists()]);
    }

    public function generate(Request $request, Course $course, int $lesson, GeminiQuizGenerator $generator)
    {
        $item = $this->authorizeLesson($request, $course, $lesson);
        abort_if($item->quizAttempts()->exists(), 409, 'Students have already attempted this quiz, so it cannot be changed.');
        $data = $request->validate([
            'source' => ['required', 'in:video,notes'],
            'notes' => ['required_if:source,notes', 'nullable', 'string', 'min:30', 'max:5000'],
        ]);

        $quiz = $generator->generate($course->title, $item->title, $item->youtube_url, $data['source'] === 'notes' ? $data['notes'] : null);

        // Generation is a preview; the chef must explicitly save the reviewed questions.
        return response()->json(['quiz' => $quiz]);
    }

    public function save(Request $request, Course $course, int $lesson)
    {
        $this->authorizeLesson($request, $course, $lesson);
        $quiz = QuizQuestions::validate($request->input('quiz'));
        DB::transaction(function () use ($course, $lesson, $quiz) {
            $item = $course->lessons()->lockForUpdate()->findOrFail($lesson);
            abort_if($item->quizAttempts()->exists(), 409, 'Students have already attempted this quiz, so it cannot be changed.');
            $item->update(['quiz' => $quiz]);
        });

        return response()->json(['quiz' => $quiz]);
    }
}
