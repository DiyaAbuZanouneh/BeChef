<?php

namespace App\Services;

use App\Models\CheckoutSession;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\User;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Stripe\Checkout\Session;
use Stripe\Exception\ApiErrorException;
use Stripe\Exception\InvalidRequestException;

class PaidCheckoutService
{
    public function __construct(private StripeCheckoutGateway $stripe) {}

    public function checkout(User $user, int $courseId, bool $retry = true): array
    {
        abort_unless(StripeCheckoutGateway::acceptsTestKey(config('services.stripe.secret')), 503, 'Stripe test checkout is unavailable.');
        // The course row exists before any attempt and also serializes free enrollment.
        $attempt = DB::transaction(function () use ($user, $courseId) {
            $course = Course::lockForUpdate()->findOrFail($courseId);
            abort_unless($this->available($course), 404);
            $pending = CheckoutSession::where('user_id', $user->id)->where('course_id', $courseId)
                ->where('status', 'pending')->latest('id')->first();
            if ($pending) {
                return $pending;
            }
            abort_if($course->enrollments()->where('user_id', $user->id)->exists(), 409, 'Already enrolled.');
            abort_unless($this->cents($course->price) > 0, 422, 'This course is free.');
            abort_if(CheckoutSession::where('user_id', $user->id)->where('course_id', $courseId)->where('status', 'paid')->exists(), 409, 'Payment already recorded. Contact support if enrollment is unavailable.');

            $attempt = CheckoutSession::create([
                'user_id' => $user->id, 'course_id' => $courseId, 'amount' => $course->price,
                'currency' => 'usd', 'status' => 'pending', 'expires_at' => now()->addMinutes(30)->addSeconds(60),
            ]);
            $this->saveParameters($attempt, $course, $user);

            return $attempt;
        }, 3);

        $remote = $this->reconcile($attempt);
        $attempt->refresh();
        if ($attempt->status === 'paid') {
            return ['checkout' => $this->state($attempt)];
        }
        if ($retry && ($attempt->status === 'expired' || ($attempt->status === 'failed' && ! $attempt->wasRecentlyCreated))) {
            // Re-enter the same serialized reservation path; price is read again.
            return $this->checkout($user, $courseId, false);
        }
        $enrolled = Enrollment::where('user_id', $user->id)->where('course_id', $courseId)->exists();
        abort_if($enrolled, 409, 'Already enrolled. Contact support about the outstanding checkout.');
        if ($attempt->status === 'pending' && $remote && $remote->status === 'open' && $remote->payment_status === 'unpaid' && $this->validUrl($remote->url)) {
            return ['checkout_url' => $remote->url, 'checkout' => $this->state($attempt, $remote)];
        }

        return ['checkout' => $this->state($attempt)];
    }

    private function available(Course $course): bool
    {
        return $course->is_published && $course->chef()->where('role', 'chef')
            ->whereHas('chefProfile', fn ($profile) => $profile->where('status', 'approved'))->exists();
    }

    private function cents(string $amount): int
    {
        [$whole, $fraction] = explode('.', $amount);
        return (int) $whole * 100 + (int) $fraction;
    }

    private function snapshotPath(CheckoutSession $attempt): string
    {
        return 'checkout-parameters/'.$attempt->id.'.enc';
    }

    private function saveParameters(CheckoutSession $attempt, Course $course, User $user): void
    {
        $frontend = rtrim((string) config('services.stripe.frontend_url'), '/');
        abort_unless(filter_var($frontend, FILTER_VALIDATE_URL) && config('services.stripe.currency') === 'usd', 503, 'Stripe configuration unavailable.');
        $return = $frontend.'/courses/'.$course->id;
        $parameters = [
            'mode' => 'payment', 'allowed_payment_method_types' => ['card'],
            'adaptive_pricing' => ['enabled' => false],
            'line_items' => [['quantity' => 1, 'price_data' => [
                'currency' => $attempt->currency, 'unit_amount' => $this->cents($attempt->amount),
                'product_data' => ['name' => $course->title],
            ]]],
            'customer_email' => $user->email,
            'metadata' => ['checkout_id' => (string) $attempt->id, 'user_id' => (string) $user->id, 'course_id' => (string) $course->id],
            'expires_at' => $attempt->expires_at->timestamp,
            'success_url' => $return.'?checkout=success&session_id={CHECKOUT_SESSION_ID}',
            'cancel_url' => $return.'?checkout=cancelled',
        ];
        // Keep immutable, private creation inputs across retries without adding schema fields.
        abort_unless(Storage::disk('local')->put($this->snapshotPath($attempt), Crypt::encryptString(json_encode($parameters, JSON_THROW_ON_ERROR))), 503, 'Checkout could not be reserved.');
    }

