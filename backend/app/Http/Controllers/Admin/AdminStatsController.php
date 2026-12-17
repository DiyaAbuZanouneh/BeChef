<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\AdminDashboardStats;
use Illuminate\Http\JsonResponse;

class AdminStatsController extends Controller
{
    public function show(AdminDashboardStats $stats): JsonResponse
    {
        return response()->json($stats->get());
    }
}
