<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Course;
use App\Models\User;
use App\Services\FileUploader;
use Illuminate\Database\Seeder;
use Illuminate\Http\File;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class ChefSeeder extends Seeder
{
    public function run(): void
    {
        $chefs = [
            [
                'name' => 'Chef Layla',
                'email' => 'layla@bechef.test',
                'avatar' => 'layla.jpg', // Anna Shvets, Pexels 5964621
                'specialty' => 'Desserts',
                'bio' => 'Pastry chef with 10 years of experience in classic and modern desserts.',
                'courses' => [
                    [
                        'title' => 'Classic French Desserts', 'category' => 'Desserts', 'price' => 29.99,
                        'videos' => [['lP3_KTuIlrU', 3064], ['fJZO_EA2cwU', 476], ['25NHHLXwGrU', 878]],
                    ],
                    [
                        'title' => 'Baking Basics', 'category' => 'Pastries', 'price' => 0,
                        'videos' => [['X3SqeWQC7uE', 685], ['Ln1BkIc0xsc', 282], ['yGb-hwg2OaU', 344, 'White Bread']],
                    ],
                ],
            ],
            [
                'name' => 'Chef Omar',
                'email' => 'omar@bechef.test',
                'avatar' => 'omar.jpg', // cottonbro studio, Pexels 7219631
                'specialty' => 'Middle Eastern cuisine',
                'bio' => 'Home-style Levantine cooking, from everyday meals to festive tables.',
                'courses' => [
                    [
                        'title' => 'Levantine Home Cooking', 'category' => 'Middle Eastern', 'price' => 39.99,
                        'videos' => [['mhmC0RJF3Co', 95], ['mUdAO_oOfVM', 306], ['JDtDh5PLSo4', 229, 'Mujadara']],
                    ],
                    [
                        'title' => 'Healthy Weeknight Dinners', 'category' => 'Healthy', 'price' => 19.99,
                        'videos' => [['_sVmBv8Pj4Q', 659], ['vmdITEguAnE', 861], ['f4nEgnszy0A', 395]],
                    ],
                ],
            ],
            [
                'name' => 'Chef Ahmad',
                'email' => 'Ahmad@bechef.test',
                'avatar' => 'Ahmad.jpg', // Ali Soheil, Pexels 40863548
                'specialty' => 'Middle Eastern cuisine',
                'bio' => 'Home-style Levantine cooking, from everyday meals to festive tables.',
                'courses' => [
                    [
                        'title' => 'Levantine Home Cooking', 'category' => 'Middle Eastern', 'price' => 32.99,
                        'videos' => [['ZyOXoafZYT0', 425], ['WZtO06akLmc', 212], ['R6e7HItOVNA', 327]],
                    ],
                    [
                        'title' => 'Healthy Weeknight Dinners', 'category' => 'Healthy', 'price' => 18.99,
                        'videos' => [['ep2RQ_zKnVM', 514], ['d-HlXNgOSkM', 852], ['h6EaCv-lLQY', 490]],
                    ],
                ],
            ],
        ];

        if (getenv('BECHEF_LESSON_VIDEOS_ONLY') === '1') {
            foreach ($chefs as $data) {
                $chef = User::query()->where('role', 'chef')->where('email', $data['email'])->first();
                foreach ($data['courses'] as $courseData) {
                    $courses = $chef?->courses()->where('title', $courseData['title'])->get();
                    if ($courses?->count() !== 1) {
                        $this->command?->warn("Skipped missing or ambiguous course: {$data['name']} / {$courseData['title']}");
                        continue;
                    }
                    $this->seedLessons($courses->first(), $courseData['videos'], true);
                }
            }

            $this->seedFoodAnalysisCourse();

            return;
        }

        if (getenv('BECHEF_CHEF_AVATARS_ONLY') === '1') {
            foreach ($chefs as $data) {
                $chef = User::query()->where('role', 'chef')->where('email', $data['email'])->first();
                if ($chef) {
                    $this->seedAvatar($chef, $data['avatar']);
                }
            }

            return;
        }

        $categories = Category::pluck('id', 'name');
        foreach ($chefs as $data) {
            $chef = User::updateOrCreate(
                ['email' => $data['email']],
                ['name' => $data['name'], 'password' => 'password', 'role' => 'chef'],
            );

            $this->seedAvatar($chef, $data['avatar']);

            $chef->chefProfile()->updateOrCreate([], [
                'specialty' => $data['specialty'],
                'bio' => $data['bio'],
                'certificate_file' => 'certificates/seed-certificate.pdf',
                'status' => 'approved',
                'reject_reason' => null,
            ]);

            foreach ($data['courses'] as $courseData) {
                $course = Course::updateOrCreate(
                    ['chef_id' => $chef->id, 'title' => $courseData['title']],
                    [
                        'category_id' => $categories[$courseData['category']],
                        'description' => "{$courseData['title']} by {$chef->name}. Step-by-step video lessons with recipes you can cook along with.",
                        'price' => $courseData['price'],
                        'is_published' => true,
                    ],
                );

                $this->seedLessons($course, $courseData['videos']);
                $this->seedRecipes($course);
            }
        }

        $this->seedFoodAnalysisCourse();
    }

    private function seedFoodAnalysisCourse(): void
    {
        $category = Category::query()->where('name', 'Healthy')->first();
        $chef = User::query()->where('role', 'chef')->where('email', 'omar@bechef.test')->first();

        if (! $category || ! $chef) {
            $this->command?->warn('Skipped Food Analysis Recipes: run CategorySeeder and ChefSeeder first.');

            return;
        }

        DB::transaction(function () use ($chef, $category) {
            $chef = User::query()->lockForUpdate()->findOrFail($chef->id);
            $course = $chef->courses()->firstOrCreate(['title' => 'Food Analysis Recipes'], [
                'category_id' => $category->id,
                'description' => 'A free collection of cooking tutorials for dishes you can try with the BeChef food analyzer.',
                'price' => 0,
                'is_published' => true,
            ]);
            $course = Course::query()->lockForUpdate()->findOrFail($course->id);

            $videos = [
                ['Zm_5BALpZEE', 141, 'Spaghetti with Tomato Sauce'],
                ['8_ylS0Ped98', 103, 'Grilled Chicken Rice Bowl'],
                ['PYwzW6CCxJU', 285, 'Blueberry Pancakes'],
            ];
            $sortOrder = (int) $course->lessons()->max('sort_order');

            foreach ($videos as [$videoId, $duration, $title]) {
                $url = 'https://www.youtube.com/watch?v='.$videoId;
                $exists = $course->lessons()->where(fn ($lesson) => $lesson
                    ->where('youtube_url', $url)->orWhere('title', $title))->exists();

                if (! $exists) {
                    $course->lessons()->create([
                        'title' => $title,
                        'youtube_url' => $url,
                        'duration_seconds' => $duration,
                        'sort_order' => ++$sortOrder,
                    ]);
                    $this->command?->info("Added lesson: {$title}");
                }
            }
        });
    }

    private function seedAvatar(User $chef, string $filename): void
    {
        $folder = 'avatars/seed';
        $path = $folder.'/'.$filename;
        if ($chef->avatar && $chef->avatar !== $path) {
            return;
        }

        $disk = Storage::disk(FileUploader::DISK);
        if (! $disk->exists($path)) {
            $source = __DIR__.'/assets/chefs/'.$filename;
            if (! is_readable($source) || ! $disk->putFileAs($folder, new File($source), $filename)) {
                throw new RuntimeException("Unable to copy the chef seed portrait: {$filename}");
            }
        }

        // Guard against overwriting a concurrent upload and update only the avatar column.
        User::query()->whereKey($chef->id)->where(function ($query) {
            $query->whereNull('avatar')->orWhere('avatar', '');
        })->toBase()->update(['avatar' => $path]);
    }

    private function seedLessons(Course $course, array $videos, bool $updateOnly = false): void
    {
        $lessons = [
            ['title' => 'Introduction and tools', 'seconds' => 420],
            ['title' => 'Preparing the ingredients', 'seconds' => 780],
            ['title' => 'Cooking step by step', 'seconds' => 1260],
        ];

        DB::transaction(function () use ($course, $videos, $updateOnly, $lessons) {
            // The chef lesson editor also locks the parent course before editing.
            $course = Course::query()->lockForUpdate()->findOrFail($course->id);

            foreach ($lessons as $i => $lesson) {
                [$videoId, $duration] = $videos[$i];
                $title = $videos[$i][2] ?? $lesson['title'];
                $url = 'https://www.youtube.com/watch?v='.$videoId;
                $matches = $course->lessons()->whereIn('title', [$lesson['title'], $title])->get();

                if ($matches->isEmpty() && ! $updateOnly) {
                    $course->lessons()->create([
                        'title' => $title,
                        'youtube_url' => $url,
                        'duration_seconds' => $duration,
                        'sort_order' => $i + 1,
                        'quiz' => $this->sampleQuiz($lesson['title']),
                    ]);
                    continue;
                }

                if ($matches->count() !== 1) {
                    $this->command?->warn("Skipped missing or ambiguous lesson: {$course->title} / {$lesson['title']}");
                    continue;
                }

                $existing = $matches->first();
                if ($existing->youtube_url === $url && $existing->duration_seconds === $duration) {
                    if ($existing->title !== $title
                        && $existing->sort_order === $i + 1
                        && $existing->quiz == $this->sampleQuiz($lesson['title'])) {
                        $existing->update(['title' => $title]);
                        $this->command?->info("Updated lesson title #{$existing->id}: {$title}");
                    }

                    continue;
                }

                // Only replace the complete, unchanged legacy seed fingerprint.
                if ($existing->youtube_url !== 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
                    || $existing->duration_seconds !== $lesson['seconds']
                    || $existing->sort_order !== $i + 1
                    || $existing->quiz != $this->sampleQuiz($lesson['title'])
                    || ! $existing->created_at?->eq($existing->updated_at)) {
                    $this->command?->warn("Skipped changed lesson: {$course->title} / {$lesson['title']}");
                    continue;
                }

                $existing->update([
                    'title' => $title,
                    'youtube_url' => $url,
                    'duration_seconds' => $duration,
                ]);
                $this->command?->info("Updated lesson #{$existing->id}: {$course->title} / {$lesson['title']}");
            }
        });
    }

    private function seedRecipes(Course $course): void
    {
        // Placeholders are only for empty courses; never re-add them over real or demo recipes.
        if ($course->recipes()->exists()) {
            return;
        }

        $recipes = [
            [
                'title' => "{$course->title}: signature dish",
                'description' => 'The main recipe of the course.',
                'prep_time_minutes' => 45,
                'ingredients' => [
                    ['name' => 'Flour', 'quantity' => '250 g'],
                    ['name' => 'Butter', 'quantity' => '100 g'],
                    ['name' => 'Sugar', 'quantity' => '80 g'],
                    ['name' => 'Eggs', 'quantity' => '2'],
                ],
                'steps' => [
                    'Mix the dry ingredients.',
                    'Add the butter and eggs and combine.',
                    'Cook until golden.',
                ],
            ],
            [
                'title' => "{$course->title}: quick version",
                'description' => 'A faster version for busy days.',
                'prep_time_minutes' => 20,
                'ingredients' => [
                    ['name' => 'Olive oil', 'quantity' => '2 tbsp'],
                    ['name' => 'Salt', 'quantity' => '1 tsp'],
                    ['name' => 'Water', 'quantity' => '200 ml'],
                ],
                'steps' => [
                    'Combine everything in a bowl.',
                    'Rest for 10 minutes.',
                    'Serve warm.',
                ],
            ],
        ];

        foreach ($recipes as $recipe) {
            $course->recipes()->updateOrCreate(['title' => $recipe['title']], $recipe);
        }
    }

    /** 3 multiple-choice questions, same shape the AI will produce in Phase 2. */
    private function sampleQuiz(string $lessonTitle): array
    {
        return [
            [
                'question' => "What is the main topic of \"{$lessonTitle}\"?",
                'options' => ['Cooking technique', 'Table setting', 'Shopping', 'Cleaning'],
                'correct_index' => 0,
            ],
            [
                'question' => 'Which step comes first in any recipe?',
                'options' => ['Serving', 'Preparing ingredients', 'Washing dishes', 'Tasting'],
                'correct_index' => 1,
            ],
            [
                'question' => 'Why do we read the whole recipe before starting?',
                'options' => ['To avoid surprises', 'To save gas', 'It is required by law', 'No reason'],
                'correct_index' => 0,
            ],
        ];
    }
}
