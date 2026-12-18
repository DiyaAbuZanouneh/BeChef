import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import FormInput from "../../components/ui/FormInput";
import {
  selectAuthError,
  selectAuthStatus,
  selectUser,
} from "../../features/auth/authSelectors";
import { adminLogin, clearAuthError } from "../../features/auth/authSlice";
import { dashboardPath } from "../../features/auth/roles";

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
    <div className="page page--narrow">
      <Card title="Admin login">
        <form className="stack" onSubmit={handleSubmit} noValidate>
          <FormInput
            label="Email"
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            autoComplete="email"
            error={error?.errors?.email?.[0]}
          />
          <FormInput
            label="Password"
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
      </Card>
    </div>
  );
}
