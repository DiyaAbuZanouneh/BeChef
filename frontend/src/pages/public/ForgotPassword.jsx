import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, KeyRound, Lock, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import Button from "../../components/ui/Button";
import FormInput from "../../components/ui/FormInput";
import { authService } from "../../features/auth/authService";
import AuthLayout from "../../layouts/AuthLayout";
import loginImage from "../../assets/auth/login.jpg";
import "./ForgotPassword.css";

const RESEND_SECONDS = 60;

const COPY = {
  email: { title: "Forgot your password?", subtitle: "Enter your email and we will send you a 6-digit code." },
  code: { title: "Enter the code", subtitle: "We emailed a 6-digit code. It is valid for 10 minutes." },
  password: { title: "Choose a new password", subtitle: "Use at least 8 characters." },
  done: { title: "Password changed", subtitle: "You can log in with your new password." },
};

const STEPS = ["email", "code", "password"];

/** Forgot password in three steps: email, the code we send, then the new password. */
export default function ForgotPassword() {
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  // Runs an API call with the shared busy and error handling; returns true when it succeeded.
  async function run(call) {
    setBusy(true);
    setErrors({});
    try {
      await call();
      return true;
    } catch (error) {
      const data = error.response?.data;
      setErrors(data?.errors ?? { form: [data?.message || "Something went wrong. Try again."] });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function sendCode(event) {
    event?.preventDefault();
    if (await run(() => authService.forgotPassword(email.trim()))) {
      setStep("code");
      setCooldown(RESEND_SECONDS);
      setResent(false);
    }
  }

  async function resend() {
    if (await run(() => authService.forgotPassword(email.trim()))) {
      setCooldown(RESEND_SECONDS);
      setResent(true);
      setCode("");
    }
  }

  async function checkCode(event) {
    event.preventDefault();
    if (await run(() => authService.verifyResetCode(email.trim(), code))) setStep("password");
  }

  async function changePassword(event) {
    event.preventDefault();
    const saved = await run(() =>
      authService.resetPassword({ email: email.trim(), code, password, password_confirmation: confirmation }),
    );
    if (saved) setStep("done");
  }

  const { title, subtitle } = COPY[step];
  const stepIndex = STEPS.indexOf(step);
  const codeError = errors.code?.[0];

  return (
    <AuthLayout
      image={loginImage}
      imageAlt="A chef tasting soup in a professional kitchen"
      eyebrow="Account recovery"
      quote="Back in the kitchen in a minute."
      points={["A 6-digit code goes to your email", "The code works for 10 minutes", "Your lessons and badges stay safe"]}
      title={title}
      subtitle={subtitle}
      footer={
        <>
          Remembered it? <Link to="/login">Log in</Link>
        </>
      }
    >
      {step !== "done" && (
        <ol className="fp-steps" aria-label="Progress">
          {STEPS.map((name, index) => (
            <li key={name} className={index <= stepIndex ? "fp-steps__item fp-steps__item--on" : "fp-steps__item"} aria-current={index === stepIndex ? "step" : undefined}>
              <span className="fp-steps__bar" />
              <span className="fp-steps__label">{["Email", "Code", "New password"][index]}</span>
            </li>
          ))}
        </ol>
      )}

      {step === "email" && (
        <form className="stack" onSubmit={sendCode} noValidate>
          <FormInput
            label="Email"
            icon={<Mail size={18} />}
            type="email"
            name="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            autoFocus
            error={errors.email?.[0]}
          />
          {errors.form && <p className="field__error">{errors.form[0]}</p>}
          <Button type="submit" block loading={busy} disabled={!email.trim()}>
            Send code
          </Button>
        </form>
      )}

      {step === "code" && (
        <form className="stack" onSubmit={checkCode} noValidate>
          <p className="fp-sent">
            Code sent to <strong>{email.trim()}</strong>.{" "}
            <button type="button" className="fp-link" onClick={() => { setStep("email"); setCode(""); setErrors({}); }}>
              Change
            </button>
          </p>
          <FormInput
            label="6-digit code"
            icon={<KeyRound size={18} />}
            className="fp-code"
            name="code"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            maxLength={6}
            autoFocus
            error={codeError}
          />
          {errors.form && <p className="field__error">{errors.form[0]}</p>}
          <Button type="submit" block loading={busy} disabled={code.length !== 6}>
            Continue
          </Button>
          <p className="fp-resend">
            {cooldown > 0 ? (
              <>Did not get it? You can ask again in {cooldown}s.</>
            ) : (
              <>
                Did not get it? Check your spam folder or{" "}
                <button type="button" className="fp-link" onClick={resend} disabled={busy}>
                  send a new code
                </button>
                .
              </>
            )}
            {resent && cooldown > 0 && <span className="fp-resend__ok"> New code sent.</span>}
          </p>
        </form>
      )}

      {step === "password" && (
        <form className="stack" onSubmit={changePassword} noValidate>
          <FormInput
            label="New password"
            icon={<Lock size={18} />}
            revealable
            type="password"
            name="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            autoFocus
            error={errors.password?.[0]}
          />
          <FormInput
            label="Confirm new password"
            icon={<Lock size={18} />}
            revealable
            type="password"
            name="password_confirmation"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            autoComplete="new-password"
          />
          {codeError && (
            <p className="field__error">
              {codeError}{" "}
              <button type="button" className="fp-link" onClick={() => { setStep("email"); setCode(""); setErrors({}); }}>
                <ArrowLeft size={14} aria-hidden="true" /> Start again
              </button>
            </p>
          )}
          {errors.form && <p className="field__error">{errors.form[0]}</p>}
          <Button type="submit" block loading={busy} disabled={!password || !confirmation}>
            Change password
          </Button>
        </form>
      )}

      {step === "done" && (
        <div className="fp-done">
          <CheckCircle2 size={44} aria-hidden="true" />
          <p>Your password was changed and you were signed out on all devices.</p>
          <Link className="btn btn--primary btn--block" to="/login">Log in</Link>
        </div>
      )}
    </AuthLayout>
  );
}
