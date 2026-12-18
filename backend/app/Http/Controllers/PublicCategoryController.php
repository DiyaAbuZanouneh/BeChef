<?php

namespace App\Http\Controllers;

use App\Models\Category;
use Illuminate\Http\JsonResponse;

class PublicCategoryController extends Controller
{
    public function index(): JsonResponse
    {
        $categories = Category::query()->orderBy('name')->orderBy('id')
            ->get(['id', 'name', 'image'])
            ->map(fn (Category $category) => [
                'id' => $category->id,
                'name' => $category->name,
                'image_url' => $category->image_url,
            ]);

        return response()->json(['categories' => $categories]);
    }
}
