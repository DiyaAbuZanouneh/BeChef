<?php

namespace Database\Seeders;

use App\Models\Badge;
use App\Models\Category;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\User;
use App\Models\UserBadge;
use App\Notifications\BadgeEarned;
use App\Notifications\ChefApplicationApproved;
use App\Notifications\ChefApplicationRejected;
use App\Notifications\CourseEnrolled;
use App\Notifications\NewChefApplication;
use App\Notifications\NewContactMessage;
use App\Notifications\NewCourseReview;
use App\Notifications\NewStudentEnrolled;
use App\Services\FileUploader;
use App\Services\LearningProgress;
use Carbon\CarbonInterface;
use Dompdf\Dompdf;
use Illuminate\Database\Seeder;
use Illuminate\Http\File;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Ramsey\Uuid\Uuid;
use RuntimeException;

/**
 * Presentation data for every screen. Run with:
 *
 *   php artisan db:seed --class=DemoSeeder
 *
 * Safe to re-run: rows are matched on natural keys and only missing ones are added.
 * All demo accounts use the password "password".
 *
 * Paid demo enrollments have an amount but no Stripe session, and no checkout_sessions
 * rows are created, so Stripe reconciliation is never involved. Notifications are written
 * straight to the database, so no email is sent.
 */
class DemoSeeder extends Seeder
{
    /** email => [name, days since the account was created] */
    private const STUDENTS = [
        'student@bechef.test' => ['Sara Haddad', 165],
        'newstudent@bechef.test' => ['Karim Nasser', 1],
        'lina@bechef.test' => ['Lina Khoury', 170],
        'yazan@bechef.test' => ['Yazan Masri', 150],
        'noor@bechef.test' => ['Noor Saleh', 138],
        'hala@bechef.test' => ['Hala Odeh', 121],
        'tariq@bechef.test' => ['Tariq Amer', 104],
        'rana@bechef.test' => ['Rana Jaber', 92],
        'sami@bechef.test' => ['Sami Darwish', 74],
        'dana@bechef.test' => ['Dana Qasem', 61],
        'fadi@bechef.test' => ['Fadi Hamdan', 45],
        'maya@bechef.test' => ['Maya Issa', 33],
        'omar.s@bechef.test' => ['Omar Shami', 19],
        'jana@bechef.test' => ['Jana Barakat', 8],
    ];

    private const REVIEWS = [
        [5, 'Clear steps and the results were amazing. My family asked for it again!'],
        [5, 'The chef explains every detail without rushing. Highly recommended.'],
        [4, 'Great content. I would love a few more recipes.'],
        [5, 'I finally understand the technique. Worth every minute.'],
        [4, 'شرح مرتب وواضح، وطلعت الوصفة من أول مرة.'],
        [3, 'Good course, but some steps felt a bit fast for a beginner.'],
        [5, 'من أحلى الكورسات اللي أخدتها، الشيف بيشرح براحة.'],
        [4, 'Practical and easy to follow on a busy weeknight.'],
    ];

    /** @var array<string, User> */
    private array $students = [];

    public function run(): void
    {
        if (app()->environment('production')) {
            throw new RuntimeException('DemoSeeder creates accounts with a known password and must not run in production.');
        }

        $this->call(DatabaseSeeder::class);

        $admin = User::where('email', 'admin@bechef.test')->firstOrFail();

        $this->seedStudents();
        $this->seedCertificate('certificates/seed-certificate.pdf', 'Demo chef');
        $this->seedExtraChefs($admin);
        $this->seedExtraCourses();
        $courses = $this->courses();
        $this->decorateChefs();
        $this->decorateCourses($courses);
        $this->seedRecipes($courses);
        $this->seedQuizzes($courses);
        $this->seedLearning($courses);
        $this->seedBadges();
        $this->seedFoodAnalyses();
        $this->seedContactMessages($admin);

        $this->command?->info('Demo data ready. Password for every demo account: "password".');
        $this->command?->table(['Role', 'Email'], [
            ['admin (sign in at /admin/login)', 'admin@bechef.test'],
            ['chef', 'layla@bechef.test, omar@bechef.test, ahmad@bechef.test, marco@bechef.test'],
            ['student with history', 'student@bechef.test'],
            ['student with no courses (checkout demo)', 'newstudent@bechef.test'],
            ['pending chef applicants', 'huda@bechef.test, bassam@bechef.test'],
            ['rejected chef applicant', 'ziad@bechef.test'],
        ]);
    }

