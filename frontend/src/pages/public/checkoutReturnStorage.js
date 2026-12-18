const storageKey = "bechef.checkout.return";

export function clearCheckoutReturn() {
  try {
    window.sessionStorage.removeItem(storageKey);
  } catch { /* Storage may be unavailable. */ }
}

export function rememberCheckoutReturn(userId, courseId, sessionId, historyKey) {
  if (!userId || !courseId || !/^cs_test_[a-zA-Z0-9_]+$/.test(sessionId ?? "")) return;
  try {
    window.sessionStorage.setItem(storageKey, JSON.stringify({
      userId: String(userId), courseId: String(courseId), sessionId, historyKey,
    }));
  } catch { /* Checkout can still proceed without browser storage. */ }
}

export function takeCheckoutReturn(userId, courseId, historyKey, isBack, explicitReturn) {
  if (!userId) return null;
  try {
    const stored = JSON.parse(window.sessionStorage.getItem(storageKey));
    if (!stored) return null;
    if (stored.userId !== String(userId)) {
      clearCheckoutReturn();
      return null;
    }
    if (stored.courseId !== String(courseId)) return null;
    if (explicitReturn) {
      clearCheckoutReturn();
      return null;
    }
    if (!isBack || stored.historyKey !== historyKey || !/^cs_test_[a-zA-Z0-9_]+$/.test(stored.sessionId ?? "")) return null;
    clearCheckoutReturn();
    return { mode: "back", sessionId: stored.sessionId };
  } catch {
    return null;
  }
}
