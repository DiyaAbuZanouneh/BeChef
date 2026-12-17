<?php

namespace App\Models;

use App\Services\FileUploader;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Category extends Model
{
    protected $fillable = ['name', 'image'];

    protected function imageUrl(): Attribute
    {
        return Attribute::get(fn () => FileUploader::url($this->image));
    }

    public function courses(): HasMany
    {
        return $this->hasMany(Course::class);
    }
}
