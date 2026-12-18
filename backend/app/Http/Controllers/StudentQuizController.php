<?php

namespace App\Http\Controllers;

use App\Models\Course;
use App\Models\QuizAttempt;
use App\Services\CourseQuizProgress;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class StudentQuizController extends Controller
{
    public function show(Request $request, int $id, ?int $lesson = null): JsonResponse
    {
        $userId = $request->user()->id;
        $course = CourseQuizProgress::enrolledCourse($id, $userId);
        [$questions, $threshold, $version] = $this->quiz($course, $userId, $lesson);
        $publicQuestions = [];
        foreach ($questions as $index => $question) {
            $options = [];
            foreach ($question['options'] as $optionId => $text) {
                $options[] = ['id' => $optionId, 'text' => $text];
            }
            shuffle($options);
            $publicQuestions[] = ['id' => $index, 'text' => $question['question'], 'options' => $options];
        }
        shuffle($publicQuestions);

        return $this->response([
            'questions' => $publicQuestions,
            'version' => $version,
            'passing_score' => $threshold,
            'best_score' => $this->attemptQuery($course, $userId, $lesson)->value('score'),
        ]);
    }

    public function submit(Request $request, int $id, ?int $lesson = null): JsonResponse
    {
        $data = $request->validate([
            'lesson_id' => ['prohibited'],
            'course_id' => ['prohibited'],
            'version' => ['required', 'string', 'size:64'],
            'answers' => ['present', 'array', 'list'],
            'answers.*' => ['required', 'array:question_id,option_id'],
            'answers.*.question_id' => ['required', 'integer', 'min:0', 'distinct'],
            'answers.*.option_id' => ['required', 'integer', 'min:0'],
        ]);
        $userId = $request->user()->id;

        return DB::transaction(function () use ($id, $lesson, $data, $userId) {
            // One course lock serializes completion transitions and prevents competing best-attempt inserts.
            $course = CourseQuizProgress::enrolledCourse($id, $userId, true);
            [$questions, $threshold, $version] = $this->quiz($course, $userId, $lesson, true);
            abort_unless(hash_equals($version, $data['version']), 409, 'Quiz content changed. Start a new attempt.');
            $selected = [];
            foreach ($data['answers'] as $answer) {
                $questionId = (int) $answer['question_id'];
                $optionId = (int) $answer['option_id'];
                if (! isset($questions[$questionId]['options'][$optionId])) {
                    throw ValidationException::withMessages(['answers' => 'Invalid question or answer option.']);
                }
                $selected[$questionId] = $optionId;
            }
            $before = CourseQuizProgress::forStudent($course, $userId)['progress']['completed'];
            $result = $this->grade($questions, $selected, $threshold);
            $best = $this->attemptQuery($course, $userId, $lesson)->first();
            $better = ! $best || $result['score'] > $best->score;
            if ($best && isset($best->answers['correct_count'], $best->answers['total_questions'])) {
                $better = $result['correct_count'] * $best->answers['total_questions']
                    > $best->answers['correct_count'] * $result['total_questions'];
            }
            if ($better) {
                $best ??= new QuizAttempt([
                    'user_id' => $userId,
                    'lesson_id' => $lesson,
                    'course_id' => $lesson === null ? $course->id : null,
                ]);
                $best->fill([
                    'score' => $result['score'],
                    'answers' => [
                        'version' => $version,
                        'selected' => $selected,
                        'correct_count' => $result['correct_count'],
                        'total_questions' => $result['total_questions'],
                    ],
                ])->save();
            }
            if ($lesson !== null && $best->score >= $threshold) {
                $course->lessons()->findOrFail($lesson)->completions()->firstOrCreate(['user_id' => $userId]);
            }
            $learning = CourseQuizProgress::forStudent($course, $userId);

            return $this->response([
                'result' => [...$result, 'best_score' => $best->score],
                'learning' => $learning,
                'became_complete' => ! $before && $learning['progress']['completed'],
            ]);
        }, 3);
    }

    public function best(Request $request, int $id, ?int $lesson = null): JsonResponse
    {
        $userId = $request->user()->id;
        $course = CourseQuizProgress::enrolledCourse($id, $userId);
        [$questions, $threshold, $version] = $this->quiz($course, $userId, $lesson);
        $attempt = $this->attemptQuery($course, $userId, $lesson)->firstOrFail();
        $saved = $attempt->answers;
        if (isset($saved['version'])) {
            abort_unless(hash_equals($version, $saved['version']), 409, 'Saved answers belong to an earlier quiz version.');
            $selected = $saved['selected'];
        } else {
            // Legacy attempts used question indexes and selected option indexes directly.
            $selected = $saved;
            foreach ($selected as $questionId => $optionId) {
                if ($optionId === null) continue;
                abort_unless(is_int($optionId) && isset($questions[$questionId]['options'][$optionId]), 409, 'Saved answer review is unavailable.');
            }
        }
        $result = $this->grade($questions, $selected, $threshold);
        abort_unless($result['score'] === $attempt->score, 409, 'Saved answer review is unavailable.');

        return $this->response(['result' => [...$result, 'best_score' => $attempt->score]]);
    }

    public function completeLesson(Request $request, int $id, int $lesson): JsonResponse
    {
        $userId = $request->user()->id;
        return DB::transaction(function () use ($id, $lesson, $userId) {
            $course = CourseQuizProgress::enrolledCourse($id, $userId, true);
            $item = $course->lessons()->lockForUpdate()->findOrFail($lesson);
            abort_if(! empty($item->quiz), 422, 'Pass the lesson quiz to complete this lesson.');
            $before = CourseQuizProgress::forStudent($course, $userId)['progress']['completed'];
            $item->completions()->firstOrCreate(['user_id' => $userId]);
            $learning = CourseQuizProgress::forStudent($course, $userId);
            return $this->response(['learning' => $learning, 'became_complete' => ! $before && $learning['progress']['completed']]);
        }, 3);
    }

    private function quiz(Course $course, int $userId, ?int $lesson, bool $lock = false): array
    {
        if ($lesson === null) {
            abort_if($course->final_quiz === null, 404, 'Final quiz unavailable.');
            abort_unless(CourseQuizProgress::hasFinalAssessment($course->final_quiz), 422, 'Quiz has no valid questions.');
            $state = CourseQuizProgress::forStudent($course, $userId);
            abort_unless($state['final_assessment']['unlocked'], 403, 'Complete all lessons to unlock the final quiz.');
            $questions = $course->final_quiz;
            $threshold = CourseQuizProgress::FINAL_PASS;
        } else {
            $query = $course->lessons();
            $item = ($lock ? $query->lockForUpdate() : $query)->findOrFail($lesson);
            abort_if($item->quiz === null, 404, 'Lesson quiz unavailable.');
            $questions = $item->quiz;
            $threshold = CourseQuizProgress::LESSON_PASS;
        }

        abort_unless(is_array($questions) && array_is_list($questions) && count($questions) > 0, 422, 'Quiz has no valid questions.');
        foreach ($questions as $question) {
            abort_unless(is_array($question) && is_string($question['question'] ?? null)
                && trim($question['question']) !== '' && is_array($question['options'] ?? null)
                && array_is_list($question['options']) && count($question['options']) >= 2
                && is_int($question['correct_index'] ?? null)
                && isset($question['options'][$question['correct_index']]), 422, 'Quiz has invalid questions.');
            foreach ($question['options'] as $option) {
                abort_unless(is_string($option) && trim($option) !== '', 422, 'Quiz has invalid answer options.');
            }
        }
        // A keyed content fingerprint avoids exposing answer hashes that can be guessed offline.
        $version = hash_hmac('sha256', json_encode([$course->id, $lesson, $userId, $questions], JSON_THROW_ON_ERROR), config('app.key'));
        return [$questions, $threshold, $version];
    }

    private function attemptQuery(Course $course, int $userId, ?int $lesson)
    {
        return QuizAttempt::where('user_id', $userId)
            ->where('lesson_id', $lesson)
            ->where('course_id', $lesson === null ? $course->id : null);
    }

    private function grade(array $questions, array $selected, int $threshold): array
    {
        $correct = 0;
        foreach ($questions as $index => $question) {
            if (($selected[$index] ?? null) === $question['correct_index']) {
                $correct++;
            }
        }
        $total = count($questions);
        $passed = $correct * 100 >= $threshold * $total;
        $review = [];
        foreach ($questions as $index => $question) {
            $answer = $selected[$index] ?? null;
            $row = [
                'id' => $index,
                'text' => $question['question'],
                'options' => $question['options'],
                'selected_id' => $answer,
                'status' => $answer === null ? 'unanswered' : ($answer === $question['correct_index'] ? 'correct' : 'incorrect'),
            ];
            if ($passed) {
                $row['correct_id'] = $question['correct_index'];
            }
            $review[] = $row;
        }

        return [
            'score' => intdiv($correct * 100, $total),
            'passed' => $passed,
            'correct_count' => $correct,
            'incorrect_count' => $total - $correct,
            'total_questions' => $total,
            'passing_score' => $threshold,
            'review' => $review,
        ];
    }

    private function response(array $data): JsonResponse
    {
        return response()->json($data)->header('Cache-Control', 'private, no-store');
    }
}
