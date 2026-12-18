<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Notifications\Notification;
use Laravel\Sanctum\HasApiTokens;
use Throwable;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = ['name', 'email', 'password', 'role', 'avatar'];

    protected $hidden = ['password'];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
        ];
    }

    /**
     * Like notify(), but a failing channel (for example an unreachable mail server)
     * is reported and never breaks the request that triggered the notification.
     */
    public function notifySafely(Notification $notification): void
    {
        try {
            $this->notify($notification);
        } catch (Throwable $exception) {
            report($exception);
        }
    }

    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    public function isChef(): bool
    {
        return $this->role === 'chef';
    }

    public function isStudent(): bool
    {
        return $this->role === 'student';
    }

    public function chefProfile(): HasOne
    {
        return $this->hasOne(ChefProfile::class);
    }

    /** Courses created by this user (chef). */
    public function courses(): HasMany
    {
        return $this->hasMany(Course::class, 'chef_id');
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(Enrollment::class);
    }

    /** Courses this user (student) is enrolled in. */
    public function enrolledCourses(): BelongsToMany
    {
        return $this->belongsToMany(Course::class, 'enrollments');
    }

    public function lessonCompletions(): HasMany
    {
        return $this->hasMany(LessonCompletion::class);
    }

    public function quizAttempts(): HasMany
    {
        return $this->hasMany(QuizAttempt::class);
    }

    public function userBadges(): HasMany
    {
        return $this->hasMany(UserBadge::class);
    }

    public function badges(): BelongsToMany
    {
        return $this->belongsToMany(Badge::class, 'user_badges')->withPivot('created_at');
    }

    public function foodAnalyses(): HasMany
    {
        return $this->hasMany(FoodAnalysis::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }
}
