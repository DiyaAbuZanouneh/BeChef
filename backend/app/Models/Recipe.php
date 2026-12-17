<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Recipe extends Model
{
    protected $fillable = ['course_id', 'title', 'description', 'image', 'ingredients', 'steps', 'prep_time_minutes'];

    protected function casts(): array
    {
        return [
            'ingredients' => 'array',
            'steps' => 'array',
        ];
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }
}
