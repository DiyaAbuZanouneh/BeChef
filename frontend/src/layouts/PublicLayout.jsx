import { Outlet } from "react-router-dom";
import PublicFooter from "./PublicFooter";
import PublicNavbar from "./PublicNavbar";
import "./PublicLayout.css";

/** Navbar + footer for every public page. Pages render inside <Outlet />. */
export default function PublicLayout() {
  return (
    <div className="public">
      <PublicNavbar />

      <main className="public__main">
        <Outlet />
      </main>

      <PublicFooter />
    </div>
  );
}
