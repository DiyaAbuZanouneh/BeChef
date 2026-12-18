# Stripe Hosted Checkout (test mode)

The backend requires Stripe test-mode credentials and uses USD/card payments.

1. In backend/.env, set STRIPE_SECRET_KEY to your Stripe test secret key, STRIPE_CURRENCY=usd, and FRONTEND_URL to the trusted frontend origin (normally http://localhost:5173).
2. Install and authenticate the official Stripe CLI. Run stripe login, followed by stripe listen --events checkout.session.completed,checkout.session.expired --forward-to http://localhost:8000/api/stripe/webhook.
3. Copy the signing secret printed by the CLI into STRIPE_WEBHOOK_SECRET in backend/.env. Do not share or commit credentials.
4. From backend run php artisan config:clear and php artisan migrate --path=database/migrations/2026_12_18_000002_create_checkout_sessions_table.php. Run the backend and frontend development servers.
5. Sign in as a student, open a published paid course, and click Enroll Now. In Stripe's hosted test form use 4242 4242 4242 4242, a future expiry and any three digits for CVC. Verify the return modal and persisted enrollment. Cancel a different course checkout and retry to verify the same open attempt is reused. Use 4000 0000 0000 0002 for a declined test card; the local attempt remains pending while checkout is payable.

## Endpoints

- POST /api/student/courses/{id}/checkout (student token, no body).
- GET /api/student/checkout/{sessionId} (student token; Stripe session ID, or course-{id} to reconcile a cancellation or pending attempt).
- POST /api/stripe/webhook (Stripe-Signature header and raw request body).

## Recovery and operational notes

The checkout amount is frozen in checkout_sessions. The encrypted original Stripe creation parameters are stored on the private Laravel local disk, under checkout-parameters, to keep the exact same request and idempotency key across retries. Keep this directory durable and shared between workers serving the same database. Local checkout IDs and the private storage must be backed up together.

The expiration request reserves approximately 30 minutes plus a 60-second allowance for Stripe's minimum future timestamp validation. A session ID is bound only after verifying Stripe's session metadata, currency, amount and test mode. Unknown outcomes are kept pending and do not authorize another session. Recovery checks Stripe's session list by creation window and local checkout metadata; after the safe idempotency retention window, attempts without conclusive Stripe evidence require manual review.

A paid checkout with a conflicting existing enrollment or unavailable course is retained and logged by local checkout ID for staff reconciliation, without granting duplicate access or modifying existing payment records. No refund is initiated automatically. The course player remains pending.
