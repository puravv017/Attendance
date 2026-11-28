import { NavLink } from "react-router-dom";
import "./Sidebar.css";

const TABS = [
  { to: "/", label: "Register" },
  { to: "/people", label: "Roster" },
  { to: "/history", label: "History" },
  { to: "/stats", label: "Statistics" },
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="sidebar-brand-mark" aria-hidden="true">§</span>
        <div className="sidebar-brand-title">Roll Call</div>
      </div>
      <nav className="sidebar-nav" aria-label="Main navigation">
        {TABS.map(({ to, label }) => (
          <NavLink key={to} to={to} end={to === "/"}
            className={({ isActive }) => isActive ? "sidebar-tab sidebar-tab-active" : "sidebar-tab"}>
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