    private function user(string $email, string $name, string $role, int $daysAgo): User
    {
        $user = User::firstOrNew(['email' => $email]);
        if (! $user->exists) {
            $user->fill(['name' => $name, 'password' => 'password', 'role' => $role]);
            $user->timestamps = false;
            $user->forceFill(['created_at' => now()->subDays($daysAgo), 'updated_at' => now()->subDays($daysAgo)])->save();
            $user->timestamps = true;
        }

        return $user;
    }

    private function seedStudents(): void
    {
        foreach (self::STUDENTS as $email => [$name, $daysAgo]) {
            $this->students[$email] = $this->user($email, $name, 'student', $daysAgo);
        }
    }

    private function seedCertificate(string $path, string $name): void
    {
        $disk = Storage::disk(FileUploader::DISK);
        if ($disk->exists($path)) {
            return;
        }

        $pdf = new Dompdf;
        $pdf->setPaper('a4', 'landscape');
        $pdf->loadHtml('<div style="text-align:center;margin-top:120px;font-family:DejaVu Sans">'
            .'<h1>SAMPLE CERTIFICATE</h1><p>Placeholder document for the BeChef demo. Not a real qualification.</p>'
            .'<h2>'.e($name).'</h2></div>');
        $pdf->render();
        $disk->put($path, $pdf->output());
    }

    /** One extra approved chef, two pending applications and one rejected one. */
    private function seedExtraChefs(User $admin): void
    {
        $applicants = [
            ['marco@bechef.test', 'Chef Marco', 'chef', 'approved', 'Italian cuisine', 'Trained in family trattorias. Fresh pasta, pizza and slow-cooked classics.', null, 190],
            ['huda@bechef.test', 'Huda Mansour', 'student', 'pending', 'Arabic sweets', 'I have been making knafeh and maamoul for my neighbourhood for six years.', null, 6],
            ['bassam@bechef.test', 'Bassam Rahal', 'student', 'pending', 'Grilling and BBQ', 'Line cook for four years, now ready to teach charcoal grilling.', null, 2],
            ['ziad@bechef.test', 'Ziad Karam', 'student', 'rejected', 'Street food', 'Food truck owner who wants to share quick recipes.', 'The certificate is not readable. Please upload a clearer copy.', 24],
        ];

        foreach ($applicants as [$email, $name, $role, $status, $specialty, $bio, $reason, $daysAgo]) {
            $user = $this->user($email, $name, $role, $daysAgo);
            $certificate = 'certificates/seed/'.strtok($email, '@').'.pdf';
            $this->seedCertificate($certificate, $name);
            $profile = $user->chefProfile()->firstOrCreate([], [
                'specialty' => $specialty, 'bio' => $bio, 'certificate_file' => $certificate,
                'status' => $status, 'reject_reason' => $reason,
            ]);
            $at = now()->subDays($daysAgo);
            if ($profile->wasRecentlyCreated) {
                DB::table('chef_profiles')->where('id', $profile->id)->update(['created_at' => $at, 'updated_at' => $at]);
            }

            match ($status) {
                'pending' => $this->notify($admin, new NewChefApplication($name), $at),
                'rejected' => $this->notify($user, new ChefApplicationRejected($reason), $at->copy()->addDay()),
                default => $this->notify($user, new ChefApplicationApproved, $at->copy()->addDay()),
            };
        }
    }

