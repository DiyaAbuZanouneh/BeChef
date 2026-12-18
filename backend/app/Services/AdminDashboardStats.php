<?php

namespace App\Services;

use App\Models\ChefProfile;
use App\Models\ContactMessage;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Review;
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
            'revenue_currency' => config('billing.currency'),
            'total_enrollments' => (int) $enrollmentTotals->total,
            'pending_chef_requests' => ChefProfile::where('status', 'pending')->count(),
            'unread_contact_messages' => ContactMessage::where('is_read', false)->count(),
            'top_courses' => $this->topCourses(),
            'recent_enrollments' => $this->recentEnrollments(),
            'recent_reviews' => $this->recentReviews(),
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

    private function recentEnrollments(): array
    {
        return Enrollment::query()
            ->with(['user:id,name', 'course:id,title'])
            ->latest()
            ->orderByDesc('id')
            ->limit(5)
            ->get()
            ->map(fn (Enrollment $enrollment) => [
                'id' => $enrollment->id,
                'student_name' => $enrollment->user?->name,
                'course_title' => $enrollment->course?->title,
                'amount_paid' => $enrollment->amount_paid,
                'created_at' => $enrollment->created_at,
            ])
            ->all();
    }

    private function recentReviews(): array
    {
        return Review::query()
            ->with(['user:id,name', 'course:id,title'])
            ->latest()
            ->orderByDesc('id')
            ->limit(5)
            ->get()
            ->map(fn (Review $review) => [
                'id' => $review->id,
                'student_name' => $review->user?->name,
                'course_title' => $review->course?->title,
                'rating' => $review->rating,
                'comment' => $review->comment,
            ])
            ->all();
    }

    private function monthlyActivity(): array
    {
        $revenueByMonth = [];
        $newUsersByMonth = [];
        $enrollmentsByMonth = [];
        $month = now()->startOfMonth()->subMonths(5);

        for ($index = 0; $index < 6; $index++) {
            $nextMonth = $month->copy()->addMonth();
            $label = $month->format('Y-m');

            $enrollments = Enrollment::query()
                ->where('created_at', '>=', $month)
                ->where('created_at', '<', $nextMonth)
                ->selectRaw('COUNT(*) AS total, COALESCE(SUM(amount_paid), 0) AS revenue')
                ->toBase()
                ->first();

            $newUsers = User::query()
                ->where('created_at', '>=', $month)
                ->where('created_at', '<', $nextMonth)
                ->count();

            $revenueByMonth[] = ['month' => $label, 'revenue' => number_format($enrollments->revenue, 2, '.', '')];
            $newUsersByMonth[] = ['month' => $label, 'count' => $newUsers];
            $enrollmentsByMonth[] = ['month' => $label, 'count' => (int) $enrollments->total];
            $month = $nextMonth;
        }

        return [
            'revenue_by_month' => $revenueByMonth,
            'new_users_by_month' => $newUsersByMonth,
            'enrollments_by_month' => $enrollmentsByMonth,
        ];
    }
}
