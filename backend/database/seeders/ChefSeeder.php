<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Course;
use App\Models\User;
use Illuminate\Database\Seeder;

class ChefSeeder extends Seeder
{
    public function run(): void
    {
        $categories = Category::pluck('id', 'name');

        $chefs = [
            [
                'name' => 'Chef Layla',
                'email' => 'layla@bechef.test',
                'specialty' => 'Desserts',
                'bio' => 'Pastry chef with 10 years of experience in classic and modern desserts.',
                'courses' => [
                    ['title' => 'Classic French Desserts', 'category' => 'Desserts', 'price' => 29.99],
                    ['title' => 'Baking Basics', 'category' => 'Pastries', 'price' => 0],
                ],
            ],
            [
                'name' => 'Chef Omar',
                'email' => 'omar@bechef.test',
                'specialty' => 'Middle Eastern cuisine',
                'bio' => 'Home-style Levantine cooking, from everyday meals to festive tables.',
                'courses' => [
                    ['title' => 'Levantine Home Cooking', 'category' => 'Middle Eastern', 'price' => 39.99],
                    ['title' => 'Healthy Weeknight Dinners', 'category' => 'Healthy', 'price' => 19.99],
                ],
            ],
        ];

        foreach ($chefs as $data) {
            $chef = User::updateOrCreate(
                ['email' => $data['email']],
                ['name' => $data['name'], 'password' => 'password', 'role' => 'chef'],
            );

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

                $this->seedLessons($course);
                $this->seedRecipes($course);
            }
        }
    }

    private function seedLessons(Course $course): void
    {
        $lessons = [
            ['title' => 'Introduction and tools', 'seconds' => 420],
            ['title' => 'Preparing the ingredients', 'seconds' => 780],
            ['title' => 'Cooking step by step', 'seconds' => 1260],
        ];

        foreach ($lessons as $i => $lesson) {
            $course->lessons()->updateOrCreate(
                ['title' => $lesson['title']],
                [
                    'youtube_url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
                    'duration_seconds' => $lesson['seconds'],
                    'sort_order' => $i + 1,
                    'quiz' => $this->sampleQuiz($lesson['title']),
                ],
            );
        }
    }

    private function seedRecipes(Course $course): void
    {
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