    private function seedExtraCourses(): void
    {
        $extra = [
            'marco@bechef.test' => [
                ['Fresh Pasta & Pizza Night', 'Italian', 34.99, true, [
                    ['Fresh pasta dough from scratch', '2TwfHlYGrsY', 777],
                    ['Perfect pizza with Gennaro', '1-SJGQ2HLp8', 395],
                    ['Margherita at home', 'vcfNpDtVqOw', 100],
                ]],
                ['Italian Classics: Risotto & Tiramisu', 'Italian', 24.99, true, [
                    ['Risotto fundamentals', 'NKtR3KpS83w', 202],
                    ['Creamy mushroom risotto', '8ak3lUxy_yU', 1018],
                    ['Classic tiramisu', 'HykFyrhuyMk', 557],
                ]],
            ],
            // A draft, so the chef and admin screens show an unpublished course.
            'layla@bechef.test' => [
                ['Seasonal Fruit Tarts', 'Pastries', 27.50, false, [
                    ['Sweet tart pastry', 'X3SqeWQC7uE', 685],
                ]],
            ],
        ];

        foreach ($extra as $email => $courses) {
            $chef = User::where('email', $email)->firstOrFail();
            foreach ($courses as [$title, $category, $price, $published, $lessons]) {
                $course = Course::firstOrCreate(['chef_id' => $chef->id, 'title' => $title], [
                    'category_id' => Category::where('name', $category)->value('id'),
                    'price' => $price,
                    'is_published' => $published,
                ]);
                foreach ($lessons as $i => [$lesson, $video, $seconds]) {
                    $course->lessons()->firstOrCreate(['title' => $lesson], [
                        'youtube_url' => 'https://www.youtube.com/watch?v='.$video,
                        'duration_seconds' => $seconds,
                        'sort_order' => $i + 1,
                    ]);
                }
            }
        }
    }

    /** @return array<string, Course> */
    private function courses(): array
    {
        $keys = [
            'french' => ['layla', 'Classic French Desserts'],
            'baking' => ['layla', 'Baking Basics'],
            'tarts' => ['layla', 'Seasonal Fruit Tarts'],
            'levant' => ['omar', 'Levantine Home Cooking'],
            'healthy' => ['omar', 'Healthy Weeknight Dinners'],
            'analyzer' => ['omar', 'Food Analysis Recipes'],
            'table' => ['Ahmad', 'Levantine Home Cooking'],
            'light' => ['Ahmad', 'Healthy Weeknight Dinners'],
            'pasta' => ['marco', 'Fresh Pasta & Pizza Night'],
            'classics' => ['marco', 'Italian Classics: Risotto & Tiramisu'],
        ];

        return array_map(function (array $key) {
            [$chef, $title] = $key;

            return Course::where('title', $title)
                ->whereHas('chef', fn ($user) => $user->where('email', $chef.'@bechef.test'))
                ->firstOrFail();
        }, $keys);
    }

    private function image(string $folder, string $name): string
    {
        $path = "{$folder}/seed/{$name}.jpg";
        $disk = Storage::disk(FileUploader::DISK);
        if (! $disk->exists($path)) {
            $source = __DIR__."/assets/demo/{$name}.jpg";
            if (! is_readable($source) || ! $disk->putFileAs("{$folder}/seed", new File($source), "{$name}.jpg")) {
                throw new RuntimeException("Unable to copy the demo image: {$name}");
            }
        }

        return $path;
    }

    private function decorateChefs(): void
    {
        foreach (['layla' => 'plating', 'omar' => 'cooking', 'Ahmad' => 'preparation', 'marco' => 'pasta'] as $chef => $cover) {
            $id = User::where('email', $chef.'@bechef.test')->value('id');
            DB::table('chef_profiles')->where('user_id', $id)->whereNull('cover_image')
                ->update(['cover_image' => $this->image('covers', $cover)]);
            $since = now()->subDays(210);
            DB::table('chef_profiles')->where('user_id', $id)->where('created_at', '>', $since)->update(['created_at' => $since]);
            DB::table('users')->where('id', $id)->where('created_at', '>', $since)->update(['created_at' => $since]);
        }
    }

    private function decorateCourses(array $courses): void
    {
        $details = [
            'french' => ['tarts', 190, 'Crème brûlée, choux and tart shells: the French dessert techniques every home baker should know.'],
            'baking' => ['bread', 180, 'A free start to baking: doughs, proofing and a reliable white loaf.'],
            'tarts' => ['berry-pancakes', 5, 'Draft course: fruit tarts through the seasons.'],
            'levant' => ['mezze', 175, 'Mujadara, mezze and the home dishes of the Levant, explained step by step.'],
            'healthy' => ['grilled-chicken-bowl', 140, 'Balanced dinners you can put on the table in under an hour.'],
            'analyzer' => ['italian-tomato-pasta', 120, 'A free collection of cooking tutorials for dishes you can try with the BeChef food analyzer.'],
            'table' => ['cooking', 100, 'Generous Levantine dishes for family gatherings and festive tables.'],
            'light' => ['caprese', 75, 'Fresh, light plates that keep their flavour.'],
            'pasta' => ['pasta', 90, 'Make fresh pasta and a proper Margherita in your own kitchen.'],
            'classics' => ['preparation', 50, 'Creamy risotto and classic tiramisu, the Italian way.'],
        ];

        foreach ($details as $key => [$image, $daysAgo, $description]) {
            $course = $courses[$key];
            $values = ['description' => $description];
            if (! $course->image) {
                $values['image'] = $this->image('courses', $image);
            }
            if ($course->created_at->gt(now()->subDays($daysAgo))) {
                $values['created_at'] = now()->subDays($daysAgo);
            }
            DB::table('courses')->where('id', $course->id)->update($values);
            $courses[$key]->refresh();
        }
    }

