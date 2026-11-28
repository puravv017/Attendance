import { NavLink } from "react-router-dom";
import "./Sidebar.css";

const TABS = [
  { to: "/", label: "Register", index: "01" },
  { to: "/people", label: "Roster", index: "02" },
  { to: "/history", label: "History", index: "03" },
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="sidebar-brand-mark">§</span>
        <div>
          <div className="sidebar-brand-title">Roll Call</div>
          <div className="sidebar-brand-sub">Attendance Register</div>
        </div>
      </div>
      <nav className="sidebar-nav">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === "/"}
            className={({ isActive }) =>
              "sidebar-tab" + (isActive ? " sidebar-tab-active" : "")
            }
          >
            <span className="sidebar-tab-index">{tab.index}</span>
            <span>{tab.label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
