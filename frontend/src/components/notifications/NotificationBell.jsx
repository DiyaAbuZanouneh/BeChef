import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import {
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../features/notifications/notificationsSlice";
import {
  selectNotifications,
  selectNotificationsStatus,
  selectUnreadCount,
} from "../../features/notifications/notificationsSelectors";
import NotificationIcon from "../../features/notifications/NotificationIcon";
import { timeAgo } from "../../features/notifications/timeAgo";
import { selectUserRole } from "../../features/auth/authSelectors";
import { dashboardPath } from "../../features/auth/roles";
import "./NotificationBell.css";

// How often the unread count is checked while the tab is visible.
const POLL_MS = 60_000;

/** Bell with an unread badge and a dropdown of the latest notifications. Render it only for signed-in users. */
export default function NotificationBell() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const items = useAppSelector(selectNotifications);
  const unread = useAppSelector(selectUnreadCount);
  const status = useAppSelector(selectNotificationsStatus);
  const role = useAppSelector(selectUserRole);
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const toggle = useRef(null);

  const refresh = useCallback(() => {
    dispatch(open ? fetchNotifications() : fetchUnreadCount());
  }, [dispatch, open]);

  // Polling: once now, then every minute, only while the tab is visible.
  useEffect(() => {
    refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function openItem(item) {
    if (!item.read_at) dispatch(markNotificationRead(item.id));
    setOpen(false);
    if (item.url) navigate(item.url);
  }

  const badge = unread > 9 ? "9+" : String(unread);

  return (
    <div className="notif" ref={root}>
      <button
        type="button"
        ref={toggle}
        className="notif__toggle"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        aria-controls="notif-panel"
        onClick={() => setOpen((value) => !value)}
      >
        <Bell size={20} aria-hidden="true" />
        {unread > 0 && <span className="notif__badge" aria-hidden="true">{badge}</span>}
      </button>

      {open && (
        <div className="notif__panel" id="notif-panel" role="dialog" aria-label="Notifications">
          <header className="notif__header">
            <strong>Notifications</strong>
            <button
              type="button"
              className="notif__readall"
              disabled={unread === 0}
              onClick={() => dispatch(markAllNotificationsRead())}
            >
              Mark all as read
            </button>
          </header>

          {items.length === 0 ? (
            <p className="notif__empty" role="status">
              {status === "loading" && "Loading…"}
              {status === "failed" && "Could not load notifications."}
              {status !== "loading" && status !== "failed" && "You are all caught up."}
            </p>
          ) : (
            <ul className="notif__list">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`notif__item${item.read_at ? "" : " notif__item--unread"}`}
                    onClick={() => openItem(item)}
                  >
                    <NotificationIcon type={item.key} />
                    <span className="notif__text">
                      <strong>{item.title}</strong>
                      <span>{item.body}</span>
                      <time dateTime={item.created_at}>{timeAgo(item.created_at)}</time>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <footer className="notif__footer">
            <button
              type="button"
              className="notif__all"
              onClick={() => {
                setOpen(false);
                navigate(`${dashboardPath(role)}/notifications`);
              }}
            >
              View all notifications
            </button>
          </footer>
        </div>
      )}
    </div>
  );
}