    public function reconcile(CheckoutSession $attempt): ?Session
    {
        if ($attempt->status !== 'pending') {
            return null;
        }

        // Use the same durable private storage as the immutable request snapshot.
        // Serialize recovery without holding a database transaction during Stripe requests.
        $disk = Storage::disk('local');
        $disk->makeDirectory('checkout-parameters');
        $lock = fopen($disk->path('checkout-parameters/'.$attempt->id.'.lock'), 'c');
        if (! $lock) {
            return null;
        }
        try {
            if (! flock($lock, LOCK_EX | LOCK_NB)) {
                return null;
            }

            return $this->reconcileLocked($attempt->refresh());
        } finally {
            fclose($lock);
        }
    }

    private function reconcileLocked(CheckoutSession $attempt): ?Session
    {
        if ($attempt->status !== 'pending') {
            return null;
        }

        $disk = Storage::disk('local');
        $outcomePath = 'checkout-parameters/'.$attempt->id.'.outcome';
        $outcome = $disk->exists($outcomePath) ? ($disk->get($outcomePath) ?? 'uncertain') : null;
        $creating = false;
        $expiredBeforeLookup = false;
        try {
            if ($attempt->stripe_session_id) {
                $remote = $this->stripe->retrieve($attempt->stripe_session_id);
            } else {
                // Stripe may discard idempotency keys after 24 hours. Never replay an old uncertain request.
                if (in_array($outcome, ['rejected', 'rejected_after_expiry', 'lookup_only'], true) || $attempt->created_at->lt(now()->subHours(23)) || ! $disk->exists($this->snapshotPath($attempt))) {
                    $expiredBeforeLookup = $attempt->expires_at?->isPast();
                    $remote = $this->stripe->recover($attempt->id, $attempt->created_at->timestamp, $attempt->expires_at->timestamp);
                } else {
                    $parameters = json_decode(Crypt::decryptString($disk->get($this->snapshotPath($attempt))), true, 512, JSON_THROW_ON_ERROR);
                    // Persist uncertainty before calling Stripe, including crashes or lost responses.
                    if (! $disk->put($outcomePath, 'uncertain')) {
                        return null;
                    }
                    $creating = true;
                    $remote = $this->stripe->create($parameters, 'bechef-checkout-'.$attempt->id);
                }
            }
        } catch (ApiErrorException $exception) {
            $this->logStripeError($attempt, $exception, $creating ? 'create' : 'lookup');
            if (! $creating) {
                return null;
            }

            // Preserve earlier uncertainty unless Stripe explicitly replays the same
            // idempotent validation rejection as the original response.
            $replayed = ($exception->getHttpHeaders()['Idempotent-Replayed'] ?? null) === 'true';
            if ($this->validationRejection($exception)) {
                // Once immutable validation has failed, stop replaying the creation request.
                // Prior uncertainty requires the original Stripe expiration window to elapse
                // as well as a successful lookup before the attempt can be replaced.
                $nextOutcome = ($outcome === null || $replayed) && $this->stripeParameter($exception) !== 'expires_at'
                    ? 'rejected' : 'rejected_after_expiry';
                if ($disk->put($outcomePath, $nextOutcome)) {
                    $outcome = $nextOutcome;
                }
            } elseif ($exception instanceof InvalidRequestException && $exception->getHttpStatus() === 400
                && ($exception->getHttpHeaders()['Stripe-Should-Retry'] ?? null) !== 'true'
                && ! in_array($exception->getStripeCode(), ['idempotency_key_in_use'], true)) {
                // An unidentified HTTP 400 is not proof of rejection. Reconcile by lookup only.
                if ($disk->put($outcomePath, 'lookup_only')) {
                    $outcome = 'lookup_only';
                }
            }

            // Reconcile the original attempt before recording a definitive rejection.
            // A failed lookup or a transport/server error cannot establish that no session exists.
            try {
                $expiredBeforeLookup = $attempt->expires_at?->isPast();
                $remote = $this->stripe->recover($attempt->id, $attempt->created_at->timestamp, $attempt->expires_at->timestamp);
            } catch (ApiErrorException $lookupError) {
                $this->logStripeError($attempt, $lookupError, 'recovery');
                return null;
            }
        }

        if (! $remote) {
            if ($outcome === 'rejected' || ($outcome === 'rejected_after_expiry' && $expiredBeforeLookup)) {
                CheckoutSession::whereKey($attempt->id)->where('status', 'pending')
                    ->whereNull('stripe_session_id')->update(['status' => 'failed']);
            }
            return null;
        }
        $this->apply($attempt->id, $remote);

        return $remote;
    }

