<?php

namespace App\Services;

use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class QuizQuestions
{
    public static function validate(mixed $quiz): array
    {
        $data = Validator::make(['quiz' => $quiz], [
            'quiz' => ['required', 'array', 'list', 'size:3'],
            'quiz.*' => ['required', 'array:question,options,correct_index'],
            'quiz.*.question' => ['required', 'string', 'max:500'],
            'quiz.*.options' => ['required', 'array', 'list', 'size:4'],
            'quiz.*.options.*' => ['required', 'string', 'max:250'],
            'quiz.*.correct_index' => ['required', 'integer', 'between:0,3'],
        ])->validate();

        $questions = [];
        foreach ($data['quiz'] as $index => $item) {
            $question = trim($item['question']);
            $options = array_map('trim', $item['options']);
            if ($question === '' || in_array('', $options, true)
                || count(array_unique(array_map('mb_strtolower', $options))) !== 4) {
                throw ValidationException::withMessages([
                    "quiz.$index.options" => 'Enter a question and four different, non-empty options.',
                ]);
            }
            $questions[] = ['question' => $question, 'options' => $options, 'correct_index' => (int) $item['correct_index']];
        }
        if (count(array_unique(array_map(fn ($item) => mb_strtolower($item['question']), $questions))) !== 3) {
            throw ValidationException::withMessages(['quiz' => 'Enter three different questions.']);
        }

        return $questions;
    }
}