    private function seedRecipes(array $courses): void
    {
        // title, image, minutes, "quantity|name; ...", "step; ..."
        $recipes = [
            'french' => [
                ['Vanilla Crème Brûlée', 'tarts', 60, '500 ml|Heavy cream; 5|Egg yolks; 90 g|Sugar; 1|Vanilla pod', 'Heat the cream with the vanilla; Whisk the yolks with sugar; Temper the yolks with the warm cream; Bake in a water bath at 150°C for 40 minutes; Chill, then caramelise the top'],
                ['Berry Cream Tartlets', 'tarts', 50, '200 g|Flour; 100 g|Butter; 250 ml|Pastry cream; 150 g|Mixed berries', 'Make the sweet pastry and chill it; Line the tins and blind bake; Fill with pastry cream; Arrange the berries and dust with sugar'],
            ],
            'baking' => [
                ['Everyday White Bread', 'bread', 180, '500 g|Bread flour; 320 ml|Warm water; 7 g|Instant yeast; 10 g|Salt', 'Mix into a rough dough; Knead for 10 minutes; Proof until doubled; Shape and proof again; Bake at 220°C for 30 minutes'],
                ['Fluffy Blueberry Pancakes', 'berry-pancakes', 25, '200 g|Flour; 1|Egg; 250 ml|Milk; 100 g|Blueberries', 'Whisk the dry ingredients; Add egg and milk without overmixing; Cook on a medium pan; Top with blueberries'],
            ],
            'levant' => [
                ['Mujadara with Crispy Onions', 'mezze', 55, '200 g|Brown lentils; 150 g|Rice; 3|Onions; 4 tbsp|Olive oil; 1 tsp|Cumin', 'Boil the lentils until just tender; Fry the onions until deep golden; Add rice, cumin and water to the lentils; Cover and simmer; Top with the crispy onions'],
                ['Classic Hummus', 'mezze', 20, '400 g|Cooked chickpeas; 80 g|Tahini; 2 tbsp|Lemon juice; 1|Garlic clove', 'Blend the chickpeas while warm; Add tahini, lemon and garlic; Loosen with cold water; Finish with olive oil'],
            ],
            'healthy' => [
                ['Grilled Chicken Rice Bowl', 'grilled-chicken-bowl', 35, '200 g|Chicken breast; 150 g|Cooked rice; 1|Cucumber; 1 tbsp|Olive oil', 'Marinate the chicken; Grill 6 minutes per side; Slice the vegetables; Assemble the bowl'],
                ['Tomato and Burrata Salad', 'caprese', 15, '3|Tomatoes; 1|Burrata; 2|Peaches; 2 tbsp|Olive oil', 'Slice the tomatoes and peaches; Arrange around the burrata; Season and add basil'],
            ],
            'analyzer' => [
                ['Spaghetti with Tomato Sauce', 'italian-tomato-pasta', 25, '200 g|Spaghetti; 400 g|Tomatoes; 2|Garlic cloves; 2 tbsp|Olive oil', 'Boil the pasta in salted water; Soften garlic in oil; Simmer the tomatoes; Toss the pasta in the sauce'],
            ],
            'table' => [
                ['Festive Mezze Table', 'mezze', 45, '200 g|Hummus; 1 bunch|Parsley; 100 g|Bulgur; 12|Stuffed vine leaves', 'Prepare the tabbouleh; Plate the hummus and labneh; Add pickles and olives; Serve with warm bread'],
                ['Olive Oil Flatbread', 'bread', 90, '400 g|Flour; 250 ml|Water; 2 tbsp|Olive oil; 1 tsp|Yeast', 'Mix and knead the dough; Rest for one hour; Roll thin rounds; Cook on a very hot surface'],
            ],
            'light' => [
                ['Peach Caprese', 'caprese', 15, '2|Peaches; 2|Tomatoes; 125 g|Mozzarella; 6|Basil leaves', 'Slice everything; Layer on a plate; Drizzle with olive oil'],
                ['Salmon Maki Rolls', 'sushi', 50, '200 g|Sushi rice; 150 g|Fresh salmon; 1|Avocado; 3|Nori sheets', 'Cook and season the rice; Spread it on the nori; Add salmon and avocado; Roll tightly and slice'],
            ],
            'pasta' => [
                ['Fresh Tagliatelle', 'pasta', 75, '300 g|00 flour; 3|Eggs; 1 tbsp|Olive oil; 30 g|Parmesan', 'Make a well and add the eggs; Knead until smooth; Rest for 30 minutes; Roll thin and cut; Cook for 3 minutes'],
                ['Pizza Margherita', 'italian-tomato-pasta', 120, '500 g|00 flour; 325 ml|Water; 200 g|Tomatoes; 150 g|Mozzarella', 'Mix the dough and let it rise; Stretch by hand; Add tomato and mozzarella; Bake as hot as your oven allows'],
            ],
            'classics' => [
                ['Mushroom Risotto', 'preparation', 40, '300 g|Arborio rice; 250 g|Mushrooms; 1 litre|Stock; 50 g|Parmesan', 'Brown the mushrooms; Toast the rice; Add hot stock a ladle at a time; Finish with butter and parmesan'],
                ['Classic Tiramisu', 'plating', 30, '250 g|Mascarpone; 3|Eggs; 200 g|Ladyfingers; 200 ml|Espresso', 'Whisk yolks with sugar and fold in mascarpone; Dip the ladyfingers in coffee; Layer and chill overnight; Dust with cocoa'],
            ],
        ];

        foreach ($recipes as $key => $items) {
            $course = $courses[$key];

            foreach ($items as $i => [$title, $image, $minutes, $ingredients, $steps]) {
                if ($course->recipes()->where('title', $title)->exists()) {
                    continue;
                }

                // Turn ChefSeeder's placeholder recipe into the real one, keeping its id.
                $suffix = $i === 0 ? ': signature dish' : ': quick version';
                $recipe = $course->recipes()->where('title', $course->title.$suffix)->first()
                    ?? $course->recipes()->make();

                $recipe->fill([
                    'title' => $title,
                    'description' => "From the {$course->title} course.",
                    'image' => $this->image('recipes', $image),
                    'prep_time_minutes' => $minutes,
                    'ingredients' => array_map(function (string $item) {
                        [$quantity, $name] = explode('|', trim($item), 2);

                        return ['name' => $name, 'quantity' => $quantity];
                    }, explode(';', $ingredients)),
                    'steps' => array_map('trim', explode(';', $steps)),
                ])->save();
            }
        }
    }