    private function validationRejection(ApiErrorException $exception): bool
    {
        if (! ($exception instanceof InvalidRequestException) || $exception->getHttpStatus() !== 400
            || ($exception->getHttpHeaders()['Stripe-Should-Retry'] ?? null) === 'true') {
            return false;
        }

        $code = $exception->getStripeCode();
        if ($this->stripeMessage($exception) !== null) {
            return true;
        }

        return in_array($code, [
            'parameter_unknown', 'parameter_missing', 'parameter_invalid_empty',
            'parameter_invalid_integer', 'parameter_invalid_string', 'parameter_invalid_boolean',
            'parameter_invalid_enum', 'parameter_invalid_array', 'amount_too_small', 'amount_too_large',
            'currency_not_supported', 'payment_method_type_invalid',
        ], true);
    }

    private function stripeParameter(ApiErrorException $exception): ?string
    {
        $parameter = $exception instanceof InvalidRequestException ? $exception->getStripeParam() : null;
        return in_array($parameter, ['mode', 'payment_method_types', 'allowed_payment_method_types', 'adaptive_pricing',
            'expires_at', 'currency', 'line_items', 'line_items[0][price_data][unit_amount]', 'customer_email',
            'success_url', 'cancel_url', 'metadata'], true) ? $parameter : null;
    }

    private function stripeMessage(ApiErrorException $exception): ?string
    {
        $message = strtolower((string) ($exception->getError()?->message ?? $exception->getMessage()));
        $parameter = $this->stripeParameter($exception);

        // Log only recognized, static validation messages. Stripe's raw messages may
        // contain email addresses, URLs, API credentials or other payment details.
        if ($parameter === 'payment_method_types' && (str_contains($message, 'deprecated') || str_contains($message, 'no longer supported'))) {
            return 'The payment_method_types parameter is deprecated.';
        }
        if ($parameter === 'expires_at' && (str_contains($message, '30 minutes') || str_contains($message, 'too soon') || str_contains($message, 'in the future'))) {
            return 'The expires_at timestamp does not satisfy Stripe’s minimum future expiration.';
        }
        if ($parameter && (str_contains($message, 'unknown parameter') || str_contains($message, 'unrecognized parameter'))) {
            return 'Stripe does not recognize the specified parameter.';
        }
        if ($parameter && str_contains($message, 'missing required parameter')) {
            return 'A required Stripe parameter is missing.';
        }

        return null;
    }

    private function logStripeError(CheckoutSession $attempt, ApiErrorException $exception, string $operation): void
    {
        $code = $exception->getStripeCode();
        $requestId = $exception->getRequestId();
        Log::warning('Stripe checkout request failed.', [
            'checkout_id' => $attempt->id,
            'operation' => $operation,
            'exception_type' => class_basename($exception),
            'http_status' => $exception->getHttpStatus(),
            'stripe_code' => in_array($code, [
                'parameter_unknown', 'parameter_missing', 'parameter_invalid_empty', 'parameter_invalid_integer',
                'parameter_invalid_string', 'parameter_invalid_boolean', 'parameter_invalid_enum', 'parameter_invalid_array',
                'amount_too_small', 'amount_too_large', 'currency_not_supported', 'payment_method_type_invalid',
                'idempotency_key_in_use', 'rate_limit',
            ], true) ? $code : null,
            'stripe_request_id' => is_string($requestId) && preg_match('/\Areq_[A-Za-z0-9]+\z/', $requestId) ? $requestId : null,
            'stripe_parameter' => $this->stripeParameter($exception),
            'stripe_message' => $this->stripeMessage($exception) ?? 'Unrecognized Stripe error message (details withheld).',
        ]);
    }

