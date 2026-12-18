<?php

namespace App\Http\Controllers;

use App\Models\CheckoutSession;
use App\Services\PaidCheckoutService;
use App\Services\StripeCheckoutGateway;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Stripe\Checkout\Session;
use Stripe\Exception\SignatureVerificationException;
use UnexpectedValueException;

class StripeCheckoutController extends Controller
{
    public function checkout(Request $request, int $id, PaidCheckoutService $service): JsonResponse
    {
        return response()->json($service->checkout($request->user(), $id))->header('Cache-Control', 'private, no-store');
    }

    public function status(Request $request, string $sessionId, PaidCheckoutService $service): JsonResponse
    {
        $query = CheckoutSession::where('user_id', $request->user()->id);
        if (preg_match('/^course-([1-9][0-9]{0,17})$/', $sessionId, $matches)) {
            $attempt = $query->where('course_id', $matches[1])->latest('id')->first();
            if (! $attempt) {
                return response()->json(['checkout' => null])->header('Cache-Control', 'private, no-store');
            }
        } else {
            abort_unless(preg_match('/^cs_test_[A-Za-z0-9_]{1,240}$/', $sessionId), 404);
            $attempt = $query->where('stripe_session_id', $sessionId)->firstOrFail();
        }
        $remote = $service->reconcile($attempt);

        return response()->json(['checkout' => $service->state($attempt->refresh(), $remote)])
            ->header('Cache-Control', 'private, no-store');
    }

    public function webhook(Request $request, StripeCheckoutGateway $stripe, PaidCheckoutService $service): JsonResponse
    {
        try {
            $event = $stripe->verifyEvent($request->getContent(), (string) $request->header('Stripe-Signature'));
        } catch (SignatureVerificationException|UnexpectedValueException $exception) {
            return response()->json(['message' => 'Invalid webhook signature.'], 400);
        }

        abort_unless($event->livemode === false, 400);
        if (in_array($event->type, ['checkout.session.completed', 'checkout.session.expired'], true)) {
            abort_unless($event->data->object instanceof Session, 400);
            $service->webhook($event->data->object);
        }

        return response()->json(['received' => true]);
    }
}
