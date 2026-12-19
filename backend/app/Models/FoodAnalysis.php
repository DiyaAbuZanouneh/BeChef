<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FoodAnalysis extends Model
{
    // The table only has created_at.
    const UPDATED_AT = null;

    protected $fillable = ['user_id', 'source_uuid', 'dish_name', 'ingredients', 'prep_time_minutes', 'steps'];

    protected function casts(): array
    {
        return [
            'ingredients' => 'array',
            'steps' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
