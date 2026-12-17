<?php

namespace Tests\Unit;

use App\Models\Course;
use App\Models\User;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class CoursePolicyTest extends TestCase
{
    public static function ownershipCases(): array
    {
        return [
            'chef owns the course' => ['chef', 5, 5, true],
            'owner ID stored as text' => ['chef', 5, '5', true],
            'another chef' => ['chef', 8, 5, false],
            'student with matching ID' => ['student', 5, 5, false],
            'admin outside the chef area' => ['admin', 5, 5, false],
            'missing IDs' => ['chef', null, null, false],
        ];
    }

    #[DataProvider('ownershipCases')]
    public function test_course_permissions_depend_on_role_and_ownership(
        string $role,
        ?int $userId,
        int|string|null $chefId,
        bool $allowed
    ): void {
        $user = new User(['role' => $role]);
        $user->id = $userId;
        $course = new Course(['chef_id' => $chefId]);

        foreach (['view', 'update', 'delete', 'publish'] as $action) {
            $this->assertSame($allowed, $user->can($action, $course), $action);
        }
    }
}
