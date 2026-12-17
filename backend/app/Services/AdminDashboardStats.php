<?php

namespace App\Services;

use App\Models\ChefProfile;
use App\Models\ContactMessage;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\User;

class AdminDashboardStats
{
    public function get(): array
    {
        $usersByRole = User::query()
            ->selectRaw('role, COUNT(*) AS total')
            ->groupBy('role')
            ->pluck('total', 'role');

        $enrollmentTotals = Enrollment::query()
            ->selectRaw('COUNT(*) AS total, COALESCE(SUM(amount_paid), 0) AS revenue')
            ->toBase()
            ->first();

        return [
            'total_users' => (int) $usersByRole->sum(),
            'users_by_role' => [
                'admin' => (int) $usersByRole->get('admin', 0),
                'chef' => (int) $usersByRole->get('chef', 0),
                'student' => (int) $usersByRole->get('student', 0),
            ],
            'total_revenue' => number_format($enrollmentTotals->revenue, 2, '.', ''),
            'total_enrollments' => (int) $enrollmentTotals->total,
            'pending_chef_requests' => ChefProfile::where('status', 'pending')->count(),
            'unread_contact_messages' => ContactMessage::where('is_read', false)->count(),
            'top_courses' => $this->topCourses(),
            ...$this->monthlyActivity(),
        ];
    }

    private function topCourses(): array
    {
        return Course::query()
            ->select('id', 'title')
            ->has('enrollments')
            ->withCount('enrollments')
            ->orderByDesc('enrollments_count')
            ->orderBy('id')
            ->limit(5)
            ->get()
            ->map(fn (Course $course) => [
                'id' => $course->id,
                'title' => $course->title,
                'enrollments_count' => (int) $course->enrollments_count,
            ])
            ->all();
    }

    private function monthlyActivity(): array
    {
        $revenueByMonth = [];
        $newUsersByMonth = [];
        $month = now()->startOfMonth()->subMonths(5);

        for ($index = 0; $index < 6; $index++) {
            $nextMonth = $month->copy()->addMonth();
            $label = $month->format('Y-m');

            $revenue = Enrollment::query()
                ->where('created_at', '>=', $month)
                ->where('created_at', '<', $nextMonth)
                ->sum('amount_paid');

            $newUsers = User::query()
                ->where('created_at', '>=', $month)
                ->where('created_at', '<', $nextMonth)
                ->count();

            $revenueByMonth[] = ['month' => $label, 'revenue' => number_format($revenue, 2, '.', '')];
            $newUsersByMonth[] = ['month' => $label, 'count' => $newUsers];
            $month = $nextMonth;
        }

        return ['revenue_by_month' => $revenueByMonth, 'new_users_by_month' => $newUsersByMonth];
    }
}
