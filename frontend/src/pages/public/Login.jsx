import { useEffect, useState } from "react";
import { Lock, Mail } from "lucide-react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import Button from "../../components/ui/Button";
import FormInput from "../../components/ui/FormInput";
import {
  selectAuthError,
  selectAuthStatus,
  selectUser,
} from "../../features/auth/authSelectors";
import { clearAuthError, login } from "../../features/auth/authSlice";
import { dashboardPath } from "../../features/auth/roles";
import AuthLayout from "../../layouts/AuthLayout";
import loginImage from "../../assets/auth/login.jpg";

export default function Login() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const status = useAppSelector(selectAuthStatus);
  const error = useAppSelector(selectAuthError);
  const [form, setForm] = useState({ email: "", password: "" });
  const [params] = useSearchParams();
  const location = useLocation();
  const learningPath = location.state?.from?.pathname;
  const returnTo = params.get("returnTo") ?? (/^\/courses\/[1-9]\d*\/learn$/.test(learningPath ?? "") ? learningPath : null);

  // Don't show an old error when the page is opened again.
  useEffect(
    () => () => {
      dispatch(clearAuthError());
    },
    [dispatch],
  );

  if (user) return <Navigate to={user.role === "student" && (returnTo === "/student/analyze" || /^\/courses\/[1-9]\d*(?:\/learn)?$/.test(returnTo ?? "")) ? returnTo : dashboardPath(user.role)} replace />;

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  const handleSubmit = (e) => {
    e.preventDefault();
    dispatch(login(form));
  };

  return (
    <AuthLayout
      image={loginImage}
      imageAlt="A chef tasting soup in a professional kitchen"
      eyebrow="Welcome back"
      quote="Pick up your next lesson where you left off."
      points={["Video lessons from real chefs", "Earn badges as you learn", "Analyze your dishes with AI"]}
      title="Log in"
      subtitle="Sign in to continue learning."
      footer={
        <>
          No account yet? <Link to="/register">Register</Link>
        </>
      }
    >
        <form className="stack" onSubmit={handleSubmit} noValidate>
          <FormInput
            label="Email"
            icon={<Mail size={18} />}
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            autoComplete="email"
            error={error?.errors?.email?.[0]}
          />
          <FormInput
            label="Password"
            icon={<Lock size={18} />}
            revealable
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            autoComplete="current-password"
            error={error?.errors?.password?.[0]}
          />
          <p className="auth-forgot"><Link to="/forgot-password">Forgot your password?</Link></p>
          {error && Object.keys(error.errors ?? {}).length === 0 && (
            <p className="field__error">{error.message}</p>
          )}
          <Button type="submit" block loading={status === "loading"}>
            Log in
          </Button>
        </form>
    </AuthLayout>
  );
}