    private function question(string $question, array $options, int $correct): array
    {
        return ['question' => $question, 'options' => $options, 'correct_index' => $correct];
    }

    private function seedQuizzes(array $courses): void
    {
        $sets = [
            'tools' => [
                $this->question('What does "mise en place" mean?', ['Everything prepared and in place before cooking', 'Plating the dish', 'Cleaning after service', 'Cooking on high heat'], 0),
                $this->question('Which knife is the best all-rounder?', ['Bread knife', 'Chef\'s knife', 'Paring knife', 'Butter knife'], 1),
                $this->question('Why read the whole recipe first?', ['To cook faster than others', 'To use less gas', 'To avoid surprises halfway through', 'It is not needed'], 2),
            ],
            'prep' => [
                $this->question('What is the most accurate way to measure flour?', ['A heaped cup', 'A spoon', 'By eye', 'A kitchen scale'], 3),
                $this->question('Why cut ingredients to an even size?', ['So they cook evenly', 'To make them heavier', 'To add salt', 'For a longer shelf life'], 0),
                $this->question('How should raw chicken be handled?', ['On the salad board', 'On a separate board, then wash hands', 'Left out overnight', 'Rinsed over ready food'], 1),
            ],
            'cooking' => [
                $this->question('Why preheat a pan before searing?', ['To save oil', 'To cool the food', 'To get good browning', 'To shorten the knife work'], 2),
                $this->question('When should you taste and adjust seasoning?', ['Only at the table', 'Never', 'Only before heating', 'While cooking and before serving'], 3),
                $this->question('What does simmering look like?', ['Small gentle bubbles', 'A rolling boil', 'No movement at all', 'Heavy smoke'], 0),
            ],
        ];
        $titles = [
            'Introduction and tools' => 'tools', 'Preparing the ingredients' => 'prep', 'Cooking step by step' => 'cooking',
        ];
        $final = [
            ...array_map(fn (array $set) => $set[0], array_values($sets)),
            $this->question('What makes a dish taste balanced?', ['Only salt', 'Salt, acid, fat and heat working together', 'More sugar', 'Longer cooking'], 1),
        ];
        $demoIds = User::where('email', 'like', '%@bechef.test')->pluck('id');

        foreach ($courses as $key => $course) {
            // The analyzer course has no quizzes, which shows the "mark as complete" path.
            if ($key === 'analyzer') {
                continue;
            }

            foreach ($course->lessons()->get() as $i => $lesson) {
                $placeholder = str_starts_with($lesson->quiz[0]['question'] ?? '', 'What is the main topic of');
                // Never change a quiz that a real (non-demo) account has already answered.
                $answered = $lesson->quizAttempts()->whereNotIn('user_id', $demoIds)->exists();
                if (($lesson->quiz === null || $placeholder) && ! $answered) {
                    $set = $titles[$lesson->title] ?? array_keys($sets)[$i % 3];
                    $lesson->update(['quiz' => $sets[$set]]);
                }
            }

            // A new final quiz would turn a real student's completed course back into unfinished.
            $realStudents = $course->enrollments()->whereNotIn('user_id', $demoIds)->exists();
            if ($course->final_quiz === null && ! $realStudents) {
                $course->update(['final_quiz' => $final]);
            }
        }
    }

