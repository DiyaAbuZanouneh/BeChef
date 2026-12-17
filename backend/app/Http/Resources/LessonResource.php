<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * SECURITY: the quiz is never returned here, because it contains correct_index.
 * Students get quiz questions from their own quiz endpoint (without correct_index).
 * youtube_url is only for the chef and for enrolled students: the public course page
 * must use a lesson list WITHOUT video URLs (Phase 3, Course browsing).
 *
 * @mixin \App\Models\Lesson
 */
class LessonResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'course_id' => $this->course_id,
            'title' => $this->title,
            'youtube_url' => $this->youtube_url,
            'duration_seconds' => $this->duration_seconds,
            'sort_order' => $this->sort_order,
            'has_quiz' => ! empty($this->quiz),
        ];
    }
}
