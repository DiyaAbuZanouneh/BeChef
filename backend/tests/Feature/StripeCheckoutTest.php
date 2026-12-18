<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\CheckoutSession;
use App\Models\User;
use App\Services\StripeCheckoutGateway;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use Stripe\ApiRequestor;
use Stripe\Checkout\Session;
use Stripe\Exception\ApiConnectionException;
use Stripe\Exception\InvalidRequestException;
use Stripe\Exception\UnknownApiErrorException;
use Stripe\HttpClient\ClientInterface;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Tests\TestCase;

class StripeCheckoutTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.stripe.secret' => 'sk_test_mock', 'services.stripe.currency' => 'usd',
            'services.stripe.webhook_secret' => 'whsec_mock', 'services.stripe.frontend_url' => 'http://localhost:5173']);
        Storage::fake('local');
    }

    private function course($price = 19.99, bool $published = true)
    {
        $chef = User::factory()->chef()->create();
        $chef->chefProfile()->create(['status' => 'approved', 'certificate_file' => 'private.pdf']);

        return $chef->courses()->create(['title' => 'Cooking', 'category_id' => Category::firstOrCreate(['name' => 'Cooking'])->id,
            'price' => $price, 'is_published' => $published]);
    }

    private function remote(CheckoutSession $attempt, array $changes = []): Session
    {
        return Session::constructFrom(array_replace([
            'id' => 'cs_test_'.$attempt->id, 'object' => 'checkout.session', 'livemode' => false, 'mode' => 'payment',
            'payment_status' => 'unpaid', 'status' => 'open', 'currency' => 'usd',
            'amount_total' => (int) str_replace('.', '', $attempt->amount), 'expires_at' => $attempt->expires_at->timestamp,
            'url' => 'https://checkout.stripe.com/c/pay/example',
            'metadata' => ['checkout_id' => (string) $attempt->id, 'user_id' => (string) $attempt->user_id, 'course_id' => (string) $attempt->course_id],
        ], $changes));
    }

    public static function checkoutKeys(): array
    {
        return [
            'standard test' => ['sk_test_mock', true],
            'unclaimed sandbox' => ['rkcs_test_mock', true],
            'live secret' => ['sk_live_mock', false],
            'live sandbox prefix' => ['rkcs_live_mock', false],
            'unsupported restricted key' => ['rk_test_mock', false],
            'publishable key' => ['pk_test_mock', false],
            'empty key' => ['', false],
            'missing key' => [null, false],
            'bare test prefix' => ['sk_test_', false],
            'bare sandbox prefix' => ['rkcs_test_', false],
        ];
    }

    #[DataProvider('checkoutKeys')]
    public function test_checkout_key_validation(?string $key, bool $accepted): void
    {
        config(['services.stripe.secret' => $key]);
        $student = User::factory()->student()->create();
        $course = $this->course();
        $this->actingAs($student, 'sanctum');

        $originalClient = ApiRequestor::httpClient();
        $httpClient = $this->createMock(ClientInterface::class);
        if ($accepted) {
            $httpClient->expects($this->once())->method('request')->willReturnCallback(function ($method, $url, $headers, $parameters) {
                $this->assertSame(['card'], $parameters['allowed_payment_method_types']);
                $this->assertArrayNotHasKey('payment_method_types', $parameters);
                $this->assertSame('false', $parameters['adaptive_pricing']['enabled']);
                $this->assertSame('usd', $parameters['line_items'][0]['price_data']['currency']);
                return [json_encode($this->remote(CheckoutSession::firstOrFail())->toArray()), 200, []];
            });
        } else {
            $httpClient->expects($this->never())->method('request');
        }
        ApiRequestor::setHttpClient($httpClient);

        try {
            $response = $this->postJson("/api/student/courses/{$course->id}/checkout");
            if ($accepted) {
                $response->assertOk()->assertJsonPath('checkout_url', 'https://checkout.stripe.com/c/pay/example');
                $this->assertDatabaseCount('checkout_sessions', 1);
            } else {
                $response->assertStatus(503);
                $this->assertDatabaseCount('checkout_sessions', 0);

                try {
                    app(StripeCheckoutGateway::class)->retrieve('cs_test_mock');
                    $this->fail('Unsupported keys must be rejected by the gateway.');
                } catch (HttpExceptionInterface $exception) {
                    $this->assertSame(503, $exception->getStatusCode());
                }
            }
        } finally {
            ApiRequestor::setHttpClient($originalClient);
        }
    }

    public function test_checkout_authorization_and_availability(): void
    {
        $course = $this->course();
        $url = "/api/student/courses/{$course->id}/checkout";
        $this->postJson($url)->assertUnauthorized();
        $this->actingAs(User::factory()->admin()->create(), 'sanctum')->postJson($url)->assertForbidden();
        $this->actingAs(User::factory()->chef()->create(), 'sanctum')->postJson($url)->assertForbidden();
        $student = User::factory()->student()->create();
        $this->actingAs($student, 'sanctum');
        $free = $this->course(0);
        $this->postJson("/api/student/courses/{$free->id}/checkout")->assertUnprocessable();
        $draft = $this->course(20, false);
        $this->postJson("/api/student/courses/{$draft->id}/checkout")->assertNotFound();
        $course->enrollments()->create(['user_id' => $student->id, 'amount_paid' => 19.99]);
        $this->postJson($url)->assertConflict();
        $this->assertDatabaseCount('checkout_sessions', 0);
    }

    public function test_recovery_reuse_snapshot_and_replacement_after_expiration(): void
    {
        $course = $this->course();
        $student = User::factory()->student()->create();
        $this->actingAs($student, 'sanctum');
        $gateway = $this->mock(StripeCheckoutGateway::class);
        $params = null;
        $gateway->shouldReceive('create')->once()->andReturnUsing(function ($input, $key) use (&$params) {
            $params = $input;
            $this->assertSame(1999, $input['line_items'][0]['price_data']['unit_amount']);
            $this->assertSame('usd', $input['line_items'][0]['price_data']['currency']);
            $this->assertSame(['card'], $input['allowed_payment_method_types']);
            $this->assertArrayNotHasKey('payment_method_types', $input);
            $this->assertFalse($input['adaptive_pricing']['enabled']);
            $this->assertStringContainsString('{CHECKOUT_SESSION_ID}', $input['success_url']);
            $this->assertStringEndsWith('?checkout=cancelled', $input['cancel_url']);
            $this->assertSame('bechef-checkout-'.CheckoutSession::first()->id, $key);
            throw new ApiConnectionException('uncertain');
        });
        $gateway->shouldReceive('recover')->once()->andReturn(null);
        $url = "/api/student/courses/{$course->id}/checkout";
        $this->postJson($url)->assertOk()->assertJsonPath('checkout.status', 'pending');
        $course->update(['price' => 25, 'title' => 'Changed']);
        $gateway->shouldReceive('create')->once()->andReturnUsing(function ($input, $key) use (&$params) {
            $this->assertSame($params, $input);
            return $this->remote(CheckoutSession::first());
        });
        $this->postJson($url)->assertOk()->assertJsonPath('checkout.amount', '19.99')->assertJsonPath('checkout_url', 'https://checkout.stripe.com/c/pay/example');
        $attempt = CheckoutSession::first();
        $gateway->shouldReceive('retrieve')->once()->with($attempt->stripe_session_id)->andReturn($this->remote($attempt));
        $this->postJson($url)->assertOk()->assertJsonPath('checkout.amount', '19.99');
        $this->assertDatabaseCount('checkout_sessions', 1);
        $course->update(['price' => 0]);
        $this->postJson("/api/student/courses/{$course->id}/enroll")->assertConflict();
        $this->assertDatabaseCount('enrollments', 0);
        $course->update(['price' => 25]);
        $gateway->shouldReceive('retrieve')->once()->with($attempt->stripe_session_id)->andReturn($this->remote($attempt, ['status' => 'expired']));
        $gateway->shouldReceive('create')->once()->andReturnUsing(function ($input) {
            $this->assertSame(2500, $input['line_items'][0]['price_data']['unit_amount']);
            return $this->remote(CheckoutSession::latest('id')->first());
        });
        $this->postJson($url)->assertOk()->assertJsonPath('checkout.amount', '25.00');
        $this->assertDatabaseCount('checkout_sessions', 2);
        $this->assertSame('expired', $attempt->fresh()->status);
    }

    public function test_definitively_rejected_legacy_attempt_is_replaced_without_changing_its_snapshot(): void
    {
        $course = $this->course(25);
        $student = User::factory()->student()->create();
        $this->actingAs($student, 'sanctum');
        $legacy = CheckoutSession::create(['user_id' => $student->id, 'course_id' => $course->id,
            'amount' => 19.99, 'currency' => 'usd', 'status' => 'pending', 'expires_at' => now()->addMinutes(30)]);
        $original = ['mode' => 'payment', 'payment_method_types' => ['card'], 'expires_at' => $legacy->expires_at->timestamp,
            'line_items' => [['quantity' => 1, 'price_data' => ['currency' => 'usd', 'unit_amount' => 1999, 'product_data' => ['name' => 'Original title']]]],
            'metadata' => ['checkout_id' => (string) $legacy->id, 'user_id' => (string) $student->id, 'course_id' => (string) $course->id]];
        $path = 'checkout-parameters/'.$legacy->id.'.enc';
        $snapshot = Crypt::encryptString(json_encode($original, JSON_THROW_ON_ERROR));
        Storage::disk('local')->put($path, $snapshot);

        $gateway = $this->mock(StripeCheckoutGateway::class);
        $gateway->shouldReceive('create')->once()->with($original, 'bechef-checkout-'.$legacy->id)
            ->andThrow(InvalidRequestException::factory('Unknown parameter', 400, null, null, null, 'parameter_unknown', 'payment_method_types'));
        $gateway->shouldReceive('recover')->once()->with($legacy->id, $legacy->created_at->timestamp, $legacy->expires_at->timestamp)->andReturn(null);
        $gateway->shouldReceive('create')->once()->andReturnUsing(function ($parameters, $key) use ($legacy) {
            $replacement = CheckoutSession::latest('id')->firstOrFail();
            $this->assertNotSame($legacy->id, $replacement->id);
            $this->assertSame('bechef-checkout-'.$replacement->id, $key);
            $this->assertSame(['card'], $parameters['allowed_payment_method_types']);
            $this->assertFalse($parameters['adaptive_pricing']['enabled']);
            $this->assertArrayNotHasKey('payment_method_types', $parameters);
            $this->assertSame(2500, $parameters['line_items'][0]['price_data']['unit_amount']);
            return $this->remote($replacement);
        });

        $this->postJson("/api/student/courses/{$course->id}/checkout")->assertOk()
            ->assertJsonPath('checkout.amount', '25.00')->assertJsonPath('checkout.status', 'pending')
            ->assertJsonPath('checkout_url', 'https://checkout.stripe.com/c/pay/example');
        $this->assertSame('failed', $legacy->fresh()->status);
        $this->assertNull($legacy->fresh()->stripe_session_id);
        $this->assertSame($snapshot, Storage::disk('local')->get($path));
        $this->assertDatabaseCount('checkout_sessions', 2);
        $this->assertDatabaseCount('enrollments', 0);
    }

    public function test_definitive_creation_failure_is_terminal_and_a_later_retry_gets_a_new_key(): void
    {
        $course = $this->course();
        $student = User::factory()->student()->create();
        $this->actingAs($student, 'sanctum');
        $gateway = $this->mock(StripeCheckoutGateway::class);
        $gateway->shouldReceive('create')->once()->andThrow(InvalidRequestException::factory('Rejected amount', 400, null, null, null, 'amount_too_small'));
        $gateway->shouldReceive('recover')->once()->andReturn(null);
        $url = "/api/student/courses/{$course->id}/checkout";

        $this->postJson($url)->assertOk()->assertJsonPath('checkout.status', 'failed')->assertJsonPath('checkout.payable', false);
        $failed = CheckoutSession::firstOrFail();
        $this->assertDatabaseCount('checkout_sessions', 1);
        $gateway->shouldReceive('create')->once()->andReturnUsing(function ($parameters, $key) use ($failed) {
            $replacement = CheckoutSession::latest('id')->firstOrFail();
            $this->assertNotSame($failed->id, $replacement->id);
            $this->assertSame('bechef-checkout-'.$replacement->id, $key);
            return $this->remote($replacement);
        });
        $this->postJson($url)->assertOk()->assertJsonPath('checkout_url', 'https://checkout.stripe.com/c/pay/example');
        $this->assertDatabaseCount('checkout_sessions', 2);
        $this->assertSame('failed', $failed->fresh()->status);
    }

    public function test_definitive_rejection_waits_for_a_successful_recovery_lookup(): void
    {
        $course = $this->course();
        $student = User::factory()->student()->create();
        $this->actingAs($student, 'sanctum');
        $gateway = $this->mock(StripeCheckoutGateway::class);
        $gateway->shouldReceive('create')->once()->andThrow(InvalidRequestException::factory('Invalid parameter', 400, null, null, null, 'parameter_unknown', 'allowed_payment_method_types'));
        $gateway->shouldReceive('recover')->once()->andThrow(new ApiConnectionException('Unavailable'));
        $this->postJson("/api/student/courses/{$course->id}/checkout")->assertOk()->assertJsonPath('checkout.status', 'pending');
        $gateway->shouldReceive('recover')->once()->andReturn(null);
        $this->getJson("/api/student/checkout/course-{$course->id}")->assertOk()->assertJsonPath('checkout.status', 'failed');
        $this->assertDatabaseCount('checkout_sessions', 1);
    }

    public function test_uncertain_server_and_idempotency_failures_do_not_allow_replacement(): void
    {
        $course = $this->course();
        $student = User::factory()->student()->create();
        $this->actingAs($student, 'sanctum');
        $gateway = $this->mock(StripeCheckoutGateway::class);
        $parameters = null;
        $gateway->shouldReceive('create')->once()->andReturnUsing(function ($input) use (&$parameters) {
            $parameters = $input;
            throw UnknownApiErrorException::factory('Server error', 500);
        });
        $gateway->shouldReceive('recover')->once()->andReturn(null);
        $url = "/api/student/courses/{$course->id}/checkout";
        $this->postJson($url)->assertOk()->assertJsonPath('checkout.status', 'pending');
        $attempt = CheckoutSession::firstOrFail();
        foreach ([InvalidRequestException::factory('Conflict', 409, null, null, null, 'idempotency_key_in_use'),
            InvalidRequestException::factory('Rejected after uncertain outcome', 400, null, null, null, 'parameter_unknown', 'allowed_payment_method_types')] as $error) {
            $gateway->shouldReceive('create')->once()->with($parameters, 'bechef-checkout-'.$attempt->id)->andThrow($error);
            $gateway->shouldReceive('recover')->once()->andReturn(null);
            $this->postJson($url)->assertOk()->assertJsonPath('checkout.status', 'pending')->assertJsonMissingPath('checkout_url');
        }
        $this->assertDatabaseCount('checkout_sessions', 1);
        $this->assertNull($attempt->fresh()->stripe_session_id);
    }

    public function test_null_code_deprecated_legacy_parameter_stops_replays_and_resolves_after_expiration(): void
    {
        $course = $this->course();
        $student = User::factory()->student()->create();
        $this->actingAs($student, 'sanctum');
        $attempt = CheckoutSession::create(['user_id' => $student->id, 'course_id' => $course->id,
            'amount' => 19.99, 'currency' => 'usd', 'status' => 'pending', 'expires_at' => now()->addMinute()]);
        $original = ['mode' => 'payment', 'payment_method_types' => ['card'], 'expires_at' => $attempt->expires_at->timestamp];
        $base = 'checkout-parameters/'.$attempt->id;
        $snapshot = Crypt::encryptString(json_encode($original, JSON_THROW_ON_ERROR));
        Storage::disk('local')->put($base.'.enc', $snapshot);
        Storage::disk('local')->put($base.'.outcome', 'uncertain');
        $gateway = $this->mock(StripeCheckoutGateway::class);
        $gateway->shouldReceive('create')->once()->with($original, 'bechef-checkout-'.$attempt->id)
            ->andThrow(InvalidRequestException::factory('The payment_method_types parameter is deprecated.', 400, null, null, null, null, 'payment_method_types'));
        $gateway->shouldReceive('recover')->once()->andReturn(null);
        $url = "/api/student/checkout/course-{$course->id}";
        $this->getJson($url)->assertOk()->assertJsonPath('checkout.status', 'pending');
        $this->assertSame('rejected_after_expiry', Storage::disk('local')->get($base.'.outcome'));
        $gateway->shouldReceive('recover')->once()->andReturn(null);
        $this->getJson($url)->assertOk()->assertJsonPath('checkout.status', 'pending');
        $this->travel(2)->minutes();
        $gateway->shouldReceive('recover')->once()->andThrow(new ApiConnectionException('Lookup unavailable'));
        $this->getJson($url)->assertOk()->assertJsonPath('checkout.status', 'pending');
        $gateway->shouldReceive('recover')->once()->andReturn(null);
        $this->getJson($url)->assertOk()->assertJsonPath('checkout.status', 'failed');
        $this->assertSame($snapshot, Storage::disk('local')->get($base.'.enc'));
        $this->assertDatabaseCount('checkout_sessions', 1);
        $this->assertDatabaseCount('enrollments', 0);
        $gateway->shouldReceive('create')->once()->andReturnUsing(function ($parameters, $idempotencyKey) use ($attempt) {
            $replacement = CheckoutSession::latest('id')->firstOrFail();
            $this->assertNotSame($attempt->id, $replacement->id);
            $this->assertSame('bechef-checkout-'.$replacement->id, $idempotencyKey);
            $this->assertSame(['card'], $parameters['allowed_payment_method_types']);
            return $this->remote($replacement);
        });
        $this->postJson("/api/student/courses/{$course->id}/checkout")->assertOk()->assertJsonPath('checkout_url', 'https://checkout.stripe.com/c/pay/example');
        $this->assertDatabaseCount('checkout_sessions', 2);
        $this->travelBack();
    }

    public function test_unidentified_null_code_rejection_remains_lookup_only_even_after_local_expiration(): void
    {
        $course = $this->course();
        $student = User::factory()->student()->create();
        $this->actingAs($student, 'sanctum');
        $gateway = $this->mock(StripeCheckoutGateway::class);
        $gateway->shouldReceive('create')->once()->andThrow(InvalidRequestException::factory('Unspecified error', 400));
        $gateway->shouldReceive('recover')->once()->andReturn(null);
        $url = "/api/student/courses/{$course->id}/checkout";
        $this->postJson($url)->assertOk()->assertJsonPath('checkout.status', 'pending');
        $attempt = CheckoutSession::firstOrFail();
        $this->assertSame('lookup_only', Storage::disk('local')->get('checkout-parameters/'.$attempt->id.'.outcome'));
        $this->travel(32)->minutes();
        $gateway->shouldReceive('recover')->once()->andReturn(null);
        $this->postJson($url)->assertOk()->assertJsonPath('checkout.status', 'pending')->assertJsonMissingPath('checkout_url');
        $this->assertDatabaseCount('checkout_sessions', 1);
        $this->assertDatabaseCount('enrollments', 0);
        $this->travelBack();
    }

    public function test_cancellation_status_and_retry_reuse_the_open_session_without_enrolling(): void
    {
        $course = $this->course();
        $student = User::factory()->student()->create();
        $this->actingAs($student, 'sanctum');
        $attempt = CheckoutSession::create(['user_id' => $student->id, 'course_id' => $course->id,
            'stripe_session_id' => 'cs_test_cancellation', 'amount' => 19.99, 'currency' => 'usd', 'status' => 'pending', 'expires_at' => now()->addMinutes(30)]);
        $gateway = $this->mock(StripeCheckoutGateway::class);
        $gateway->shouldNotReceive('create');
        $gateway->shouldReceive('retrieve')->twice()->with('cs_test_cancellation')->andReturn($this->remote($attempt, ['id' => 'cs_test_cancellation']));
        $this->getJson("/api/student/checkout/course-{$course->id}")->assertOk()
            ->assertJsonPath('checkout.payable', true)->assertJsonPath('checkout.status', 'pending')->assertJsonPath('checkout.enrolled', false);
        $this->postJson("/api/student/courses/{$course->id}/checkout")->assertOk()->assertJsonPath('checkout_url', 'https://checkout.stripe.com/c/pay/example');
        $this->assertDatabaseCount('checkout_sessions', 1);
        $this->assertDatabaseCount('enrollments', 0);
    }

    public function test_missing_snapshot_pending_attempt_can_be_recovered_but_not_recreated(): void
    {
        $course = $this->course();
        $student = User::factory()->student()->create();
        $this->actingAs($student, 'sanctum');
        $attempt = CheckoutSession::create(['user_id' => $student->id, 'course_id' => $course->id,
            'amount' => 19.99, 'currency' => 'usd', 'status' => 'pending', 'expires_at' => now()->addMinutes(30)]);
        $gateway = $this->mock(StripeCheckoutGateway::class);
        $gateway->shouldNotReceive('create');
        $gateway->shouldReceive('recover')->once()->andReturn(null);
        $url = "/api/student/courses/{$course->id}/checkout";
        $this->postJson($url)->assertOk()->assertJsonPath('checkout.status', 'pending')->assertJsonMissingPath('checkout_url');
        $gateway->shouldReceive('recover')->once()->andReturn($this->remote($attempt));
        $this->postJson($url)->assertOk()->assertJsonPath('checkout_url', 'https://checkout.stripe.com/c/pay/example');
        $this->assertSame('cs_test_'.$attempt->id, $attempt->fresh()->stripe_session_id);
        $this->assertDatabaseCount('checkout_sessions', 1);
    }

    public function test_reconciliation_lock_prevents_a_second_stripe_request(): void
    {
        $course = $this->course();
        $student = User::factory()->student()->create();
        $this->actingAs($student, 'sanctum');
        $attempt = CheckoutSession::create(['user_id' => $student->id, 'course_id' => $course->id,
            'amount' => 19.99, 'currency' => 'usd', 'status' => 'pending', 'expires_at' => now()->addMinutes(30)]);
        $disk = Storage::disk('local');
        $disk->makeDirectory('checkout-parameters');
        $lock = fopen($disk->path('checkout-parameters/'.$attempt->id.'.lock'), 'c');
        $this->assertTrue(flock($lock, LOCK_EX | LOCK_NB));
        $gateway = $this->mock(StripeCheckoutGateway::class);
        $gateway->shouldNotReceive('create');
        $gateway->shouldNotReceive('recover');
        try {
            $this->postJson("/api/student/courses/{$course->id}/checkout")->assertOk()
                ->assertJsonPath('checkout.status', 'pending')->assertJsonMissingPath('checkout_url');
            $this->assertDatabaseCount('checkout_sessions', 1);
        } finally {
            fclose($lock);
        }
    }

    public function test_stripe_error_logging_excludes_messages_and_sensitive_payloads(): void
    {
        $student = User::factory()->student()->create();
        $course = $this->course();
        $this->actingAs($student, 'sanctum');
        Log::spy();
        $gateway = $this->mock(StripeCheckoutGateway::class);
        $gateway->shouldReceive('create')->once()->andThrow(InvalidRequestException::factory(
            'Sensitive request details', 400, 'Sensitive response body', ['error' => ['message' => 'Sensitive response']],
            ['Request-Id' => 'req_test123'], 'parameter_unknown', 'payment_method_types'
        ));
        $gateway->shouldReceive('recover')->once()->andReturn(null);
        $this->postJson("/api/student/courses/{$course->id}/checkout")->assertOk()->assertJsonPath('checkout.status', 'failed');
        Log::shouldHaveReceived('warning')->once()->with('Stripe checkout request failed.', [
            'checkout_id' => CheckoutSession::firstOrFail()->id,
            'operation' => 'create', 'exception_type' => 'InvalidRequestException', 'http_status' => 400,
            'stripe_code' => 'parameter_unknown', 'stripe_request_id' => 'req_test123',
            'stripe_parameter' => 'payment_method_types', 'stripe_message' => 'Unrecognized Stripe error message (details withheld).',
        ]);
    }

    public function test_payment_verification_webhook_and_ownership(): void
    {
        $course = $this->course();
        $student = User::factory()->student()->create();
        $attempt = CheckoutSession::create(['user_id' => $student->id, 'course_id' => $course->id, 'amount' => 19.99,
            'currency' => 'usd', 'stripe_session_id' => 'cs_test_known', 'expires_at' => now()->addMinutes(30)]);
        $this->postJson('/api/stripe/webhook', [])->assertStatus(400);
        // The real SDK verifies mocked webhook payloads signed with the test secret.
        $send = function (array $changes = []) use ($attempt) {
            $remote = $this->remote($attempt, array_replace(['id' => 'cs_test_known', 'status' => 'complete', 'payment_status' => 'paid'], $changes));
            $payload = json_encode(['id' => 'evt_test', 'object' => 'event', 'livemode' => false, 'type' => 'checkout.session.completed',
                'data' => ['object' => $remote->toArray()]]);
            $time = time();
            $signature = 't='.$time.',v1='.hash_hmac('sha256', $time.'.'.$payload, 'whsec_mock');

            return $this->call('POST', '/api/stripe/webhook', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json', 'HTTP_STRIPE_SIGNATURE' => $signature], $payload);
        };
        $send(['payment_status' => 'unpaid'])->assertOk();
        foreach ([['amount_total' => 1], ['currency' => 'eur'], ['livemode' => true], ['metadata' => ['checkout_id' => (string) $attempt->id, 'user_id' => 'wrong']]] as $change) {
            $send($change)->assertUnprocessable();
        }
        $this->assertDatabaseCount('enrollments', 0);
        $send()->assertOk();
        $send()->assertOk();
        $this->assertDatabaseCount('enrollments', 1);
        $this->assertDatabaseHas('enrollments', ['user_id' => $student->id, 'course_id' => $course->id, 'amount_paid' => 19.99, 'stripe_session_id' => 'cs_test_known']);
        $this->actingAs(User::factory()->student()->create(), 'sanctum')->getJson('/api/student/checkout/cs_test_known')->assertNotFound();
        $this->actingAs($student, 'sanctum')->getJson('/api/student/checkout/cs_test_known')->assertOk()->assertJsonPath('checkout.fulfilled', true)->assertJsonPath('checkout.status', 'paid');
    }

    public function test_status_reconciliation_preserves_existing_payment_and_unavailable_course_evidence(): void
    {
        $student = User::factory()->student()->create();
        $course = $this->course();
        $other = $this->course();
        $unavailable = $this->course(19.99, false);
        $course->enrollments()->create(['user_id' => $student->id, 'amount_paid' => 12, 'stripe_session_id' => 'previous_payment']);
        $this->actingAs($student, 'sanctum');
        $gateway = $this->mock(StripeCheckoutGateway::class);
        foreach ([$course, $other, $unavailable] as $item) {
            $attempt = CheckoutSession::create(['user_id' => $student->id, 'course_id' => $item->id, 'amount' => 19.99,
                'currency' => 'usd', 'stripe_session_id' => 'cs_test_reconcile_'.$item->id, 'expires_at' => now()->addMinutes(30)]);
            $gateway->shouldReceive('retrieve')->once()->with($attempt->stripe_session_id)->andReturn($this->remote($attempt, [
                'id' => $attempt->stripe_session_id, 'status' => 'complete', 'payment_status' => 'paid',
            ]));
            $this->getJson('/api/student/checkout/'.$attempt->stripe_session_id)->assertOk()
                ->assertJsonPath('checkout.status', 'paid')->assertJsonPath('checkout.fulfilled', $item->id === $other->id);
        }
        $this->assertDatabaseCount('enrollments', 2);
        $this->assertDatabaseHas('enrollments', ['course_id' => $course->id, 'amount_paid' => 12, 'stripe_session_id' => 'previous_payment']);
        $this->assertSame(3, CheckoutSession::where('status', 'paid')->count());
    }
}
