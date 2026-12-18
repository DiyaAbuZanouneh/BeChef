<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Services\FileUploader;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use RuntimeException;
use Throwable;

class CategoryController extends Controller
{
    private const IMAGE_RULES = ['file', 'image', 'mimes:jpg,jpeg,png,webp', 'extensions:jpg,jpeg,png,webp', 'max:5120'];

    public function __construct(private FileUploader $uploader) {}

    // Get all categories
   public function index(): JsonResponse
{
    $categories = Category::withCount('courses')
        ->latest()
        ->paginate(5);

    return response()->json([
        'categories' => $categories->getCollection()
            ->each->append('image_url'),
        'pagination' => [
            'current_page' => $categories->currentPage(),
            'last_page' => $categories->lastPage(),
            'per_page' => $categories->perPage(),
            'total' => $categories->total(),
        ],
    ]);
}

    // Get one category
    public function show(Category $category): JsonResponse
    {
        $category->loadCount('courses');

        return response()->json([
            'category' => $category->append('image_url'),
        ]);
    }

    // Create category
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:100',
                'unique:categories,name',
            ],
            'image' => ['required', ...self::IMAGE_RULES],
        ]);

        $path = $this->storeImage($validated['image']);
        try {
            $category = Category::create(['name' => $validated['name'], 'image' => $path]);
        } catch (Throwable $exception) {
            $this->uploader->delete($path);
            throw $exception;
        }

        return response()->json([
            'message' => 'Category created successfully.',
            'category' => $category->append('image_url'),
        ], 201);
    }

    // Update category
    public function update(Request $request, Category $category): JsonResponse
    {
        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:100',
                Rule::unique('categories', 'name')->ignore($category->id),
            ],
            'image' => ['sometimes', 'required', ...self::IMAGE_RULES],
        ]);

        if ($request->hasFile('image')) {
            $path = $this->storeImage($validated['image']);
            try {
                $oldPath = DB::transaction(function () use ($category, $validated, $path) {
                    $lockedCategory = Category::query()->lockForUpdate()->findOrFail($category->id);
                    $oldPath = $lockedCategory->image;
                    if (! $lockedCategory->update(['name' => $validated['name'], 'image' => $path])) {
                        throw new RuntimeException('Unable to save the replacement category image.');
                    }

                    return $oldPath;
                });
            } catch (Throwable $exception) {
                $this->uploader->delete($path);
                throw $exception;
            }
            $this->uploader->delete($oldPath);
        } else {
            $category->update(['name' => $validated['name']]);
        }

        return response()->json([
            'message' => 'Category updated successfully.',
            'category' => $category->refresh()->append('image_url'),
        ]);
    }

    // Delete category
    public function destroy(Category $category): JsonResponse
    {
        if ($category->courses()->exists()) {
            return response()->json([
                'message' => 'Cannot delete a category that has courses.',
            ], 422);
        }

        $category->delete();

        return response()->json([
            'message' => 'Category deleted successfully.',
        ]);
    }

    private function storeImage(UploadedFile $image): string
    {
        $path = $this->uploader->store($image, 'categories');
        if ($path === '') {
            throw new RuntimeException('Unable to store the category image.');
        }

        return $path;
    }
}
