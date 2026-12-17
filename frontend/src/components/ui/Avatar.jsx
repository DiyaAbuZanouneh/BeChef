import { initials, storageUrl } from "../../utils/url";
import "./Avatar.css";

/** Shows the user's avatar image, or their initials when there is none. */
export default function Avatar({ user, size = "md" }) {
  const src = storageUrl(user?.avatar);
  const className = `avatar${size === "lg" ? " avatar--lg" : ""}`;

  if (src)
    return <img className={className} src={src} alt={user?.name ?? "Avatar"} />;
  return (
    <span className={className} aria-hidden="true">
      {initials(user?.name) || "?"}
    </span>
  );
}
