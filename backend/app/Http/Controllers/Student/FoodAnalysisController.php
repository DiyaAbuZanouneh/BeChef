<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\AnalyzeFoodRequest;
use App\Services\OllamaFoodAnalyzer;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\JsonResponse;
use RuntimeException;

class FoodAnalysisController extends Controller
{
    public function __invoke(
        AnalyzeFoodRequest $request,
        OllamaFoodAnalyzer $analyzer
    ): JsonResponse {
        $imageContents = $request->file('image')->get();

        try {
            $analysis = $analyzer->analyze($imageContents);
        } catch (ConnectionException | RequestException | RuntimeException) {
            return response()->json([
                'message' => 'Food analysis is temporarily unavailable. Please try again.',
            ], 503);
        }

        return response()->json(['data' => $analysis]);
    }
}