<?php

namespace App\Models;

use App\Notifications\BadgeEarned;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserBadge extends Model
{
    // The table only has created_at.
    const UPDATED_AT = null;

    protected $fillable = ['user_id', 'badge_id'];

    // Whenever a badge is awarded, wherever that happens, the user is told.
    protected static function booted(): void
    {
        static::created(function (UserBadge $userBadge) {
            $userBadge->user?->notify(new BadgeEarned($userBadge->badge->name));
        });
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function badge(): BelongsTo
    {
        return $this->belongsTo(Badge::class);
    }
}
