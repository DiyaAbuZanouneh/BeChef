import { useEffect, useState } from "react";
import { Lock, Mail, ShieldCheck } from "lucide-react";
import { Navigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import Button from "../../components/ui/Button";
import FormInput from "../../components/ui/FormInput";
import {
  selectAuthError,
  selectAuthStatus,
  selectUser,
} from "../../features/auth/authSelectors";
import { adminLogin, clearAuthError } from "../../features/auth/authSlice";
import { dashboardPath } from "../../features/auth/roles";
import AuthLayout from "../../layouts/AuthLayout";
import adminImage from "../../assets/auth/admin.jpg";

export default function AdminLogin() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const status = useAppSelector(selectAuthStatus);
  const error = useAppSelector(selectAuthError);
  const [form, setForm] = useState({ email: "", password: "" });

  useEffect(
    () => () => {
      dispatch(clearAuthError());
    },
    [dispatch],
  );

  if (user) return <Navigate to={dashboardPath(user.role)} replace />;

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  const handleSubmit = (e) => {
    e.preventDefault();
    dispatch(adminLogin(form));
  };

  return (
    <AuthLayout
      variant="admin"
      image={adminImage}
      imageAlt="A chef checking orders at the kitchen pass"
      eyebrow="Admin area"
      quote="Keep every course, chef and student in order."
      points={["Approve chefs and courses", "Moderate reviews and messages", "Manage users and badges"]}
      title="Admin login"
      subtitle="Restricted to BeChef administrators."
    >
        <form className="stack" onSubmit={handleSubmit} noValidate>
          <div className="auth-notice">
            <ShieldCheck size={18} aria-hidden="true" />
            <span>This area is for BeChef administrators only. Activity may be logged.</span>
          </div>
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
          {error && Object.keys(error.errors ?? {}).length === 0 && (
            <p className="field__error">{error.message}</p>
          )}
          <Button type="submit" block loading={status === "loading"}>
            Log in as admin
          </Button>
        </form>
    </AuthLayout>
  );
}
