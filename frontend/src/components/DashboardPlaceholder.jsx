import { useAppSelector } from "../app/hooks";
import Card from "./ui/Card";
import { selectUser } from "../features/auth/authSelectors";

// Temporary page body, replaced by each role's real dashboard in later phases.
export default function DashboardPlaceholder({ title }) {
  const user = useAppSelector(selectUser);

  return (
    <div className="page">
      <h1 className="page__title">{title}</h1>
      <Card title={`Welcome, ${user?.name}`}>
        <p className="text-muted">
          You are signed in as {user?.email} ({user?.role}). This page is a
          placeholder.
        </p>
      </Card>
    </div>
  );
}
