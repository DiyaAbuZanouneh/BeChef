import Card from "../components/ui/Card";

// Shown for sidebar links whose pages are built in later phases.
export default function ComingSoon() {
  return (
    <div className="page">
      <Card title="Coming soon">
        <p className="text-muted">This page is built in a later phase.</p>
      </Card>
    </div>
  );
}
