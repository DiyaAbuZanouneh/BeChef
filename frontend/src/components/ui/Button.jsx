import Loader from "./Loader";
import "./Button.css";

/**
 * <Button variant="primary|secondary|danger|ghost" size="sm|md" loading block>Save</Button>
 * Renders a <button type="button"> by default; pass type="submit" inside forms.
 */
export default function Button({
  variant = "primary",
  size = "md",
  loading = false,
  block = false,
  className = "",
  children,
  disabled,
  type = "button",
  ...rest
}) {
  const classes = [
    "btn",
    `btn--${variant}`,
    size === "sm" && "btn--sm",
    block && "btn--block",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <Loader size="sm" inline />}
      {children}
    </button>
  );
}