    /** Enrollments, lesson progress, quiz attempts, reviews and their notifications. */
    private function seedLearning(array $courses): void
    {
        // Per student: course => [days ago enrolled, lessons finished (99 = all + final)]
        $plan = [
            'student@bechef.test' => ['baking' => [150, 99], 'levant' => [96, 99], 'healthy' => [40, 2], 'pasta' => [12, 1], 'analyzer' => [3, 0]],
            'lina@bechef.test' => ['french' => [168, 99], 'baking' => [160, 99], 'levant' => [110, 99], 'classics' => [30, 99]],
            'yazan@bechef.test' => ['french' => [145, 99], 'healthy' => [120, 99], 'pasta' => [70, 99], 'table' => [18, 2]],
            'noor@bechef.test' => ['baking' => [130, 99], 'french' => [101, 99], 'light' => [55, 99], 'analyzer' => [9, 2]],
            'hala@bechef.test' => ['levant' => [118, 99], 'table' => [84, 99], 'french' => [20, 1]],
            'tariq@bechef.test' => ['pasta' => [86, 99], 'classics' => [44, 99], 'baking' => [6, 2]],
            'rana@bechef.test' => ['french' => [90, 99], 'healthy' => [66, 99], 'light' => [22, 1]],
            'sami@bechef.test' => ['levant' => [72, 99], 'pasta' => [35, 99], 'french' => [4, 0]],
            'dana@bechef.test' => ['baking' => [58, 99], 'table' => [41, 99], 'classics' => [11, 2]],
            'fadi@bechef.test' => ['french' => [43, 99], 'healthy' => [26, 2], 'levant' => [2, 1]],
            'maya@bechef.test' => ['baking' => [31, 99], 'pasta' => [16, 99], 'french' => [5, 2]],
            'omar.s@bechef.test' => ['baking' => [17, 2], 'light' => [13, 99], 'french' => [1, 0]],
            'jana@bechef.test' => ['baking' => [7, 2], 'analyzer' => [6, 99], 'levant' => [3, 1]],
        ];
        $reviewNumber = 0;

        foreach ($plan as $email => $enrolled) {
            $student = $this->students[$email];

            foreach ($enrolled as $key => [$daysAgo, $done]) {
                $course = $courses[$key]->refresh();
                $at = now()->subDays($daysAgo)->subHours(($student->id * 3 + $course->id) % 12 + 1);

                // Events are muted so notifications carry the same date as the enrollment.
                $enrollment = Enrollment::where('user_id', $student->id)->where('course_id', $course->id)->first();
                if (! $enrollment) {
                    DB::table('enrollments')->insert([
                        'user_id' => $student->id, 'course_id' => $course->id,
                        'amount_paid' => $course->price, 'created_at' => $at,
                    ]);
                    $this->notify($student, new CourseEnrolled($course->title, $course->id, (float) $course->price > 0), $at);
                    $this->notify($course->chef, new NewStudentEnrolled($student->name, $course->title), $at);
                }

                $lessons = $course->lessons()->get()->values();
                $span = max(1, (int) $at->diffInMinutes(now()));

                foreach ($lessons->take($done) as $i => $lesson) {
                    // Spread the work between the enrollment date and today.
                    $finished = $at->copy()->addMinutes(intdiv($span * ($i + 1), $lessons->count() + 2));
                    if ($lesson->quiz) {
                        $this->attempt($student, $course, $lesson, $finished, ($student->id + $i) % 3 === 0 ? 1 : 0);
                    }
                    DB::table('lesson_completions')->insertOrIgnore([
                        'user_id' => $student->id, 'lesson_id' => $lesson->id, 'created_at' => $finished,
                    ]);
                }

                if ($done < $lessons->count()) {
                    continue;
                }

                $completedAt = $at->copy()->addMinutes(intdiv($span * ($lessons->count() + 1), $lessons->count() + 2));
                if ($course->final_quiz) {
                    $this->attempt($student, $course, null, $completedAt, ($student->id + $course->id) % 2);
                }

                // The main demo student leaves one finished course unrated, to review live.
                if ($email === 'student@bechef.test' && $key === 'levant') {
                    continue;
                }

                [$rating, $comment] = self::REVIEWS[$reviewNumber++ % count(self::REVIEWS)];
                $inserted = DB::table('reviews')->insertOrIgnore([
                    'user_id' => $student->id, 'course_id' => $course->id, 'rating' => $rating,
                    'comment' => $comment, 'created_at' => $completedAt, 'updated_at' => $completedAt,
                ]);
                if ($inserted) {
                    $this->notify($course->chef, new NewCourseReview($student->name, $course->title, $course->id, $rating), $completedAt);
                }
            }
        }
    }

