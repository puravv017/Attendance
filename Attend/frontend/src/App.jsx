import { Link, Routes, Route } from "react-router-dom";
import Sidebar from "./components/Sidebar.jsx";
import Register from "./components/Register.jsx";
import Roster from "./components/Roster.jsx";
import History from "./components/History.jsx";
import Stats from "./components/Stats.jsx";
import "./App.css";

export default function App() {
  return (
    <div className="app-shell">
      <Sidebar />
      <main className="app-main">
        <Routes>
          <Route path="/" element={<Register />} />
          <Route path="/people" element={<Roster />} />
          <Route path="/history" element={<History />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="*" element={
            <div className="page">
              <h1 className="page-title">Page not found</h1>
              <p><Link to="/">Back to the register</Link></p>
            </div>
          } />
        </Routes>
      </main>
    </div>
  );
}
