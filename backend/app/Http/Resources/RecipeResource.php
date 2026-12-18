<?php

namespace App\Http\Resources;

use App\Services\FileUploader;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Recipe */
class RecipeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'course_id' => $this->course_id,
            'title' => $this->title,
            'description' => $this->description,
            'image_url' => FileUploader::url($this->image),
            'ingredients' => $this->ingredients,
            'steps' => $this->steps,
            'prep_time_minutes' => $this->prep_time_minutes,
        ];
    }
}