    private function validUrl(?string $url): bool
    {
        return $url && parse_url($url, PHP_URL_SCHEME) === 'https' && parse_url($url, PHP_URL_HOST) === 'checkout.stripe.com';
    }

    public function webhook(Session $remote): void
    {
        $id = $remote->metadata->checkout_id ?? null;
        if (! is_string($id) || ! ctype_digit($id)) {
            return;
        }
        $attempt = CheckoutSession::find($id);
        if ($attempt) {
            $this->apply($attempt->id, $remote);
        }
    }

    private function apply(int $id, Session $remote): void
    {
        DB::transaction(function () use ($id, $remote) {
            $attempt = CheckoutSession::lockForUpdate()->findOrFail($id);
            abort_unless(
                $remote->livemode === false && $remote->mode === 'payment'
                && is_string($remote->id) && str_starts_with($remote->id, 'cs_test_')
                && (! $attempt->stripe_session_id || $attempt->stripe_session_id === $remote->id)
                && (string) ($remote->metadata->checkout_id ?? '') === (string) $attempt->id
                && (string) ($remote->metadata->user_id ?? '') === (string) $attempt->user_id
                && (string) ($remote->metadata->course_id ?? '') === (string) $attempt->course_id
                && $remote->currency === $attempt->currency
                && $remote->amount_total === $this->cents($attempt->amount),
                422, 'Checkout verification failed.'
            );
            if ($attempt->status === 'paid') {
                return;
            }
            $attempt->stripe_session_id = $remote->id;
            if ($remote->expires_at) {
                $attempt->expires_at = now()->setTimestamp($remote->expires_at);
            }
            if ($remote->payment_status === 'paid' && $remote->status === 'complete') {
                $course = Course::lockForUpdate()->findOrFail($attempt->course_id);
                $existing = $course->enrollments()->where('user_id', $attempt->user_id)->first();
                if ($existing && $existing->stripe_session_id !== $remote->id) {
                    Log::warning('Paid checkout requires manual reconciliation: existing enrollment.', ['checkout_id' => $attempt->id]);
                } elseif (! $this->available($course)) {
                    Log::warning('Paid checkout requires manual reconciliation: unavailable course.', ['checkout_id' => $attempt->id]);
                } else {
                    $course->enrollments()->firstOrCreate(['user_id' => $attempt->user_id], [
                        'amount_paid' => $attempt->amount, 'stripe_session_id' => $remote->id,
                    ]);
                }
                $attempt->status = 'paid';
            } elseif ($remote->status === 'expired' && $remote->payment_status === 'unpaid') {
                $attempt->status = 'expired';
            }
            $attempt->saveOrFail();
        }, 3);
    }

    public function state(CheckoutSession $attempt, ?Session $remote = null): array
    {
        $course = $attempt->course()->with(['chef:id,name', 'category:id,name,image'])->firstOrFail();
        $enrollment = $course->enrollments()->where('user_id', $attempt->user_id)->first();
        $fulfilled = $attempt->status === 'paid' && $enrollment?->stripe_session_id === $attempt->stripe_session_id;
        $completed = $enrollment && $course->lessons()->exists()
            && ! $course->lessons()->whereDoesntHave('completions', fn ($query) => $query->where('user_id', $attempt->user_id))->exists();
        return [
            'status' => $attempt->status,
            'stripe_session_id' => $attempt->stripe_session_id,
            'amount' => $attempt->amount, 'currency' => $attempt->currency,
            'enrolled' => (bool) $enrollment, 'fulfilled' => $fulfilled,
            'student' => ['enrolled' => (bool) $enrollment, 'completed' => $completed, 'can_review' => $completed,
                'own_review' => $enrollment ? $course->reviews()->where('user_id', $attempt->user_id)->first(['rating', 'comment']) : null],
            'enrollment_count' => $course->enrollments()->count(),
            'course' => ['id' => $course->id, 'title' => $course->title,
                'chef_name' => $course->chef->name, 'image_url' => FileUploader::url($course->image) ?? $course->category->image_url],
            'payable' => $attempt->status === 'pending' && $remote?->status === 'open' && $remote?->payment_status === 'unpaid' && $this->validUrl($remote->url),
        ];
    }
}