    /** Saves a passing best attempt in the same shape as StudentQuizController. */
    private function attempt(User $student, Course $course, ?Lesson $lesson, CarbonInterface $at, int $wrong): void
    {
        $target = $lesson ? ['lesson_id' => $lesson->id] : ['course_id' => $course->id];
        if ($student->quizAttempts()->where($target)->exists()) {
            return;
        }

        $questions = $lesson ? $lesson->fresh()->quiz : $course->fresh()->final_quiz;
        $total = count($questions);
        $selected = [];
        foreach ($questions as $i => $question) {
            $selected[$i] = $i < $wrong ? ($question['correct_index'] + 1) % count($question['options']) : $question['correct_index'];
        }

        DB::table('quiz_attempts')->insert($target + [
            'user_id' => $student->id,
            'score' => intdiv(($total - $wrong) * 100, $total),
            'answers' => json_encode([
                'version' => hash_hmac('sha256', json_encode([$course->id, $lesson?->id, $student->id, $questions], JSON_THROW_ON_ERROR), config('app.key')),
                'selected' => $selected,
                'correct_count' => $total - $wrong,
                'total_questions' => $total,
            ]),
            'created_at' => $at,
        ]);
    }

    private function seedBadges(): void
    {
        $icons = ['Beginner Cook' => '🍳', 'Kitchen Pro' => '👨‍🍳', 'First Hour' => '⏱️', 'Dedicated Learner' => '🏆'];
        foreach ($icons as $name => $icon) {
            Badge::where('name', $name)->whereNull('icon')->update(['icon' => $icon]);
        }

        $badges = Badge::all();
        $progress = app(LearningProgress::class);

        foreach ($this->students as $student) {
            $courses = $progress->forStudent($student);
            $current = [
                'lessons_count' => (int) $courses->sum('completed_lessons'),
                'watch_minutes' => intdiv((int) $courses->sum('watch_seconds'), 60),
            ];
            $at = $courses->max('last_activity_at') ?? now();

            foreach ($badges as $badge) {
                if ($current[$badge->type] < $badge->threshold
                    || UserBadge::where('user_id', $student->id)->where('badge_id', $badge->id)->exists()) {
                    continue;
                }
                DB::table('user_badges')->insert(['user_id' => $student->id, 'badge_id' => $badge->id, 'created_at' => $at]);
                $this->notify($student, new BadgeEarned($badge->name), $at);
            }
        }
    }

