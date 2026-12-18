export function readCheckoutReturn(params) {
  const mode = params.get("checkout");
  if (!["success", "cancelled", "pending"].includes(mode)) return null;
  return { mode, sessionId: params.get("session_id") };
}

export function resolvePaymentResult(mode, checkout) {
  if (checkout?.status === "paid") {
    return { phase: checkout.fulfilled ? "success" : "conflict", terminal: true };
  }

  if (mode === "cancelled") {
    return {
      phase: "cancelled",
      terminal: true,
      verificationUnavailable: Boolean(checkout && !checkout.payable && !["expired", "failed"].includes(checkout.status)),
    };
  }

  if (checkout && ["expired", "failed"].includes(checkout.status)) {
    return { phase: "cancelled", terminal: true };
  }

  if (mode === "back") {
    return checkout?.payable
      ? { phase: "cancelled", terminal: true }
      : { phase: "pending", terminal: false };
  }

  if (mode === "pending" && checkout?.payable) {
    return { phase: "ready", terminal: false };
  }

  if (!checkout?.stripe_session_id) {
    return { phase: "pending", terminal: false };
  }

  return { phase: "verifying", terminal: false };
}

export function resolvePaymentFailure(mode) {
  return mode === "cancelled"
    ? { phase: "cancelled", terminal: true, verificationUnavailable: true }
    : { phase: "error", terminal: false };
}
