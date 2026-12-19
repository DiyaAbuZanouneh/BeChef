<?php

namespace App\Services;

use App\Models\FoodAnalysis;
use ArPHP\I18N\Arabic;
use Dompdf\Dompdf;

class FoodAnalysisPdf
{
    private ?Arabic $arabic = null;

    public function render(FoodAnalysis $analysis, ?array $video, ?array $recipeReference = null): string
    {
        $ingredients = array_map(function ($ingredient): array {
            if (is_string($ingredient)) {
                return ['name' => $this->formatText($ingredient), 'quantity' => 'Unknown'];
            }

            $quantity = isset($ingredient['estimated_quantity'])
                ? trim($ingredient['estimated_quantity'].' '.($ingredient['unit'] ?? ''))
                : ($ingredient['quantity'] ?? 'Unknown');
            if (isset($ingredient['estimated_quantity'], $ingredient['basis'])) {
                $quantity .= ' (recipe estimate)';
            }

            return [
                'name' => $this->formatText($ingredient['name']),
                'quantity' => $this->formatText((string) $quantity),
            ];
        }, $analysis->ingredients);

        $document = new Dompdf(['isJavascriptEnabled' => false]);
        $document->setPaper('a4');
        $document->loadHtml(view('reports.food-analysis', [
            'dish' => $this->formatText($analysis->dish_name),
            'savedDate' => $analysis->created_at->format('M j, Y'),
            'ingredients' => $ingredients,
            'recipeIngredients' => collect($analysis->ingredients)->contains('basis', 'recipe_ingredient'),
            'recipeReference' => $recipeReference,
            'lessonTitle' => $video ? $this->formatText($video['title']) : null,
            'lessonUrl' => $video ? rtrim(config('app.frontend_url'), '/').$video['url'] : null,
            'canWatch' => $video['can_watch'] ?? false,
        ])->render(), 'UTF-8');
        $document->render();

        return $document->output();
    }

    private function formatText(string $text): string
    {
        return preg_match('/\p{Arabic}/u', $text) ? ($this->arabic ??= new Arabic)->utf8Glyphs($text) : $text;
    }
}
