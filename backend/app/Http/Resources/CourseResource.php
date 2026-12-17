<?php

namespace App\Http\Resources;

use App\Services\FileUploader;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Course */
class CourseResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'image' => $this->image,
            'image_url' => FileUploader::url($this->image),
            'price' => (float) $this->price,
            'is_free' => (float) $this->price === 0.0,
            'is_published' => $this->is_published,
            'category_id' => $this->category_id,
            'created_at' => $this->created_at,

            // Only present when the controller loaded them: Course::with('chef', 'lessons')->withCount('lessons')
            'chef' => new UserResource($this->whenLoaded('chef')),
            'category' => $this->whenLoaded('category', fn () => [
                'id' => $this->category->id,
                'name' => $this->category->name,
            ]),
            'lessons' => LessonResource::collection($this->whenLoaded('lessons')),
            'lessons_count' => $this->whenCounted('lessons'),
            'enrollments_count' => $this->whenCounted('enrollments'),
        ];
    }
}
