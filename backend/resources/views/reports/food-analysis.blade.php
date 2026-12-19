<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>BeChef food analysis</title>
    <style>
        @page { margin: 48pt; }
        body { margin: 0; color: #0f172a; font: 11pt/1.5 'DejaVu Sans', sans-serif; }
        header { border-bottom: 2pt solid #ea580c; padding-bottom: 14pt; margin-bottom: 24pt; }
        .brand { color: #c2410c; font-size: 17pt; font-weight: bold; }
        .muted { color: #475569; font-size: 9pt; }
        h1 { font-size: 24pt; margin: 3pt 0 5pt; word-wrap: break-word; }
        h2 { font-size: 14pt; margin: 24pt 0 8pt; }
        p { margin: 0 0 8pt; }
        table { width: 100%; border-collapse: collapse; table-layout: fixed; }
        th, td { border-bottom: 1pt solid #e2e8f0; padding: 9pt; text-align: left; word-wrap: break-word; }
        th { background: #f1f5f9; font-size: 10pt; }
        th:last-child, td:last-child { width: 35%; }
        .note { margin-top: 10pt; }
        a { color: #c2410c; }
    </style>
</head>
<body>
    <header>
        <div class="brand">BeChef</div>
        <div class="muted">Food analysis report</div>
    </header>

    <h1>{{ $dish }}</h1>
    <p class="muted">Saved {{ $savedDate }}</p>

    <h2>Ingredients</h2>
    @if ($ingredients)
        <table>
            <thead><tr><th scope="col">Ingredient</th><th scope="col">Estimated quantity</th></tr></thead>
            <tbody>
                @foreach ($ingredients as $ingredient)
                    <tr><td>{{ $ingredient['name'] }}</td><td>{{ $ingredient['quantity'] }}</td></tr>
                @endforeach
            </tbody>
        </table>
        <p class="muted note">Ingredients and amounts are estimates for one serving.</p>
    @else
        <p class="muted">No ingredients could be identified.</p>
    @endif

    @if ($lessonUrl)
        <h2>BeChef lesson</h2>
        <p>{{ $lessonTitle }}</p>
        <a href="{{ $lessonUrl }}">{{ $canWatch ? 'Watch lesson on BeChef' : 'View course on BeChef' }}</a>
    @endif
</body>
</html>
