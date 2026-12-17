import "./Loader.css";

/** <Loader label="Loading courses..." />  or  <Loader size="sm" inline /> inside buttons. */
export default function Loader({ size = "md", inline = false, label }) {
  const classes = [
    "loader",
    size === "sm" && "loader--sm",
    inline && "loader--inline",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={classes} role="status" aria-live="polite">
      <span className="loader__spinner" />
      {label ? <span>{label}</span> : <span className="sr-only">Loading</span>}
    </div>
  );
}
