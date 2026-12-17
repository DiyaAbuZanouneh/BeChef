<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Services\FileUploader;
use Illuminate\Database\Seeder;
use Illuminate\Http\File;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class CategorySeeder extends Seeder
{
    public function run(): void
    {
        $images = [
            'Desserts' => 'desserts.jpg', // Yulia Oliinychenko, Pexels 19651178
            'Pastries' => 'pastries.jpg', // Amar Preciado, Pexels 14110992
            'Middle Eastern' => 'middle-eastern.jpg', // Ryan Carignan, Pexels 36219576
            'Italian' => 'italian.jpg', // Pratik Gupta, Pexels 8916081
            'Healthy' => 'healthy.jpg', // Valeria Boltneva, Pexels 29843060
        ];
        $disk = Storage::disk(FileUploader::DISK);

        foreach ($images as $name => $filename) {
            $category = Category::firstOrCreate(['name' => $name]);
            $path = 'categories/seed/'.$filename;

            if ($category->image && $category->image !== $path) {
                continue;
            }

            if (! $disk->exists($path)) {
                $source = __DIR__.'/assets/categories/'.$filename;
                if (! is_readable($source) || ! $disk->putFileAs('categories/seed', new File($source), $filename)) {
                    throw new RuntimeException("Unable to copy the category seed image: {$filename}");
                }
            }

            Category::query()->whereKey($category->id)->where(function ($query) {
                $query->whereNull('image')->orWhere('image', '');
            })->update(['image' => $path]);
        }
    }
}
