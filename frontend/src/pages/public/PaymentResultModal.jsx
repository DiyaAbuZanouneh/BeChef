import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, CircleX } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import Button from "../../components/ui/Button";
import Loader from "../../components/ui/Loader";
import Modal from "../../components/ui/Modal";
import { resolvePaymentFailure, resolvePaymentResult } from "./paymentResultState";
import placeholder from "../../assets/home/category-placeholder.svg";
import "./PaymentResultModal.css";

export default function PaymentResultModal({ course, courseId, mode, sessionId, user, onClose, onConfirmed, onTerminal, onRetry, initialCheckout }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ checkout: initialCheckout, phase: mode === "cancelled" ? "cancelled" : "verifying" });
  const terminal = useRef(false);
  const loggedIn = user?.role === "student";

  useEffect(() => {
    if (!loggedIn || terminal.current) return;
    const controller = new AbortController();
    let timer;
    const started = Date.now();
    const reference = ["success", "back"].includes(mode) && sessionId ? sessionId : `course-${courseId}`;

    async function verify() {
      try {
        const { data } = await axiosClient.get(`/student/checkout/${encodeURIComponent(reference)}`, { signal: controller.signal, timeout: 10000 });
        if (controller.signal.aborted) return;
        const checkout = data.checkout;
        if (checkout && String(checkout.course.id) !== String(courseId)) {
          const failure = resolvePaymentFailure(mode);
          terminal.current = failure.terminal;
          setResult(failure);
          if (failure.terminal) onTerminal?.();
          return;
        }
        if (checkout?.status === "paid") {
          onConfirmed(checkout);
        }
        const next = resolvePaymentResult(mode, checkout);
        if (next.terminal) {
          terminal.current = true;
          setResult({ ...next, checkout });
          onTerminal?.();
          return;
        }
        if (next.phase !== "verifying") {
          setResult({ ...next, checkout });
          return;
        }
        setResult({ phase: Date.now() - started >= 28000 ? "pending" : "verifying", checkout });
        if (Date.now() - started < 28000) timer = window.setTimeout(verify, 2000);
      } catch {
        if (controller.signal.aborted) return;
        const failure = resolvePaymentFailure(mode);
        terminal.current = failure.terminal;
        setResult((previous) => ({ ...previous, ...failure }));
        if (failure.terminal) onTerminal?.();
      }
    }
    queueMicrotask(() => { if (!controller.signal.aborted) verify(); });
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [attempt, courseId, loggedIn, mode, sessionId, onConfirmed, onTerminal]);

  const phase = loggedIn || mode === "cancelled" ? result.phase : "login";
  const checkout = result.checkout;
  const display = checkout?.course || (course && { ...course, chef_name: course.instructor?.name || course.chef?.name });
  const amount = checkout?.amount ?? course?.price;
  const title = { verifying: "Verifying Payment", pending: "Payment Pending", error: "Verification Unavailable", success: "Payment Successful!", cancelled: "Payment Cancelled", ready: "Checkout Ready", conflict: "Payment Requires Review", login: "Log in to check payment" }[phase];
  return <Modal open title={title} onClose={onClose}>
    <div className="payment-result">
      {phase === "verifying" && <><Loader /><p>Please wait while we confirm your payment securely.</p><p>This may take a few seconds.</p></>}
      {phase === "success" && <><CheckCircle2 className="payment-result__success" size={48} aria-hidden="true" /><p>You are now enrolled in this course.</p></>}
      {phase === "cancelled" && <><CircleX className="payment-result__cancel" size={48} aria-hidden="true" /><p>You returned from checkout. You can try again whenever you're ready.</p>{result.verificationUnavailable && <p>We could not confirm the previous checkout yet. Try Again will safely check it before opening a payment.</p>}</>}
      {phase === "ready" && <p>Your existing checkout is open. Continue that checkout to complete payment.</p>}
      {phase === "pending" && <p>{checkout?.stripe_session_id ? "Your payment is still being confirmed. Check its status before trying another payment." : "We could not confirm whether a checkout session was created. Check its status or contact support for reconciliation. Do not pay again until it is resolved."}</p>}
      {phase === "error" && <p>We could not verify your payment. Check its status again before trying another payment.</p>}
      {phase === "conflict" && <p>Payment was recorded, but enrollment needs manual reconciliation. Contact support. Do not pay again.</p>}
      {phase === "login" && <p>Sign in to verify your payment securely.</p>}
      {display && phase !== "verifying" && <div className="payment-result__course">
        <img src={display.image_url || placeholder} alt="" onError={(event) => { if (event.currentTarget.src !== placeholder) event.currentTarget.src = placeholder; }} />
        <div><strong>{display.title}</strong><p>{display.chef_name}</p>{amount != null && <strong className="payment-result__amount">{new Intl.NumberFormat("en", { style: "currency", currency: (checkout?.currency ?? "usd").toUpperCase() }).format(Number(amount))}</strong>}</div>
      </div>}
      {phase === "success" && <><p className="payment-result__paid">Payment status <strong>Paid</strong></p><Link className="btn btn--primary btn--block" to={`/courses/${courseId}/learn`}>Start Learning</Link></>}
      {phase === "cancelled" && (loggedIn ? <Button block onClick={onRetry}>Try Again</Button> : <Link className="btn btn--primary btn--block" to={`/login?returnTo=${encodeURIComponent(`/courses/${courseId}`)}`}>Try Again</Link>)}
      {phase === "ready" && <Button block onClick={onRetry}>Continue Checkout</Button>}
      {["pending", "error"].includes(phase) && <Button block onClick={() => { setResult({ ...result, phase: "verifying" }); setAttempt((value) => value + 1); }}>Check Status</Button>}
      {phase === "login" && <Link className="btn btn--primary btn--block" to={`/login?returnTo=${encodeURIComponent(`/courses/${courseId}`)}`}>Log in</Link>}
      <Button variant="ghost" block onClick={onClose}>Back to Course</Button>
    </div>
  </Modal>;
}
