<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ChefProfile extends Model
{
    protected $fillable = ['user_id', 'specialty', 'bio', 'certificate_file', 'status', 'reject_reason'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
