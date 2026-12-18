import "./PasswordMeter.css";

function score(value) {
  if (!value) return 0;
  let points = 0;
  if (value.length >= 8) points++;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) points++;
  if (/\d/.test(value)) points++;
  if (/[^A-Za-z0-9]/.test(value) || value.length >= 12) points++;
  return Math.max(points, 1);
}

const LABELS = ["", "Weak", "Fair", "Good", "Strong"];

/** Four-segment password strength bar. Visual only; the server still validates. */
export default function PasswordMeter({ value }) {
  const level = score(value);

  return (
    <div className="pw-meter" data-level={level} aria-live="polite">
      <div className="pw-meter__bars" aria-hidden="true">
        <span /><span /><span /><span />
      </div>
      <span className="pw-meter__label">{LABELS[level]}</span>
    </div>
  );
}
