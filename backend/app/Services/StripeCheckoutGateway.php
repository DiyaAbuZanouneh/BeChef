<?php

namespace App\Services;

use Stripe\Checkout\Session;
use Stripe\Event;
use Stripe\StripeClient;
use Stripe\Webhook;

class StripeCheckoutGateway
{
    public static function acceptsTestKey(mixed $key): bool
    {
        return is_string($key) && preg_match('/\A(?:sk_test_|rkcs_test_)\S+\z/', $key) === 1;
    }

    private function client(): StripeClient
    {
        $key = config('services.stripe.secret');
        abort_unless(self::acceptsTestKey($key), 503, 'Stripe test checkout is unavailable.');

        return new StripeClient($key);
    }

    public function create(array $parameters, string $key): Session
    {
        return $this->client()->checkout->sessions->create($parameters, ['idempotency_key' => $key]);
    }

    public function retrieve(string $id): Session
    {
        return $this->client()->checkout->sessions->retrieve($id);
    }

    public function recover(int $checkoutId, int $created, int $expires): ?Session
    {
        $sessions = $this->client()->checkout->sessions->all([
            'created' => ['gte' => $created - 60, 'lte' => $expires], 'limit' => 100,
        ]);
        foreach ($sessions->autoPagingIterator() as $session) {
            if ((string) ($session->metadata->checkout_id ?? '') === (string) $checkoutId) {
                return $session;
            }
        }

        return null;
    }

    public function verifyEvent(string $payload, string $signature): Event
    {
        $secret = config('services.stripe.webhook_secret');
        abort_unless(is_string($secret) && str_starts_with($secret, 'whsec_'), 503, 'Webhook unavailable.');

        return Webhook::constructEvent($payload, $signature, $secret);
    }
}