    /** Saved analyzer reports; the dish names match lessons so each shows a video. */
    private function seedFoodAnalyses(): void
    {
        $reports = [
            ['Spaghetti with Tomato Sauce', 21, [['Spaghetti', 90, 'g'], ['Tomato sauce', 120, 'g'], ['Olive oil', 1, 'tbsp'], ['Basil', 4, 'leaves']]],
            ['Grilled Chicken Rice Bowl', 9, [['Grilled chicken', 150, 'g'], ['Rice', 180, 'g'], ['Cucumber', 0.5, 'piece'], ['Carrot', 40, 'g']]],
            ['Blueberry Pancakes', 4, [['Pancakes', 3, 'pieces'], ['Blueberries', 60, 'g'], ['Maple syrup', 2, 'tbsp']]],
            ['Mujadara', 1, [['Lentils', 100, 'g'], ['Rice', 90, 'g'], ['Fried onion', 50, 'g']]],
        ];
        $student = $this->students['student@bechef.test'];

        foreach ($reports as [$dish, $daysAgo, $ingredients]) {
            DB::table('food_analyses')->insertOrIgnore([
                'user_id' => $student->id,
                'source_uuid' => Uuid::uuid5(Uuid::NAMESPACE_URL, "bechef-demo/{$student->id}/{$dish}")->toString(),
                'dish_name' => $dish,
                'ingredients' => json_encode(array_map(
                    fn (array $item) => ['name' => $item[0], 'estimated_quantity' => $item[1], 'unit' => $item[2]],
                    $ingredients,
                )),
                'steps' => '[]',
                'created_at' => now()->subDays($daysAgo),
            ]);
        }
    }

    private function seedContactMessages(User $admin): void
    {
        $messages = [
            ['Rami Aziz', 'rami@example.com', 'Gift a course', 'Can I buy a course as a gift for my sister?', false, 0],
            ['Mona Farah', 'mona@example.com', 'Certificate of completion', 'Do you give a certificate when I finish a course?', false, 1],
            ['Kareem Odeh', 'kareem@example.com', 'Payment question', 'Which cards do you accept for paid courses?', false, 3],
            ['Salma Nouri', 'salma@example.com', 'Becoming a chef', 'What documents do I need to apply as a chef?', true, 8],
            ['Jad Haddad', 'jad@example.com', 'Great platform', 'I just finished Baking Basics and my bread was perfect. Thank you!', true, 15],
            ['لمى العلي', 'lama@example.com', 'اقتراح', 'يا ريت تضيفوا كورس حلويات عربية.', true, 27],
        ];

        foreach ($messages as [$name, $email, $subject, $message, $read, $daysAgo]) {
            $at = now()->subDays($daysAgo)->subHours(2);
            $key = ['email' => $email, 'subject' => $subject];
            if (DB::table('contact_messages')->where($key)->exists()) {
                continue;
            }
            DB::table('contact_messages')->insert($key + [
                'name' => $name, 'message' => $message, 'is_read' => $read, 'created_at' => $at,
            ]);
            $this->notify($admin, new NewContactMessage($name, $subject), $at);
        }
    }

    /** Database channel only, with a stable id so re-runs never duplicate. Older ones are already read. */
    private function notify(User $user, Notification $notification, CarbonInterface $at): void
    {
        $data = $notification->toArray($user);

        DB::table('notifications')->insertOrIgnore([
            'id' => Uuid::uuid5(Uuid::NAMESPACE_URL, "bechef-demo/{$user->id}/{$data['key']}/{$data['body']}")->toString(),
            'type' => $notification::class,
            'notifiable_type' => $user->getMorphClass(),
            'notifiable_id' => $user->id,
            'data' => json_encode($data),
            'read_at' => $at->lt(now()->subDays(5)) ? $at : null,
            'created_at' => $at,
            'updated_at' => $at,
        ]);
    }
}
