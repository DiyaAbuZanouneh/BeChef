<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;
use RuntimeException;

class OllamaFoodAnalyzer
{
    public function analyze(string $imageContents): array
    {
        $response = Http::baseUrl(config('services.ollama.base_url'))
            ->acceptJson()
            ->connectTimeout(5)
            ->timeout(120)
            ->post('/api/chat', [
                'model' => config('services.ollama.model'),
                'stream' => false,
                'format' => 'json',
                'options' => ['num_predict' => 250],
                'messages' => [
                    [
                        'role' => 'user',
                        'content' => <<<'PROMPT'
                            Analyze the food in the photo. Return JSON with is_food,
                            dish_name, and ingredients. List up to 5 likely ingredients.
                            For each ingredient, return name, estimated_quantity, and unit
                            for one serving. Use null for unknown quantities or units.
                            If the photo does not show recognizable food, return
                            is_food as false, dish_name as null, and ingredients as [].
                            PROMPT,
                        'images' => [base64_encode($imageContents)],
                    ],
                ],
            ])
            ->throw();

        $content = $response->json('message.content');
        $analysis = is_string($content) ? json_decode($content, true) : null;

        if (! is_array($analysis)) {
            throw new RuntimeException('Ollama returned invalid JSON.');
        }

        $validator = Validator::make($analysis, [
            'is_food' => ['required', 'boolean'],
            'dish_name' => ['present', 'required_if:is_food,true', 'nullable', 'string', 'max:150'],
            'ingredients' => ['present', 'array', 'max:5'],
            'ingredients.*' => ['array:name,estimated_quantity,unit'],
            'ingredients.*.name' => ['required', 'string', 'max:100'],
            'ingredients.*.estimated_quantity' => ['present', 'nullable', 'numeric', 'min:0'],
            'ingredients.*.unit' => ['present', 'nullable', 'string', 'max:40'],
        ]);

        if ($validator->fails()) {
            throw new RuntimeException('Ollama returned an unexpected analysis format.');
        }

        return $validator->validated();
    }
}