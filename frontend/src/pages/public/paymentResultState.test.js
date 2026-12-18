import test from "node:test";
import assert from "node:assert/strict";
import { readCheckoutReturn, resolvePaymentFailure, resolvePaymentResult } from "./paymentResultState.js";

test("Stripe cancellation query is preserved independently of pending state", () => {
  assert.deepEqual(readCheckoutReturn(new URLSearchParams("checkout=cancelled&other=keep")), { mode: "cancelled", sessionId: null });
  assert.deepEqual(readCheckoutReturn(new URLSearchParams("checkout=success&session_id=cs_test_sample")), { mode: "success", sessionId: "cs_test_sample" });
  assert.equal(readCheckoutReturn(new URLSearchParams("checkout=unknown")), null);
});

test("cancellation shows its modal even when the prior payment is unresolved", () => {
  for (const checkout of [null, { status: "pending", payable: true }, { status: "pending", payable: false }, { status: "expired" }, { status: "failed" }]) {
    const result = resolvePaymentResult("cancelled", checkout);
    assert.equal(result.phase, "cancelled");
    assert.equal(result.terminal, true);
  }
  assert.equal(resolvePaymentResult("cancelled", { status: "pending", payable: false }).verificationUnavailable, true);
  assert.deepEqual(resolvePaymentFailure("cancelled"), { phase: "cancelled", terminal: true, verificationUnavailable: true });
});

test("verified payments override cancellation and pending return states", () => {
  for (const mode of ["success", "cancelled", "pending"]) {
    assert.deepEqual(resolvePaymentResult(mode, { status: "paid", fulfilled: true }), { phase: "success", terminal: true });
    assert.deepEqual(resolvePaymentResult(mode, { status: "paid", fulfilled: false }), { phase: "conflict", terminal: true });
  }
});

test("unconfirmed sessions without a Stripe ID stop automatic verification", () => {
  assert.equal(resolvePaymentResult("pending", { status: "pending", stripe_session_id: null }).phase, "pending");
  assert.equal(resolvePaymentResult("success", { status: "pending", stripe_session_id: "cs_test_sample" }).phase, "verifying");
  assert.equal(resolvePaymentResult("pending", { status: "pending", payable: true }).phase, "ready");
  assert.equal(resolvePaymentFailure("success").phase, "error");
});

test("browser Back requires verified status before showing cancellation", () => {
  assert.deepEqual(resolvePaymentResult("back", {status: "pending", payable: true}), {phase: "cancelled", terminal: true});
  assert.equal(resolvePaymentResult("back", {status: "pending", payable: false, stripe_session_id: "cs_test_sample"}).phase, "pending");
  assert.equal(resolvePaymentResult("back", null).phase, "pending");
  assert.equal(resolvePaymentResult("back", {status: "paid", fulfilled: true}).phase, "success");
  for (const status of ["expired", "failed"]) {
    assert.equal(resolvePaymentResult("back", {status}).phase, "cancelled");
  }
  assert.equal(resolvePaymentFailure("back").phase, "error");
});

test("checkout return storage is scoped, consumed once, and cleared on explicit return or logout", async () => {
  const { rememberCheckoutReturn, takeCheckoutReturn, clearCheckoutReturn } = await import("./checkoutReturnStorage.js");
  const records = new Map();
  globalThis.window = { sessionStorage: {
    getItem: (key) => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value),
    removeItem: (key) => records.delete(key),
  } };
  try {
    rememberCheckoutReturn(4, 6, "cs_test_sample", "entry");
    assert.equal(takeCheckoutReturn(4, 6, "entry", false, false), null);
    assert.equal(takeCheckoutReturn(4, 7, "entry", true, false), null);
    assert.equal(takeCheckoutReturn(4, 6, "different-entry", true, false), null);
    assert.deepEqual(takeCheckoutReturn(4, 6, "entry", true, false), {mode: "back", sessionId: "cs_test_sample"});
    assert.equal(takeCheckoutReturn(4, 6, "entry", true, false), null);
    rememberCheckoutReturn(4, 6, "cs_test_sample", "entry");
    assert.equal(takeCheckoutReturn(4, 6, "entry", true, true), null);
    assert.equal(records.size, 0);
    rememberCheckoutReturn(4, 6, "cs_test_sample", "entry");
    assert.equal(takeCheckoutReturn(5, 6, "entry", true, false), null);
    assert.equal(records.size, 0);
    rememberCheckoutReturn(4, 6, "cs_test_sample", "entry");
    clearCheckoutReturn();
    assert.equal(records.size, 0);
  } finally {
    delete globalThis.window;
  }
});
