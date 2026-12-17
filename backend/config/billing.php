<?php

$defaultCurrency = 'JOD';
$currency = strtoupper(trim((string) env('PAYMENT_CURRENCY', $defaultCurrency)));

return [
    'currency' => preg_match('/\A[A-Z]{3}\z/', $currency) ? $currency : $defaultCurrency,
];
