<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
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
                'think' => false,
                'format' => $this->responseSchema(),
                'options' => ['temperature' => 0, 'num_predict' => 400],
                'messages' => [
                    [
                        'role' => 'user',
                        'content' => <<<'PROMPT'
                            Analyze the food in the photo. Give a short, specific dish name.
                            Include the main visible ingredients that identify the dish, such as the protein,
                            grain, main sauce, or fruit. Use "chicken rice bowl" instead of "bowl"
                            and "blueberry pancakes" instead of "breakfast" when those foods are visible.
                            Leave garnishes out of the name. List up to 5 likely ingredients.
                            For each ingredient, return name, estimated_quantity, and unit
                            for one serving. Use null for unknown quantities or units.
                            If the photo does not show recognizable food, return
                            is_food as false, dish_name as null, and ingredients as [].
                            PROMPT,
                        'images' => [base64_encode($imageContents)],
                    ],
                ],
            ]);

        if ($response->status() === 400 && $response->json('error') === 'Failed to load image or audio file') {
            throw ValidationException::withMessages([
                'image' => 'This image could not be read. Try another JPEG, PNG, or WebP image.',
            ]);
        }

        $response->throw();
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

    private function responseSchema(): array
    {
        return [
            'type' => 'object',
            'properties' => [
                'is_food' => ['type' => 'boolean'],
                'dish_name' => ['type' => ['string', 'null']],
                'ingredients' => [
                    'type' => 'array',
                    'maxItems' => 5,
                    'items' => [
                        'type' => 'object',
                        'properties' => [
                            'name' => ['type' => 'string'],
                            'estimated_quantity' => ['type' => ['number', 'null'], 'minimum' => 0],
                            'unit' => ['type' => ['string', 'null']],
                        ],
                        'required' => ['name', 'estimated_quantity', 'unit'],
                        'additionalProperties' => false,
                    ],
                ],
            ],
            'required' => ['is_food', 'dish_name', 'ingredients'],
            'additionalProperties' => false,
        ];
    }
}
